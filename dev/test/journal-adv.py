"""«Предоплата»: пометка на накладной, маленький значок в журнале, плашка в «Новом документе», «Товар забрали», отмена; ПК и телефон (PH=1), Гриша не видит. На чистом сервере."""
import asyncio, os, datetime
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
PH=os.environ.get('PH')=='1'; VW=(390,844) if PH else (1300,900); TG='тел' if PH else 'ПК'
TODAY=datetime.date.today(); D0=(TODAY-datetime.timedelta(days=1)).isoformat(); D1=TODAY.isoformat()
async def login(b, who, pw):
    ctx=await b.new_context(viewport={'width':VW[0],'height':VW[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('#fd-toasts .fd-toast').forEach(x=>x.remove())")
    return ctx, pg, errs
async def ctxmenu(pg, sel):
    await pg.evaluate("document.querySelectorAll('#fd-toasts .fd-toast').forEach(x=>x.remove())"); el=pg.locator(sel).first
    await el.evaluate("e=>e.scrollIntoView({block:'center'})"); await pg.wait_for_timeout(450); bx=await el.bounding_box()
    await pg.mouse.click(bx['x']+bx['width']/2, bx['y']+bx['height']/2, button='right'); await pg.wait_for_timeout(300)
ADV="((__fd.D().journal.find(j=>j.id==='{}').snap.meta||{{}}).adv||null)"
async def main():
    I='adv'+('m' if PH else 'p')
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx,pg,errs=await login(b,'Даниил','1111')
        await pg.evaluate("""(()=>{const D=__fd.D(); const c={id:'adv-cus', name:'ООО «Тест предоплата»', address:'г. Москва, ул. Первая, д. 1'}; D.customers.push(c); window.__cid=c.id; window.__gov=D.customers.find(x=>/ГУП|ФГБУ/.test(x.name)).id; D.products.push({id:'adv-a', name:'Компотная смесь', unit:'кг', price:'110'}); })()""")
        await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{I}', supplierId:D.suppliers[0].id, customerId:window.__cid, number:'', date:'{D1}', ship:'г. Москва, ул. Первая, д. 1', lines:[{{productId:'adv-a',qty:'300',price:'110',qOk:'300',pOk:'110'}}]}}); }}""")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(800)
        ok(await pg.locator('#jr-body .jadv').count()==0, f'{TG}: без пометки значков нет')
        await ctxmenu(pg, f'#jr-body [data-card="{I}"]')
        await pg.locator('#fd-app .jcx-i', has_text='Это предоплата').click(); await pg.wait_for_timeout(700)
        ok(await pg.locator('#fd-dcard[open].advwin').count()==1, f'{TG}: окно открылось')
        await pg.click('#adv-go'); ok('Впишите' in await pg.text_content('#adv-msg'), f'{TG}: пусто — подсказка')
        await pg.fill('#adv-tot','20000'); await pg.click('#adv-go'); ok('больше' in await pg.text_content('#adv-msg'), f'{TG}: меньше внесённого — не сохраняет')
        await pg.click('[data-advp="10"]'); await pg.wait_for_timeout(200); c=await pg.text_content('#adv-c'); print('  ',c)
        n=lambda s:s.replace('\u00a0',' ').replace('\u202f',' ')
        ok('297 000' in n(c) and '3 000 кг' in n(c) or '3000 кг' in n(c), f'{TG}: 10% → осталось 297 000, заказ 3 000 кг')
        await pg.fill('#adv-w','январь'); await pg.screenshot(path=f'/tmp/adv-form-{TG}.png')
        w=await pg.evaluate("[document.documentElement.scrollWidth<=innerWidth, [...document.querySelectorAll('#fd-dcard *')].filter(e=>e.getBoundingClientRect().right>document.querySelector('#fd-dcard').getBoundingClientRect().right).length]"); ok(w==[True,0], f'{TG}: ничего не вылезает {w}')
        await pg.click('#adv-go'); await pg.wait_for_timeout(1500)
        a=await pg.evaluate(ADV.format(I)); print('  ',a); ok(a and float(a['tot'])==330000 and a['w']=='январь', f'{TG}: записано')
        ok(await pg.locator('#fd-dcard[open]').count()==0, f'{TG}: окно закрылось'); ic=pg.locator('#jr-body .jadv'); ok(await ic.count()==1, f'{TG}: значок в журнале один')
        bx=await ic.first.bounding_box(); ok(bx['width']<=30, f"{TG}: значок маленький {bx['width']}")
        await ic.first.scroll_into_view_if_needed(); await pg.screenshot(path=f'/tmp/adv-jr-{TG}.png')
        await pg.locator(f'#jr-body [data-card="{I}"]').first.click(); await pg.wait_for_timeout(700)
        ok('297 000' in n(await pg.text_content('#dc-adv')), f'{TG}: в окне накладной — остаток'); await pg.locator('#dc-adv').scroll_into_view_if_needed(); await pg.screenshot(path=f'/tmp/adv-doc-{TG}.png')
        await pg.locator('#dc-adv [data-advform]').click(); await pg.wait_for_timeout(700); ok('330 000' in n(await pg.input_value('#adv-tot')), f'{TG}: «Изменить» — прежние данные')
        await pg.fill('#adv-n','тест'); await pg.click('#adv-go'); await pg.wait_for_timeout(900); ok('тест' in await pg.text_content('#dc-adv'), f'{TG}: вернулись в накладную')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        # новый документ этому заказчику
        await pg.evaluate("()=>{const D=__fd.D(); Object.assign(D.draft,{id:'advnew', customerId:window.__cid, number:'', lines:[]});}")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(700); t=n(await pg.text_content('#d-owe')); ok('297 000' in t and 'Есть предоплата' in t, f'{TG}: плашка в новом документе'); await pg.locator('#d-owe').scroll_into_view_if_needed(); await pg.screenshot(path=f'/tmp/adv-new-{TG}.png')
        await pg.evaluate("document.querySelectorAll('#fd-toasts .fd-toast').forEach(x=>x.remove())"); await pg.locator('#d-owe [data-advdone]').click(); await pg.wait_for_timeout(900)
        ok(await pg.evaluate(ADV.format(I)+'.done.by')=='Даниил' and await pg.locator('#d-owe [data-advdone]').count()==0, f'{TG}: «Товар забрали» закрыла, плашки нет')
        await pg.locator('#fd-toasts button', has_text='Отменить').first.click(); await pg.wait_for_timeout(900); ok(await pg.evaluate('!'+ADV.format(I)+'.done'), f'{TG}: отмена вернула')
        # госзаказчик — предоплаты нет нигде
        await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{I}g', supplierId:D.suppliers[0].id, customerId:window.__gov, number:'', date:'{D1}', ship:'г. Москва, ул. Вторая, д. 2', lines:[{{productId:'adv-a',qty:'30',price:'110',qOk:'30',pOk:'110'}}]}}); }}""")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1200)
        if not await pg.evaluate(f"!!__fd.D().journal.find(j=>j.id==='{I}g')"): await pg.click('#d-save'); await pg.wait_for_timeout(1200)
        await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(800); await ctxmenu(pg, f'#jr-body [data-card="{I}g"]')
        ok(await pg.locator('#fd-app .jcx-i').count()>3 and await pg.locator('#fd-app .jcx-i', has_text='предоплат').count()==0, f'{TG}: госзаказчик — в меню нет предоплаты')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); await pg.locator(f'#jr-body [data-card="{I}g"]').first.click(); await pg.wait_for_timeout(700)
        ok(await pg.locator('#fd-dcard[open]').count()==1 and await pg.locator('#dc-adv').count()==0, f'{TG}: госзаказчик — в окне накладной нет предоплаты'); await pg.keyboard.press('Escape')
        # после перезагрузки данные пришли из таблицы
        await pg.wait_for_timeout(2500); await pg.reload(); await pg.wait_for_timeout(3500); ok(await pg.evaluate(ADV.format(I)+'?.w')=='январь', f'{TG}: после обновления на месте')
        ok(not errs, f'{TG}: ошибок нет {errs[:2]}'); await ctx.close()
        ctx,pg,errs=await login(b,'Гриша','3333'); await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(800); ok(await pg.locator('.jadv').count()==0 and not errs, f'{TG}: Гриша не видит {errs[:1]}')
        await b.close()
    print('ИТОГ:', 'всё хорошо' if not fails else f'{len(fails)} ошибок'); raise SystemExit(1 if fails else 0)
asyncio.run(main())

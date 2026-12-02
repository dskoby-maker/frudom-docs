"""«По факту со склада»: в накладной 3 кг, со склада взяли другое количество. Уже списанная строка — больше (дописывается отгрузка) и меньше (возврат в партию);
новая строка «Со склада» с фактом сразу списывает факт. Себестоимость в закупке — по факту. На чистом сервере. PH=1 — телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
def rows(sheet):
    d=json.load(urllib.request.urlopen('http://localhost:8787/dump')).get(sheet) or [[]]; h=d[0]; return [dict(zip(h,r)) for r in d[1:]]
def net(did): return round(sum(-float(m['Количество']) if m['Код операции']=='ship' else -float(m['Количество']) for m in rows('Склад: движения') if m['ID документа']==did and m['Код операции'] in ('ship','ret')),3)
async def until(pg, js, t=15000):
    for _ in range(t//200):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(200)
    return False
async def main():
    PH=os.environ.get('PH'); SHOT=os.environ.get('SHOTS','/tmp')
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH") or None)
        pg=await b.new_page(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(()=>{const D=__fd.D(), c=D.customers[0]; window.__cid=c.id; D.prices[c.id]=D.prices[c.id]||{};
          D.products.push({id:'p-sel', name:'Сельдерей черешковый', code:'', unit:'кг', country:'', price:'272'}); D.prices[c.id]['p-sel']='272'; })()""")
        await pg.evaluate(TAB+"('stock')"); await pg.wait_for_timeout(1200)
        await pg.evaluate("__sk.send('bulk',{kind:'in', rows:[{itemId:'',newName:'Стебель сельдерея',unit:'кг',qty:'7',price:'200',date:'2026-11-13',exp:'',supplier:'',docRef:''}]},'тест')"); await pg.wait_for_timeout(900)
        iid=await pg.evaluate("__sk.state().items.find(i=>i.name==='Стебель сельдерея').id")
        await pg.evaluate("id=>__sk.linkTo(id,['p-sel'],'','all')", iid); await pg.wait_for_timeout(900)
        async def mkdoc(did, q, stk):
            await pg.evaluate(f"(()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{did}', customerId:window.__cid, number:'', lines:[{{productId:'p-sel',qty:'{q}',price:'272',stk:{json.dumps(stk)},stkSet:1}}]}}); }})()")
            await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(400); await pg.evaluate("document.querySelector('#d-save').click()")
        await mkdoc('sf1', 3, {'m':'s'})
        ok(await until(pg,"(document.getElementById('fd-toasts')||{textContent:''}).textContent.includes('списано со склада')"), 'накладная 3 кг — списано со склада')
        await pg.wait_for_timeout(800); ok(abs(net('sf1')-3)<1e-6, f"списано 3 кг ({net('sf1')})")
        async def zk(did):
            await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
            await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(500)
            await pg.evaluate(f"document.querySelector('#jr-body [data-card=\"{did}\"]').click()"); await pg.wait_for_timeout(600)
            await pg.click('#fd-dcard [data-zkc="toggle"]'); await until(pg,"!!document.querySelector('#dc-zki .dzl')"); await pg.wait_for_timeout(700)
        await zk('sf1')
        f=pg.locator('#dc-zki .dzff'); ok(await f.count()==1, 'у списанной строки поле «По факту со склада»')
        ok(await f.input_value()=='3', 'в поле — сколько списано (3)')
        await f.fill('3,4'); await pg.wait_for_timeout(200)
        t=' '.join((await pg.text_content('#dc-zki .dzfh')).split()); ok('спишется ещё 0,4' in t and '80,00' in t, f'подсказка «спишется ещё 0,4 кг · +80,00 ₽»: {t}')
        await pg.screenshot(path=f'{SHOT}/skfact{"-ph" if PH else ""}.png')
        await pg.click('#dc-zki [data-zkc="save"]'); await pg.wait_for_timeout(3500)
        ok(abs(net('sf1')-3.4)<1e-6, f"по факту больше: списано 3,4 кг ({net('sf1')})")
        st=json.loads(rows('Журнал')[[r['ID'] for r in rows('Журнал')].index('sf1')]['snap'] if 'snap' in rows('Журнал')[0] else '{}') if False else None
        f1=await pg.evaluate("((__fd.D().journal.find(x=>x.id==='sf1').snap.dr.lines[0].stk)||{}).f")
        ok(f1=='3.4', f'в накладной запомнено «по факту 3,4» ({f1})')
        ok(not [r for r in rows('Склад: резервы') if r['ID документа']=='sf1' and r['Количество']], 'резерва по строке не осталось')
        cost=await pg.evaluate("__sk.lineCost('sf1')")
        ok(abs(cost['stockCost']-680)<0.01 and cost['directQ']==0, f"себестоимость по факту 680 ₽, без «от Саида» ({cost['stockCost']}, {cost['directQ']})")
        await zk('sf1'); f=pg.locator('#dc-zki .dzff'); ok(await f.input_value()=='3,4' or await f.input_value()=='3.4', 'после сохранения в поле 3,4')
        await f.fill('2,6'); await pg.wait_for_timeout(200)
        ok('вернётся на склад 0,8' in ' '.join((await pg.text_content('#dc-zki .dzfh')).split()), 'меньше — «вернётся на склад 0,8 кг»')
        await pg.click('#dc-zki [data-zkc="save"]'); await pg.wait_for_timeout(3500)
        ok(abs(net('sf1')-2.6)<1e-6, f"по факту меньше: 0,8 кг вернулось, списано 2,6 ({net('sf1')})")
        free=await pg.evaluate(f"__sk.state().batches.filter(x=>x.itemId==='{iid}').reduce((a,x)=>a+__sk.free(x.id),0)")
        ok(abs(free-4.4)<1e-6, f'на складе свободно 4,4 кг ({free})')
        # больше, чем есть
        await zk('sf1'); f=pg.locator('#dc-zki .dzff'); await f.fill('9'); await pg.wait_for_timeout(200)
        ok('свободно на складе только' in await pg.text_content('#dc-zki .dzfh'), 'больше, чем есть на складе — подсказка')
        await pg.click('#dc-zki [data-zkc="save"]'); await pg.wait_for_timeout(1500)
        ok(abs(net('sf1')-2.6)<1e-6 and 'не хватает' in (await pg.text_content('#dc-zkmsg')), 'и не сохраняет — «не хватает»')
        # новая строка с фактом
        await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
        await mkdoc('sf2', 1, {'m':'s','f':'1.2'})
        await until(pg,"(document.getElementById('fd-toasts')||{textContent:''}).textContent.includes('списано со склада')"); await pg.wait_for_timeout(1000)
        ok(abs(net('sf2')-1.2)<1e-6, f"новая накладная 1 кг с фактом 1,2 — списано 1,2 ({net('sf2')})")
        sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'без прокрутки вбок {sw}')
        ok(not errs, f'ошибок JS нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

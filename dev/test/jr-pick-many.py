"""Журнал: отметки в 2+ накладных → снизу плашка «Скачать одним PDF / Печать / Посмотреть / ×». ПК и телефон (PH=1)."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'; VW=(390,800) if PH else (1300,900)
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':VW[0],'height':VW[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*jspdf*', lambda r: r.fulfill(status=200, content_type='application/javascript', body="window.jspdf={jsPDF:function(){this.n=1;window.__pg=1;this.addPage=()=>{window.__pg++};this.addImage=()=>{};this.save=n=>window.__saved.push([n,window.__pg]);}};"))
        await pg.route('**/*html2canvas*', lambda r: r.fulfill(status=200, content_type='application/javascript', body="window.html2canvas=async()=>{await new Promise(r=>setTimeout(r,30));const c=document.createElement('canvas');c.width=10;c.height=10;return c};"))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("window.__saved=[]")
        await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.find(x=>x.id!=='private-buyer'&&!x.priv); window.__cid=c.id; D.products.push({id:'jm-a', name:'Киви', unit:'кг', price:'100'});})()""")
        P='jm'+str(VW[0]); ids=[]
        for i,dt in enumerate(['2026-12-15','2026-12-11','2026-12-12']):
            idd=f'{P}d{i}'; ids.append(idd)
            await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{idd}', customerId:window.__cid, number:'', date:'{dt}', lines:[{{productId:'jm-a',qty:'{i+1}',price:'100'}}]}}); }}""")
            await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1000)
        await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(900)
        bar='#jk-bar.on'
        bx=lambda i: pg.locator(f'#jr-body [data-jk="{ids[i]}"]')
        await bx(0).evaluate("e=>e.scrollIntoView({block:'center'})")
        await bx(0).locator('[data-jkk="invoice"]').click(); await bx(0).locator('[data-jkk="torg12"]').click(); await pg.wait_for_timeout(500)
        ok(await pg.locator(bar).count()==0, 'одна накладная (2 документа) — плашки нет, есть кнопка в строке')
        await bx(1).evaluate("e=>e.scrollIntoView({block:'center'})")
        await bx(1).locator('[data-jkk="invoice"]').click(); await pg.wait_for_timeout(600)
        ok(await pg.locator(bar).count()==1, 'две накладные — появилась плашка')
        t=(await pg.text_content('#jk-bar .jkb-n')).replace('\n',' ')
        ok('2 накладные' in t and '3 документа' in t, f'счётчик: {t}')
        bb=await pg.locator('#jk-bar').bounding_box(); ok(bb['y']+bb['height']<=VW[1] and bb['x']>=0 and bb['x']+bb['width']<=VW[0], f'плашка в экране {bb}')
        ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'нет прокрутки вбок')
        await pg.screenshot(path=f'/tmp/jkbar-{VW[0]}.png')
        await bx(2).evaluate("e=>e.scrollIntoView({block:'center'})")
        await bx(2).locator('[data-jkk="upd"]').click(); await pg.wait_for_timeout(400)
        ok('3 накладные' in await pg.text_content('#jk-bar .jkb-n'), '3 накладные')
        # PDF
        await pg.click('#jk-bar [data-jkb="pdf"]'); await pg.wait_for_timeout(40)
        ok(await pg.evaluate("document.querySelector('#jk-bar').classList.contains('busy')"), 'идёт подготовка (busy)')
        await pg.wait_for_function("window.__saved.length>0", timeout=20000); await pg.wait_for_timeout(500)
        sv=await pg.evaluate("window.__saved"); ok(len(sv)==1, f'один файл {sv}')
        nm=sv[0][0]; ok(nm.startswith('Счёт и ТОРГ-12 и УПД — 3 накл.') and '11.12.2026–15.12.2026' in nm, f'имя файла: {nm}')
        ok(await pg.text_content('#jk-bar .jkb-dl')=='Скачать одним PDF' or 'Скачать' in await pg.text_content('#jk-bar .jkb-dl'), 'кнопка вернулась')
        dl=await pg.evaluate(f"(()=>{{const D=__fd.D(); return {ids}.map(id=>!!(D.journal.find(j=>j.id===id).snap.meta||{{}}).dl)}})()"); ok(all(dl), f'все отмечены скачанными {dl}')
        # порядок: по дате
        # Посмотреть
        await pg.click('#jk-bar [data-jkb="view"]'); await pg.wait_for_timeout(900)
        ok(await pg.evaluate("!document.querySelector('#pv').hidden"), '«Посмотреть» открыл просмотр'); 
        n=await pg.locator('#pv-pages .sheet').count(); ok(n>=4, f'листов в просмотре {n}')
        pt=await pg.evaluate("[...document.querySelectorAll('#pv-pages .sheet')].map(s=>(s.textContent.match(/(1[15])\\s+декабря|1[15]\\.12\\.2026/)||[''])[0])"); print('  листы:', pt)
        await pg.click('#pv-close'); await pg.wait_for_timeout(400)
        # другая вкладка — плашки нет, вернулись — есть
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(400)
        ok(await pg.locator(bar).count()==0, 'на «Новом документе» плашки нет')
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(600)
        ok(await pg.locator(bar).count()==1, 'в журнале снова есть (отметки сохранились)')
        # архив — выпадает из выбора
        await pg.evaluate(f"(()=>{{const D=__fd.D(); const j=D.journal.find(x=>x.id==='{ids[2]}'); j.snap.meta.arch=new Date().toISOString();}})()"); await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(700)
        ok('2 накладные' in await pg.text_content('#jk-bar .jkb-n'), 'накладная в архиве не считается')
        # снять все
        await pg.click('#jk-bar [data-jkb="clear"]'); await pg.wait_for_timeout(600)
        ok(await pg.locator(bar).count()==0 and await pg.locator('#jr-body .jkb.on').count()==0, '× — сняты все отметки, плашка скрылась')
        ok(not errs, f'ошибок нет {errs[:2]}'); await b.close()
    print('ИТОГ:', 'всё хорошо' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

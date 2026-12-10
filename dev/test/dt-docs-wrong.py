"""«Не те документы?» у задачи с «Документы сделаны»: снова «нужно сделать», эти накладные сайт больше сам не привязывает, «Отменить» возвращает."""
import asyncio, json, os, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
W=390 if os.environ.get('PH') else 1300
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':W,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        cid,day=await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.find(c=>!c.priv)||D.customers[0]; const d=new Date(); d.setDate(d.getDate()-1); const iso=d.toISOString().slice(0,10);
          D.cal=Object.assign(D.cal||{}, {sel:iso, ym:iso.slice(0,7), cus:''}); return [c.id, iso]})()""")
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(600)
        await pg.locator(f'#cal-grid button[data-d="{day}"]').click(); await pg.wait_for_timeout(300)
        await pg.fill('#dt-text','Задача про документы'); await pg.select_option('#dt-cus', cid); await pg.wait_for_timeout(150)
        await pg.locator('#dt-add label.dt-docs').click(); await pg.click('#dt-add button[type=submit]'); await pg.wait_for_timeout(500)
        # чужая накладная того же заказчика на тот же день — сайт сам привяжет
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(500)
        await pg.select_option('#d-cus', cid); await pg.wait_for_timeout(300)
        await pg.fill('#d-date', day); await pg.dispatch_event('#d-date','change'); await pg.wait_for_timeout(200)
        await pg.evaluate("""(()=>{const D=__fd.D(), dr=D.draft, p=D.products.find(p=>+p.price>0)||D.products[0]; dr.lines=[{productId:p.id, qty:'2', price:String(p.price||100)}];})()""")
        await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        for _ in range(2):
            b2=pg.locator('#fd-toasts button, dialog[open] button', has_text='Да')
            if await b2.count(): await b2.first.click(); await pg.wait_for_timeout(800)
        jid=await pg.evaluate(f"(()=>{{const j=__fd.D().journal.filter(j=>j.customerId==='{cid}' && j.date==='{day}').pop(); return j&&j.id}})()")
        ok(bool(jid), f'накладная на тот же день сохранена: {jid}')
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(600)
        x=await pg.evaluate("(()=>{const x=__fd.D().daytasks.find(t=>t.text==='Задача про документы'); return [x.docs,x.docsRef]})()")
        ok(x[0]=='сделаны' and jid in x[1], f'сайт сам привязал № 446: {x}')
        g=pg.locator('#dt-list [data-dtgt][aria-expanded="false"]')
        if await g.count(): await g.first.click(); await pg.wait_for_timeout(700)
        r=pg.locator('#dt-list .dt', has_text='Задача про документы')
        ok(await r.locator('[data-dtdno]').count()>=1, 'есть «Не те документы?»')
        await r.first.screenshot(path=os.path.abspath(f'dtno{W}.png'))
        await r.locator('[data-dtdno]').click(); await pg.wait_for_timeout(500)
        x=await pg.evaluate("(()=>{const x=__fd.D().daytasks.find(t=>t.text==='Задача про документы'); return [x.docs,x.docsRef]})()")
        ok(x[0]=='нужны' and x[1]=='-'+jid, f'снова «нужны», № 446 запомнен как не тот: {x}')
        r=pg.locator('#dt-list .dt', has_text='Задача про документы')
        ok(await r.locator('.dtdoc.need').count()==1, 'плашка «Нужно сделать документы»')
        # пересинхронизация не привязывает обратно
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(600)
        x=await pg.evaluate("(()=>{const x=__fd.D().daytasks.find(t=>t.text==='Задача про документы'); return x.docs})()")
        ok(x=='нужны', f'сайт больше не привязывает № 446 сам: {x}')
        ev=await pg.evaluate("JSON.stringify((__fd.D().events||[]).slice(-5))")
        # «Уже сделаны» руками — без № 446
        r=pg.locator('#dt-list .dt', has_text='Задача про документы'); await r.locator('[data-dtdok]').click(); await pg.wait_for_timeout(400)
        x=await pg.evaluate("(()=>{const x=__fd.D().daytasks.find(t=>t.text==='Задача про документы'); return [x.docs,x.docsRef]})()")
        ok(x[0]=='сделаны' and x[1]=='-'+jid, f'«Уже сделаны» не возвращает № 446: {x}')
        ok(await pg.locator('#dt-list .dt', has_text='Задача про документы').locator('[data-dtdj]').count()==0, 'в плашке нет № 446')
        # снова «не те» и «Отменить»
        await pg.locator('#dt-list .dt', has_text='Задача про документы').locator('[data-dtdno]').click(); await pg.wait_for_timeout(300)
        await pg.locator('#fd-toasts button', has_text='Отменить').last.click(); await pg.wait_for_timeout(400)
        x=await pg.evaluate("(()=>{const x=__fd.D().daytasks.find(t=>t.text==='Задача про документы'); return x.docs})()")
        ok(x=='сделаны', f'«Отменить» вернул отметку: {x}')
        await pg.evaluate("__fd.flush()"); await pg.wait_for_timeout(1500)
        T=json.load(urllib.request.urlopen('http://localhost:8787/dump'))['Задачи на день']; H=T[0]; R=[dict(zip(H,q)) for q in T[1:]]
        row=[q for q in R if q.get('Задача')=='Задача про документы']
        ok(row and ('-'+jid) in str(row[0]), f'в таблице сохранено, что № 446 не тот {row[0].get("Документы — ID накладных") if row else 0} {jid}')
        ok(await pg.evaluate("document.documentElement.scrollWidth")==W, 'без прокрутки вбок')
        await pg.screenshot(path=f'/tmp/dtno{W}.png')
        ok(not errs, f'ошибок JS нет {errs[:2]}')
        await b.close()
    print('ПРОВАЛОВ:',len(fails))
asyncio.run(main())

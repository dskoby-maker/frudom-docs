"""Защита накладных (08.12.2026): плашка «Вы правите…» + «Сделать новой», новая при замене всех товаров у ушедшей, копия прежней версии в истории и «Вернуть эту версию»."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
OPEN="""(id=>{const D=__fd.D(); const j=D.journal.find(x=>x.id===id); D.draft=JSON.parse(JSON.stringify(j.snap.dr)); document.querySelector('nav.tabs button[data-tab="journal"]').click(); document.querySelector('nav.tabs button[data-tab="doc"]').click();})"""
async def save(pg):
    await pg.click('#d-save'); await pg.wait_for_timeout(1500)
    if await pg.evaluate("!!document.querySelector('.line.qck')"): await pg.click('#d-save'); await pg.wait_for_timeout(1500)
    print('  save:', (await pg.evaluate("document.querySelector('#d-saved').textContent"))[:160])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        W=int(os.environ.get('W','1300'))
        pg=await b.new_page(viewport={'width':W,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: print('CONSOLE',m.text[:200]) if m.type in('error','warning') else None)
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.filter(c=>c.name)[0].id; const p=D.products[0];
          Object.assign(D.draft,{customerId:c,date:(d=>{d.setDate(d.getDate()-3); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})(new Date()),lines:[{productId:p.id,qty:'10',price:'250',qOk:'10',pOk:'250'}]});
          document.querySelector('nav.tabs button[data-tab="journal"]').click(); document.querySelector('nav.tabs button[data-tab="doc"]').click();})()""")
        await pg.wait_for_timeout(500); await save(pg)
        id0=await pg.evaluate("__fd.D().journal[0].id"); n0=await pg.evaluate("__fd.D().journal.length")
        # плашка правки
        await pg.evaluate(OPEN+f"('{id0}')"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("!document.querySelector('#d-editbar').hidden && document.querySelector('#d-editbar').innerText.includes('Вы правите')"), 'плашка «Вы правите…» видна')
        if W<500: ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'телефон: без прокрутки вбок')
        # правка количества (дата прошла, номер тот же, товар тот же) — обычная правка, в истории копия
        await pg.evaluate("(()=>{const D=__fd.D(); D.draft.lines[0].qty='12'; D.draft.lines[0].qOk='12';})()"); await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(400)
        await save(pg)
        ok(await pg.evaluate("__fd.D().journal.length")==n0, 'правка количества — тот же документ')
        h=await pg.evaluate(f"__fd.D().journal.find(x=>x.id==='{id0}').snap.meta.hist")
        e=[x for x in h if x.get('o')]
        ok(e and e[-1]['o']['l'][0][1]=='10' and e[-1]['o']['sum']==2500, f'в истории прежняя версия (10 кг, 2500) {e[-1]["o"] if e else None}')
        # «Вернуть эту версию»
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate(f"document.querySelector('#jr-body [data-card=\"{id0}\"]').click()"); await pg.wait_for_timeout(800)
        has=await pg.evaluate("!!document.querySelector('[data-hrest]')")
        ok(has, 'в окне накладной есть «Вернуть эту версию»')
        if has:
            await pg.evaluate("document.querySelector('.dc-hist').open=true"); await pg.click('[data-hrest]'); print('после 1:', await pg.evaluate("document.querySelector('[data-hrest]').textContent")); await pg.click('[data-hrest]'); await pg.wait_for_timeout(2500); print('тосты:', await pg.evaluate("[...document.querySelectorAll('#fd-toasts .fd-toast')].map(x=>x.innerText).join(' || ')"))
            r=await pg.evaluate(f"__fd.D().journal.filter(x=>x.id!=='{id0}').map(x=>[x.number,x.sum,x.date])")
            ok(any(x[1]==2500 for x in r), f'восстановлена версия на 2500 отдельно {r}')
            ok(await pg.evaluate(f"__fd.D().journal.find(x=>x.id==='{id0}').sum")==3000, 'текущая не изменилась (3000)')
            await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
        n1=await pg.evaluate("__fd.D().journal.length")
        # замена всех товаров у ушедшей — новый документ
        await pg.evaluate(OPEN+f"('{id0}')"); await pg.wait_for_timeout(400)
        await pg.evaluate("(()=>{const D=__fd.D(); const p=D.products[1]; D.draft.lines=[{productId:p.id,qty:'3',price:'100',qOk:'3',pOk:'100'}]; document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"doc\"]').click();})()"); await pg.wait_for_timeout(400)
        await save(pg)
        ok(await pg.evaluate("__fd.D().journal.length")==n1+1, 'все товары заменены у ушедшей — новый документ')
        ok(await pg.evaluate("__fd.D().journal.filter(x=>x.number==='1').length")<=2, 'у новой свой номер (не повтор)')
        ok(await pg.evaluate(f"__fd.D().journal.find(x=>x.id==='{id0}').sum")==3000, 'старый не тронут')
        # «Сделать новой»
        await pg.evaluate(OPEN+f"('{id0}')"); await pg.wait_for_timeout(400)
        n2=await pg.evaluate("__fd.D().journal.length")
        await pg.click('#d-asnew'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("document.querySelector('#d-editbar').hidden"), '«Сделать новой» — плашка пропала')
        await save(pg)
        ok(await pg.evaluate("__fd.D().journal.length")==n2+1, '«Сделать новой» сохранила отдельно')
        ok(await pg.evaluate(f"__fd.D().journal.find(x=>x.id==='{id0}').sum")==3000, 'исходная без изменений')
        ok(not errs, f'нет ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок: 0' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

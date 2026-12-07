"""Документ открыт в форме, заказчика сменили — сохраняется новый документ, старый не меняется (07.12.2026, МОК № 442 затёр цирк № 21)."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        cs=await pg.evaluate("""(()=>{const D=__fd.D(); const cs=D.customers.filter(c=>c.name).slice(0,2).map(c=>c.id); const p=D.products[0];
          Object.assign(D.draft,{customerId:cs[0],lines:[{productId:p.id,qty:'2',price:'100',qOk:'2',pOk:'100'}]});
          document.querySelector('nav.tabs button[data-tab="journal"]').click(); document.querySelector('nav.tabs button[data-tab="doc"]').click(); return cs})()""")
        await pg.wait_for_timeout(500); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        n0=await pg.evaluate("__fd.D().journal.length"); id0=await pg.evaluate("__fd.D().journal[0].id")
        print('после сохранения форма:', await pg.evaluate("[__fd.D().draft.id, __fd.D().draft.customerId]"), id0, n0)
        # как у Натальи: открыть документ на правку
        await pg.evaluate(f"(()=>{{const D=__fd.D(); const j=D.journal.find(x=>x.id==='{id0}'); D.draft=JSON.parse(JSON.stringify(j.snap.dr)); document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"doc\"]').click();}})()")
        await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"__fd.D().journal.some(j=>j.id==='{id0}')"), 'первый документ сохранён')
        await pg.select_option('#d-cus', cs[1]); await pg.wait_for_timeout(500)
        await pg.click('#d-save'); await pg.wait_for_timeout(1500); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        n1=await pg.evaluate("__fd.D().journal.length"); id1=await pg.evaluate(f"(__fd.D().journal.find(j=>j.id!='{id0}')||{{}}).id")
        ok(n1==n0+1, f'появился второй документ ({n0} → {n1})')
        ok(id1!=id0, 'у второго свой ID')
        ok(await pg.evaluate(f"__fd.D().journal.find(j=>j.id==='{id0}').customerId")==cs[0], 'первый документ — прежний заказчик')
        ok(await pg.evaluate(f"__fd.D().journal.find(j=>j.id==='{id1}').customerId")==cs[1], 'второй — новый заказчик')
        ok('Сохранён как новый документ' in await pg.evaluate("document.body.innerText"), 'уведомление')
        await pg.wait_for_timeout(2000)
        import urllib.request, json
        dump=json.loads(urllib.request.urlopen('http://localhost:8787/dump').read())
        js=json.dumps(dump,ensure_ascii=False)
        ok(id0 in js and id1 in js, 'оба в таблице')
        # правка того же заказчика — не новый документ
        await pg.evaluate(f"(()=>{{const D=__fd.D(); const j=D.journal.find(x=>x.id==='{id1}'); D.draft=JSON.parse(JSON.stringify(j.snap.dr)); document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"doc\"]').click();}})()"); await pg.wait_for_timeout(500)
        await pg.fill('#d-basis','Основание тест'); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("__fd.D().journal.length")==n1, 'обычная правка не создаёт новый')
        ok(not errs, f'нет ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок: 0' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

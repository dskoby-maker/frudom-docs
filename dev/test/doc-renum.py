"""Открыли старую накладную, которая уже ушла (распечатана / дата прошла), и сменили номер — сохраняется новый документ, старый не меняется (08.12.2026, Астория № 2 → 4 → 5)."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
OPEN="""(id=>{const D=__fd.D(); const j=D.journal.find(x=>x.id===id); D.draft=JSON.parse(JSON.stringify(j.snap.dr)); document.querySelector('nav.tabs button[data-tab="journal"]').click(); document.querySelector('nav.tabs button[data-tab="doc"]').click();})"""
async def save(pg):
    await pg.click('#d-save'); await pg.wait_for_timeout(1500)
    if await pg.evaluate("!!document.querySelector('.line.qck')"): await pg.click('#d-save'); await pg.wait_for_timeout(1500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        cid=await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.filter(c=>c.name)[0].id; const p=D.products[0];
          Object.assign(D.draft,{customerId:c,date:'2026-11-19',lines:[{productId:p.id,qty:'10',price:'250',qOk:'10',pOk:'250'}]});
          document.querySelector('nav.tabs button[data-tab="journal"]').click(); document.querySelector('nav.tabs button[data-tab="doc"]').click(); return c})()""")
        await pg.wait_for_timeout(500); await save(pg)
        id0=await pg.evaluate("__fd.D().journal[0].id"); num0=await pg.evaluate("__fd.D().journal[0].number"); n0=await pg.evaluate("__fd.D().journal.length")
        # 1) прошлая дата + смена номера → новый документ
        await pg.evaluate(OPEN+f"('{id0}')"); await pg.wait_for_timeout(500)
        newnum=str(int(num0)+5); await pg.fill('#d-num', newnum); await pg.dispatch_event('#d-num','change')
        await pg.fill('#d-date','2026-12-04'); await pg.dispatch_event('#d-date','change'); await pg.wait_for_timeout(300)
        await save(pg)
        n1=await pg.evaluate("__fd.D().journal.length")
        ok(n1==n0+1, f'появился новый документ ({n0} → {n1})')
        o=await pg.evaluate(f"(()=>{{const j=__fd.D().journal.find(x=>x.id==='{id0}'); return [j.number,j.date,j.sum]}})()")
        ok(o[0]==num0 and o[1]=='2026-11-19', f'старый не изменился {o}')
        nw=await pg.evaluate(f"(()=>{{const j=__fd.D().journal.find(x=>x.id!=='{id0}' && x.number==='{newnum}'); return j?[j.id,j.date]:null}})()")
        ok(nw and nw[1]=='2026-12-04', f'новый № {newnum} от 04.12 {nw}')
        body=await pg.evaluate("document.body.innerText")
        ok('Сохранён как новый документ' in body and 'дата поставки прошла' in body, 'уведомление с причиной')
        await pg.wait_for_timeout(2000)
        js=json.dumps(json.loads(urllib.request.urlopen('http://localhost:8787/dump').read()),ensure_ascii=False)
        ok(id0 in js and nw and nw[0] in js, 'оба в таблице')
        # 2) свежий (сегодня, не печатали) — смена номера = обычная правка
        import datetime; today=datetime.date.today().isoformat()
        ids=set(await pg.evaluate("__fd.D().journal.map(j=>j.id)"))
        await pg.evaluate(f"""(()=>{{const D=__fd.D(); const p=D.products[0]; D.draft=Object.assign({{}}, JSON.parse(JSON.stringify(D.draft)), {{id:Math.random().toString(36).slice(2,10), number:'50', date:'{today}', lines:[{{productId:p.id,qty:'3',price:'100',qOk:'3',pOk:'100'}}]}}); delete D.draft._editBase;
          document.querySelector('nav.tabs button[data-tab="journal"]').click(); document.querySelector('nav.tabs button[data-tab="doc"]').click();}})()""")
        await pg.wait_for_timeout(500); await save(pg)
        id2=await pg.evaluate("__fd.D().journal.map(j=>j.id)"); id2=[x for x in id2 if x not in ids][0]
        n2=await pg.evaluate("__fd.D().journal.length"); num2=await pg.evaluate(f"__fd.D().journal.find(j=>j.id==='{id2}').number")
        print('свежий', id2, num2, await pg.evaluate(f"__fd.D().journal.find(j=>j.id==='{id2}').date"))
        await pg.evaluate(OPEN+f"('{id2}')"); await pg.wait_for_timeout(500)
        await pg.fill('#d-num', str(int(num2)+20)); await pg.dispatch_event('#d-num','change'); await pg.wait_for_timeout(300); await save(pg)
        ok(await pg.evaluate("__fd.D().journal.length")==n2, 'свежий документ: смена номера — обычная правка')
        ok(await pg.evaluate(f"__fd.D().journal.find(x=>x.id==='{id2}').number")==str(int(num2)+20), 'номер свежего исправлен')
        # 3) распечатанный сегодняшний — тоже новый
        await pg.evaluate(f"(()=>{{const j=__fd.D().journal.find(x=>x.id==='{id2}'); j.snap.meta.pr=new Date().toISOString();}})()")
        await pg.evaluate(OPEN+f"('{id2}')"); await pg.wait_for_timeout(500)
        await pg.fill('#d-num', str(int(num2)+30)); await pg.dispatch_event('#d-num','change'); await pg.wait_for_timeout(300); await save(pg)
        ok(await pg.evaluate("__fd.D().journal.length")==n2+1, 'распечатанный: смена номера — новый документ')
        # 4) правка без смены номера у старого — как раньше
        n3=await pg.evaluate("__fd.D().journal.length")
        await pg.evaluate(OPEN+f"('{id0}')"); await pg.wait_for_timeout(500)
        await pg.fill('#d-basis','Основание тест'); await save(pg)
        ok(await pg.evaluate("__fd.D().journal.length")==n3, 'правка без смены номера не создаёт новый')
        ok(not errs, f'нет ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок: 0' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

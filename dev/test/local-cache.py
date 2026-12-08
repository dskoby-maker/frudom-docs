"""Данные на устройстве в IndexedDB (08.12.2026): если весь журнал не влезает в localStorage (предел ~5 МБ),
после обновления страницы на экране всё равно свежая полная копия, а не старая; «Новых документов: N» не появляется зря.
Нужен тестовый сервер (node test/server.js). PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
URL=os.environ.get("URL","http://localhost:8787/page"); PH=os.environ.get("PH")=="1"
# localStorage «переполнен»: большая запись данных сайта не влезает
QUOTA="""(()=>{ const o=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){ if(k==='frudom-docs-v1' && String(v).length>3000 && !String(v).includes('"_slim":1')){ const e=new Error('quota'); e.name='QuotaExceededError'; throw e; } return o.call(this,k,v); }; })();"""
async def main():
    ok=True
    def chk(c,m):
        nonlocal ok; print(("OK  " if c else "FAIL")+" "+m); ok=ok and c
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900})
        await ctx.add_init_script(QUOTA)
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(URL); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(3000)
        for i in range(2):
            await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'lcd{i}', customerId:D.customers[0].id, supplierId:D.suppliers[0].id, date:'2026-12-0{i+1}', number:'', lines:[{{productId:D.products[0].id,qty:'5',price:'50',pOk:'50',qOk:'5'}}]}}); }}""")
            await pg.evaluate("(()=>{document.querySelector('nav.tabs button[data-tab=journal]').click(); document.querySelector('nav.tabs button[data-tab=doc]').click()})()")
            await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await pg.wait_for_timeout(2000)
        n=await pg.evaluate("__fd.D().journal.length"); chk(n>0, f"журнал загружен: {n}")
        await pg.evaluate("__fd.ldb().save()"); await pg.wait_for_timeout(1200)
        idb=await pg.evaluate("__fd.ldb().get().then(x=>x?JSON.parse(x.s).journal.length:-1)"); chk(idb==n, f"полная копия в IndexedDB: {idb}")
        ls=await pg.evaluate("(()=>{ const s=localStorage.getItem(__fd.ldb().key); return s?JSON.parse(s)._slim||0:'нет'; })()"); chk(ls in (1,'нет'), f"в localStorage нет старой полной копии ({ls})")
        # таблица отвечает медленно — до её ответа на экране уже полная копия с устройства
        async def slow(route):
            if 'action=load' in route.request.url: await asyncio.sleep(4)
            await route.continue_()
        await pg.route('**/*', slow)
        await pg.reload(); await pg.wait_for_timeout(1500)
        st=await pg.evaluate("({n:__fd.D().journal.length, used:__fd.ldb().used, pulled:__fd.ldb().pulled})"); chk(st['n']==n and st['used'] and not st['pulled'], f"до ответа таблицы — копия с устройства: {st}")
        await pg.wait_for_timeout(5000)
        fr=await pg.evaluate("(document.getElementById('fd-fresh')||{}).textContent||''"); chk('Новых документов' not in fr, f"нет «Новых документов» после обновления ({fr!r})")
        chk(not errs, f"ошибок на странице: {errs[:3]}")
        # обычный браузер без переполнения — всё как раньше, localStorage полный
        ctx2=await b.new_context(); pg2=await ctx2.new_page(); await pg2.goto(URL); await pg2.click('#fd-who [data-who="Наталья"]'); await pg2.fill('#fd-pass','2222'); await pg2.click('#fd-enter'); await pg2.wait_for_timeout(3000)
        await pg2.evaluate("__fd.ldb().save()"); await pg2.wait_for_timeout(1000)
        full=await pg2.evaluate("(()=>{ const s=localStorage.getItem(__fd.ldb().key); const x=s&&JSON.parse(s); return x&&!x._slim?x.journal.length:-1; })()"); chk(full==await pg2.evaluate("__fd.D().journal.length"), "без переполнения — полная копия и в localStorage")
        await pg2.reload(); await pg2.wait_for_timeout(3000); chk(await pg2.evaluate("__fd.D().journal.length")>0, "после обновления данные на месте")
        await b.close()
    print("ИТОГ:", "всё хорошо" if ok else "есть ошибки"); exit(0 if ok else 1)
asyncio.run(main())

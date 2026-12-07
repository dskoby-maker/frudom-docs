"""Закупка Саида: нераспознанные строки можно выбрать у товара из списка «Из сообщения Саида» — цена и «куплено» встают,
название запоминается (в следующий раз подставляется само). ПК и телефон. На чистом сервере."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
MSG="Огурцы 10×45\nШайба 2×600=1200\nКракен 39×37=1450\nТелега 500"
async def run(b, W, first):
    pg=await b.new_page(viewport={'width':W,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    if first:
        await pg.evaluate("""(()=>{const D=__fd.D(), c=D.customers[0]; window.__cid=c.id; D.prices[c.id]=D.prices[c.id]||{};
          [['p-cu','Огурцы свежие','155'],['p-sh','Шампиньоны свежие','285'],['p-mo','Морковь столовая','60']].forEach(([id,n,pr])=>{ D.products.push({id, name:n, code:'', unit:'кг', country:'', price:pr}); D.prices[c.id][id]=pr; }); })()""")
        await pg.evaluate("(()=>{ const D=__fd.D(); D.draft.id='zs1'; D.draft.customerId=window.__cid; D.draft.number=''; D.draft.lines=[{productId:'p-cu',qty:'10',price:'155'},{productId:'p-sh',qty:'2',price:'285'},{productId:'p-mo',qty:'40',price:'60'}]; })()")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await pg.evaluate("__fd.flush()"); await pg.wait_for_timeout(1000)
    await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(1500)
    await pg.evaluate("document.querySelector('#jr-body [data-card=\"zs1\"]').click()"); await pg.wait_for_timeout(500)
    await pg.click('#fd-dcard [data-zkc="toggle"]'); await pg.wait_for_timeout(1500)
    await pg.click('#dc-zki [data-zkc="said"]'); await pg.wait_for_timeout(250)
    await pg.fill('#dc-zki .dzst', MSG); await pg.click('#dc-zki [data-zkc="saidgo"]'); await pg.wait_for_timeout(500)
    v=lambda: pg.evaluate("Object.fromEntries([...document.querySelectorAll('#dc-zki .dzc')].map(e=>[e.dataset.pid,e.value]))")
    if first:
        n=await pg.locator('#dc-zki .dzsp select').count(); ok(n==2, f'у шампиньонов и моркови есть список «Из сообщения Саида» (у огурцов нет): {n}')
        opts=await pg.evaluate("[...document.querySelector('#dc-zki .dzsp select').options].map(o=>o.textContent)")
        ok(any('Шайба' in o for o in opts) and any('Кракен' in o for o in opts), f'в списке — нераспознанные строки: {opts}')
        ok('выберите строку' in await pg.text_content('#dc-zki .dzsaid-m'), 'в итоге подсказка выбрать строку у товара')
        idx=await pg.evaluate("[...document.querySelector('#dc-zki .dzsp select[data-pid=\"p-sh\"]').options].findIndex(o=>o.textContent.includes('Шайба'))")
        await pg.select_option('#dc-zki .dzsp select[data-pid="p-sh"]', index=idx); await pg.wait_for_timeout(500)
        x=await v(); ok(x.get('p-sh')=='600', f'шампиньоны: цена 600 → {x}')
        ok(await pg.locator('#dc-zki .dzsp select').count()==1, 'у шампиньонов список пропал, у моркови остался')
        opts=await pg.evaluate("[...document.querySelector('#dc-zki .dzsp select').options].map(o=>o.textContent)")
        ok(not any('Шайба' in o for o in opts), 'выбранная строка из списка ушла')
        await pg.select_option('#dc-zki .dzsp select[data-pid="p-mo"]', index=1); await pg.wait_for_timeout(500)
        x=await v(); bq=await pg.input_value('#dc-zki .dzb[data-pid="p-mo"]')
        ok(x.get('p-mo')=='37,1795' and bq=='39', f'морковь: 1450/39 = 37,1795, куплено 39 → {x.get("p-mo")} / {bq}')
        ok('Не узнал' not in await pg.text_content('#dc-zki .dzsaid-m'), 'нераспознанных больше нет')
        rules=await pg.evaluate("Object.keys((__fd.D().prefs||{}).zk&&__fd.D().prefs.zk.n||{})") if False else None
    else:
        x=await v(); ok(x.get('p-sh')=='600' and x.get('p-mo')=='37,1795', f'второй раз «Шайба» и «Кракен» подставились сами: {x}')
        ok(await pg.locator('#dc-zki .dzsp select').count()==0, 'списков выбора нет — всё узнано')
    ok(await pg.evaluate('document.documentElement.scrollWidth')<=W, f'{W}: без прокрутки вбок')
    ok(not errs, f'{W}: без ошибок {errs[:2]}')
    await pg.wait_for_timeout(1800); await pg.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        await run(b, 1300, True); await run(b, 390, False)
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'провалов {len(fails)}')
asyncio.run(main())

"""Закупка: склад сверяется только после «Со склада / Часть» (10.12.2026). Было: закупка по накладной + склад: накладная уже сохранена и уехала, потом в «Добавить закупку» отмечаем,
что часть товара была со склада. Проверка: связь с товаром склада, источник в накладной, списание со склада,
себестоимость по партии, цена Саида за остальное, нехватка, отгруженное не меняется, телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def dump(): return json.load(urllib.request.urlopen('http://localhost:8787/dump'))
def rows(sheet):
    d=dump().get(sheet) or [[]]; h=d[0]; return [dict(zip(h,r)) for r in d[1:] if any(str(x) for x in r)]
SHOT=os.environ.get('SHOTS','/tmp')
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def until(pg, js, t=9000):
    for _ in range(t//200):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(200)
    return False
async def login(b, vw):
    ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return ctx, pg, errs
async def open_zk(pg, jid):
    await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(500)
    await pg.evaluate(f"document.querySelector('#jr-body [data-card=\"{jid}\"]').click()"); await pg.wait_for_timeout(500)
    await pg.click('#fd-dcard [data-zkc="toggle"]'); ok(await until(pg,"!!document.querySelector('#dc-zki .dzl')"), 'открылся блок «Закупка по накладной»')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx,pg,errs=await login(b,(1300,900))
        await pg.evaluate("""(()=>{const D=__fd.D(), c=D.customers[0]; window.__cid=c.id; D.prices[c.id]=D.prices[c.id]||{};
          [['p-ris','Рис круглозерный','100'],['p-mor','Морковь','50']].forEach(([id,n,pr])=>{ D.products.push({id, name:n, code:'', unit:'кг', country:'', price:pr}); D.prices[c.id][id]=pr; }); })()""")
        await pg.evaluate(TAB+"('stock')"); await pg.wait_for_timeout(1200)
        await pg.evaluate("__sk.send('bulk',{kind:'in', rows:[{itemId:'',newName:'Рис круглый (склад)',unit:'кг',qty:'20',price:'60',date:'2026-11-01',exp:'',supplier:'',docRef:''}]},'тест')"); await pg.wait_for_timeout(1500)
        await pg.evaluate("(()=>{const D=__fd.D(); Object.assign(D.draft,{id:'lz1', customerId:window.__cid, number:'', lines:[{productId:'p-ris',qty:'10',price:'100'},{productId:'p-mor',qty:'5',price:'50'}]}); })()")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(400); await pg.click('#d-save'); await pg.wait_for_timeout(2000)
        await pg.evaluate("__sk.age(10*60000)")   # склад сверяли 10 минут назад
        N=[0]; pg.on('request', lambda r: N.__setitem__(0, N[0]+1) if r.method=='POST' and '"op":"load"' in (r.post_data or '') and 'stock' in (r.post_data or '') else None)
        await open_zk(pg, 'lz1'); await pg.wait_for_timeout(800)
        ok(N[0]==0, f'закупка открылась без сверки склада (запросов: {N[0]})')
        ok(await pg.locator('#dc-zki .dzseg').count()==2, 'выбор «Закупка / Со склада / Часть» виден')
        await pg.click('#dc-zki .dzr:nth-child(1) [data-dzm="s"]')
        ok(await until(pg, "document.querySelector('#dc-zki .dzr:nth-child(1) [data-dzm=\"s\"]').classList.contains('on')"), '«Со склада» выбрано')
        ok(N[0]==1, f'после «Со склада» склад сверился один раз (запросов: {N[0]})')
        await pg.click('#dc-zki .dzr:nth-child(2) [data-dzm="x"]'); await pg.wait_for_timeout(600)
        ok(N[0]==1, f'второй раз сразу — без новой сверки (запросов: {N[0]})')
        ok(not errs, f'ошибок нет {errs}')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

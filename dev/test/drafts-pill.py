"""«Черновики» свёрнуты — плашка по ширине текста; нажатие раскрывает на всю ширину, ещё раз — сворачивает. ПК и телефон."""
import asyncio
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for W in (1300,390):
            pg=await b.new_page(viewport={'width':W,'height':850}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()")
            await pg.evaluate("(()=>{const D=__fd.D(),d=D.draft,c=D.customers.find(x=>x.inn),p=D.products[0]; d.customerId=c.id; d.lines=[{productId:p.id,qty:'5',price:'100',qOk:'5',pOk:'100'}]; document.body.dispatchEvent(new Event('input',{bubbles:true}))})()")
            await pg.wait_for_timeout(6000)
            box=pg.locator('#tab-doc .drcard'); r=await box.bounding_box(); full=(await pg.locator('#tab-doc').bounding_box())['width']
            ok(r and r['height']<=44, f"{W}: высота {r and r['height']}"); ok(r['width']<full*.75, f"{W}: ширина {r['width']:.0f} из {full:.0f}")
            await pg.screenshot(path=f'/tmp/claude-0/dr{W}a.png', clip={'x':0,'y':0,'width':W,'height':520})
            await pg.click('#tab-doc .drhead'); await pg.wait_for_timeout(600); r2=await box.bounding_box()
            ok(r2['width']>full*.9 and await pg.locator('#tab-doc .drrow').first.is_visible(), f"{W}: раскрылся на всю ширину")
            await pg.screenshot(path=f'/tmp/claude-0/dr{W}b.png', clip={'x':0,'y':0,'width':W,'height':520})
            ok(await pg.evaluate("document.documentElement.scrollWidth")==W, f'{W}: без прокрутки вбок')
            await pg.click('#tab-doc .drhead'); await pg.wait_for_timeout(500); ok((await box.bounding_box())['height']<=44, f'{W}: свернулся'); ok(not errs, f'{W}: ошибок нет {errs}')
            await pg.close()
        await b.close()
    print('ИТОГ:', 'всё хорошо' if not fails else fails); raise SystemExit(bool(fails))
asyncio.run(main())

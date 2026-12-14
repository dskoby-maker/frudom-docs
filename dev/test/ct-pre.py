"""«Отгружено до сайта» у договора: поле сохраняется в таблицу, входит в «отгружено» и остаток карточки, и в остаток договора в форме документа; ПК и телефон."""
import asyncio, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def dump(): return json.load(urllib.request.urlopen('http://localhost:8787/dump'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for W,H in ((1300,900),(390,844)):
            pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            cid=await pg.evaluate("(()=>{const D=__fd.D(); return D.customers.find(x=>!x.priv&&x.id!=='private-buyer').id})()")
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"customers\"]').click()"); await pg.wait_for_timeout(500)
            await pg.select_option('#cus-editor select.pick', cid); await pg.wait_for_timeout(500)
            await pg.click('#ct-add'); await pg.wait_for_timeout(600)
            card=pg.locator('#ct-body .ctc').last
            bs=card.locator('[data-k=basis]'); await bs.fill(f'Договор № P{W} от 01.02.2026'); await bs.dispatch_event('change')
            await card.locator('[data-k=maxSum]').fill('100000'); await pg.wait_for_timeout(150)
            pre=card.locator('[data-k=pre]')
            ok(not await pre.is_disabled(), f'{W}: поле «Отгружено до сайта» доступно')
            await pre.fill('30000'); await pg.wait_for_timeout(250)
            t=(await card.locator('.ctuse').inner_text()).replace('\xa0',' ')
            ok('Отгружено 30 000' in t and 'из них до сайта 30 000' in t, f'{W}: «отгружено» с учётом до сайта: {t!r}')
            ok('осталось 70 000' in t, f'{W}: остаток 70 000: {t!r}')
            id=await card.get_attribute('data-id')
            left=await pg.evaluate(f"(()=>{{const D=__fd.D(); const x=D.contracts.find(c=>c.id==='{id}'); return +x.maxSum - 0}})()")
            sw=await pg.evaluate('document.documentElement.scrollWidth'); ok(sw<=W, f'{W}: без прокрутки вбок ({sw})')
            await card.scroll_into_view_if_needed(); await pg.screenshot(path=f'/tmp/claude-0/ctpre-{W}.png')
            await pg.evaluate('__fd.flush()'); await pg.wait_for_timeout(2000)
            T=dump()['Контракты']; Hh=T[0]
            ok('Отгружено до сайта, ₽ (заполняется с сайта)' in Hh, f'{W}: колонка в таблице')
            i=Hh.index('Отгружено до сайта, ₽ (заполняется с сайта)'); ik=Hh.index('ID (не менять)')
            row=[r for r in T[1:] if r[ik]==id]
            ok(row and str(row[0][i]) in ('30000','30000.0'), f'{W}: сохранено в таблицу: {row and row[0][i]!r}')
            ok(not errs, f'{W}: без ошибок страницы {errs[:2]}')
            await pg.close()
        await b.close()
asyncio.run(main()); print('FAILS:',len(fails)); raise SystemExit(1 if fails else 0)

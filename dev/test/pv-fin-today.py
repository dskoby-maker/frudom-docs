"""«Расходы и доходы» после обновления страницы — на сегодняшнем дне (текущий месяц, день выбран). Запуск: тестовый сервер. PH=1 — телефон."""
import asyncio, os, datetime
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def open_fin(pg):
    await pg.evaluate("document.querySelector('nav.tabs [data-tab=profit]').click()"); await pg.wait_for_timeout(1500)
    await pg.locator('#pv-seg [data-pv="fin"], #pv-seg button:has-text("Расходы")').first.click(); await pg.wait_for_timeout(800)
async def main():
    W=390 if os.environ.get('PH') else 1300
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':W,'height':900},is_mobile=W<500,has_touch=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await open_fin(pg)
        await pg.locator('[data-pvv="cal"]').first.click(); await pg.wait_for_timeout(500)
        t=await pg.evaluate("todayISO()") if await pg.evaluate("typeof todayISO=='function'") else datetime.date.today().isoformat()
        ok(await pg.eval_on_selector_all('.pvcd.sel','e=>e.map(x=>x.dataset.pvday)')==[t], 'сразу выбран сегодняшний день')
        await pg.evaluate("__rpg.set('pvfin','2026-10-01','2026-10-31')"); await pg.wait_for_timeout(600)
        ok(not await pg.locator(f'.pvcd[data-pvday="{t}"]').count(), 'ушли на прошлый месяц')
        await pg.reload(); await pg.wait_for_timeout(2500); await open_fin(pg)
        sel=await pg.eval_on_selector_all('.pvcd.sel','e=>e.map(x=>x.dataset.pvday)')
        ok(sel==[t], f'после обновления выбран сегодняшний день ({sel} = {t})')
        ok(await pg.locator('.zkc-f b').first.is_visible(), 'подпись «Показаны записи за …» видна')
        ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'без прокрутки вбок')
        ok(not errs, f'без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

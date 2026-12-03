"""Календарь после обновления страницы (и по ссылке #kalendar) открывается на сегодняшнем дне, даже если раньше выбрали другой."""
import asyncio, os, datetime
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
    t=datetime.date.today(); other=(t.replace(day=1)-datetime.timedelta(days=12)).isoformat()
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for vw in [(1300,900),(390,844)]:
            W=vw[0]; ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(3000)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(500)
            await pg.click('#cal-prev'); await pg.wait_for_timeout(300); await pg.locator(f'#cal-grid [data-d="{other}"]').first.click(); await pg.wait_for_timeout(300)
            for how in ['обновления','повторного обновления']:
                await pg.reload(); await pg.wait_for_timeout(2500)
                ok(pg.url.endswith('#kalendar') and await pg.is_visible('#tab-calendar'), f'{W}: после {how} — снова «Календарь»')
                st=await pg.evaluate("[...document.querySelectorAll('#cal-grid [data-d].sel,#cal-grid [data-d].on,#cal-grid [data-d][aria-pressed=true]')].map(e=>e.dataset.d)")
                ok(t.isoformat() in st, f'{W}: после {how} выбран сегодняшний день ({st})')
                ok(await pg.locator(f'#cal-grid [data-d="{t.isoformat()}"]').count()>0, f'{W}: на экране текущий месяц')
                await pg.click('#cal-prev'); await pg.wait_for_timeout(300); await pg.locator(f'#cal-grid [data-d="{other}"]').first.click(); await pg.wait_for_timeout(300)
            # внутри одного захода выбор дня не сбрасывается
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(300)
            ok(other in await pg.evaluate("[...document.querySelectorAll('#cal-grid [data-d].sel,#cal-grid [data-d].on,#cal-grid [data-d][aria-pressed=true]')].map(e=>e.dataset.d)"), f'{W}: при переходе между вкладками без обновления выбранный день остаётся')
            ok(not errs, f'{W}: ошибок нет {errs[:2]}')
            await ctx.close()
        await b.close()
    print('ИТОГ:', 'всё OK' if not fails else f'{len(fails)} ошибок')
asyncio.run(main())

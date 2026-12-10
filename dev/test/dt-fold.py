"""Задачи на день: раскрывающийся список — кнопка на панели, «▸ Заголовок … ▴», в задаче свёрнуто, нажатие раскрывает (не открывает правку), открытость переживает перерисовку."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for W,H in ((1300,900),(390,844)):
            pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(800)
            ta=pg.locator('#dt-text'); await ta.scroll_into_view_if_needed()
            await ta.fill(f"Закупка {W}\nЗаморозка\nВишня - 2 кг\nМалина - 3 кг\nКлюква - 1 кг\nБаза")
            await pg.evaluate("(t=>t.setSelectionRange(t.value.indexOf('Заморозка'), t.value.indexOf('Клюква')+12))(document.querySelector('#dt-text'))")
            await pg.click('#dt-add .fmtb[data-fmt="fold"]'); await pg.wait_for_timeout(100)
            v=await ta.input_value()
            ok('▸ Заморозка\nВишня - 2 кг\nМалина - 3 кг\nКлюква - 1 кг\n▴\nБаза' in v, f'{W}: кнопка обернула строки: {v!r}')
            ok(await pg.locator('#dt-add .fmtprev details.fmtdt').count()==1, f'{W}: в образце виден список')
            await pg.click('#dt-add button[type=submit]'); await pg.wait_for_timeout(600)
            d=pg.locator('#dt-list details.fmtdt').last
            ok(await d.count()==1 and not await d.evaluate("d=>d.open"), f'{W}: в задаче список свёрнут')
            ok('3' in await d.locator('summary em').inner_text(), f'{W}: на заголовке число строк')
            await d.locator('summary').click(); await pg.wait_for_timeout(200)
            ok(await d.evaluate("d=>d.open") and await pg.locator('#dt-list textarea.dt-edit').count()==0, f'{W}: нажатие раскрывает и не открывает правку')
            # плавное сворачивание и раскрытие: высота меняется постепенно
            await pg.wait_for_timeout(400); hOpen=await d.evaluate("d=>d.getBoundingClientRect().height")
            await d.locator('summary').click(); await pg.wait_for_timeout(110)
            hMid=await d.evaluate("d=>[d.getBoundingClientRect().height, d.open]")
            await pg.wait_for_timeout(400); hEnd=await d.evaluate("d=>[d.getBoundingClientRect().height, d.open]")
            ok(hMid[1] and hEnd[0]<hMid[0]<hOpen and not hEnd[1], f'{W}: сворачивается плавно: {hOpen} → {hMid} → {hEnd}')
            await d.locator('summary').click(); await pg.wait_for_timeout(110)
            hMid2=await d.evaluate("d=>d.getBoundingClientRect().height"); await pg.wait_for_timeout(450)
            hEnd2=await d.evaluate("d=>[d.getBoundingClientRect().height, d.open]")
            ok(hEnd[0]<hMid2<hEnd2[0] and hEnd2[1] and abs(hEnd2[0]-hOpen)<2, f'{W}: раскрывается плавно: {hEnd[0]} → {hMid2} → {hEnd2}')
            await d.locator('summary').click(); await pg.wait_for_timeout(60); await d.locator('summary').click(); await pg.wait_for_timeout(500)
            ok(await d.evaluate("d=>d.open && Math.abs(d.getBoundingClientRect().height-%s)<2 && !d.style.overflow" % hOpen), f'{W}: двойное нажатие — снова раскрыт ровно')
            ok('Малина' in await d.locator('.fmtdb').inner_text(), f'{W}: внутри — строки списка')
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(400); await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(500)
            ok(await pg.locator('#dt-list details.fmtdt').last.evaluate("d=>d.open"), f'{W}: после перерисовки остался раскрытым')
            t=await pg.locator('#dt-list .dt-t').last.inner_text(); ok('База' in t and '▴' not in t, f'{W}: строка после списка видна, значков нет')
            ok(await pg.evaluate("document.documentElement.scrollWidth")==W, f'{W}: без прокрутки вбок')
            ok(not errs, f'{W}: ошибок JS нет {errs[:2]}')
            if os.environ.get('SHOT'): await pg.locator('#dt-list .dt').last.screenshot(path=f'/tmp/fold{W}.png')
            await pg.close()
        await b.close()
asyncio.run(main()); print('ИТОГ:', 'ошибок нет' if not fails else fails)

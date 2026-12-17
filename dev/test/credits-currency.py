"""Кредиты: ползунок «€ / ₽» (17.12.2026) — пересчёт только на экране, 1 € = 100 ₽. Запуск на чистом тестовом сервере. PH=1 — только телефон."""
import asyncio, os, datetime
from playwright.async_api import async_playwright
fails=[]
N=lambda t:' '.join((t or '').replace('\xa0',' ').replace('\u202f',' ').split())
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
D5=(datetime.date.today()+datetime.timedelta(days=5)).isoformat()
END=(datetime.date.today()+datetime.timedelta(days=5+30*54)).isoformat()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for i,W in enumerate((390,) if os.environ.get('PH') else (1300,390)):
            ctx=await b.new_context(viewport={'width':W,'height':880}, has_touch=W<500, is_mobile=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500)
            await pg.click('#pv-seg [data-pv="debt"]'); await pg.wait_for_timeout(400); await pg.click('#mb-sw [data-dbv="credit"]'); await pg.wait_for_timeout(500)
            if i==0:
                async def add(t, cur, bal, pmt, own):
                    await pg.click('[data-cra="new:loan"]'); await pg.wait_for_selector('#cr-dlg[open]')
                    if own: await pg.click('#cr-dlg [data-cro="me"]'); await pg.wait_for_timeout(150)
                    if cur!='RUB': await pg.select_option('#cre-cur',cur); await pg.wait_for_timeout(200)
                    await pg.fill('#cre-title',t); await pg.fill('#cre-bal0',bal); await pg.fill('#cre-rate','9'); await pg.fill('#cre-pmt',pmt); await pg.fill('#cre-first',D5); await pg.fill('#cre-end',END)
                    await pg.evaluate("document.querySelector('#cr-dlg [data-crd=save]').click()"); await pg.wait_for_timeout(700)
                await add('Рублёвый','RUB','100000','3000',False); await add('Машина','EUR','12880,82','286,85',True)
            await pg.click('.crowf [data-crf="me"]'); await pg.wait_for_timeout(400)
            ok(await pg.locator('.crcsw').count()==1, f'{W}: ползунок «€ / ₽» есть')
            if (await pg.locator('.crcsw.rub').count()): await pg.click('.crcsw'); await pg.wait_for_timeout(300)
            kp=N(await pg.locator('.crkpi').text_content()); ok('12 880,82 €' in kp, f'{W}: в евро — 12 880,82 €')
            await pg.click('.crcsw'); await pg.wait_for_timeout(400)
            kp=N(await pg.locator('.crkpi').text_content()); card=N(await pg.locator('.crc', has_text='Машина').text_content())
            ok('1 288 082,00 ₽' in kp and '28 685,00 ₽' in kp and '€' not in kp, f'{W}: в рублях по 100 — {kp[:80]}')
            ok('1 288 082,00 ₽' in card and 'пересчёт 1 € = 100 ₽' in card, f'{W}: карточка в рублях с пометкой')
            await pg.click('.crowf [data-crf="all"]'); await pg.wait_for_timeout(400)
            kp=N(await pg.locator('.crkpi').text_content()); ok('1 388 082,00 ₽' in kp, f'{W}: «Все» в рублях — одной суммой ({kp[:60]})')
            await pg.click('.crcsw'); await pg.wait_for_timeout(400)
            kp=N(await pg.locator('.crkpi').text_content()); ok('13 880,82 €' in kp and '₽' not in kp.split('Платежи')[0], f'{W}: «Все» в евро — одной суммой ({kp[:60]})')
            ok(await pg.evaluate("document.documentElement.scrollWidth")<=W, f'{W}: без прокрутки вбок')
            ok(not errs, f'{W}: без ошибок {errs[:2]}')
            await ctx.close()
        await b.close()
    print('\nИТОГ:', 'все проверки прошли' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

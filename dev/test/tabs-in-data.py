"""Архив, Задачи, События, Закупка — внутри «Данных» у Даниила (22.12.2026)."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SUB=['archive','tasks','events','purchase']
async def login(b,w,h,who,pw):
    pg=await b.new_page(viewport={'width':w,'height':h}); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500); return pg
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await login(b,1317,800,'Даниил','1111'); T='#fd-app nav.tabs button[data-tab="%s"]'
        ok(not any([await pg.locator(T%t).is_visible() for t in SUB]), 'в шапке четырёх вкладок нет')
        ok(not await pg.locator('#subtabs').is_visible(), 'на «Новом документе» строки разделов нет')
        await pg.screenshot(path='/tmp/s0.png')
        await pg.click(T%'data'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#subtabs button').all_inner_texts()==['Данные','Архив','Задачи','События','Закупка'], 'строка разделов')
        for t in SUB:
            await pg.click(f'#subtabs [data-st="{t}"]'); await pg.wait_for_timeout(600)
            ok(await pg.locator('#tab-'+t).is_visible() and await pg.locator(T%'data').get_attribute('aria-selected')=='true' and await pg.locator(f'#subtabs [data-st="{t}"]').get_attribute('aria-current')=='page', 'открыт раздел '+t)
            await pg.screenshot(path=f'/tmp/s-{t}.png')
        await pg.reload(); await pg.wait_for_timeout(2500)
        ok(await pg.locator('#tab-purchase').is_visible() and await pg.locator('#subtabs').is_visible(), 'после обновления страницы — тот же раздел')
        ord0=await pg.evaluate("[...document.querySelectorAll('nav.tabs [data-tab]')].map(b=>b.dataset.tab)")
        await pg.click(T%'journal', button='right'); await pg.wait_for_timeout(300); await pg.locator('.jcx [data-jcx]', has_text='Переместить').click(); await pg.wait_for_timeout(700)
        ok(await pg.locator('#ts-grid [data-tile="events"]').count()==0, 'в окне порядка на ПК — только вкладки шапки')
        a=await pg.locator('#ts-grid [data-tile]').nth(0).bounding_box(); c=await pg.locator('#ts-grid [data-tile]').nth(1).bounding_box()
        await pg.mouse.move(a['x']+30,a['y']+30); await pg.mouse.down(); await pg.mouse.move(c['x']+c['width']/2,c['y']+30,steps=8); await pg.wait_for_timeout(300); await pg.mouse.up(); await pg.wait_for_timeout(500); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
        o1=await pg.evaluate("[...document.querySelectorAll('nav.tabs [data-tab]')].map(b=>b.dataset.tab)")
        ok(o1[:2]==ord0[:2][::-1] and all(o1.index(t)==ord0.index(t) for t in SUB) and len(set(o1))==len(ord0), 'перестановка не сбивает спрятанные')
        ok(not pg.errs, f'ошибок нет {pg.errs}'); await pg.close()
        pg=await login(b,1317,800,'Наталья','2222')
        ok(await pg.locator(T%'archive').is_visible(), 'у Натальи «Архив» в шапке'); await pg.click(T%'data'); await pg.wait_for_timeout(400)
        ok(not await pg.locator('#subtabs').is_visible(), 'у Натальи строки разделов нет'); await pg.close()
        pg=await login(b,360,780,'Даниил','1111')
        await pg.click('#mbar [data-mt="__more"]'); await pg.wait_for_timeout(500); ok(await pg.locator('#ts-grid [data-tile="tasks"]').is_visible(), 'телефон: плитки разделов остались'); await pg.click('#ts-grid [data-tile="tasks"]'); await pg.wait_for_timeout(600)
        for t in ['data']+SUB:
            await pg.click(f'#subtabs [data-st="{t}"]'); await pg.wait_for_timeout(500)
            ok(await pg.evaluate("document.documentElement.scrollWidth")==360, f'телефон {t}: не шире экрана')
        await pg.screenshot(path='/tmp/s-ph.png')
        ok(not pg.errs, f'ошибок нет {pg.errs}'); await b.close()
    print("ИТОГ:", "ошибок нет" if not fails else f"ошибок: {len(fails)}")
asyncio.run(main())

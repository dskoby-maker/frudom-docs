"""Пользователь «ИИ агент» (08.12.2026): вход с паролем 5555, права как у Даниила (admin)."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page')
        ok(await pg.locator('#fd-who [data-who="ИИ агент"]').count()==1, 'кнопка «ИИ агент» на входе')
        await pg.click('#fd-who [data-who="ИИ агент"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(1500)
        ok('Неверный пароль' in await pg.inner_text('#fd-loginmsg'), 'чужой пароль не подходит')
        await pg.fill('#fd-pass','5555'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        a=await pg.evaluate("__fd.acct()")
        ok(a.get('user')=='ИИ агент' and a.get('admin'), f'вошёл как admin {a}')
        for t in ['profit','events','tasks']:
            ok(await pg.locator(f'nav.tabs button[data-tab="{t}"]').is_visible(), f'вкладка {t} видна')
        ok(not errs, f'ошибок нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок: 0' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

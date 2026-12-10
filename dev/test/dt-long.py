"""Задачи на день: длинный текст (до 10 000 знаков) сохраняется целиком — и новая задача, и правка."""
import asyncio, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
LONG="\n".join(f"Позиция {i} — товар номер {i}, {i/10} кг, коробка" for i in range(120))   # ~5 000 знаков
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"calendar\"]').click()"); await pg.wait_for_timeout(800)
        ok(await pg.get_attribute('#dt-text','maxlength')=='10000', 'в новой задаче можно до 10 000 знаков')
        await pg.fill('#dt-text', LONG); ok(len(await pg.input_value('#dt-text'))==len(LONG), f'поле приняло весь текст ({len(LONG)} знаков)')
        await pg.click('#dt-add button[type=submit]'); await pg.wait_for_timeout(4000)
        d=json.loads(urllib.request.urlopen('http://localhost:8787/dump').read())
        ok(LONG in json.dumps(d, ensure_ascii=False).replace('\\n','\n'), 'в таблицу ушёл весь текст целиком')
        await pg.locator('#dt-list [data-dtedit]').last.click(); await pg.wait_for_timeout(300)
        ok(await pg.get_attribute('#dt-list textarea.dt-edit','maxlength')=='10000', 'в правке задачи тоже до 10 000 знаков')
        ok(not errs, f'ошибок JS нет {errs[:2]}')
        await b.close()
asyncio.run(main()); print('ИТОГ:', 'ошибок нет' if not fails else fails)

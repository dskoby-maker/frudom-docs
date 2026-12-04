"""Переключатель темы в шапке после «Фруктовый Дом · документы»: только у Даниила, плавно включает/выключает тёмную тему
(prefs.dark), синхронен с «Данные» → «Оформление»; есть у всех пользователей; без прокрутки вбок. Запуск: тестовый сервер. PH=1 — телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
DARK="document.documentElement.classList.contains('fd-dark')"
async def login(b, who, pw, W):
    ctx=await b.new_context(viewport={'width':W,'height':860}, has_touch=W<500, is_mobile=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return ctx,pg,errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in ((390,) if os.environ.get('PH') else (1300,390)):
            ctx,pg,errs=await login(b,'Даниил','1111',W)
            t=pg.locator('#th-tog')
            ok(await t.is_visible(), f'{W}: переключатель виден в шапке')
            bx=await t.bounding_box(); ok(bx and bx['width']<60 and bx['height']<32, f'{W}: небольшой ({bx})')
            if W>700:
                br=await pg.evaluate("document.querySelector('#fd-app .brand>b').getBoundingClientRect().right")
                ok(0<=bx['x']-br<24, f'{W}: сразу после «документы»')
            was=await pg.evaluate(DARK)
            await t.click(); await pg.wait_for_timeout(600)
            ok(await pg.evaluate(DARK)!=was, f'{W}: тема переключилась')
            ok(await t.get_attribute('aria-checked')==('false' if was else 'true'), f'{W}: состояние переключателя')
            ok(await pg.get_attribute('#dk-tog','aria-checked')==await t.get_attribute('aria-checked'), f'{W}: «Оформление» в «Данных» совпадает')
            await pg.wait_for_timeout(1500)
            pr=await pg.evaluate("(()=>{try{return JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.includes('prefs'))||'{}'))}catch(e){return null}})()")
            await pg.screenshot(path=f'/tmp/claude-0/theme-{W}.png', clip={'x':0,'y':0,'width':W,'height':80})
            await t.click(); await pg.wait_for_timeout(600)
            ok(await pg.evaluate(DARK)==was, f'{W}: и обратно')
            ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), f'{W}: без прокрутки вбок')
            if W>700:
                await pg.click('#fd-status'); await pg.wait_for_timeout(80)
                await pg.evaluate("(()=>{const s=document.querySelector('#fd-status span'); s.textContent='Сохранено в таблице, очень длинная надпись';})()"); await pg.wait_for_timeout(250)
                r=await pg.evaluate("(()=>{const f=document.getElementById('fd-fresh'),s=document.getElementById('fd-status');if(!f||!f.classList.contains('in'))return null;return [f.getBoundingClientRect().right,s.getBoundingClientRect().left, f.classList.contains('row')]})()")
                ok(r is None or not r[2] or r[0]<=r[1]+1, f'{W}: «Обновляю…» не налезает на «Сохранено в таблице» ({r})')
            ok(not errs, f'{W}: без ошибок {errs}'); await ctx.close()
            for who,pw in (('Наталья','2222'),('Гриша','3333')):
                ctx,pg,errs=await login(b,who,pw,W)
                ok(await pg.locator('#th-tog').is_visible(), f'{W}: у {who} переключатель есть')
                d0=await pg.evaluate(DARK); await pg.click('#th-tog'); await pg.wait_for_timeout(600)
                ok(await pg.evaluate(DARK)!=d0, f'{W}: у {who} тема переключилась')
                await pg.click('#th-tog'); await pg.wait_for_timeout(600); ok(not errs, f'{W}: {who} без ошибок {errs}'); await ctx.close()
        await b.close()
    print('Итог:', 'всё хорошо' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

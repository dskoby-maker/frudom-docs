"""Тёмная тема: просмотр документа (#pv) и фото (#fd-lb) показываются «верхним слоем» без фильтра страницы — лист
документа белый, а не кремовый; при выключенной теме — как раньше. Запуск: тестовый сервер. PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in ((390,) if os.environ.get('PH') else (1300,390)):
            ctx=await b.new_context(viewport={'width':W,'height':860},is_mobile=W<500,has_touch=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            if not await pg.evaluate("document.documentElement.classList.contains('fd-dark')"): await pg.click('#th-tog'); await pg.wait_for_timeout(700)
            st="(()=>{const e=document.getElementById('pv');return {top:e.matches(':popover-open'),f:getComputedStyle(e).filter}})()"
            await pg.evaluate("(()=>{const pv=document.getElementById('pv'); const s=document.createElement('div'); s.className='sheet'; s.id='tsheet1'; s.style.cssText='width:300px;height:300px;background:#fff'; (pv.querySelector('.pages,.body')||pv).appendChild(s); pv.hidden=false; })()")
            await pg.wait_for_timeout(400); r=await pg.evaluate(st)
            ok(r['top'] and r['f']=='none', f'{W}: в тёмной теме просмотр — верхним слоем без фильтра ({r})')
            bx=await pg.locator('#tsheet1').bounding_box(); img=await pg.screenshot(clip={'x':bx['x']+150,'y':bx['y']+150,'width':2,'height':2})
            from PIL import Image; import io; px=Image.open(io.BytesIO(img)).convert('RGB').getpixel((0,0))
            ok(min(px)>=252, f'{W}: лист документа белый ({px})')
            await pg.evaluate("document.getElementById('pv-close').click()"); await pg.wait_for_timeout(300)
            r=await pg.evaluate(st); ok(not r['top'], f'{W}: закрыли — верхний слой снят')
            await pg.evaluate("document.documentElement.classList.remove('fd-dark'); document.getElementById('pv').hidden=false"); await pg.wait_for_timeout(300)
            r=await pg.evaluate(st); ok(not r['top'], f'{W}: светлая тема — как раньше, без верхнего слоя')
            await pg.evaluate("document.documentElement.classList.add('fd-dark')"); await pg.wait_for_timeout(300)
            r=await pg.evaluate(st); ok(r['top'], f'{W}: включили тёмную при открытом просмотре — верхний слой')
            await pg.evaluate("document.getElementById('pv-close').click()")
            ok(not errs, f'{W}: без ошибок {errs[:2]}'); await ctx.close()
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

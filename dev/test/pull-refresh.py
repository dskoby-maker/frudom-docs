"""Телефон: «потяните вниз — обновить» (кружок, дотянули — обновление, не дотянули/вбок/прокручено — нет).
Плашка «Данные могли устареть» внизу: появляется, «Обновить» подтягивает данные и прячет её, «×» скрывает; «Вышла новая версия сайта» — перезагрузка."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def touch(cdp, typ, x, y): await cdp.send('Input.dispatchTouchEvent', {'type':typ, 'touchPoints':[] if typ=='touchEnd' else [{'x':x,'y':y}]})
async def drag(pg, cdp, x, y0, y1, x1=None, steps=14):
    x1 = x if x1 is None else x1
    await touch(cdp,'touchStart',x,y0)
    for i in range(1,steps+1): await touch(cdp,'touchMove', x+(x1-x)*i/steps, y0+(y1-y0)*i/steps); await pg.wait_for_timeout(16)
    return
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        # таблица заполняется при первом входе Даниила
        c0=await b.new_context(); p0=await c0.new_page(); await p0.goto('http://localhost:8787/page'); await p0.click('#fd-who [data-who="Даниил"]'); await p0.fill('#fd-pass','1111'); await p0.click('#fd-enter'); await p0.wait_for_timeout(4000); await c0.close()
        # ---------- телефон ----------
        W,H=390,844
        ctx=await b.new_context(viewport={'width':W,'height':H}, has_touch=True, is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        loads=[]; pg.on('request', lambda r: loads.append(r.url) if 'action=load' in r.url else None)
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Гриша"]'); await pg.fill('#fd-pass','3333'); await pg.click('#fd-enter'); await pg.wait_for_timeout(3500)
        cdp=await ctx.new_cdp_session(pg)
        await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(200)
        n0=len(loads)
        await drag(pg,cdp,200,300,360)   # короткий — не дотянули
        ok(await pg.locator('#fd-ptr.show').count()==1, 'кружок появился при потягивании')
        ok(await pg.locator('#fd-ptr.go').count()==0, 'короткое потягивание — кружок ещё не «готов»')
        await touch(cdp,'touchEnd',0,0); await pg.wait_for_timeout(700)
        ok(len(loads)==n0, 'не дотянули — обновления нет')
        await drag(pg,cdp,200,250,560)
        ok(await pg.locator('#fd-ptr.go').count()==1, 'дотянули — кружок «готов» (заливка)')
        top=await pg.evaluate("parseFloat(document.querySelector('#fd-ptr').style.top)")
        ok(top>40, f'кружок опустился под шапку ({top})')
        await touch(cdp,'touchEnd',0,0); await pg.wait_for_timeout(150)
        ok(await pg.locator('#fd-ptr.spin').count()==1, 'после отпускания — крутится')
        await pg.wait_for_timeout(2500)
        ok(len(loads)>n0, 'отпустили — данные подтянулись из таблицы')
        ok(await pg.locator('#fd-ptr.show').count()==0, 'кружок спрятался')
        # вбок — не обновляет
        n1=len(loads); await drag(pg,cdp,60,300,360,x1=330); await touch(cdp,'touchEnd',0,0); await pg.wait_for_timeout(800)
        ok(len(loads)==n1 and await pg.locator('#fd-ptr.show').count()==0, 'смахивание вбок — без обновления')
        # страница прокручена — не обновляет
        await pg.evaluate("document.body.style.minHeight='3000px'; scrollTo(0,400)"); await pg.wait_for_timeout(200)
        n2=len(loads); await drag(pg,cdp,200,250,560); await touch(cdp,'touchEnd',0,0); await pg.wait_for_timeout(800)
        ok(len(loads)==n2, 'страница прокручена вниз — потягивание не обновляет')
        await pg.evaluate("scrollTo(0,0)")
        # ---------- плашка «данные могли устареть» ----------
        ok(await pg.locator('#fd-stale.in').count()==0, 'свежие данные — плашки нет')
        await pg.evaluate("__ptr.skew(6*60000)"); await pg.wait_for_timeout(400)
        ok(await pg.locator('#fd-stale.in').count()==1, 'данные старше 5 минут — внизу плашка')
        t=await pg.inner_text('#fd-stale'); ok('устареть' in t and 'обновлено' in t, f'текст плашки: {t!r}')
        bx=await pg.locator('#fd-stale').bounding_box(); ok(bx['x']>=0 and bx['x']+bx['width']<=W+1 and bx['y']+bx['height']<=H, f'плашка целиком на экране {bx}')
        mb=await pg.evaluate("(()=>{const m=document.getElementById('mbar');return m?m.getBoundingClientRect().top:9999})()")
        ok(bx['y']+bx['height']<=mb, 'плашка не налезает на нижнее меню')
        n3=len(loads); await pg.click('#fd-stale .stb'); await pg.wait_for_timeout(2500)
        ok(len(loads)>n3, '«Обновить» подтянуло данные')
        ok(await pg.locator('#fd-stale.in').count()==0, 'после обновления плашка ушла')
        await pg.evaluate("__ptr.skew(6*60000)"); await pg.wait_for_timeout(300)
        await pg.click('#fd-stale .stx'); await pg.wait_for_timeout(400)
        ok(await pg.locator('#fd-stale.in').count()==0, '«×» скрывает плашку')
        await pg.evaluate("__ptr.check()"); ok(await pg.locator('#fd-stale.in').count()==0, 'после «×» не возвращается сразу')
        # новая версия сайта
        await pg.evaluate("window.__keep=1; __ptr.setNew(true)"); await pg.wait_for_timeout(300)
        ok('новая версия' in (await pg.inner_text('#fd-stale')), 'новая версия — своя надпись')
        await pg.click('#fd-stale .stb'); await pg.wait_for_timeout(2500)
        ok(await pg.evaluate("window.__keep")!=1, '«Обновить» при новой версии перезагружает страницу')
        ok(await pg.evaluate("document.documentElement.scrollWidth")<=W, 'без прокрутки вбок')
        ok(not errs, f'ошибок нет {errs[:2]}')
        await ctx.close()
        # ---------- ПК ----------
        ctx=await b.new_context(viewport={'width':1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(3000)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("__ptr.skew(6*60000)"); await pg.wait_for_timeout(400)
        ok(await pg.locator('#fd-stale.in').count()==1, 'ПК: плашка тоже появляется')
        bx=await pg.locator('#fd-stale').bounding_box(); ok(abs(bx['x']+bx['width']/2-650)<3 and 900-(bx['y']+bx['height'])<40, f'ПК: внизу по центру {bx}')
        await pg.evaluate("__ptr.skew(0); document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("__ptr.skew(10*60000)"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#fd-stale.in').count()==0, 'ПК: в «Новом документе» 10 минут — ещё не «устарело» (там сайт сам не обновляет)')
        ok(not errs, f'ПК: ошибок нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё OK' if not fails else f'{len(fails)} ошибок')
asyncio.run(main())

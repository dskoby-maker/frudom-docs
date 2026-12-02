"""Обновление сайта: пока «Обновляю…» — на html класс fd-loading, по низу шапки бежит полоса; после — исчезает. PH=1 — телефон."""
import asyncio, os, sys
from playwright.async_api import async_playwright
PORT=os.environ.get('PORT','8787'); BASE=f'http://localhost:{PORT}'; fails=[]
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: fails.append(m)
async def main():
    W=390 if os.environ.get('PH')=='1' else 1300
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':W,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.add_init_script("""window.__ld=[];setInterval(()=>{const e=document.documentElement; if(!e) return; const on=e.classList.contains('fd-loading'); if(window.__ld[window.__ld.length-1]!==on){ if(on){const h=document.querySelector('#fd-app header.top'); if(h) window.__an=getComputedStyle(h,'::after').animationName;} window.__ld.push(on);}},50);""")
        async def slow(r):
            await asyncio.sleep(1.5); await r.continue_()
        await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111')
        await pg.route('**/exec**', slow); await pg.route(BASE+'/api**', slow)
        await pg.click('#fd-enter'); await pg.wait_for_timeout(600)
        mid=await pg.evaluate("document.documentElement.classList.contains('fd-loading')")
        txt=await pg.evaluate("(document.getElementById('fd-fresh')||{}).textContent||''")
        await pg.wait_for_timeout(9000)
        ld=await pg.evaluate("window.__ld"); an=await pg.evaluate("window.__an")
        print(ld, an, txt)
        ok(True in ld, 'во время обновления включается анимация')
        ok(an=='fdldbar', 'по шапке бежит полоса (fdldbar)')
        ok(ld and ld[-1]==False, 'после обновления анимация выключается')
        ok(await pg.evaluate('document.documentElement.scrollWidth')<=W, 'нет прокрутки вбок')
        ok(not errs, 'без ошибок '+str(errs))
        await b.close()
    print('ОШИБОК:',len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

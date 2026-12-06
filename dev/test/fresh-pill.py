"""Плашка «Обновляю…» (#fd-fresh.mini): на телефоне не показывается (закрывала вкладки разделов), на ПК — видна; полоса под шапкой работает."""
import asyncio, os, sys
from playwright.async_api import async_playwright
PORT=os.environ.get('PORT','8787'); BASE=f'http://localhost:{PORT}'; fails=[]
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: fails.append(m)
async def run(b,W):
    pg=await b.new_page(viewport={'width':W,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter')
    await pg.wait_for_timeout(2500)
    await pg.evaluate("(()=>{let e=document.getElementById('fd-fresh'); if(!e){e=document.createElement('div');e.id='fd-fresh';document.body.appendChild(e);} e.className='mini in'; e.dataset.s='load'; e.textContent='Обновляю…'; document.documentElement.classList.add('fd-loading')})()"); await pg.wait_for_timeout(500)
    vis=await pg.evaluate("(()=>{const e=document.getElementById('fd-fresh'); if(!e) return false; const r=e.getBoundingClientRect(); return getComputedStyle(e).display!='none' && r.width>0})()")
    an=await pg.evaluate("getComputedStyle(document.querySelector('#fd-app header.top'),'::after').animationName")
    ph=W<700
    ok(vis==(not ph), ('телефон: «Обновляю…» не закрывает страницу' if ph else 'ПК: «Обновляю…» видна'))
    ok(an=='fdldbar', 'полоса под шапкой бежит')
    await pg.evaluate("(()=>{const e=document.getElementById('fd-fresh'); e.className='in'; e.dataset.s='warn'; e.textContent='Проверка'})()"); await pg.wait_for_timeout(400)
    v2=await pg.evaluate("getComputedStyle(document.getElementById('fd-fresh')).display!='none'")
    ok(v2, 'сообщение с подробностями видно всегда')
    ok(not errs, 'без ошибок '+str(errs)); await pg.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in (390,1300): print('— ширина',W); await run(b,W)
        await b.close()
    print('ОШИБОК:',len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

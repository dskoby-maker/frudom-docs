"""«Черновики»: плавное раскрытие и сворачивание блока и отдельного черновика. ПК, телефон, «уменьшить движение»."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SHOT=os.environ.get('SHOT')
# размеры по кадрам после нажатия
REC="""(sel)=>new Promise(res=>{const el=document.querySelector(sel[1]),t0=performance.now(),L=[];document.querySelector(sel[0]).click();
 const f=()=>{const r=el.getBoundingClientRect();L.push([Math.round(r.width),Math.round(r.height)]);performance.now()-t0<900?requestAnimationFrame(f):res(L)};f()})"""
def smooth(L,i,up):
    v=[x[i] for x in L]; d=[b-a for a,b in zip(v,v[1:])]
    return len(set(v))>=5 and all((x>=-1 if up else x<=1) for x in d)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W,rm in ((1300,0),(390,0),(1300,1)):
            cx=await b.new_context(viewport={'width':W,'height':850}, reduced_motion='reduce' if rm else 'no-preference'); pg=await cx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            n=f'{W}'+(' без движения' if rm else '')
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()")
            for q in ('5','6','7'):
                await pg.evaluate("(q)=>{const D=__fd.D(),d=D.draft,c=D.customers.find(x=>x.inn),p=D.products[0]; d.customerId=c.id; d.lines=[{productId:p.id,qty:q,price:'100',qOk:q,pOk:'100'}]; document.body.dispatchEvent(new Event('input',{bubbles:true}))}",q)
                await pg.wait_for_timeout(1500)
                if q!='7': await pg.evaluate("document.querySelector('#d-drsave').click()"); await pg.wait_for_timeout(2200)
            await pg.evaluate("window.scrollTo(0,0)"); await pg.wait_for_timeout(1800)
            H,B='#tab-doc .drhead','#tab-doc .drcard'
            L=await pg.evaluate(REC,[H,B])
            if rm: ok(len(set(map(tuple,L)))<=2, f'{n}: сразу, без анимации')
            else: ok(smooth(L,1,True) and (W<500 or smooth(L,0,True)), f'{n}: раскрывается плавно {L[0]}→{L[-1]}, кадров {len(L)}')
            cnt=await pg.locator('#tab-doc .drrow').count(); ok(cnt>=2, f'{n}: черновиков {cnt}')
            ok(await pg.evaluate("!document.querySelector('.dranim') && !document.querySelector('#tab-doc .drbody').style.width"), f'{n}: после анимации чисто')
            if not rm:
                R=await pg.evaluate(REC,['#tab-doc .drrow [data-drtog]','#tab-doc .drrow']); ok(smooth(R,1,True), f'{n}: черновик раскрылся плавно {R[0]}→{R[-1]}')
                R=await pg.evaluate(REC,['#tab-doc .drrow [data-drtog]','#tab-doc .drrow']); ok(smooth(R,1,False), f'{n}: черновик свернулся плавно')
            ok(await pg.evaluate("document.documentElement.scrollWidth")==W, f'{n}: без прокрутки вбок')
            L=await pg.evaluate(REC,[H,B]); ok(L[-1][1]<=44, f'{n}: свернулся до {L[-1]}')
            if not rm:
                ok(smooth(L,1,False), f'{n}: сворачивается плавно')
                await pg.click(H); await pg.wait_for_timeout(120); h1=(await pg.locator(B).bounding_box())['height']
                L=await pg.evaluate(REC,[H,B]); ok(abs(L[0][1]-h1)<80 and L[-1][1]<=44, f'{n}: разворот посреди движения {h1:.0f}: {L[0]}→{L[-1]}')
                if SHOT:
                    for t,ms in (('open',90),('close',70)):
                        await pg.evaluate("(a)=>{document.querySelector(a[0]).click(); document.getAnimations().forEach(x=>{ if(x.effect&&x.effect.target&&x.effect.target.closest('.drcard')){x.pause(); x.currentTime=a[1]} })}",[H,ms])
                        await pg.screenshot(path=f'{SHOT}/{W}-{t}.png', clip={'x':0,'y':0,'width':W,'height':600})
                        await pg.evaluate("document.getAnimations().forEach(x=>{ if(x.playState==='paused') x.play() })"); await pg.wait_for_timeout(800)
                await pg.focus(H); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
                ok(await pg.evaluate("document.activeElement.className==='drhead'"), f'{n}: с клавиатуры, фокус на месте')
            ok(not errs, f'{n}: ошибок нет {errs}'); await cx.close()
        await b.close()
    print('ИТОГ:', 'всё хорошо' if not fails else fails); raise SystemExit(bool(fails))
asyncio.run(main())

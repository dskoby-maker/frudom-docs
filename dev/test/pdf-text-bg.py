"""frudom.ru/pdf: сдвинутая строка не оставляет белой полосы — ни на листе, ни в «Скане», ни в файле; отмена возвращает строку.
LIB — как в pdf-images.py. PH=1 — телефон."""
import asyncio, os, io, http.server, threading, subprocess
import numpy as np
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from playwright.async_api import async_playwright
LIB=os.environ.get('LIB','/tmp/pdft'); OUT=os.environ.get('SHOTS','/tmp/pdft/out'); os.makedirs(OUT,exist_ok=True)
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'); PH=os.environ.get('PH')=='1'; fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
pdfmetrics.registerFont(TTFont('A',ROOT+'/pdf/fonts/arimo-r.ttf')); src=OUT+'/bg.pdf'
g=np.zeros((400,600,3),np.uint8); g[...,0]=np.linspace(205,235,600); g[...,1]=np.linspace(225,205,400)[:,None]; g[...,2]=190
c=canvas.Canvas(src,pagesize=(595,842)); c.drawImage(ImageReader(Image.fromarray(g)),50,500,400,266)
c.setFont('A',14); c.drawString(80,640,'1. Numero de serie grabado'); c.drawString(80,300,'Plain line on white paper'); c.setFont('A',28); c.drawString(80,220,'Test HILL'); c.setFont('A',14); c.line(76,150,76,190); c.line(145,150,145,190); c.drawString(78,165,'HILL cell'); c.save()
async def main():
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.html':'text/html; charset=utf-8'}
        def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
        def log_message(s,*a): pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); threading.Thread(target=srv.serve_forever,daemon=True).start()
    def f(r):
        u=r.request.url
        if not any(k in u for k in ('pdf.js/','pdf-lib')): return r.abort()
        return r.fulfill(path=LIB+('/node_modules/pdfjs-dist/build/'+u.split('/')[-1] if 'pdf.js/' in u else '/fontkit.mjs' if 'fontkit' in u else '/pdf-lib.mjs'),content_type='text/javascript',headers={'access-control-allow-origin':'*'})
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        for scan in (0,1):
            t='Скан' if scan else 'обычный'; ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1500,'height':1300},accept_downloads=True,has_touch=PH)
            await ctx.route('https://cdn**/**',f); await ctx.route('https://dskoby-maker.github.io/**',lambda r:r.fulfill(path=ROOT+'/'+r.request.url.split('/frudom-docs/')[1],headers={'access-control-allow-origin':'*'}))
            pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)) if 'XLSX' not in str(e) else None); pg.on('console',lambda m:errs.append(m.text) if 'Правка текста' in m.text else None)
            await pg.goto(f'http://127.0.0.1:{srv.server_port}/pdf/tilda_editor.html'); await pg.set_checked('#scanMode',bool(scan)); await pg.set_input_files('#pdfInput',src); await pg.wait_for_function('__pdfText.lines().length==4',timeout=20000); await pg.wait_for_timeout(1800)
            async def shot(n):
                # только сам лист: без рамок строк, которые подсвечиваются в режиме правки
                await pg.mouse.move(2,2); await pg.wait_for_timeout(2200); p=f'{OUT}/bg-{scan}-{n}.png'; await pg.locator('#page').screenshot(path=p); im=Image.open(p).convert('RGB').resize((595,842)); return np.asarray(im).astype(int)
            async def move(i,dy):
                l=await pg.evaluate("i=>__pdfText.lines().findIndex(x=>x.text.startsWith(i))",i); n=pg.locator(f'.tline[data-line="{l}"]'); await n.scroll_into_view_if_needed(); await n.click(); await pg.wait_for_timeout(500)
                r=await pg.locator('[data-tb=move]').bounding_box(); x,y=r['x']+r['width']/2,r['y']+r['height']/2; k=await pg.evaluate("document.getElementById('page').offsetWidth/595")
                await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x,y+dy*k,steps=6); await pg.mouse.up(); await pg.keyboard.press('Enter')
            a0=await shot('a'); await move('1. Num',-50); a=await shot('b')
            cv=await pg.evaluate("(async()=>{const o=[];for(const t of ['Test HILL','HILL cell']){const l=__pdfText.lines().findIndex(x=>x.text===t),n=document.querySelector('.tline[data-line=\"'+l+'\"]'),r=n.getBoundingClientRect();n.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,button:0,clientX:r.left+3,clientY:r.top+3}));await new Promise(q=>setTimeout(q,900));o.push(__pdfText.cur().ed.cover);__pdfText.commit(true);await new Promise(q=>setTimeout(q,300))}return o})()")
            ok(cv[0][0]<81 and cv[0][2]>198,f'{t}: крайние буквы закрываются целиком {cv[0]}'); ok(76.4<cv[1][0]<79.5 and cv[1][2]<144.6,f'{t}: линии таблицы не задеты {cv[1]}')
            def strip(a): # место старой строки против соседней полосы фото
                z=a[842-652:842-638,84:240]; n=a[842-632:842-618,84:240]; return np.abs(z.mean(axis=(0,1))-n.mean(axis=(0,1))).max(), z.reshape(-1,3).std(axis=0).max(), n.reshape(-1,3).std(axis=0).max()
            m,s1,s2=strip(a); ok(m<14 and abs(s1-s2)<8,f'{t}: под сдвинутой строкой видно фото ({m:.1f}; {s1:.1f}/{s2:.1f})')
            new=a[842-702:842-688,84:240]; ok(new.min()<70,f'{t}: строка на новом месте')
            async with pg.expect_download() as d: await pg.click('#download')
            p=f'{OUT}/bg-out{scan}.pdf'; await (await d.value).save_as(p); subprocess.run(['pdftoppm','-r','72','-png','-singlefile',p,p[:-4]],check=True); q=np.asarray(Image.open(p[:-4]+'.png').convert('RGB').resize((595,842))).astype(int)
            m,s1,s2=strip(q); ok(m<14 and abs(s1-s2)<8,f'{t}: в файле полосы нет ({m:.1f})'); ok(q[842-702:842-688,84:240].min()<90,f'{t}: в файле строка на новом месте')
            await pg.locator('.tedit').first.click(); await pg.wait_for_timeout(1500); ok(await pg.locator('.tedit.on').count()==1,f'{t}: сдвинутую строку снова можно открыть'); await pg.keyboard.press('Escape')
            await pg.keyboard.press('Control+z'); z=await shot('c'); ok((np.abs(z-a0).max(axis=2)>60).mean()<.002,f'{t}: отмена вернула лист как был ({(np.abs(z-a0).max(axis=2)>60).mean()*100:.2f}%)')
            ok(not errs,f'{t}: ошибок нет {errs[:2]}'); await ctx.close()
        await b.close()
    print('ИТОГ:','всё ок' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

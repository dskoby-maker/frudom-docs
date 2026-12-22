"""frudom.ru/pdf: картинки внутри загруженного PDF — взять, сдвинуть, повернуть, скопировать, вставить, удалить, отменить.
LIB — папка с pdf-lib.mjs, fontkit.mjs (сборки esbuild) и node_modules/pdfjs-dist@4.10.38. Нужны reportlab, Pillow, numpy, pdftoppm, qpdf."""
import asyncio, os, io, http.server, threading, subprocess
import numpy as np
from PIL import Image, ImageDraw
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from playwright.async_api import async_playwright
LIB=os.environ.get('LIB','/tmp/pdft'); OUT=os.environ.get('SHOTS','/tmp/pdft/out'); os.makedirs(OUT,exist_ok=True)
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def pic(w,h,c,alpha=False,fmt='PNG'):
    im=Image.new('RGBA' if alpha else 'RGB',(w,h),(0,0,0,0) if alpha else c); d=ImageDraw.Draw(im)
    if alpha: d.ellipse((4,4,w-4,h-4),outline=(30,60,200,255),width=12); d.text((w//2,h//2),'M',fill=(30,60,200,255))
    else: d.rectangle((0,0,w//3,h//3),fill=(255,255,0)); d.line((0,h,w,0),fill=(0,0,0),width=6)
    b=io.BytesIO(); im.save(b,fmt,**({'quality':95} if fmt=='JPEG' else {})); b.seek(0); return ImageReader(b)
def make(path):
    c=canvas.Canvas(path,pagesize=(595,842)); jpg=pic(600,400,(200,60,40),fmt='JPEG'); png=pic(400,300,(40,160,80)); st=pic(300,300,None,True)
    c.setFont('Helvetica',14); c.drawString(60,790,'Act No 15 of 22.12.2026'); c.drawString(60,300,'Signature line under the stamp ______')
    c.drawImage(jpg,60,600,180,120)                                                   # 0 обычная JPEG
    c.saveState(); c.translate(420,660); c.rotate(20); c.drawImage(png,-60,-45,120,90); c.restoreState()  # 1 повёрнута
    c.saveState(); p=c.beginPath(); p.rect(100,450,60,50); c.clipPath(p,stroke=0); c.drawImage(png,60,430,160,120); c.restoreState()  # 2 обрезана
    c.saveState(); p=c.beginPath(); p.circle(300,490,40); c.clipPath(p,stroke=0); c.drawImage(jpg,240,440,120,100); c.restoreState()  # 3 в круге
    c.saveState(); c.translate(400,440); c.scale(1,-1); c.drawImage(png,0,-90,120,90); c.restoreState()   # 4 зеркальная
    c.beginForm('fm'); c.drawImage(jpg,0,0,90,60); c.rect(0,0,95,65); c.endForm()
    c.saveState(); c.translate(400,320); c.doForm('fm'); c.restoreState()              # 5 внутри вложенного блока
    c.drawImage(st,120,250,90,90,mask='auto')                                          # 6 печать поверх текста
    c.drawImage(png,60,100,200,80); c.setFillColorRGB(1,1,1); c.drawString(100,130,'Text over picture')  # 7 под текстом
    c.showPage()
    c.setPageRotation(90); c.setFont('Helvetica',14); c.drawString(60,560,'Page two'); c.drawImage(jpg,100,400,180,120); c.saveState(); c.translate(300,200); c.doForm('fm'); c.restoreState(); c.showPage()
    c.drawImage(pic(1000,1400,(230,230,230),fmt='JPEG'),0,0,595,842); c.showPage(); c.save()
def render(path,n=1):
    subprocess.run(['pdftoppm','-r','72','-f',str(n),'-l',str(n),'-png','-singlefile',path,path[:-4]+f'-{n}'],check=True); return np.asarray(Image.open(path[:-4]+f'-{n}.png').convert('RGB')).astype(int)
def diff(a,b): return a.shape==b.shape and float((np.abs(a-b).max(axis=2)>60).mean())*100
async def main():
    src=OUT+'/src.pdf'; make(src); before=[render(src,1),render(src,2)]
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.html':'text/html; charset=utf-8'}
        def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
        def log_message(s,*a): pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); threading.Thread(target=srv.serve_forever,daemon=True).start(); url=f'http://127.0.0.1:{srv.server_port}/pdf/tilda_editor.html'
    def f(r):
        u=r.request.url
        if not any(k in u for k in ('pdf.js/','pdf-lib')): return r.abort()
        p=LIB+('/node_modules/pdfjs-dist/build/'+u.split('/')[-1] if 'pdf.js/' in u else '/fontkit.mjs' if 'fontkit' in u else '/pdf-lib.mjs')
        return r.fulfill(path=p,content_type='text/javascript',headers={'access-control-allow-origin':'*'})
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        for ph in (0,1):
            W,HH=(390,844) if ph else (1500,1300); tag='телефон' if ph else 'ПК'
            ctx=await b.new_context(viewport={'width':W,'height':HH},accept_downloads=True,has_touch=bool(ph)); await ctx.route('https://cdn**/**',f); await ctx.route('https://dskoby-maker.github.io/**',lambda r:r.fulfill(path=ROOT+'/'+r.request.url.split('/frudom-docs/')[1],headers={'access-control-allow-origin':'*'}))
            async def fresh():
                pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)) if 'XLSX' not in str(e) else None); pg.on('console',lambda m:pg.errs.append(m.text) if m.type in('error','warning') and 'разобраны' in m.text else None)
                await pg.goto(url); await pg.uncheck('#scanMode'); await pg.set_input_files('#pdfInput',src); await pg.wait_for_function('window.__pdfImages?.list().length>5',timeout=20000); await pg.wait_for_timeout(400); return pg
            async def center(pg,i):
                await pg.evaluate("i=>{const p=__pdfImages.list()[i].pl,r=document.getElementById('page').getBoundingClientRect();scrollBy(0,r.top+p.cy*r.width/595-400)}",i); await pg.wait_for_timeout(80)
                return await pg.evaluate("i=>{const p=__pdfImages.list()[i].pl,q=document.getElementById('page').getBoundingClientRect(),v=document.getElementById('canvas'),k=q.width/(p.pw||595);return [q.left+p.cx*k,q.top+p.cy*k,k]}",i)
            idle="()=>!__pdfImages.busy()"
            async def save(pg,name,btn='#download'):
                async with pg.expect_download() as d: await pg.click(btn)
                p=f'{OUT}/{name}.pdf'; await (await d.value).save_as(p); subprocess.run(['qpdf','--check',p],check=True,capture_output=True); return p
            pg=await fresh(); L=await pg.evaluate("__pdfImages.list().map(i=>[i.full,i.over,i.clips.length,Math.round(i.pl.angle),i.pl.flip])"); print('    ',L)
            ok(len(L)==8 and [x[1] for x in L]==[False]*7+[True],f'{tag}: найдено 8 картинок, «под текстом» только последняя')
            # взяли каждую, ничего не двигая, — вид в файле прежний
            for i in range(int(os.environ.get('KEEP','7')) if not ph else 1):
                p1=await fresh(); x,y,k=await center(p1,i); await p1.mouse.click(x,y); await p1.wait_for_function(idle); await p1.wait_for_timeout(500)
                n=await p1.evaluate("__pdfImages.list().length"); vis=await p1.is_visible('#imBar'); path=await save(p1,f'keep{i}-{ph}'); d=diff(before[0],render(path)); ok(n==7 and vis and d is not False and d<.25,f'{tag}: картинка {i}: взята, вид тот же (отличие {d:.2f}%), панель видна')
                ok(not p1.errs,f'   ошибки: {p1.errs[:2]}'); await p1.close()
            # тянем одним движением
            x,y,k=await center(pg,0); await pg.mouse.move(x,y); 
            if not ph: ok(await pg.is_visible('#imHover'),'ПК: при наведении рамка')
            await pg.mouse.down(); await pg.mouse.move(x+20*k,y+10*k,steps=3); await pg.wait_for_timeout(60); await pg.mouse.move(x+60*k,y+30*k,steps=6); await pg.wait_for_function(idle); await pg.mouse.up(); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f'{OUT}/drag-{ph}.png')
            a=render(await save(pg,f'drag-{ph}')); ok(abs(a[842-600-60+30+25,60+90+60+40]-before[0][842-600-60+25,60+90+40]).max()<30 and a[842-715,65].min()>240,f'{tag}: сдвинута одним движением, на старом месте пусто')
            if ph: ok(await pg.evaluate('document.documentElement.scrollWidth')<=W,'телефон: нет прокрутки вбок'); await pg.close(); await ctx.close(); continue
            ok(await pg.is_hidden('#downloadPlain'),'«Без изображений» не показана: своих изображений нет')
            h=await pg.evaluate("__pdfHist.n()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(900); print('     история',h)
            while (await pg.evaluate("__pdfImages.list().length"))<8:
                await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(900)
                if (await pg.evaluate("__pdfHist.n()"))[0]==0: break
            await pg.wait_for_timeout(400); ok(await pg.evaluate("__pdfImages.list().length")==8,'отмена вернула картинку в документ'); d=diff(before[0],render(await save(pg,'undo'))); ok(d<.05,f'после отмены файл прежний ({d:.2f}%)')
            await pg.keyboard.press('Control+Shift+z'); await pg.wait_for_timeout(900); ok(await pg.evaluate("__pdfImages.list().length")==7,'возврат снова взял картинку'); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(900)
            # поворот ручкой, копия на другой лист, удаление
            x,y,k=await center(pg,0); await pg.mouse.click(x,y); await pg.wait_for_function(idle); await pg.wait_for_timeout(500)
            r=await (await pg.query_selector('.im-rot')).bounding_box(); await pg.mouse.move(r['x']+7,r['y']+7); await pg.mouse.down(); await pg.mouse.move(x+200,y+2,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(200)
            ok(await pg.input_value('#imageAngle')=='90','ручка повернула ровно на 90°'); await pg.screenshot(path=f'{OUT}/rot.png')
            await pg.click('#imBar [data-im=copy]'); await pg.click('#next'); await pg.wait_for_timeout(900); await pg.keyboard.press('Control+v') ; await pg.wait_for_timeout(300)
            await pg.wait_for_timeout(300); print('    ',await pg.inner_text('#status')); ok(await pg.is_visible('#stamp') and 'лист 2' in await pg.inner_text('#status'),'вставлена на лист 2')
            await pg.keyboard.press('Delete'); await pg.wait_for_timeout(300); d=diff(before[1],render(await save(pg,'del'),2)); ok(d<.3,f'лист 2 после удаления копии прежний ({d:.2f}%)')
            # повёрнутый лист и картинка вложенного блока: на листе 1 она остаётся
            box=await pg.evaluate("(()=>{const l=__pdfImages.list(),r=document.getElementById('page').getBoundingClientRect(),k=r.width/595;return l.map(i=>[r.left+i.pl.cx*k,r.top+i.pl.cy*k])})()")
            await pg.screenshot(path=f'{OUT}/p2.png'); print('    ',box); await pg.mouse.click(*box[1]); await pg.wait_for_function(idle); await pg.wait_for_timeout(600); f2=await save(pg,'p2'); d=diff(before[1],render(f2,2)); ok(d<.3,f'повёрнутый лист: взята, вид тот же ({d:.2f}%)')
            await pg.keyboard.press('Delete'); await pg.wait_for_timeout(500); f3=await save(pg,'p2del'); a=render(f3,1); ok(np.abs(a[842-350,420]-before[0][842-350,420]).max()<30,'та же картинка на листе 1 не тронута'); ok(diff(before[1],render(f3,2))>.5,'на листе 2 удалена')
            ok(not pg.errs,f'ошибки JS: {pg.errs[:3]}'); await pg.close()
            pg=await fresh(); await pg.check('#scanMode'); await pg.wait_for_timeout(900); x,y,k=await center(pg,1); await pg.mouse.move(x,y); await pg.mouse.down(); await pg.mouse.move(x-50*k,y+30*k,steps=8); await pg.wait_for_function(idle); await pg.mouse.up(); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/scan.png')
            p=await save(pg,'scan'); a=render(p); ok(a[842-660+30,420-50+25].min()<120,'«Как скан»: сдвинутая картинка в скане'); ok(not pg.errs,f'ошибки: {pg.errs[:2]}'); await pg.uncheck('#scanMode'); await pg.close()
            pg=await fresh(); r=await (await pg.query_selector('.tline')).bounding_box(); await pg.mouse.click(r['x']+5,r['y']+5); await pg.wait_for_timeout(500); await pg.keyboard.press('Control+a'); await pg.keyboard.type('Changed 777'); await pg.keyboard.press('Enter'); x,y,k=await center(pg,1); await pg.mouse.click(x,y); await pg.wait_for_function(idle); await pg.wait_for_timeout(500); p=await save(pg,'text'); t=subprocess.run(['pdftotext',p,'-'],capture_output=True,text=True).stdout; ok('777' in t and render(p)[842-800:842-788,150:215].min()>200 and render(p)[842-800:842-788,62:120].min()<120,'правка текста вместе с картинкой'); await pg.close()
            # под текстом — только двойным нажатием; текст на печати — печать удаляется, текст остаётся; скан целиком не берётся
            pg=await fresh(); x,y,k=await center(pg,7); await pg.mouse.click(x+60*k,y+30*k); await pg.wait_for_timeout(300); ok(await pg.evaluate("__pdfImages.list().length")==8,'под текстом: одно нажатие не берёт'); await pg.wait_for_timeout(700); await pg.mouse.dblclick(x+60*k,y+30*k); await pg.wait_for_timeout(1200); ok(await pg.evaluate("__pdfImages.list().length")==7,'двойное — берёт')
            await pg.evaluate("window.__own=1"); await pg.set_input_files('#imgInput',{'name':'sign.png','mimeType':'image/png','buffer':open(OUT+'/src-1.png','rb').read()}); await pg.wait_for_timeout(500); ok(await pg.is_visible('#downloadPlain'),'своё изображение — «Без изображений» есть')
            a=render(await save(pg,'plain','#downloadPlain')); ok(np.abs(a[842-110,240]-before[0][842-110,240]).max()<30 ,'«Без изображений» оставляет картинки документа')
            await pg.click('#next'); await pg.wait_for_timeout(500); await pg.click('#next'); await pg.wait_for_timeout(700); ok(await pg.evaluate("__pdfImages.list().every(i=>i.full)"),'лист-скан целиком не берётся')
            ok(not pg.errs,f'ошибки JS: {pg.errs[:3]}'); await pg.close(); await ctx.close()
        await b.close()
    print('ИТОГ:','всё ок' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

"""Переходы между окнами без мерцания (24.12.2026): прокручиваем анимацию по кадрам и по снимкам проверяем, что стекло окна, тень и
затемнение страницы не «проседают» ни на одном кадре, содержимое не пропадает; потом — что окно осталось одно, «Назад», Esc и быстрые нажатия.
Запуск: тестовый сервер на :8787 (чистый), PH=1 — телефон, SHOTS=папка — полоса кадров, MEAS=1 — только цифры."""
import io
from PIL import Image, ImageStat
import asyncio, os, re, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE='http://localhost:8787'; SHOT=os.environ.get('SHOTS','/tmp')
HTML=re.sub(r'\}\)\(\);\s*</script>', 'window.T={ev:s=>eval(s)};})();</script>', urllib.request.urlopen(BASE+'/page').read().decode(), count=1)
def srv(js):
    r=urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=js.encode(), method='POST')).read().decode()
    try:
        x=json.loads(r); return x if isinstance(x,str) else r
    except Exception: return r
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
N=lambda s: re.sub(r'[   ]',' ',s or '')
def money(s): return float(N(s).replace(' ','').replace('₽','').replace('−','-').replace('+','').replace(',','.'))
async def run(b, vw, tag):
    ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/page', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML))
    await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    ev=lambda s: pg.evaluate("s=>T.ev(s)", s)
    ym=await ev("(()=>{const D=__fd.D(), c=D.customers[0]; window.__cid=c.id; D.products.push({id:'pd-a', name:'Яблоки', code:'', unit:'кг', country:'', price:'100'}); D.prices[c.id]=D.prices[c.id]||{}; D.prices[c.id]['pd-a']='100'; return todayISO().slice(0,7);})()")
    td=await ev("todayISO()"); d1=ym+'-01'
    docs=[('pda',d1,'10'),('pdb',d1,'20'),('pdc',td,'5'),('pdd',d1,'3')]
    for i,(id_,day,q) in enumerate(docs):
        await ev(f"Object.assign(__fd.D().draft,{{id:'{id_}', customerId:window.__cid, number:'', date:'{day}', lines:[{{productId:'pd-a',qty:'{q}',price:'100',qOk:'{q}'}}]}})")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1200)
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(2000)
    await ev("""(()=>{ const D=__fd.D(), J=id=>D.journal.find(x=>x.id===id); const src=(id,s)=>{ const j=J(id), dc=dcUpsert(j), L=dcLines(dc); L._src=[{n:'Саид',s:String(s)}]; dc.lines=JSON.stringify(L); dirty('doccosts', dc.id); };
      src('pda',600); src('pdb',1500); src('pdd',400); __fd.setPay(J('pda'), __fd.payOf(J('pda')).tot, todayISO(), true);
      const pm=pvShift(todayISO().slice(0,7),-1)+'-10', P=pfArr('pother');
      P.push({id:'po1', date:todayISO(), kind:PO_EXP, sum:'300', note:'Бензин', cat:'c-fuel', catName:'Бензин и машина', by:'Даниил'}, {id:'po2', date:todayISO(), kind:PO_INC, sum:'200', note:'Возврат', cat:'c-inc', by:'Даниил'},
        {id:'po3', date:todayISO(), kind:PO_PER, sum:'150', note:'Кафе', by:'Даниил'}, {id:'po4', date:pm, kind:PO_EXP, sum:'1000', note:'Бензин', cat:'c-fuel', by:'Даниил'});
      ['po1','po2','po3','po4'].forEach(i=>dirty('pother', i));
      pfArr('debts').push({id:'db1', date:todayISO(), side:DB_OUT, name:'Таня', sum:'700', paid:'0', due:pvdAdd(todayISO(),5), note:'', closed:'', pays:'[]', by:'Даниил'}); dirty('debts','db1');
      saveLocal(); const p=PV(); p.cr=null; p.m=todayISO().slice(0,7); p.fv='cal'; p.fday=''; p.fk=''; p.fcat=''; p.lt='feed'; })()""")
    await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(700);
    lum=lambda im,b: ImageStat.Stat(im.crop(tuple(int(x) for x in b)).convert('L')).mean[0]
    async def step(js, name):
        """js — нажатие; кадры 0…560 мс; возвращает просадки стекла, тени, затемнения и «чернил» содержимого"""
        await pg.mouse.move(2,2); await pg.wait_for_timeout(700)
        rect="(()=>{const r=document.getElementById('fd-dcard')||document.getElementById('sk-dlg'), q=r.getBoundingClientRect(); return [q.left,q.top,q.right,q.bottom]})()"
        A=await pg.evaluate(rect); im0=Image.open(io.BytesIO(await pg.screenshot()))
        await pg.evaluate("js=>{ window.__hold=1; if(!window.__st){ window.__st=window.setTimeout; window.setTimeout=(f,t,...a)=>window.__hold&&t>1100&&t<1500?0:window.__st(f,t,...a); } const f=()=>{ if(!window.__hold) return; document.getAnimations().filter(a=>a.effect.target.closest('dialog,.dcshell')).forEach(a=>{ if(!a.__p){ a.__p=1; a.pause(); a.currentTime=0; } }); }; eval(js); return Promise.resolve().then(f); }", js)
        fr=[]; SH=[A]
        for t in range(0,561,28):
            n=await pg.evaluate("t=>{ let n=0; document.getAnimations().filter(a=>a.effect.target.closest('dialog,.dcshell')).forEach(a=>{ if(!a.__p){ a.__p=1; a.pause(); } const e=a.effect.getComputedTiming().endTime; if(isFinite(e)){ a.currentTime=Math.min(t,e-0.01); n++; } }); return new Promise(r=>requestAnimationFrame(()=>r(n))); }", t)
            fr.append(Image.open(io.BytesIO(await pg.screenshot()))); SH.append(await pg.evaluate("(()=>{const q=(document.querySelector('.dcshell')||document.getElementById('fd-dcard')||document.getElementById('sk-dlg')).getBoundingClientRect(); return [q.left,q.top,q.right,q.bottom]})()"))
        await pg.evaluate("window.__hold=0; document.getAnimations().filter(a=>a.effect.target.closest('dialog,.dcshell')).forEach(a=>{ a.__p=0; try{ if(isFinite(a.effect.getComputedTiming().endTime)) a.finish(); }catch(e){} })"); await pg.wait_for_timeout(400)
        B=await pg.evaluate(rect); im1=Image.open(io.BytesIO(await pg.screenshot())); L=[im0]+fr+[im1]
        o=[max(A[0],B[0]),max(A[1],B[1]),min(A[2],B[2]),min(A[3],B[3])]
        SH.append(B); glass=[lum(i,(r[0]+3,o[1]+40,r[0]+9,o[3]-40)) for i,r in zip(L,SH)]; page=[lum(i,(0,0,vw[0],8)) for i in L]
        edge=[lum(i,(min(A[0],B[0])-10,o[1]+40,min(A[0],B[0])-3,o[3]-30)) for i in L] if min(A[0],B[0])>14 else [0]
        ink=[255-min(255,lum(i,(o[0]+20,o[1]+60,o[2]-20,o[3]-20))) for i in L]
        dev=lambda S: round(max(max(max(S[0],S[-1])*0+min(S[0],S[-1])-v, v-max(S[0],S[-1]), 0) for v in S),2)
        jump=round(max(abs(a-b) for a,b in zip(glass,glass[1:])),2); base=min(ink[0],ink[-1]); low=round(min(ink)/base,2) if base else 1
        os.environ.get('MEAS') and print([round(x,1) for x in glass]); print(f'    {tag} {name}: стекло {dev(glass)} (скачок {jump}), тень {dev(edge)}, страница {dev(page)}, содержимое min {low}')
        if os.environ.get('SHOTS'):
            K=L[::3]+[L[-1]]; w=vw[0]//(2 if vw[0]>600 else 1); h=vw[1]//(2 if vw[0]>600 else 1); S=Image.new('RGB',(w*4,h*((len(K)+3)//4)))
            for i,x in enumerate(K): S.paste(x.convert('RGB').resize((w,h)),((i%4)*w,(i//4)*h))
            S.save(f"{os.environ['SHOTS']}/smooth-{tag}-{name}.png")
        ok(dev(glass)<4 and jump<4, f'{tag} {name}: стекло окна не мигает'); ok(dev(page)<2.5, f'{tag} {name}: затемнение страницы ровное'); ok(dev(edge)<14, f'{tag} {name}: тень не пропадает'); ok(low>0.4, f'{tag} {name}: содержимое не исчезает')
        one=await pg.evaluate("[document.querySelectorAll('#fd-app dialog.dcard').length, document.querySelectorAll('.dcshell').length, document.querySelectorAll('dialog.morph').length]"); ok(one==[1,0,0], f'{tag} {name}: после перехода окно одно {one}')
    h3=lambda: pg.text_content('#fd-app dialog.dcard h3')
    await ev("pvdKpiCard('expect')"); await pg.wait_for_timeout(800)
    await step("document.querySelector('#fd-dcard .pvdnow').click()", 'kpi-kpi'); ok('Фактическая' in await h3(), f'{tag}: открылась «Фактическая»')
    await step("document.querySelector('#fd-dcard [data-pvdgo^=\"doc:\"]').click()", 'kpi-spisok'); ok('Прибыль с накладных' in await h3(), f'{tag}: открылся список накладных')
    await step("document.querySelector('#fd-dcard [data-pvwdoc]').click()", 'spisok-nakl'); ok('Документ' in await pg.text_content('#fd-dcard .dc-kicker'), f'{tag}: открылась накладная')
    await step("document.querySelector('#fd-dcard [data-zkc=\"toggle\"]').click()", 'nakl-zakupka')
    await step("document.querySelector('#fd-dcard [data-navback]').click()", 'nazad-1'); await step("document.querySelector('#fd-dcard [data-navback]').click()", 'nazad-2'); ok('Прибыль с накладных' in await h3(), f'{tag}: «Назад» — к списку')
    # быстрые нажатия: не дожидаясь конца перехода
    await pg.evaluate("document.querySelector('#fd-dcard [data-pvwdoc]').click()"); await pg.wait_for_timeout(120); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1500)
    n=await pg.evaluate("[document.querySelectorAll('#fd-app dialog.dcard').length, document.querySelectorAll('.dcshell').length]"); ok(n==[1,0] and 'Фактическая' in await h3(), f'{tag}: быстро «внутрь — назад — назад» — одно окно, нужное {n}')
    await pg.evaluate("document.querySelector('#fd-dcard .pvdr[data-pvdgo]').click()"); await pg.wait_for_timeout(100); await pg.evaluate("document.querySelector('#fd-dcard .dc-x').click()"); await pg.wait_for_timeout(1200)
    n=await pg.evaluate("[document.querySelectorAll('#fd-app dialog.dcard').length, document.querySelectorAll('.dcshell').length]"); ok(n==[0,0], f'{tag}: закрыли посреди перехода — всё закрылось {n}')
    # прокрутка списка сохраняется после «Назад»
    await ev("pvFlowCard('doc',{c:''})"); await pg.wait_for_timeout(700); await pg.evaluate("(()=>{const x=document.createElement('style'); x.textContent='#pvfw{padding-bottom:900px}'; document.head.appendChild(x); document.getElementById('fd-dcard').scrollTop=150})()"); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('#fd-dcard [data-pvwdoc]').click()"); await pg.wait_for_timeout(900); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(900)
    sc=await pg.evaluate("document.getElementById('fd-dcard').scrollTop"); ok(abs(sc-150)<=4, f'{tag}: после «Назад» прокрутка та же ({sc})'); await pg.evaluate("document.querySelector('#fd-dcard .dc-x').click()")
    # окна склада
    await pg.wait_for_timeout(500); await ev("skModal(()=>skHead('Склад','Первое','')+'<p>текст</p>'.repeat(6))"); await pg.wait_for_timeout(700); await step("T.ev(\"skModal(()=>skHead('Склад','Второе','')+'<p>текст</p>'.repeat(14))\")", 'sklad'); ok('Второе' in await h3(), f'{tag}: окно склада сменилось')
    await ev("skClose()"); await pg.wait_for_timeout(600); ok(await pg.locator('#fd-app dialog.dcard').count()==0, f'{tag}: окно склада закрылось')
    ok(not errs, f'{tag}: ошибок страницы нет {errs[:2]}'); await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        await run(b, (390,844) if os.environ.get('PH') else (1300,900), 'ph' if os.environ.get('PH') else 'pc'); await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

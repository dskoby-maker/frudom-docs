"""«Прибыль → Расходы → Список»: «Объединить» (23.12.2026) — одинаковые позиции одной строкой без дат, суммы складываются, плавно; «Вернуть даты» — как было.
Запуск: чистый тестовый сервер. PH=1 — телефон (W=360). SHOTS — папка для снимков."""
import asyncio, os, re
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
B='http://localhost:'+os.environ.get('PORT','8787'); SHOT=os.environ.get('SHOTS','/tmp'); PH=bool(os.environ.get('PH')); X='-ph' if PH else ''
N=lambda s: re.sub(r'\s+',' ',(s or '').replace('\u00a0',' ').replace('\u202f',' ')).strip()
money=lambda s: float(re.sub(r'[^\d,\-]','',N(s).replace('−','-')).replace(',','.'))
SEED=r"""(()=>{ const D=__fd.D(), base=D.journal.find(x=>x.id==='w-0'), m='%s';
  const mk=(id,no,d,cost)=>{ const j=JSON.parse(JSON.stringify(base)); Object.assign(j,{id, number:String(no), date:m+'-'+d}); j.snap.dr.id=id; j.snap.dr.date=j.date; j.snap.dr.number=String(no); if(j.snap.meta) delete j.snap.meta.batch; D.journal.push(j); if(cost!=null){ const dc=dcUpsert(j), L=dcLines(dc); L._src=[{n:'Саид', s:String(cost)}]; dc.lines=JSON.stringify(L); dirty('doccosts', dc.id); } };
  D.journal=D.journal.filter(x=>x.id!=='w-0'); mk('w-1',11,'04',300); mk('w-2',12,'04',500); mk('w-3',13,'09',400); mk('w-4',14,'10',null); mk('w-5',15,'16',100);
  const P=pfArr('pother'); let n=0; const p=(d,k,s,t,c)=>{ const id='e'+(++n); P.push({id,date:m+'-'+d,kind:k,sum:String(s),note:t,cat:c||'',by:'Даниил'}); dirty('pother',id); };
  ['01','02','03','03','07','10','11','14','15','16','17','18','21'].forEach((d,i)=>p(d,PO_EXP,i%%2?100:200,'Фудсити','c-dlv'));
  ['01','03','08','12','19'].forEach((d,i)=>p(d,PO_EXP,3000+i*10.5,i%%2?'бензин ':'Бензин','c-fuel'));
  ['02','03','07','07','08','10','14','22'].forEach((d,i)=>p(d,PO_EXP,1200+i,'Банковские гарантии'+(i>3?' № 9991-'+i+' · Скобёлкин':''),'c-bank'));
  p('04',PO_EXP,60000,'Гриша','c-zp'); p('11',PO_EXP,18500,'Гриша','c-zp'); p('01',PO_EXP,40000,'Сопровождение за декабрь'); p('20',PO_EXP,39000,'Сопровождение за ноябрь'); p('04',PO_EXP,2078,'Сайт timeweb (для интернет магазина)'); p('05',PO_EXP,555,'Майонез'); p('09',PO_EXP,4000,'Доставка'); p('09',PO_EXP,2204,'Доставка яндекс'); p('06',PO_EXP,250,'Омывайка'); p('10',PO_EXP,400,'Омывайка');
  p('03',PO_INC,700,'Проценты'); p('12',PO_INC,900,'Проценты'); p('01',PO_PER,103200,'Испания (в тч аренда)'); p('02',PO_PER,12555,'Испания'); p('11',PO_PER,20993,'Испания'); p('22',PO_PER,380392.98,'Кольская 17Н (субаренда)'); saveLocal(); })()"""
async def main():
    W,H=(int(os.environ.get('W',386)),860) if PH else (1300,800)
    async with async_playwright() as p:
        b_=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        ctx=await b_.new_context(viewport={'width':W,'height':H},is_mobile=PH,has_touch=PH,device_scale_factor=2 if PH else 1); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        async def html(r):
            x=await r.fetch(); t=re.sub(r'\}\)\(\);\s*</script>','window.T={ev:s=>eval(s)};})();</script>',await x.text(),count=1); await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=t)
        await pg.route('**/page',html); ev=lambda s: pg.evaluate("s=>T.ev(s)",s)
        async def login():
            await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.goto(B+'/page'); await login()
        await ev("(()=>{ const D=__fd.D(), c=D.customers[0]; D.products.push({id:'w-p',name:'Яблоки тест',unit:'кг',price:'100',code:'',country:''}); Object.assign(D.draft,{id:'w-0',customerId:c.id,number:'',date:todayISO(),lines:[{productId:'w-p',qty:'10',price:'100',pOk:'100',qOk:'10'}]}); saveLocal(); goTab('journal'); goTab('doc'); })()"); await pg.wait_for_timeout(500); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await ev("goTab('profit')"); await pg.wait_for_timeout(2000); m='2026-10'; await ev(SEED%m); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(500)
        await ev(f"(()=>{{ const f=PV(); f.cr=null; f.m='{m}'; f.fday=''; f.rs='d:1'; f.fv='sheet'; saveLocal(); pvFinDraw(); }})()"); await pg.wait_for_timeout(900)
        near=lambda a,b: abs(a-b)<.011
        async def rows(k): return await pg.evaluate("k=>[...document.querySelectorAll(`#pv-fin [data-rslp=${k}] .rslg`)].map(e=>[e.querySelector('.rsln>span')?.textContent||'', e.querySelector('.rslr .rsls').textContent, (e.querySelector('.rslr .rsln em')||{}).textContent||'', e.querySelectorAll('.rsldb').length, e.dataset.g])",k)
        async def tot(): return [money(await pg.text_content(f'.rslsum [data-pvdk={k}] b')) for k in ('expect','rest')]+[money(await pg.text_content(f'[data-rslp={k}] .rslh strong')) for k in ('exp','inc','per')]
        by=lambda: pg.evaluate("(()=>{ const q=document.querySelector('[data-rslmg]').getBoundingClientRect(), o=document.querySelector('.rsltp').getBoundingClientRect(); return [Math.round(q.left-o.left), Math.round(q.top-o.top)]; })()"); Y0=await by()
        T0=await tot(); R0={k:await rows(k) for k in ('exp','inc','per')}; print('   ',T0,{k:len(v) for k,v in R0.items()})
        # середина движения: свои копии строк и чисел на экране
        await pg.evaluate("scrollTo(0,document.querySelector('.rsltp').getBoundingClientRect().top+scrollY-180)"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'{SHOT}/mg-0{X}.png')
        SLOW="r=>document.getAnimations().forEach(a=>{ if(a instanceof CSSTransition || a instanceof CSSAnimation) return; a.pause(); a.currentTime=r; })"
        await pg.evaluate("document.querySelector('[data-rslmg]').click()"); g=await pg.evaluate("[document.querySelectorAll('.rslgo').length, document.querySelectorAll('.rslev').length]")
        for t in (120,300,480,680): await pg.evaluate(SLOW,t); await pg.screenshot(path=f'{SHOT}/mg-{t}{X}.png')
        await pg.evaluate("document.getAnimations().forEach(a=>a.play())")
        await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{SHOT}/mg-1{X}.png')
        ok(g[0]>3 and g[1]>2,f'одинаковые строки едут, числа дат испаряются (копий {g})'); Y1=await by(); ok(Y0==Y1,f'кнопка осталась под рукой {Y0} {Y1}'); ok(await pg.locator('.rslgo,.rslev,.rslfly').count()==0,'после движения лишнего не осталось')
        E={r[0]:r for r in await rows('exp')}; v=lambda n,D=E: money(D[n][1])
        ok(E['Фудсити'][2]=='×13' and near(v('Фудсити'),2000) or print(E.get('Фудсити')) ,'Фудсити ×13 — одна строка, сумма сложена: '+N(str(E['Фудсити'][:3])))
        ok(near(v('Бензин'),15105) and E['Бензин'][2]=='×5','Бензин ×5 = 15 105'); ok(near(v('Банковские гарантии'),9628) and E['Банковские гарантии'][2]=='×8','все гарантии — одной строкой'); ok(near(v('Гриша'),78500),'Гриша 60 000 + 18 500 = 78 500')
        ok('Сопровождение' in E and near(v('Сопровождение'),79000),'«за декабрь» и «за ноябрь» — «Сопровождение»'); ok('Доставка' in E and 'Доставка яндекс' in E and 'Майонез' in E and 'Сайт timeweb (для интернет магазина)' in E,'разные статьи не смешались, одиночные названия целиком')
        P={r[0]:r for r in await rows('per')}; ok(near(money(P['Испания'][1]),136748) and P['Испания'][2]=='×3' and len(P)==2,'Личные: Испания ×3 (и «в тч аренда») = 136 748')
        I=await rows('inc'); ok(len(I)==2 and any(r[2]=='×5' for r in I) and any(r[0]=='Проценты' and near(money(r[1]),1600) for r in I),f'Доходы: заказчик ×5, проценты: {[(r[0][:12],N(r[1]),r[2]) for r in I]}')
        A=[*E.values(),*P.values(),*I]; ok(all(r[3]==0 for r in A),'дат в списке нет'); ok(all(near(a,b) for a,b in zip(await tot(),T0)),'итоги те же')
        for k,l in (('exp',list(E.values())),('per',list(P.values())),('inc',I)): ok(near(sum(money(r[1]) for r in l if 'нет' not in r[1]),T0[{'exp':2,'inc':3,'per':4}[k]]),f'{k}: сумма строк = итог столбца')
        S=[money(r[1]) for r in await rows('exp')]; ok(S==sorted(S,reverse=True),'сначала самые большие'); ok(await pg.locator('.rslso [data-rsls=d]').is_disabled() and await pg.locator('[data-rslmg][aria-pressed=true]').count()==1,'«По дате» выключена, кнопка — «Вернуть даты»')
        # раскрыть: внутри — даты; запись открывается
        f=pg.locator('[data-rslp=exp] .rslg',has_text='Фудсити').first; await f.locator('.rslr').first.click(); await pg.wait_for_timeout(450); d=[x for x in await f.locator('.sub .rsld').all_text_contents()]; ok(d[:5]==['1','2','3','','7'],f'внутри видно, какого числа: {d}'); await pg.screenshot(path=f'{SHOT}/mg-open{X}.png')
        await f.locator('.sub').nth(4).click(); await pg.wait_for_timeout(500); ok((await pg.input_value('#pvi-date')).endswith('-07'),'запись внутри открывается'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        # зачеркнуть объединённую
        b=await f.locator('.rslr').first.bounding_box(); await f.locator('.rslr').first.dispatch_event('contextmenu',{'clientX':b['x']+60,'clientY':b['y']+10,'bubbles':True,'cancelable':True}); await pg.wait_for_timeout(250); mt=N(await pg.text_content('.jcx')); ok('01.' in mt and '21.' in mt and 'на этот день' not in mt,'меню: период вместо дня'); await pg.locator('.jcx .jcx-i',has_text='Зачеркнуть — все 13').click(); await pg.wait_for_timeout(700); ok(near((await tot())[2],T0[2]-2000),'зачёркивание работает')
        await pg.click('.rslso [data-rsls="n"]'); await pg.wait_for_timeout(600); n=[r[0] for r in await rows('exp')]; ok(n[0]<=n[1] and n[-1]=='Фудсити','А–Я в этом виде')
        # вид и обратно
        await pg.click('#pv-fin [data-pvv="cal"]'); await pg.wait_for_timeout(800); await pg.click('#pv-fin [data-pvv="sheet"]'); await pg.wait_for_timeout(900); ok(await pg.locator('.rslp.mg').count()==3,'после «Календаря» вид тот же')
        # вернуть даты
        await pg.evaluate("document.querySelector('[data-rslmg]').click()")
        for t in (150,400): await pg.evaluate(SLOW,t); await pg.screenshot(path=f'{SHOT}/mg-back-{t}{X}.png')
        await pg.evaluate("document.getAnimations().forEach(a=>a.play())"); await pg.wait_for_timeout(1500); await pg.locator('.wifs [data-wif=all]').click(); await pg.wait_for_timeout(700)
        R1={k:await rows(k) for k in ('exp','inc','per')}; ok(R1==R0,'«Вернуть даты» — список ровно как был (и порядок по дате)'); ok(all(near(a,b) for a,b in zip(await tot(),T0)),'итоги как были')
        # быстрые нажатия
        for _ in range(5): await pg.evaluate("document.querySelector('[data-rslmg]').click()"); await pg.wait_for_timeout(110)
        await pg.wait_for_timeout(1600); ok(await pg.locator('.rslp.mg').count()==3 and await pg.locator('.rslgo,.rslev').count()==0 and all(near(a,b) for a,b in zip(await tot(),T0)),'пять быстрых нажатий — без сбоев')
        E={r[0]:r for r in await rows('exp')}; ok(near(money(E['Фудсити'][1]),2000),'сумма после быстрых нажатий верная')
        if PH: await pg.click('[data-rslk=per]'); await pg.wait_for_timeout(500); await pg.click('[data-rslmg]'); await pg.wait_for_timeout(1300); ok(len(await rows('per'))==4,'на вкладке «Личные» — тоже'); await pg.click('[data-rslmg]'); await pg.wait_for_timeout(1300)
        # новая запись одинаковой позиции — складывается
        await ev("(()=>{ const x={id:'nw1',date:'%s-25',kind:PO_EXP,sum:'500',note:'фудсити',cat:'',by:'Даниил'}; pfArr('pother').push(x); dirty('pother','nw1'); pvFinDraw(); })()"%m); await pg.wait_for_timeout(500); E={r[0].lower():r for r in await rows('exp')}; ok(E['фудсити'][2]=='×14' and near(money(E['фудсити'][1]),2500),'добавили ещё «фудсити» — ×14, 2 500')
        sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1],f'без прокрутки вбок {sw}'); ok(not errs,f'ошибок JS нет {errs[:2]}'); await b_.close()
    print('ИТОГ:','ошибок: 0' if not fails else f'ошибок: {len(fails)} {fails}')
asyncio.run(main())

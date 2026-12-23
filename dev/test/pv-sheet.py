"""«Прибыль → Расходы» → вид «Список» (23.12.2026): как таблица — Расходы / Доходы / Личные; один день + одна статья или один заказчик = одна строка,
раскрытие строки, порядок, вкладки и свайп на телефоне, итоги = «Сводка», накладная без закупки не в сумме, переходы туда-обратно.
Запуск: чистый тестовый сервер. PH=1 — телефон. SHOTS — папка для снимков."""
import asyncio, os, re
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
B='http://localhost:'+os.environ.get('PORT','8787'); SHOT=os.environ.get('SHOTS','/tmp'); PH=bool(os.environ.get('PH'))
N=lambda s: re.sub(r'\s+',' ',(s or '').replace('\u00a0',' ').replace('\u202f',' ')).strip()
def money(s): return float(re.sub(r'[^\d,\-]','',N(s).replace('−','-')).replace(',','.'))
SEED=r"""(()=>{ const D=__fd.D(), base=D.journal.find(x=>x.id==='sh-0'), m='%s';
  const c1=D.customers[0].id; D.customers.push(Object.assign({}, D.customers[0], {id:'sh-c2', name:'ООО «Проверка Два»', short:'Проверка Два'}));
  const mk=(id,no,d,c,cost,paid,q)=>{ const j=JSON.parse(JSON.stringify(base)); Object.assign(j,{id, number:String(no), date:m+'-'+d, customerId:c}); j.snap.dr.id=id; j.snap.dr.date=j.date; j.snap.dr.number=String(no); j.snap.dr.customerId=c; if(j.snap.meta) delete j.snap.meta.batch;
    D.journal.push(j); if(cost!=null){ const dc=dcUpsert(j), L=dcLines(dc); L._src=[{n:'Саид', s:String(cost)}]; dc.lines=JSON.stringify(L); dirty('doccosts', dc.id); } if(paid) __fd.setPay(j, __fd.payOf(j).tot, j.date, true); };
  D.journal=D.journal.filter(x=>x.id!=='sh-0');
  for(let i=1;i<=5;i++) mk('sh-a'+i, 100+i, '16', c1, 300+i*10, i<4); mk('sh-b1', 7, '16', 'sh-c2', 400, true); mk('sh-b2', 8, '03', 'sh-c2', 2000, true); mk('sh-m', 9, '04', 'sh-c2', null, false); mk('sh-m2', 106, '16', c1, null, false);
  const P=pfArr('pother'), p=(id,d,k,s,n,cat)=>{ P.push({id, date:m+'-'+d, kind:k, sum:String(s), note:n, cat:cat||'', by:'Даниил'}); };
  for(let i=0;i<6;i++) p('bg-sh'+i,'05',PO_EXP,1200+i*100,'Банковские гарантии № 77/'+i+' · Иванов И. И.','c-bank'); p('sh-bg','05',PO_EXP,1550,'бг','c-tax');
  p('sh-1','05',PO_EXP,900,'Курьер тест','c-dlv'); p('sh-2','05',PO_EXP,958,'Курьер ТЕСТ 2','c-dlv'); p('sh-3','05',PO_EXP,3000,'Бензин','c-fuel'); p('sh-4','06',PO_EXP,2200,'Бензин','c-fuel'); p('sh-5','05',PO_EXP,500,'Доставка','c-dlv');
  const NN=['Аренда','Связь','Реклама','Канцелярия','Сервис','Парковка','Ремонт','Мойка']; for(let i=0;i<30;i++) p('sh-x'+i, String(7+(i>>1)).padStart(2,'0'), PO_EXP, 150+i*317.5, NN[i%%8]+' тест','c-etc');
  p('sh-i1','03',PO_INC,700,'Проверка два'); p('sh-i2','10',PO_INC,13000,'Парковка субаренда'); p('sh-p1','11',PO_PER,20993,'Поездка'); p('sh-p2','11',PO_PER,1000,'поездка'); p('sh-p3','15',PO_PER,53500,'Очень длинное описание личной траты, которое не помещается в одну строку никак');
  P.filter(x=>/sh/.test(x.id)).forEach(x=>dirty('pother',x.id)); saveLocal(); })()"""
async def main():
    W,H=(int(os.environ.get('W',386)),860) if PH else (1300,900)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        ctx=await b.new_context(viewport={'width':W,'height':H},is_mobile=PH,has_touch=PH,device_scale_factor=2 if PH else 1); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        async def html(r):
            x=await r.fetch(); t=re.sub(r'\}\)\(\);\s*</script>','window.T={ev:s=>eval(s)};})();</script>',await x.text(),count=1); await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=t)
        await pg.route('**/page',html); ev=lambda s: pg.evaluate("s=>T.ev(s)",s)
        await pg.goto(B+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await ev("(()=>{ const D=__fd.D(), c=D.customers[0]; D.products.push({id:'sh-p',name:'Яблоки тест',unit:'кг',price:'100',code:'',country:''}); Object.assign(D.draft,{id:'sh-0',customerId:c.id,number:'',date:todayISO(),lines:[{productId:'sh-p',qty:'10',price:'100',qOk:'10',pOk:'100'}]}); })()")
        go="t=>{document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()}"
        await pg.evaluate(go,'doc'); await pg.wait_for_timeout(400); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await pg.evaluate(go,'profit'); await pg.wait_for_timeout(2000)
        m='2026-10'; await ev(SEED%m); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(500)
        await ev(f"(()=>{{ const f=PV(); f.cr=null; f.m='{m}'; f.fday=''; f.fk=''; f.fv='list'; saveLocal(); pvFinDraw(); }})()"); await pg.wait_for_timeout(300)
        ok([N(x) for x in await pg.locator('#pv-fin .pvfv button').all_text_contents()]==['Список','Календарь','Сводка'],'переключатель: Список / Календарь / Сводка')
        exp0=money(await pg.text_content('#pv-kpi [data-pvdk="expect"] .pvdkv')); rest0=money(await pg.text_content('#pv-kpi [data-pvdk="rest"] .pvdkv'))
        await pg.click('#pv-fin [data-pvv="sheet"]'); await pg.wait_for_timeout(900)
        s=pg.locator('#pv-fin .rslsum b'); a,c=money(await s.nth(0).text_content()),money(await s.nth(1).text_content())
        ok(abs(a-exp0)<.01 and abs(c-rest0)<.01, f'итоги = «Сводка»: {a} / {c}')
        ok(await pg.evaluate("getComputedStyle(document.querySelector('.pvfv>i')).transform") in ('none','matrix(1, 0, 0, 1, 0, 0)'),'подложка переключателя доехала до «Списка»')
        await pg.screenshot(path=f'{SHOT}/sheet-{"ph" if PH else "pc"}.png')
        R=await pg.evaluate("[...document.querySelectorAll('[data-rslp=exp] .rslg>.rslr')].map(r=>[r.querySelector('.rsld').textContent,r.querySelector('.rsln').innerText||r.querySelector('.rsln').textContent,r.querySelector('.rsls').textContent])"); R=[[N(y) for y in x] for x in R]
        g=[x for x in R if 'гарант' in x[1]]; ok(len(g)==1 and '×7' in g[0][1] and abs(money(g[0][2])-(sum(1200+i*100 for i in range(6))+1550))<.01, f'7 гарантий одного дня — одна строка {g}')
        k=[x for x in R if x[1].startswith('Курьер')]; ok(len(k)==1 and money(k[0][2])==1858, f'«Курьер тест» + «Курьер ТЕСТ 2» — одна строка {k}')
        ok(len([x for x in R if x[1]=='Бензин'])==2,'бензин в разные дни — разные строки'); ok(any(x[1]=='Доставка' for x in R),'«Доставка» отдельно')
        ok(abs(sum(money(x[2]) for x in R)-await ev("(()=>{const F=pvFinR();return pvFinTot(F.d1,F.d2).E})()"))<.01,'сумма строк = все расходы')
        # раскрытие: 6 гарантий, плавно, запись открывается
        r=pg.locator('[data-rslp=exp] .rslg',has_text='гарантии').first; await r.locator('[data-rslg]').click(); await pg.wait_for_timeout(120); mid=await r.evaluate("e=>e.querySelector('.rslx').offsetHeight"); await pg.wait_for_timeout(400); full=await r.evaluate("e=>e.querySelector('.rslx').offsetHeight")
        ok(0<mid<full and await r.locator('.sub').count()==7, f'раскрылась плавно ({mid} → {full}), внутри 7 платежей'); await pg.screenshot(path=f'{SHOT}/sheet-open-{"ph" if PH else "pc"}.png')
        await r.locator('.sub').first.click(); await pg.wait_for_timeout(500); ok(await pg.locator('#pvi-sum').count()==1,'платёж открывает запись'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        ok(await r.locator('.sub').count()==7,'после возврата строка осталась раскрытой'); await r.locator('[data-rslg]').click(); await pg.wait_for_timeout(400); ok(await r.evaluate("e=>e.querySelector('.rslx').offsetHeight")==0,'свернулась')
        # доходы
        if PH:
            ok(await pg.locator('.rslp:visible').count()==1,'на телефоне один столбец'); await pg.click('[data-rslk=inc]'); await pg.wait_for_timeout(400)
        else: ok(await pg.locator('.rslp:visible').count()==3,'на ПК три столбца рядом')
        await pg.screenshot(path=f'{SHOT}/sheet-inc-{"ph" if PH else "pc"}.png')
        I=await pg.evaluate("[...document.querySelectorAll('[data-rslp=inc] .rslg')].map(r=>[r.querySelector('.rsld').textContent,r.querySelector('.rsln').textContent,r.querySelector('.rsls').textContent])"); I=[[N(y) for y in x] for x in I]; print('   ',I)
        ex=await ev("(()=>{const D=__fd.D();return ['sh-a1','sh-a2','sh-a3','sh-a4','sh-a5'].reduce((a,i)=>{const x=docProfit(D.journal.find(j=>j.id===i));return a+x.rev-x.cost-x.tax-x.exp},0)})()")
        d16=[x for x in I if x[0]=='16' or x[0]=='']; big=[x for x in I if '×6' in x[1]]
        ok(len(big)==1 and abs(money(big[0][2])-ex)<.01, f'6 точек заказчика 16-го — одна строка, прибыль {ex:.2f} без накладной без закупки'); ok(any(x[2]=='нет закупки' for x in I),'накладная без закупки помечена')
        ok(any('Проверка Два' in x[1] and '×2' in x[1] for x in I),'прочий доход с названием заказчика — в его строке')
        ok('без закупки: 2' in N(await pg.text_content('[data-rslp=inc] .rsli')),'сколько без закупки — видно')
        r=pg.locator('[data-rslp=inc] .rslg',has_text='×6'); await r.locator('[data-rslg]').click(); await pg.wait_for_timeout(450); await r.locator('.sub').first.click(); await pg.wait_for_timeout(500); ok('101' in N(await pg.text_content('#fd-dcard')),'точка открывает накладную'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        # порядок
        await pg.locator('.rslp:visible [data-rsls="s"]').first.click(); await pg.wait_for_timeout(500); V=[money(x) for x in await pg.locator('[data-rslp=exp] .rslg>.rslr .rsls').all_text_contents()]; ok(V==sorted(V,reverse=True),'порядок по сумме')
        await pg.locator('.rslp:visible [data-rsls="d"]').first.click(); await pg.wait_for_timeout(400)
        # личные, свайп
        if PH:
            c=await ctx.new_cdp_session(pg); y=await pg.evaluate("(()=>{const r=document.querySelector('.rslp.on').getBoundingClientRect();return Math.min(r.top+60,innerHeight-120)})()")
            for t,x in (('touchStart',300),('touchMove',200),('touchMove',120)): await c.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y}]})
            await c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(500); ok(await pg.get_attribute('[data-rslk=per]','aria-selected')=='true','свайп влево → «Личные»')
            await pg.screenshot(path=f'{SHOT}/sheet-per-ph.png'); await pg.click('[data-rslk=exp]'); await pg.wait_for_timeout(400)
            await pg.evaluate("window.scrollBy(0,500)"); await pg.wait_for_timeout(400); n=await pg.evaluate("[...document.querySelectorAll('.rslp.on .rslg')].filter(e=>{const r=e.getBoundingClientRect();return r.top>=document.querySelector('.rslk').getBoundingClientRect().bottom-1&&r.bottom<innerHeight-72}).length"); await pg.screenshot(path=f'{SHOT}/sheet-scroll-ph.png')
            ok(n>=20, f'на экране сразу {n} строк'); tp=await pg.evaluate("[document.querySelector('.rslk').getBoundingClientRect().top, document.querySelector('header.top').getBoundingClientRect().bottom]"); ok(abs(tp[0]-tp[1])<3, f'итоги прилипают под шапкой {tp}')
        # поиск, календарь, обратно
        await pg.evaluate("scrollTo(0,0)"); await pg.click('[data-rslf]'); await pg.wait_for_timeout(400); await pg.fill('#pv-fsq','бензин'); await pg.wait_for_timeout(500); ok(await pg.locator('#pv-fsr').is_visible() and not await pg.locator('.rslw').is_visible(),'поиск работает'); await pg.click('[data-rslf]'); await pg.wait_for_timeout(400); ok(await pg.locator('.rslw').is_visible(),'поиск закрыт — список на месте')
        await pg.click('#pv-fin [data-pvv="cal"]'); await pg.wait_for_timeout(600); ok(await pg.locator('.pvcal').is_visible() and await pg.locator('#pv-kpi').is_visible(),'«Календарь» — как раньше'); await pg.click('#pv-fin [data-pvv="sheet"]'); await pg.wait_for_timeout(500)
        await ev("(()=>{ const f=PV(); f.cr={a:'2026-09-01',b:'2026-10-31'}; pvFinDraw(); })()"); await pg.wait_for_timeout(500); ok(re.match(r'\d\d\.\d\d',N(await pg.locator('[data-rslp=exp] .rslr .rsld').first.text_content())),'период длиннее месяца — дата с месяцем')
        await pg.evaluate("(document.querySelector('#dk-tog')||document.querySelector('#th-tog')).click()"); await pg.wait_for_timeout(900); await pg.screenshot(path=f'{SHOT}/sheet-dark-{"ph" if PH else "pc"}.png')
        ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"),'без прокрутки вбок'); ok(not errs,f'без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:','ошибок нет' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

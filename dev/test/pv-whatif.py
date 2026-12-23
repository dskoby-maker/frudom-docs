"""«Прибыль → Расходы → Список» (23.12.2026): зачеркнуть строку правой кнопкой (сумма без неё, только на экране) и выделить строки мышью — сумма внизу.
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
  D.journal=D.journal.filter(x=>x.id!=='w-0'); mk('w-1',11,'04',300); mk('w-2',12,'04',500); mk('w-3',13,'09',400); mk('w-4',14,'10',null);
  const P=pfArr('pother'), p=(id,d,k,s,n,c)=>{ P.push({id,date:m+'-'+d,kind:k,sum:String(s),note:n,cat:c||'',by:'Даниил'}); dirty('pother',id); };
  p('e1','01',PO_EXP,1000,'Аренда','c-etc'); p('e2','02',PO_EXP,250.5,'Такси','c-etc'); p('e3','05',PO_EXP,100,'Курьер','c-dlv'); p('e4','05',PO_EXP,200,'Курьер 2','c-dlv'); p('e5','05',PO_EXP,300,'Курьер 3','c-dlv'); p('e6','07',PO_EXP,4000,'Связь','c-etc'); p('e7','08',PO_EXP,50000,'Разовая покупка с очень длинным названием, чтобы проверить меню правой кнопкой: счёт 1919, 1920, 1924','c-etc');
  for(let i=0;i<34;i++) p('ex'+i, String(9+(i>>1)).padStart(2,'0'), PO_EXP, 10+i, 'Мелочь '+'абвгдежзиклмнопрстуфхцчшщэюяабвгде'[i]+i%%7,'c-etc');
  p('i1','03',PO_INC,700,'Проценты'); p('p1','01',PO_PER,103200,'Испания'); p('p2','11',PO_PER,20993,'Поездка'); p('p3','22',PO_PER,380392.98,'Кольская 17Н'); saveLocal(); })()"""
async def main():
    W,H=(int(os.environ.get('W',386)),860) if PH else (1300,800)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        ctx=await b.new_context(viewport={'width':W,'height':H},is_mobile=PH,has_touch=PH,device_scale_factor=2 if PH else 1); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        async def html(r):
            x=await r.fetch(); t=re.sub(r'\}\)\(\);\s*</script>','window.T={ev:s=>eval(s)};})();</script>',await x.text(),count=1); await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=t)
        await pg.route('**/page',html); ev=lambda s: pg.evaluate("s=>T.ev(s)",s)
        async def login():
            await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.goto(B+'/page'); await login()
        await ev("(()=>{ const D=__fd.D(), c=D.customers[0]; D.products.push({id:'w-p',name:'Яблоки тест',unit:'кг',price:'100',code:'',country:''}); Object.assign(D.draft,{id:'w-0',customerId:c.id,number:'',date:todayISO(),lines:[{productId:'w-p',qty:'10',price:'100',pOk:'100',qOk:'10'}]}); saveLocal(); goTab('journal'); goTab('doc'); })()"); await pg.wait_for_timeout(500); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await ev("goTab('profit')"); await pg.wait_for_timeout(2000); m='2026-10'; await ev(SEED%m); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(500)
        await ev(f"(()=>{{ const f=PV(); f.cr=null; f.m='{m}'; f.fday=''; f.rs='d:1'; f.fv='sheet'; saveLocal(); pvFinDraw(); }})()"); await pg.wait_for_timeout(900)
        T=lambda s: pg.text_content(s); tot=lambda k: T(f'[data-rslp={k}] .rslh strong')
        async def tops(): return [money(await T(f'.rslsum [data-pvdk={k}] b')) for k in ('expect','rest')]+[money(await tot(k)) for k in ('exp','inc','per')]
        near=lambda a,b: all(abs(x-y)<.011 for x,y in zip(a,b))
        T0=await tops(); print('   ',T0)
        row=lambda s: pg.locator(f'#pv-fin .rslr[{s}]')
        async def tab(k):
            if PH: await pg.click(f'[data-rslk={k}]'); await pg.wait_for_timeout(400)
        async def menu(r,item):
            await r.scroll_into_view_if_needed(); bx=await r.bounding_box(); await r.dispatch_event('contextmenu',{'clientX':bx['x']+90,'clientY':bx['y']+12,'bubbles':True,'cancelable':True}); await pg.wait_for_timeout(250)
            if item: await pg.locator('.jcx .jcx-i',has_text=item).first.click(); await pg.wait_for_timeout(700)
        # 1. зачеркнуть личную строку
        await tab('per'); await menu(row('data-pvx=p3'),None); await pg.screenshot(path=f'{SHOT}/wif-menu{X}.png'); await pg.locator('.jcx .jcx-i',has_text='Зачеркнуть').click(); await pg.wait_for_timeout(60)
        mid=await pg.evaluate("document.querySelector('.rslsum [data-pvdk=rest] b').textContent"); await pg.wait_for_timeout(800)
        E=T0[:]; E[1]+=380392.98; E[4]-=380392.98; G=await tops(); ok(near(G,E),f'зачеркнули личное 380 392,98 — остаток и столбец пересчитались {G}'); ok(abs(money(mid)-G[1])>1,f'число доезжает плавно ({N(mid)})')
        ok(await pg.locator('.rslg.wo').count()==1 and await ev("pfArr('pother').some(x=>x.id==='p3')"),'строка на месте, зачёркнута, запись не удалена')
        s=N(await T('.wifs')); ok('Зачёркнуто: 1 строка — 380 392,98 ₽' in s and 'остаток был' in s and 'Доход − Расход было' not in s,'полоска: '+s); await pg.screenshot(path=f'{SHOT}/wif-off{X}.png')
        await ev("(()=>{ setPrefs({dark:1}); themeApply(); })()"); await pg.wait_for_timeout(700); await pg.screenshot(path=f'{SHOT}/wif-dark{X}.png'); await ev("(()=>{ setPrefs({dark:0}); themeApply(); })()"); await pg.wait_for_timeout(600)
        # 2. расход и доход, часть объединённой строки
        await tab('exp'); await menu(row('data-pvx=e7'),None); t=N(await T('.jcx')); ok('1920' not in t and '…' in t,f'длинное название в меню сокращено — меню не раздувается'); await pg.locator('.jcx .jcx-i',has_text='Зачеркнуть').click(); await pg.wait_for_timeout(700); E[0]+=50000; E[1]+=50000; E[2]-=50000; ok(near(await tops(),E),'расход 50 000 — «Доход − Расход» и остаток выросли')
        g=pg.locator('[data-rslp=exp] .rslg',has_text='Курьер'); await g.locator('.rslr').first.click(); await pg.wait_for_timeout(450); await menu(row('data-pvx=e4'),'Зачеркнуть'); E[0]+=200; E[1]+=200; E[2]-=200
        ok(near(await tops(),E) and money(await g.locator('.rslr').first.locator('.rsls').text_content())==400 and '−1' in await g.locator('.rslr').first.text_content() and await g.locator('.sub.wo').count()==1,'одна запись внутри «×3» — строка показывает остаток 400'); await pg.screenshot(path=f'{SHOT}/wif-part{X}.png')
        await menu(g.locator('.rslr').first,'Зачеркнуть — все 3'); E[0]+=400; E[1]+=400; E[2]-=400; ok(near(await tops(),E) and await g.evaluate("e=>e.classList.contains('wo')"),'всю объединённую строку — тоже')
        await menu(g.locator('.rslr').first,'Вернуть в расчёт'); E[0]-=600; E[1]-=600; E[2]+=600; ok(near(await tops(),E),'вернули — снова считается')
        await tab('inc'); inc=await ev("(()=>{const x=docProfit(D.journal.find(j=>j.id==='w-3'));return x.rev-x.cost-x.tax-x.exp})()"); await menu(row('data-pvdoc=w-3'),'Зачеркнуть'); E[0]-=inc; E[1]-=inc; E[3]-=inc; ok(near(await tops(),E),f'накладная (прибыль {inc:.2f}) — доход меньше')
        # итог → настоящие цифры с пояснением; перерисовка и порядок не теряют зачёркнутое
        await pg.evaluate("scrollTo(0,0)"); await pg.click('.rslsum [data-pvdk=expect]'); await pg.wait_for_timeout(600); ok('настоящие цифры' in await T('#fd-dcard'),'окно итога предупреждает, что там настоящие цифры'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.click('.rslso [data-rsls="s"]'); await pg.wait_for_timeout(600); await pg.click('#pv-fin [data-pvv="cal"]'); await pg.wait_for_timeout(800); c=money(await T('#pv-kpi [data-pvdk="rest"] .pvdkv')); ok(abs(c-T0[1])<.011,'«Календарь и сводка» — настоящий остаток'); await pg.click('#pv-fin [data-pvv="sheet"]'); await pg.wait_for_timeout(900); await pg.click('.rslso [data-rsls="d"]'); await pg.wait_for_timeout(600)
        ok(near(await tops(),E),'после смены порядка и вида зачёркнутое держится')
        if not PH:
            # 3. провести мышью
            async def drag(a,z,**k):
                A=await a.bounding_box(); await pg.mouse.move(A['x']+120,A['y']+10); await pg.mouse.down(); Z=await z.bounding_box(); await pg.mouse.move(Z['x']+130,Z['y']+12,steps=8)
                if k.get('shot'): await pg.wait_for_timeout(150); await pg.screenshot(path=k['shot'])
                await pg.mouse.up(); await pg.wait_for_timeout(350)
            bar=lambda: pg.text_content('#wif-bar .jkb-n')
            await pg.evaluate("scrollTo(0,150)"); await pg.wait_for_timeout(300); await drag(row('data-pvx=e1'),row('data-pvx=e6'),shot=f'{SHOT}/wif-sel.png'); t=N(await bar()); ok('5 850,50 ₽' in t and '4 строки' in t and 'в среднем 1 462' in t,'провели по 4 строкам (внутри «×3» раскрыта — не двоится): '+t)
            ok(await pg.locator('#fd-dcard').count()==0 and await pg.locator('.rslg.open').count()==1,'после выделения запись не открылась, строка не свернулась')
            await drag(row('data-pvx=e2'),row('data-pvx=e7')); t=N(await bar()); ok('4 850,50 ₽' in t and 'без зачёркнутых: 1' in t,'новое выделение вместо старого, зачёркнутая не в сумме: '+t)
            await row('data-pvx=e1').click(modifiers=['Control']); ok('5 850,50 ₽' in N(await bar()),'Ctrl + нажатие — добавилась строка')
            await row('data-pvx=p1').click(modifiers=['Control']); await row('data-pvx=i1').click(modifiers=['Control']); t=N(await bar()); ok('−108 350,50 ₽' in t and 'доходы 700 − расходы 5 850 − личные 103 200' in t,'из разных столбцов — доход минус расходы: '+t); await pg.screenshot(path=f'{SHOT}/wif-mix.png')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(350); ok(not await pg.evaluate("document.querySelector('#wif-bar').classList.contains('on')") and await pg.locator('.rslr.ws').count()==0,'Esc — выделение снято')
            await row('data-pvx=e1').click(modifiers=['Control']); await row('data-pvx=e6').click(modifiers=['Shift']); ok('4 строки' in N(await bar()),'Shift — до строки')
            await menu(row('data-pvx=e2'),'Зачеркнуть выделенные'); E[0]+=5850.5; E[1]+=5850.5; E[2]-=5850.5; ok(near(await tops(),E) and 'Зачёркнуто: 7 строк' in N(await T('.wifs')),'зачеркнули все выделенные сразу: '+N(await T('.wifs'))[:60])
            await drag(row('data-pvx=e1'),row('data-pvx=e2')); ok(N(await pg.text_content('#wif-bar [data-wif=strike]'))=='Вернуть','выделили зачёркнутые — «Вернуть»'); await pg.click('#wif-bar [data-wif=strike]'); await pg.wait_for_timeout(700); E[0]-=1250.5; E[1]-=1250.5; E[2]+=1250.5; ok(near(await tops(),E),'вернули из плашки')
            # автопрокрутка у края
            await pg.evaluate("scrollTo(0,0)"); A=await row('data-pvx=e6').bounding_box(); await pg.mouse.move(A['x']+100,A['y']+8); await pg.mouse.down(); await pg.mouse.move(A['x']+100,H-20,steps=6); await pg.wait_for_timeout(1600); sy=await pg.evaluate("scrollY"); await pg.mouse.up(); n=await pg.locator('.rslr.ws').count(); ok(sy>60 and n>25,f'у края экрана список прокручивается сам ({sy:.0f} px, {n} строк)')
            await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(200); await pg.mouse.click(4,H//2); await pg.wait_for_timeout(300); ok(await pg.locator('.rslr.ws').count()==0,'нажали мимо — снялось')
            await row('data-pvx=e6').click(); await pg.wait_for_timeout(500); ok(await pg.locator('#pvi-sum').count()==1,'обычное нажатие по-прежнему открывает запись'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
            await drag(row('data-pvx=e1'),row('data-pvx=e2')); await ev("goTab('journal')"); await pg.wait_for_timeout(400); ok(not await pg.evaluate("document.body.classList.contains('wifbar-on')"),'на другой вкладке плашки нет'); await ev("goTab('profit')"); await pg.wait_for_timeout(700); await pg.keyboard.press('Escape')
        else:
            await tab('exp'); await menu(row('data-pvx=e1'),'Выделить строки'); await row('data-pvx=e2').tap(); await row('data-pvx=e6').tap(); await pg.wait_for_timeout(400); t=N(await pg.text_content('#wif-bar .jkb-n')); ok('5 250,50 ₽' in t and '3 строки' in t,'телефон: «Выделить», дальше нажатиями: '+t); await pg.screenshot(path=f'{SHOT}/wif-sel-ph.png')
            r=await pg.evaluate("(()=>{const b=document.querySelector('#wif-bar').getBoundingClientRect(), m=document.querySelector('#mbar'); return [b.left,b.right,innerWidth,b.bottom,m?m.getBoundingClientRect().top:innerHeight]})()"); ok(r[0]>=0 and r[1]<=r[2] and r[3]<=r[4]+1,f'плашка на экране и не на нижнем меню {r}')
            await row('data-pvx=e2').tap(); await pg.click('#wif-bar [data-wif=strike]'); await pg.wait_for_timeout(700); E[0]+=5000; E[1]+=5000; E[2]-=5000; ok(near(await tops(),E),'зачеркнули выделенные'); await row('data-pvx=e2').tap(); await pg.wait_for_timeout(500); ok(await pg.locator('#pvi-sum').count()==1,'режим выделения закончился — нажатие открывает запись'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("scrollTo(0,0)"); await pg.click('.wifs [data-wif=all]'); await pg.wait_for_timeout(800); ok(near(await tops(),T0) and await pg.locator('.rslg.wo,.sub.wo').count()==0 and not N(await pg.evaluate("document.querySelector('.wifs').classList.contains('open')?'1':''")),'«Вернуть всё» — как было')
        # обновление страницы
        await tab('per'); await menu(row('data-pvx=p3'),'Зачеркнуть'); ls=await pg.evaluate("JSON.stringify(localStorage).includes('WIF')"); await pg.wait_for_timeout(1500); await pg.reload(); await pg.wait_for_timeout(3000)
        if await pg.locator('#fd-pass').count() and await pg.locator('#fd-pass').is_visible(): await login()
        await ev("goTab('profit')"); await pg.wait_for_timeout(2000); await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"fin\"]').click()"); await pg.wait_for_timeout(500); await ev(f"(()=>{{ const f=PV(); f.cr=null; f.m='{m}'; f.fday=''; f.fv='sheet'; pvFinDraw(); }})()"); await pg.wait_for_timeout(700)
        G=await tops(); ok(near([G[2],G[4]],[T0[2],T0[4]]) and await pg.locator('.rslg.wo').count()==0 and not ls,'после обновления страницы — всё по умолчанию')
        sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1],f'без прокрутки вбок {sw}'); ok(not errs,f'ошибок JS нет {errs[:2]}'); await b.close()
    print('ИТОГ:','ошибок: 0' if not fails else f'ошибок: {len(fails)} {fails}')
asyncio.run(main())

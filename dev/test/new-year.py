"""Переход через Новый год (23.12.2026): даты без года, закончившиеся договоры, товары с годом в названии, акт за декабрь, лимит АУСН.
Часы страницы переставляются (page.clock). Чистый сервер; PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
PORT=os.environ.get('PORT','8787'); PH=os.environ.get('PH')=='1'
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SETUP="""(()=>{const D=__fd.D(); const [s1,s2]=[D.suppliers[0],D.suppliers[1]||D.suppliers[0]];
 const add=(k,o)=>{ if(!D[k].some(x=>x.id===o.id)) D[k].push(o); }; D.contracts=D.contracts||[];
 const A='г. Москва, ул. Тестовая, д. 7';
 add('customers',{id:'ny-c',name:'ГБУ «Новогодняя больница»',short:'Новогодняя',inn:'7700000099',address:A,ship:A});
 add('customers',{id:'ny-m',name:'ГБУ «Два договора»',short:'Два',inn:'7700000098',address:A,ship:A});
 add('contracts',{id:'ny-old',customerId:'ny-c',supplierId:s1.id,basis:'Договор № 111-2026 от 12.01.2026',maxSum:'1000000',dateTo:'2026-12-31',short:''});
 add('contracts',{id:'ny-new',customerId:'ny-c',supplierId:s1.id,basis:'Договор № 222-2027 от 25.12.2026',maxSum:'1000000',dateTo:'2027-12-31',short:''});
 add('contracts',{id:'ny-a',customerId:'ny-m',supplierId:s1.id,basis:'Договор № 5 от 01.02.2026',maxSum:'',dateTo:'2026-12-31',short:'Фрукты'});
 add('contracts',{id:'ny-b',customerId:'ny-m',supplierId:s1.id,basis:'Договор № 6 от 01.02.2026',maxSum:'',dateTo:'2027-12-31',short:'Огурцы'});
 D.prices['ny-c']=D.prices['ny-c']||{};
 [['ny-26','Стружка новогодняя (поставка 2026 г.)','128.45'],['ny-27','Стружка новогодняя (поставка 2027 г.)','131.10'],['ny-k','Курага новогодняя','300']].forEach(([id,name,pr])=>{ add('products',{id,name,unit:'кг',price:pr}); D.prices['ny-c'][id]=pr; });
 return s1.id})()"""
async def enter(b, iso, tab='doc'):
    pg=await b.new_page(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}, timezone_id='Europe/Madrid'); pg.errs=[]
    pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.clock.set_fixed_time(iso)
    async def inj(r):   # внутренние функции сайта наружу — только в тесте
        x=await r.fetch(); await r.fulfill(response=x, body=(await x.text()).replace('window.__fd = {','window.__ev=s=>eval(s); window.__fd = {',1))
    await pg.route('**/page',inj)
    await pg.goto(f'http://localhost:{PORT}/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    pg.ev=lambda c: pg.evaluate('c=>__ev(c)',c); await pg.ev(SETUP); await pg.ev(f"showTab('{tab}')"); await pg.wait_for_timeout(400); return pg
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); W='тел' if PH else 'ПК'
        # ---------- 30 декабря 2026
        pg=await enter(b,'2026-12-30T10:00:00+01:00'); ev=pg.ev
        ok(await ev("todayISO()")=='2026-12-30', f'{W}: часы страницы — 30.12.2026')
        z=await ev("['02.01','11.01','30.12','29.10','01.03','9 января','09.01.27'].map(x=>zkDateOf(x,'2026-12-30'))")
        ok(z==['2027-01-02','2027-01-11','2026-12-30','2026-10-29','2026-03-01','2027-01-09','2027-01-09'], f'закупка Саида 30.12: {z}')
        z=await ev("zkParse('02.01\\nНовогодняя\\nКурага 10 х 250 = 2500').map(b=>b.date)"); ok(z==['2027-01-02'], f'закупка: блок «02.01» — {z}')
        z=await ev("['поставка 11.01','поставка на 11 января','поставка 28.12','поставка 15.11','поставка 11.01.2027'].map(x=>ftDates(x)[0].iso)")
        ok(z==['2027-01-11','2027-01-11','2026-12-28','2026-11-15','2027-01-11'], f'заявка 30.12: {z}')
        R="(t=>{const r=impResolve(ftParse({lines:t.split('\\n'),tables:[],how:''})); return {d:r.date,k:r.k&&r.k.id,i:r.groups.flatMap(g=>g.items.map(x=>x.productId+':'+x.price)),w:r.warn.map(w=>w.m).join(' | ')}})"
        r=await ev(R+"('ИНН 7700000099\\nДата поставки: 11.01\\nКурага новогодняя 5 кг\\nСтружка новогодняя 20 кг')")
        ok(r['d']=='2027-01-11' and r['k']=='ny-new', f"заявка из текста: дата {r['d']}, договор {r['k']}")
        ok('ny-27:131.1' in ','.join(r['i']), f"стружка — товар 2027 года с его ценой: {r['i']}")
        r=await ev(R+"('ИНН 7700000099\\nДата поставки: 30.12\\nСтружка новогодняя 20 кг')")
        ok(r['d']=='2026-12-30' and r['k']=='ny-old' and 'ny-26:128.45' in ','.join(r['i']), f'поставка 30.12 — старый договор, 2026: {r}')
        r=await ev(R+"('ИНН 7700000099\\nДоговор № 111-2026\\nДата поставки: 11.01\\nКурага новогодняя 5 кг')")
        ok(r['k']=='ny-old' and 'закончился 31.12.2026' in r['w'], 'в заявке назван старый договор — предупреждение, что он закончился')
        r=await ev(R+"('ИНН 7700000099\\nДата поставки: 11.01.2026\\nКурага новогодняя 5 кг')")
        ok(r['d']=='2026-01-11' and 'Проверьте год' in r['w'], 'в заявке ошибочно написан 2026 — «Проверьте год»')
        AI="(d=>{const s=aiSrc({customer:'x',inn:'7700000099',date:d,items:[{name:'Курага новогодняя',unit:'кг',qty:5}]}); const r=impResolve(ftParse(s)); return [r.date, /Проверьте год/.test(r.warn.map(w=>w.m).join())]})"
        z=[await ev(AI+f"('{d}')") for d in ('11.01.2026','2025-01-11','11.01.2027','28.12.2026','11.01')]
        ok(z==[['2027-01-11',True],['2027-01-11',True],['2027-01-11',False],['2026-12-28',False],['2027-01-11',False]], f'ИИ угадал год: {z}')
        # форма
        async def setv(sel,v,e='change'): await ev(f"(s=>{{s.value='{v}';['input','change'].forEach(k=>s.dispatchEvent(new Event(k,{{bubbles:true}})))}})(document.querySelector('{sel}'))"); await pg.wait_for_timeout(250)
        st="(d=>[d.contractId,d.basis,d.lines.filter(l=>l.productId).map(l=>l.productId+':'+l.price).join()])(__fd.D().draft)"
        await setv('#d-cus','ny-c'); s=await ev(st); ok(s[0]=='ny-old', f'форма 30.12: договор 2026 года — {s[0]}')
        await ev("(d=>{d.lines=[{productId:'ny-26',qty:'20',price:'128.45'}];renderLines()})(__fd.D().draft)")
        await setv('#d-date','2027-01-11'); s=await ev(st)
        ok(s[0]=='ny-new' and '222-2027' in s[1] and s[2]=='ny-27:131.1', f'дата 11.01.2027 → договор 2027, стружка 2027: {s}')
        ok(await ev("document.querySelector('#d-ctr').value")=='ny-new' and '222-2027' in await ev("document.querySelector('#d-basis').value"), 'на экране — тоже новый договор и основание')
        await setv('#d-date','2026-12-31'); s=await ev(st); ok(s[0]=='ny-old' and s[2]=='ny-26:128.45', f'вернули 31.12.2026 — старый договор и товар: {s}')
        await setv('#d-ctr','ny-new'); await setv('#d-date','2026-12-30'); s=await ev(st); ok(s[0]=='ny-new', 'выбранный руками действующий договор не трогаем')
        await setv('#d-cus','ny-m'); await setv('#d-ctr','ny-a'); await setv('#d-date','2027-01-11'); s=await ev(st)
        ok(s[0]=='ny-a', 'договоры на разные товары («Фрукты» / «Огурцы») сами не подменяются'); t=await pg.inner_text('#d-ctrinfo')
        ok('закончился 31.12.2026' in t and 'действующий договор' in t, f'но предупреждение видно: {t}')
        # подсказки товара
        await setv('#d-cus','ny-c'); await setv('#d-date','2027-01-11')
        z=await ev("psFind('стружка новог').map(x=>[x.p.id,x.oy])"); ok(z==[['ny-27',False],['ny-26',True]], f'подсказки: сначала 2027 — {z}')
        # заявка
        await ev("(D=>{const o=D.order||(D.order={qty:{},extra:[]}); Object.assign(o,{customerId:'ny-c',contractId:'',noCtr:false,supKeep:false,qty:{},date:'2026-12-30'}); delete o.edit; delete o.ctrF; delete o.ctrKeep})(__fd.D()); showTab('order')"); await pg.wait_for_timeout(400)
        ok(await ev("document.querySelector('#o-ctr').value")=='ny-old', '«Заявка» на 30.12 — договор 2026')
        await setv('#o-date','2027-01-11'); ok(await ev("document.querySelector('#o-ctr').value")=='ny-new', '«Заявка» на 11.01.2027 — договор 2027')
        await setv('#o-date','2026-12-31'); ok(await ev("document.querySelector('#o-ctr').value")=='ny-old', 'вернули дату — вернулся договор')
        await setv('#o-date','2027-01-11'); await setv('#o-ctr','ny-old'); ok(await ev("document.querySelector('#o-ctr').value")=='ny-old', 'выбранный руками старый договор остаётся')
        ok(await ev("document.documentElement.scrollWidth")<=(390 if PH else 1300), 'нет прокрутки вбок'); ok(not pg.errs, f'ошибок JS нет {pg.errs[:2]}'); await pg.close()
        # ---------- 4 января 2027
        pg=await enter(b,'2027-01-04T10:00:00+01:00'); ev=pg.ev
        z=await ev("['30.12','31 декабря','04.01','05.01','28.12.26'].map(x=>zkDateOf(x,'2027-01-04'))"); ok(z==['2026-12-30','2026-12-31','2027-01-04','2027-01-05','2026-12-28'], f'закупка 04.01.2027: {z}')
        z=await ev("['поставка 11.01','поставка 29.12','поставка 20.03'].map(x=>ftDates(x)[0].iso)"); ok(z==['2027-01-11','2026-12-29','2027-03-20'], f'заявка 04.01.2027: {z}')
        await setv2(pg,'#d-cus','ny-c'); s=await ev(st); ok(s[0]=='ny-new', f'форма в январе: договор 2027 — {s[0]}')
        ok(await ev("aktDefYm()")=='2026-12', 'акт в январе — за декабрь 2026')
        ok(await ev("[fdS('2026-12-29'),fdS('2026-02-15'),fdS('2027-01-02')]")==['29.12','15.02.26','02.01'], 'подпись даты прошлого года — с годом')
        ok((await ev("pvDay('2026-12-28')")).startswith('28 декабря 2026, '), 'день прошлого года — с годом')
        z=await ev("[jRange({per:'14d'})[0], jRange({per:'pmonth'}).join(), pfRange({per:'year'}).join(), caPrevRange(['2027-01-01','2027-01-31'],'prev').join(), pvdPrev('','','2027-01').join(), taxDue('2026-12'), auYears().join(), fxMonAdd('2027-01',-1), crYmAdd('2026-12',1), zkpYmShift('2027-01',-1)]")
        ok(z==['2026-12-22','2026-12-01,2026-12-31','2027-01-01,2027-12-31','2026-12-01,2026-12-04','2026-12-01,2026-12-31','2027-01-25','2026,2027','2026-12','2027-01','2026-12'], f'периоды через год: {z}')
        z=await ev("""(D=>{const s=D.suppliers[0]; const a=D.bank; const B=BNK(); B.ops=(B.ops||[]).concat([{id:'nyop',supplierId:s.id,date:'2027-01-02',sum:3e6,payerInn:'1',purpose:'оплата'}]); const c=auCalc(s,2027); B.ops=B.ops.filter(o=>o.id!=='nyop'); return [c.got>=3e6,c.pace,c.hit]})(__fd.D())""")
        ok(z==[True,0,''], f'АУСН: по первым дням года не пугает «лимит кончится» — {z}')
        # копия декабрьской накладной в январе
        z=await ev("""(async()=>{const D=__fd.D(); const dr=newDraft(D); Object.assign(dr,{supplierId:D.suppliers[0].id,customerId:'ny-c',contractId:'ny-old',basis:'Договор № 111-2026 от 12.01.2026',date:'2026-12-29',number:'5',lines:[{productId:'ny-26',qty:'20',price:'128.45',qOk:'20',pOk:'128.45'}]}); D.draft=dr; await commitDoc(dr);
          D.jf=Object.assign(JF(),{per:''}); showTab('journal'); renderJournal(); const b=document.querySelector('#jr-body [data-copy]'); const j=D.journal.find(x=>x.customerId==='ny-c'); b.dataset.copy=j.id; b.click(); const d=D.draft; return [d.date,d.contractId,d.lines[0].productId,d.lines[0].price,d.basis]})()""")
        ok(z[:3]==['2027-01-04','ny-new','ny-27'] and float(z[3])==131.1 and '222-2027' in z[4], f'копия декабрьской накладной: {z}')
        for tab in ('journal','calendar','profit','suppliers','customers','tasks','order','doc'):
            await ev(f"showTab('{tab}')"); await pg.wait_for_timeout(500)
        ok(not pg.errs, f'январь, все вкладки: ошибок JS нет {pg.errs[:2]}'); await pg.close(); await b.close()
    print('ПРОВАЛОВ:',len(fails)); [print(' -',f) for f in fails]
async def setv2(pg,sel,v): await pg.ev(f"(s=>{{s.value='{v}';['input','change'].forEach(k=>s.dispatchEvent(new Event(k,{{bubbles:true}})))}})(document.querySelector('{sel}'))"); await pg.wait_for_timeout(250)
asyncio.run(main())

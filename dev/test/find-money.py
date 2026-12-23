"""«Прибыль» → «Долги» → «Где взять деньги» (23.12.2026): быстрая запись строкой, источники и статусы, «Сайт нашёл сам» (лимит карты, свои деньги),
«По силам в месяц», оборот под договор, план «откуда → куда», заметки, совет ИИ (Claude — тестовый), перенос в «Кредиты», отмена, хранение в таблице.
Сервер: AI_FAKE=/tmp/fn/ai.json node test/server.js (ответ ИИ тест пишет сам), на чистом сервере. PH=1 — телефон (W=360 — ширина)."""
import asyncio, os, re, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE='http://localhost:8787'; SHOT=os.environ.get('SHOTS','/tmp/fn'); os.makedirs('/tmp/fn',exist_ok=True)
N=lambda s: re.sub(r'[\s\u00a0\u202f]+',' ',s or '').strip()
srv=lambda js: urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=js.encode(), method='POST')).read().decode()
def sheet(t='Доска денег'):
    d=json.load(urllib.request.urlopen(BASE+'/dump')).get(t) or [[]]; return [dict(zip(d[0],r)) for r in d[1:] if any(str(x) for x in r)]
SEED=r"""(()=>{ const D=__fd.D(), J0=D.journal.find(x=>x.id==='fn0'), cid=J0.customerId, td=todayISO(), cur=td.slice(0,7); let n=0;
  const mk=(date,ct)=>{ const j=JSON.parse(JSON.stringify(J0)); j.id='fnd'+(++n); j.number=String(900+n); j.date=date; j.snap.dr.id=j.id; j.snap.dr.date=date; j.snap.dr.number=j.number; j.snap.dr.contractId=ct||''; D.journal.push(j); dirty('journal',j.id);
    const dc=dcUpsert(j), L=dcLines(dc); L._src=[{n:'Саид',s:'375000'}]; dc.lines=JSON.stringify(L); dirty('doccosts',dc.id); return j; };
  for(let i=1;i<=3;i++) ['05','12','19'].forEach(d=>{ const j=mk(pvShift(cur,-i)+'-'+d), pd=pvdAdd(j.date,10); __fd.setPay(j, __fd.payOf(j).tot, pd, true); });
  for(let i=1;i<=3;i++){ const id='fnp'+i; pfArr('pother').push({id, date:pvShift(cur,-i)+'-15', kind:PO_PER, sum:'50000', note:'Личное', by:'Даниил'}); dirty('pother',id); }
  const cr=(id,kind,title,o)=>{ const r={id, title, kind, ord:'1', arch:'', data:JSON.stringify(Object.assign({ops:[],own:'biz'},o))}; crSave(r); };
  cr('fcr1','loan','Дорогой кредит',{bal0:'681916.61', sum:'700000', rate:'34.9', pmt:'45560', first:pvdAdd(td,40), day:pvdAdd(td,40).slice(8)});
  cr('fcr2','card','Платинум',{bal0:'158657.38', limit:'432000', day:'10', minf:'10200'});
  D.contracts.push({id:'fct1', customerId:cid, supplierId:J0.supplierId, basis:'Контракт № 1 от 01.12.2026', short:'Овощи 2027', maxSum:'10000000', dateTo:pvdAdd(td,365)}); dirty('contracts','fct1');
  const r={id:'fmn', title:'Счёт', bank:'Озон Банк', own:'Бизнес', kind:'man', cur:'RUB', ord:'1', arch:'', data:'{}'}; mnSetBal(r, 300000); mnSave(r);
  D.journal=D.journal.filter(x=>x.id!=='fn0'); dirty('journal','fn0',true); saveLocal(); return n; })()"""
async def main():
    srv("PropertiesService.getScriptProperties().setProperty('CLAUDE_KEY','sk-ant-test-key-000000000000'); 'ok'")
    HTML=re.sub(r'\}\)\(\);\s*</script>', 'window.T={ev:s=>eval(s)};})();</script>', urllib.request.urlopen(BASE+'/page').read().decode(), count=1)
    PH=os.environ.get('PH')=='1'; W=int(os.environ.get('W') or (390 if PH else 1440))
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':W,'height':860 if PH else 1000}, has_touch=PH, is_mobile=PH); pg=await ctx.new_page(); REQ=[]; pg.on('request',lambda q:REQ.append(q.post_data) if 'aiChat' in (q.post_data or '') else None); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/page', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML))
        async def login():
            await pg.goto(BASE+'/page'); await pg.wait_for_timeout(500)
            if await pg.locator('#fd-who [data-who="Даниил"]').is_visible(): await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter')
            await pg.wait_for_timeout(2500)
        await login()
        ev=lambda s: pg.evaluate("s=>T.ev(s)", s); tab=lambda t: pg.evaluate("t=>document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()", t)
        noH=lambda: pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        async def opened():
            await tab('profit'); await pg.wait_for_timeout(1600); await pg.click('#pv-seg [data-pv="debt"]'); await pg.wait_for_timeout(500); await pg.click('#mb-sw [data-dbv="find"]'); await pg.wait_for_timeout(1100)
        # разбор строки
        P=lambda s: ev("__fn.parse("+json.dumps(s)+")")
        x=await P('Альфа 500 000 под 28% на 12 мес'); ok((x['title'],x['sum'],x['rate'],x['term'],x['k'])==('Альфа','500000','28','12','bank'), f'разбор: {x}')
        x=await P('Брат 300к без процентов на полгода'); ok((x['title'],x['sum'],x['rate'],x['term'],x['k'])==('Брат','300000','0','6','ppl'), f'разбор: {x}')
        x=await P('Льготный заём 1,5 млн под 9,5% на 2 года'); ok((x['sum'],x['rate'],x['term'],x['k'])==('1500000','9.5','24','gov'), f'разбор: {x}')
        x=await P('Santander 10 000 € под 2% в месяц'); ok((x['title'],x['sum'],x.get('cur'),x['rate'])==('Santander','10000','EUR','24'), f'разбор: {x}')
        x=await P('Поговорить с Т-Банком'); ok(x['title']=='Поговорить с Т-Банком' and 'sum' not in x and x['k']=='bank', f'разбор: {x}')
        x=await P('Сбер 24/7 карта 200000 руб'); ok(x['sum']=='200000' and x['k']=='card', f'разбор: {x}')
        # пустой сайт: без ошибок
        await opened(); ok(N(await pg.text_content('#pv-debt h2')).startswith('Где взять деньги'), 'раздел открыт'); ok(await noH(), 'пустой раздел: без прокрутки вбок')
        ok(await pg.evaluate("(()=>{const i=document.querySelector('#mb-sw>i').getBoundingClientRect(), b=document.querySelector('#mb-sw .on').getBoundingClientRect(); return Math.abs(i.left-b.left)<3 && Math.abs(i.width-b.width)<4;})()"), 'подложка переключателя стоит ровно под кнопкой')
        ok(await pg.evaluate("[...document.querySelectorAll('#mb-sw button')].every(b=>b.scrollWidth<=b.clientWidth+1)"), 'подписи переключателя помещаются')
        # данные
        cid=await ev("(()=>{const D=__fd.D(), c=D.customers[0]; D.products.push({id:'pd-a', name:'Яблоки', code:'', unit:'кг', country:'', price:'100'}); dirty('products','pd-a'); D.prices[c.id]=D.prices[c.id]||{}; D.prices[c.id]['pd-a']='100'; Object.assign(D.draft,{id:'fn0', customerId:c.id, number:'', date:todayISO(), lines:[{productId:'pd-a',qty:'5000',price:'100',qOk:'5000'}]}); return c.id;})()")
        await tab('journal'); await tab('doc'); await pg.wait_for_timeout(400); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        ok(await ev(SEED)==9, 'данные для проверки: 9 накладных, 2 кредита, договор, счёт'); await pg.wait_for_timeout(2500); await opened()
        M=await ev("(()=>{const X=__fn.model(), t=taxOf(__fd.D().journal.find(j=>j.id==='fnd1').supplierId)/100; return {tax:t, safe:X.F.safe, avg:X.F.avg, pays:X.F.pays, U:X.U, P:X.P, A:X.A, need:X.need, sum:X.sum, mc:X.F.mc, daily:X.F.C.daily, days:pvdDiff(todayISO(),pvdAdd(todayISO(),365))};})()")
        avg=3*(500000*(1-M['tax'])-375000)-50000; ok(abs(M['avg']-avg)<1, f'средняя прибыль после личных {M["avg"]} = {avg}')
        ok(abs(M['pays']-55760)<0.01, f'платежи по кредитам 45 560 + 10 200 ({M["pays"]})'); ok(abs(M['safe']-(avg-55760)/2)<1, f'безопасный платёж — половина остатка ({M["safe"]})')
        ct=[u for u in M['U'] if u['id']=='ct:fct1']; exp=10000000/(365/30.4)*0.75*12/30; ok(ct and 0<=ct[0]['need']-exp<1000, f'оборот под договор {ct and ct[0]["need"]} ≈ {exp:.0f}')
        card=[s for s in M['P'] if s['id']=='a:card:fcr2']; ok(card and card[0]['sum']==273342, f'лимит карты 432 000 − 158 657,38 ({card})')
        own=[s for s in M['P'] if s['id']=='a:own']; ok(own and own[0]['sum']<=300000-M['daily']*7 and own[0]['sum']==int((min(300000,M['mc'])-round(M['daily']*7,2))/1000)*1000, f'свои свободные деньги с запасом ({own}, низшая точка {M["mc"]})')
        # быстрая запись
        await pg.fill('#fn-q','Альфа 500 000 под 28% на 12 мес'); await pg.wait_for_timeout(200); q=N(await pg.text_content('#fn-qp')); ok('500 000 ₽' in q and '28% годовых' in q, f'подсказка под строкой: {q}')
        await pg.press('#fn-q','Enter'); await pg.wait_for_timeout(700); c=pg.locator('.fnc', has_text='Альфа'); t=N(await c.text_content()); ok(await c.count()==1 and '500 000 ₽' in t and '28% годовых' in t, f'источник добавлен: {t[:120]}')
        pay=500000*(0.28/12)/(1-(1+0.28/12)**-12); ok(f'{round(pay):,}'.replace(',',' ') in t, f'платёж в месяц {pay:.0f}')
        ok('Ещё узнаю' in N(await pg.text_content('.fnkpi')) and '500 000' in N(await pg.text_content('[data-fnt="think"]')), 'идея — в «Ещё узнаю», а не в «Можно взять»')
        before=(await ev("__fn.model().sum")); await c.locator('[data-fnst="ok"]').click(); await pg.wait_for_timeout(800); ok(await ev("__fn.model().sum")==before+500000, '«Можно взять» — сумма вошла в расчёт')
        # дорогой кредит гасить дешёвыми деньгами: 34,9 против 28
        U=await ev("__fn.model().U"); rf=[u for u in U if u['id']=='cr:fcr1'][0]; ok(rf['need']==747000-(await ev('__fn.model().need')), f'погасить дорогой кредит: {rf["need"]}, экономия в месяц {rf["gain"]}')
        # заметка сохраняется сама
        await c.locator('[data-fnnote]').fill('Говорил с Ольгой, просят выписку'); await pg.wait_for_timeout(1400); ok('Ольгой' in await ev("JSON.stringify(__fd.D().mboard)"), 'заметка сохранилась сама'); await pg.fill('#fn-memo','Хочу второй фургон'); await pg.locator('#fn-memo').blur(); await pg.wait_for_timeout(400)
        # фоновое обновление не сбивает набор
        await c.locator('[data-fnnote]').focus(); await ev("drawProfit()"); await pg.wait_for_timeout(300); ok(await pg.evaluate("document.activeElement.dataset.fnnote!=null"), 'обновление данных не выбивает из поля'); await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(700)
        # план: своя сумма
        await pg.fill('#fn-amt','900000'); await pg.wait_for_timeout(900); X=await ev("(()=>{const X=__fn.model(); return {a:X.amt, t:X.pk.R.reduce((a,x)=>a+x.t,0)+X.pk.left, s:X.sp.R.reduce((a,x)=>a+x.t,0)+X.sp.left, ord:X.pk.R.map(x=>x.s.rate)};})()")
        ok(X['a']==900000 and abs(X['t']-900000)<0.01 and abs(X['s']-900000)<0.01, f'план сходится с суммой: {X}'); r=[1000 if v is None else v for v in X['ord']]; ok(r==sorted(r), 'сначала дешёвые деньги, без ставки — последними')
        ok(await pg.locator('#fn-b1 i').count()>=2 and await pg.locator('[data-fnreset]').count()==1, 'полосы нарисованы, есть «Вернуть расчёт сайта»')
        ok('больше безопасного' in N(await pg.text_content('#fn-ver')) or 'по силам' in N(await pg.text_content('#fn-ver')), 'вывод про платёж'); await pg.click('.fnterm [data-fnn="24"]'); await pg.wait_for_timeout(500); ok(await ev("__fn.model().n")==24, 'срок 24 мес.')
        await pg.click('[data-fnreset]'); await pg.wait_for_timeout(500); ok(await ev("__fn.model().my")is None, 'вернули расчёт сайта')
        # идея сайта
        await pg.locator('[data-fnidea]').first.click(); await pg.wait_for_timeout(600); ok(await pg.locator('.fnc').count()==2 and await pg.locator('[data-fnidea]').count()==8, 'идея добавлена и ушла из «Где ещё поискать»')
        # подробная форма
        await pg.click('[data-fnnew]'); await pg.wait_for_selector('#fn-dlg[open]'); await pg.wait_for_timeout(350); await pg.screenshot(path=f'{SHOT}/dlg{W}.png'); await pg.click('[data-fnk="ppl"]'); await pg.fill('#fne-t','Друг Костя'); await pg.fill('#fne-s','200000'); await pg.fill('#fne-r','0'); await pg.fill('#fne-n','6'); await pg.click('[data-fnes="ok"]')
        await pg.evaluate("d=>{const i=document.querySelector('#fne-e'); i.value=d;}", await ev("pvdAdd(todayISO(),3)")); await pg.click('#fn-dlg [data-fnd="save"]'); await pg.wait_for_timeout(800); ok(await pg.locator('.fnc',has_text='Друг Костя').count()==1, 'источник из формы'); ok(await ev("fnTasks().length")==1, 'за 3 дня до конца предложения — напоминание')
        # плитки открывают подробности
        for k,w in (('ok','Можно взять сейчас'),('power','Безопасный новый платёж'),('need','Овощи 2027'),('think','Овердрафт')):
            await pg.click(f'[data-fnt="{k}"]'); await pg.wait_for_selector('#fd-dcard[open]'); await pg.wait_for_timeout(300); ok(w in N(await pg.text_content('#fd-dcard')), f'плитка «{k}» → подробности'); 
            if k=='power': await pg.screenshot(path=f'{SHOT}/power{W}.png')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(450)
        # ИИ
        json.dump({"main":"Занимать можно, но немного: сначала соберите просроченное.","steps":[{"title":"Закупка под «Овощи 2027»","sum":250000,"from":"Друг Костя и свои деньги","why":"Нужно возить на 832 876 ₽ в месяц.","effect":"Прибыль до 141 000 ₽ в месяц.","risk":"средний"},{"title":"Погасить часть кредита под 34,9%","sum":200000,"from":"Альфа под 28%","why":"Кредит дороже новых денег.","effect":"Экономия 13 800 ₽ в год.","risk":"низкий"}],"avoid":["Не берите деньги с карты: ставка неизвестна."],"find":["Спросить банк про овердрафт."],"missing":["Ставка по карте «Платинум»."]}, open('/tmp/fn/ai.json','w'), ensure_ascii=False)
        await pg.click('[data-fnai]'); await pg.wait_for_timeout(2500); t=N(await pg.text_content('#fn-ai')); ok('соберите просроченное' in t and '250 000 ₽' in t and 'риск средний' in t, 'совет ИИ показан карточками')
        lc=json.loads(REQ[-1])['msgs'] if REQ else ''; ok('безопасный_платёж_в_месяц' in lc and 'Хочу второй фургон' in lc and 'Друг Костя' in lc and 'Дорогой кредит' in lc, 'ИИ получил источники, заметки, кредиты и расчёт сайта')
        await pg.locator('[data-fntask]').first.click(); await pg.wait_for_timeout(300); ok(await ev("getPrefs().tasks.some(x=>/Овощи 2027/.test(x.t))"), 'шаг совета — в «Мои задачи»')
        ok(await noH(), 'без прокрутки вбок'); await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(3500); await pg.screenshot(path=f'{SHOT}/main{W}.png', full_page=True)
        ok(await pg.evaluate("[...document.querySelectorAll('.fn .fncard, .fn .mnt, .fn button')].every(e=>{const r=e.getBoundingClientRect(); return !r.width || (r.left>=-1 && r.right<=innerWidth+1);})"), 'ничего не вылезает за край')
        # таблица и перезагрузка
        await pg.evaluate("__fd.flush && __fd.flush()"); await pg.wait_for_timeout(2500); ids=[v for r in sheet() for k,v in r.items() if str(v).startswith('fin-')]; ok('fin-ai' in ids and 'fin-cfg' in ids and sum(i.startswith('fin-s-') for i in ids)==3, f'всё в таблице: {ids}')
        await login(); await opened(); t=N(await pg.text_content('.fn')); ok('Альфа' in t and 'соберите просроченное' in t and await pg.input_value('#fn-memo')=='Хочу второй фургон', 'после перезагрузки всё на месте'); ok(await ev("mbRows().length")==0, 'старая «Доска денег» этих строк не видит')
        # удалить и вернуть
        c=pg.locator('.fnc',has_text='Друг Костя'); await c.locator('.fnh').click(); await pg.wait_for_timeout(500); await c.locator('[data-fndel]').click(); await c.locator('[data-fndel]').click(); await pg.wait_for_timeout(500); ok(await pg.locator('.fnc',has_text='Друг Костя').count()==0, 'удалён в два нажатия')
        await pg.locator('button:visible', has_text='Вернуть').last.click(); await pg.wait_for_timeout(700); ok(await pg.locator('.fnc',has_text='Друг Костя').count()==1, 'вернули')
        # взял → кредит
        c=pg.locator('.fnc',has_text='Альфа'); await c.locator('.fnh').click(); await pg.wait_for_timeout(500); await c.locator('[data-fnst="taken"]').click(); await pg.wait_for_timeout(700); ok(await pg.locator('.fnc',has_text='Альфа').count()==0, '«Взял» — уходит из списка'); await pg.click('[data-fnarch]'); await pg.wait_for_timeout(400)
        c=pg.locator('.fnc',has_text='Альфа'); await c.locator('.fnh').click(); await pg.wait_for_timeout(500); await c.locator('[data-fntake]').click(); await pg.wait_for_selector('#cr-dlg[open]'); await pg.wait_for_timeout(300)
        ok(await pg.input_value('#cre-title')=='Альфа' and await pg.evaluate("document.querySelector('#cre-bal0').value")=='500000' and await pg.input_value('#cre-rate')=='28' and await pg.input_value('#cre-end')!='', 'форма кредита уже заполнена')
        ok(not errs, f'ошибок на странице нет {errs[:3]}'); await b.close()
    print('ПРОВАЛОВ:', len(fails)); [print(' -',f) for f in fails]
asyncio.run(main())

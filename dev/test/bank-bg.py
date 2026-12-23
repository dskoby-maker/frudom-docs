"""Комиссии за банковские гарантии из списаний Т-Бизнеса сами попадают в «Расходы и доходы»; вписанное руками не задваивается; переводы себе, залоги, возвраты не берутся; удалённое не возвращается. На чистом сервере."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
P=os.environ.get('PORT','8787'); B=f'http://localhost:{P}'
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(code): return json.loads(urllib.request.urlopen(urllib.request.Request(B+'/eval', data=code.encode(), method='POST')).read())
def dump(t): return json.load(urllib.request.urlopen(B+'/dump')).get(t) or [[]]
TOK='tok-test-suhoverhova-000000000001'; n=0
def op(d,s,p,inn='0000000000',name='ПАО БАНК УРАЛСИБ',t='Debit'):
    global n; n+=1; return {'operationId':f'g{n}','operationDate':d+'T09:00:00Z','typeOfOperation':t,'accountAmount':s,'payPurpose':p,'counterParty':{'inn':inn,'name':name}}
def g(d,s): return op(d,s,f'Оплата комиссии (вознаграждения) за предоставление Гарантии № 9991-4R1/27{n:05d}. НДС не облагается.')
ops=[g('2026-12-01',1200)]+[g('2026-12-02',1200) for _ in range(3)]+[g('2026-12-03',s) for s in (1200,1200,1200,7931.53,1200,1800,1200)]+[g('2026-12-07',1200) for _ in range(2)] \
  +[g('2026-12-08',s) for s in (1200,1200,1200,5712.34)]+[g('2026-12-10',1200) for _ in range(7)]+[g('2026-12-11',1800)]+[g('2026-12-14',s) for s in (1200,1800,1200,1200,1200,1200)] \
  +[g('2026-12-15',1200) for _ in range(4)]+[g('2026-12-17',s) for s in (1800,1200)]+[g('2026-12-22',s) for s in (1800,1800,1200,1800,1200,1200)]
bad=[op('2026-12-21',5000,'Перевод собственных средств. НДС не облагается','500100732259','ИП Скобёлкин'), op('2026-12-21',324.6,'Перевод между своими счетами'),
  op('2026-12-20',9000,'Возврат оплаты комиссии за предоставление гарантии'), op('2026-12-20',50000,'Обеспечение исполнения контракта № 5. Без НДС'), op('2026-12-20',7000,'Оплата за гарантийный ремонт'),
  op('2026-12-20',60000,'Выплата по требованию по банковской гарантии № 1, оплата'), op('2026-12-20',300,'Комиссия за использование овердрафта'), op('2026-12-20',42178.5,'Оплата счёта по ДЛ'), op('2026-12-20',1200,'Оплата комиссии за предоставление Гарантии № 5',t='Credit')]
man=[('2026-12-02','3600'),('2026-12-03','15731'),('2026-12-08','9312.34'),('2026-12-09','1250'),('2026-12-10','7200'),('2026-12-14','2400'),('2026-12-14','5400'),('2026-12-15','4800')]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH")); vw=390 if os.environ.get('PH') else 1300
    ctx=await b.new_context(viewport={'width':vw,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(B+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    sid=await pg.evaluate("__fd.D().suppliers[0].id"); ev("__tb="+json.dumps({'tokens':{TOK:{'accounts':['40802810000000000001'],'ops':ops+bad}}}))
    ev("upsertList_('pother',{upsert:"+json.dumps([{'id':f'm{i}','date':d,'kind':'Расход','sum':s,'note':'Банковские гарантии','cat':'c-bank','catName':'Кредиты','by':'Даниил','at':d+'T12:00:00.000Z'} for i,(d,s) in enumerate(man)])+"})")
    ev("PropertiesService.getScriptProperties().setProperty('TB_KEYS',"+json.dumps(json.dumps({sid:{'k':TOK,'acc':['40802810000000000001'],'last':'','err':''}}))+")")
    async def load():
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500); await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"bank\"]').click()"); await pg.wait_for_timeout(5000)
    bg="__fd.D().pother.filter(x=>/^bg-/.test(x.id)).map(x=>[x.date,+x.sum,x.note,x.kind,x.cat,x.by,x.supplierId]).sort()"
    await load(); L=await pg.evaluate(bg); print(json.dumps(L,ensure_ascii=False)[:900])
    by={}; [by.__setitem__(x[0],round(by.get(x[0],0)+x[1],2)) for x in L]
    ok(by=={'2026-12-07':2400,'2026-12-10':1200,'2026-12-11':1800,'2026-12-17':3000,'2026-12-22':9000}, f'записано только невписанное: {by}')
    ok(all(x[3]=='Расход' and x[4]=='c-bank' and x[2].startswith('Банковские гарантии № 9991-4R1/27') and x[5]=='банк' for x in L), 'вид, категория, номер гарантии')
    fx=await pg.evaluate("(()=>{const r=__fx.calc?__fx.calc():null; return r?JSON.stringify(r).includes('банко'):null})()"); print('   fx', fx)
    t=await pg.text_content('#pv-bank .pvhead'); ok('Комиссии за банковские гарантии' in t, 'пояснение в «Поступлениях»')
    await pg.wait_for_timeout(2500); d=dump('Прочие доходы и расходы'); h=d[0]; ids=[r[h.index('ID (не менять)')] for r in d[1:]]
    ok(len([i for i in ids if i.startswith('bg-')])==len(L) and len(ids)==len(set(ids)), 'в таблице столько же, без повторов')
    await load(); ok(await pg.evaluate(bg)==L, 'повторное обновление ничего не добавило')
    # новый платёж в тот же день
    ev("__tb.tokens['"+TOK+"'].ops.push("+json.dumps(op('2026-12-22',5620,'Оплата вознаграждения за предоставление гарантии в соответствии с заявлением № ЭГ-1111111/26',name='АО КБ СОКОЛОВСКИЙ'))+")")
    await pg.evaluate("document.querySelector('#pv-bank [data-bn=\"sync\"]').click()"); await pg.wait_for_timeout(3000)
    ok(len(await pg.evaluate(bg))==len(L)+1, 'новый платёж добавился по кнопке «Обновить из банка»')
    # удаление руками
    x=await pg.evaluate("__fd.D().pother.find(x=>/^bg-/.test(x.id)&&+x.sum===5620).id")
    await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"fin\"]').click()"); await pg.wait_for_timeout(500); await pg.evaluate(f"pvItemOpen(__fd.D().pother.find(x=>x.id==='{x}'))") if await pg.evaluate("typeof pvItemOpen==='function'") else await pg.evaluate("(()=>{const D=__fd.D(); D.pfv.fo={cats:true,list:true}; D.pfv.fv='cal'; D.pfv.fday=''; document.querySelector('#pv-seg [data-pv=\"fin\"]').click();})()")
    await pg.wait_for_timeout(500)
    if not await pg.locator('#fd-dcard [data-pvi="del"]').count(): await pg.evaluate(f"document.querySelector('#pv-fin [data-pvx=\"{x}\"]').click()"); await pg.wait_for_timeout(500)
    await pg.screenshot(path=os.environ.get('SHOTS','/tmp')+'/bg-item.png')
    await pg.locator('#fd-dcard [data-pvi="del"]').click(); await pg.locator('#fd-dcard [data-pvi="del"]').click(); await pg.wait_for_timeout(2500)
    ok(not await pg.evaluate(f"__fd.D().pother.some(y=>y.id==='{x}')"), 'запись удалена')
    await load(); ok(await pg.evaluate(bg)==L, 'удалённая запись не вернулась')
    # повтор руками — подсказка
    await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"fin\"]').click()"); await pg.wait_for_timeout(400); await pg.evaluate("document.querySelector('#pv-fin [data-pva=\"exp\"]').click()"); await pg.wait_for_timeout(500)
    await pg.fill('#pvi-date','2026-12-22'); await pg.fill('#pvi-note','Банковские гарантии'); await pg.fill('#pvi-sum','9000'); await pg.evaluate("document.querySelector('#fd-dcard [data-pvi=\"save\"]').click()"); await pg.wait_for_timeout(500)
    ok('уже есть' in await pg.text_content('#pvi-dup') and 'Всё равно' in await pg.text_content('#fd-dcard [data-pvi="save"]'), 'то же одной суммой — сайт переспросил до записи')
    await pg.evaluate("document.querySelector('#fd-dcard [data-pvi=\"save\"]').click()"); await pg.wait_for_timeout(700)
    t=await pg.evaluate("[...document.querySelectorAll('#fd-toasts .fd-toast')].map(x=>x.textContent).join(' | ')"); ok('Похоже на повтор' in t, 'вписали руками то же — подсказка')
    await pg.screenshot(path=os.environ.get('SHOTS','/tmp')+'/bg-fin.png')
    await pg.evaluate("[...document.querySelectorAll('#fd-toasts button')].find(b=>/Убрать мою/.test(b.textContent)).click()"); await pg.wait_for_timeout(500)
    ok(not await pg.evaluate("__fd.D().pother.some(y=>+y.sum===9000)"), '«Убрать мою запись» работает')
    ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'нет прокрутки вбок'); ok(not errs, f'ошибок страницы нет {errs[:2]}')
    await b.close()
  print('ПРОВАЛЕНО: '+str(len(fails)) if fails else 'ВСЁ ОК')
asyncio.run(main())

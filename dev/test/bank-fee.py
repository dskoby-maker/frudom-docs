"""Услуги банка (обслуживание, пакеты, оповещения, комиссии за переводы) из Т-Бизнеса сами попадают в «Расходы и доходы»; остальные списания не берутся; ручное не задваивается, удалённое не возвращается. На чистом сервере."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
P=os.environ.get('PORT','8787'); B=f'http://localhost:{P}'
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(code): return json.loads(urllib.request.urlopen(urllib.request.Request(B+'/eval', data=code.encode(), method='POST')).read())
TOK='tok-test-suhoverhova-000000000001'; n=0
def op(d,s,p,inn='7710140679',name='АО «ТБанк»',t='Debit',cat='fee'):
    global n; n+=1; return {'operationId':f'f{n}','operationDate':d+'T09:00:00Z','typeOfOperation':t,'category':cat,'accountAmount':s,'payPurpose':p,'counterParty':{'inn':inn,'name':name}}
good=[op('2026-12-27',1990,'Плата за обслуживание счета. Договор 1234567890'), op('2026-12-27',990,'Плата за пакет "Межбанки - без комиссии". Договор 1234567890'), op('2026-12-27',99,'Плата за предоставление услуги SMS-банк. Договор 1234567890',cat=''),
  op('2026-12-28',49,'Комиссия за внешний банковский перевод. Договор № 1234567890'), op('2026-12-28',49,'Комиссия за внешний банковский перевод. Договор № 1234567890')]
hand=op('2026-12-05',490,'Комиссия за внешний банковский перевод. Договор № 1234567890')
bad=[op('2026-11-27',1990,'Обслуживание основного расчетного счета'), op('2026-12-20',300,'Комиссия за использование овердрафта'), op('2026-12-20',9000,'Погашение задолженности по кредиту'), op('2026-12-20',700,'Оплата процентов по договору'),
  op('2026-12-24',47.12,'Погашение разрешенного овердрафта 1234567890',cat='creditPaymentOuter'), op('2026-12-24',15000,'Плата за товар по карте',cat='cardOperation'), op('2026-12-20',5000,'Перевод собственных средств'), op('2026-12-20',1200,'Оплата комиссии за предоставление Гарантии № 5'), op('2026-12-20',8000,'Комиссия за услуги агента','7700000001','ООО Ромашка',cat='contragent'),
  op('2026-12-20',42000,'Оплата по счёту № 5 за овощи','7700000001','ООО Ромашка',cat='contragent'), op('2026-12-20',49,'Возврат комиссии за перевод',t='Credit')]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH")); ctx=await b.new_context(viewport={'width':390 if os.environ.get('PH') else 1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(B+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    sid=await pg.evaluate("__fd.D().suppliers[0].id"); ev("__tb="+json.dumps({'tokens':{TOK:{'accounts':['40802810000000000001'],'ops':good+[hand]+bad}}}))
    ev("upsertList_('pother',{upsert:"+json.dumps([{'id':'m1','date':'2026-12-05','kind':'Расход','sum':'490','note':'Комиссия банка','cat':'c-bank','by':'Даниил','at':'2026-12-05T12:00:00.000Z'}])+"})")
    ev("PropertiesService.getScriptProperties().setProperty('TB_KEYS',"+json.dumps(json.dumps({sid:{'k':TOK,'acc':['40802810000000000001'],'last':'','err':''}}))+")")
    async def load():
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500); await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"bank\"]').click()"); await pg.wait_for_timeout(5000)
    q="__fd.D().pother.filter(x=>/^bf-/.test(x.id)).map(x=>[x.date,+x.sum,x.note,x.kind,x.by,x.id,x.cat]).sort()"
    await load(); L=await pg.evaluate(q); print(json.dumps(L,ensure_ascii=False))
    ok(sorted(x[5] for x in L)==sorted('bf-'+o['operationId'] for o in good), 'записаны ровно услуги банка с 1 декабря, ручная не задвоена')
    ok(sum(x[1] for x in L)==3177 and all(x[3]=='Расход' and x[4]=='банк' and x[6] and x[2].startswith('Банк: ') and '1234567890' not in x[2] for x in L), 'сумма, вид, категория, название без номера договора')
    ok(await pg.evaluate("__fd.D().pother.filter(x=>/^bg-/.test(x.id)).length")==1, 'гарантия — своей записью, один раз')
    ok('услуги банка' in await pg.text_content('#pv-bank .pvhead') and '${' not in await pg.text_content('#pv-bank .pvhead'), 'пояснение в «Поступлениях»')
    await load(); ok(await pg.evaluate(q)==L, 'повторное обновление ничего не добавило')
    x='bf-'+good[2]['operationId']
    await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"fin\"]').click()"); await pg.wait_for_timeout(800)
    await pg.evaluate("(()=>{const f=__fd.D().pfv; f.fv='sheet'; f.fday=''; f.m='2026-12'; document.querySelector('#pv-seg [data-pv=\"fin\"]').click();})()"); await pg.wait_for_timeout(1000)
    await pg.screenshot(path=os.environ.get('SHOTS','/tmp')+'/bf-list'+('-ph' if os.environ.get('PH') else '')+'.png', full_page=True)
    await pg.evaluate(f"document.querySelector('#pv-fin [data-pvx=\"{x}\"]').click()"); await pg.wait_for_timeout(600)
    await pg.locator('#fd-dcard [data-pvi="del"]').click(); await pg.locator('#fd-dcard [data-pvi="del"]').click(); await pg.wait_for_timeout(2500)
    await load(); ok(len(await pg.evaluate(q))==len(L)-1, 'удалённая запись не вернулась')
    ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'нет прокрутки вбок'); ok(not errs, f'ошибок страницы нет {errs[:2]}')
    await b.close()
  print('ПРОВАЛЕНО: '+str(len(fails)) if fails else 'ВСЁ ОК')
asyncio.run(main())

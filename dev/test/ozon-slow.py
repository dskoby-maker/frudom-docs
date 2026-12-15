"""Озон-помощник: товар без продаж 7 дней — цена −5% раз в 2 дня, не ниже маржи 15%, вход в акции с маржой не ниже 15%; «История» Озона с отменой.
Запуск: PORT=8787 node test/server.js & ; PORT=8787 python3 test/ozon-slow.py (на чистом сервере, PH=1 — телефон)"""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
y=(datetime.date.today()-datetime.timedelta(days=1)).isoformat()
oz={'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},
    'products':[{'sku':333,'id':9001,'offer_id':'финики','name':'Финики Королевские'},{'sku':444,'id':9002,'offer_id':'изюм','name':'Изюм'}],
    'actions':[{'id':2,'title':'Скидки недели','date_end':'2099-01-01T00:00:00Z'}], 'aprod':{}, 'acand':{'2':[]},
    'prices':{'финики':{'price':2500,'old_price':3000,'min_price':0,'pid':9001},'изюм':{'price':600,'old_price':0,'min_price':0,'pid':9002}},
    'api':{'/v4/posting/fbs/list':{'result':{'postings':[],'has_next':False}},
           '/v3/posting/fbo/list':{'result':{'postings':[{'created_at':y+'T10:00:00Z','status':'delivered','products':[{'offer_id':'изюм','name':'Изюм','quantity':1,'price':{'amount':600}}]}],'has_next':False}},
           '/v4/product/info/stocks':{'items':[{'offer_id':'финики','stocks':[{'type':'fbo','present':5}]},{'offer_id':'изюм','stocks':[{'type':'fbo','present':4}]}],'cursor':''}}}
G={'финики':{'n':'Финики Королевские','c':1000,'r':0.3,'fix':200,'p0':1919,'pt':2000,'t':1},'изюм':{'n':'Изюм','c':100,'r':0.3,'fix':50,'p0':240,'pt':300}}
def setup():
    ev("__oz="+json.dumps(oz, ensure_ascii=False)+"; __ozCalls=[]; __trig=[]; ozKeysSet_({s1:{n:'ФД',c:'123456',k:'aaaa-bbbb-cccc-dddd-eeee-ffff'}});"
       "PropertiesService.getScriptProperties().setProperty('OZ_AGENT', JSON.stringify({on:true, mode:'auto', max:10, pm:{on:true}}));"
       "ozAgEdit_(s=>{ s.guard={at:new Date().toISOString(), by:'Даниил', rate:0.08, target:50, items:"+json.dumps(G, ensure_ascii=False)+"}; s.skip={}; s.log=[]; }); 1")
async def main():
    setup()
    r=json.loads(evj("ozAgentTick()"))
    P=evj("__oz.prices")
    ok(P['финики']['price']==2422, f"финики (нет заказов 7 дней, 5 шт на складе): 2500 → 2422 ₽ — граница маржи 15,5% ({P['финики']['price']})")
    ok(P['изюм']['price']==600, 'изюм продавался вчера — цену не трогает')
    lg=evj("ozAgGet_().log"); d=[x for x in lg if x['k']=='down']
    ok(len(d)==1 and d[0]['prev']==2500 and 'не ниже 15%' in d[0]['why'] and 'дошли до границы' in d[0]['why'], f"в журнале помощника — «down» с причиной ({d[0]['why'] if d else lg})")
    ok(r.get('sl',{}).get('n')==1 and r['sl']['done']==1, f"итог проверки: не продаётся 1, снижено 1 ({r.get('sl')})")
    evs=evj("readEvents_(30)"); ok(any(e['user']=='Озон-помощник' and 'Снизил цену (нет продаж)' in e['text'] for e in evs), 'в «Событиях» — «Снизил цену (нет продаж)»')
    # повтор сразу — ждёт 2 дня
    json.loads(evj("ozAgentTick()")); ok(evj("__oz.prices")['финики']['price']==2422, 'повторная проверка сразу — не снижает (раз в 2 дня)')
    # через 2 дня: уже на границе — ниже не опускает
    ev("ozAgEdit_(s=>{ s.skip={}; }); 1"); r=json.loads(evj("ozAgentTick()"))
    ok(evj("__oz.prices")['финики']['price']==2422 and len(r['sl']['floor'])==1, f"на границе маржи — ниже не опускает ({r['sl']})")
    # акция: кандидат с маржой 12,9% — не входит; 16% — входит, т.к. не продаётся
    ev("__oz.acand['2']=[{id:9001, price:2422, action_price:0, max_action_price:2300}]; ozAgEdit_(s=>{ s.skip={}; }); 1"); evj("ozAgentTick()")
    ok(not evj("__oz.aprod['2']||[]"), 'в акцию по 2300 ₽ (маржа 12,9%) — не входит')
    ev("__oz.prices['финики'].price=2600; __oz.acand['2']=[{id:9001, price:2600, action_price:0, max_action_price:2450}]; ozAgEdit_(s=>{ s.skip={}; s.guard.target=500; }); 1"); evj("ozAgentTick()")
    a=evj("__oz.aprod['2']||[]"); ok(any(x['id']==9001 for x in a), f'не продаётся → вошёл в акцию по 2450 ₽ (маржа 16%) ({a})')
    lg=evj("ozAgGet_().log"); on=[x for x in lg if x['k']=='on']; ok(on and 'не продаётся' in on[0]['why'], 'причина «не продаётся» в журнале')
    ok(evj("__oz.prices")['финики']['price']==2600, 'в ту же проверку, что вошёл в акцию, цену не снижает')
    # история и отмена — на сайте
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("localStorage.setItem('frudom-ozwag','1')"); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon')}catch(e){}")
        await pg.click('#fd-who [data-who="Склад"]'); await pg.fill('#fd-pass','4444'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__oz.setPref('ozCost', {'финики':1000, 'изюм':120})"); await pg.wait_for_timeout(2500)
        evs=evj("readEvents_(40)"); ok(any(e['user']=='Склад' and 'Себестоимость «изюм»' in e['text'] for e in evs), f"смена себестоимости Таней записана в «События»")
        await pg.evaluate("location.hash='#ozon'"); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]')&&document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(1200)
        await pg.click('#oz [data-ozv2="hist"]'); await pg.wait_for_timeout(2000)
        t=await pg.inner_text('#ozh')
        ok('История Озона' in t and 'Помощник' in t and 'Снизил цену (нет продаж)' in t, 'раздел «История»: действия помощника')
        ok('Себестоимость «изюм»' in t and 'Таня (Склад)' in t, 'в «Истории» — кто поменял себестоимость')
        await pg.click('#ozh [data-ozhw="bot"]'); await pg.wait_for_timeout(300); t=await pg.inner_text('#ozh')
        ok('Себестоимость «изюм»' not in t and 'Снизил' in t, 'фильтр «Помощник»'+('' if 'Снизил' in t else t[:600]))
        await pg.click('#ozh [data-ozhk="act"]'); await pg.wait_for_timeout(300); t=await pg.inner_text('#ozh')
        ok('Добавил в акцию' in t and 'Снизил' not in t, 'фильтр «Акции»'+('' if 'Добавил в акцию' in t else t[:600]))
        await pg.click('#ozh [data-ozhk="price"]'); await pg.wait_for_timeout(300)
        bt=pg.locator('#ozh .ozh-r:has-text("Снизил цену") [data-ozhu]').first; ok(await bt.count()==1, 'у снижения цены — «Отменить»')
        await bt.click(); await pg.wait_for_timeout(200); ok('Точно' in await pg.locator('#ozh .ozh-r:has-text("Снизил цену") [data-ozhu]').first.inner_text(), 'отмена — в два нажатия')
        await pg.locator('#ozh .ozh-r:has-text("Снизил цену") [data-ozhu]').first.click(); await pg.wait_for_timeout(2500)
        ok(evj("__oz.prices")['финики']['price']==2500, f"отмена вернула цену 2500 ₽ ({evj('__oz.prices')['финики']['price']})")
        t=await pg.inner_text('#ozh'); ok('отменено' in t, 'запись помечена «отменено»')
        sk=evj("ozAgGet_().skip"); ok(sk.get('sl|финики',0)>0, 'после отмены — 2 недели товар не трогается')
        await pg.fill('#ozh-q','изюм'); await pg.wait_for_timeout(300)
        await pg.click('#ozh [data-ozhw="all"]'); await pg.click('#ozh [data-ozhk="all"]'); await pg.wait_for_timeout(300)
        t=await pg.inner_text('#ozh'); ok('изюм' in t.lower() and 'Финики' not in t, 'поиск по истории')
        await pg.click('#oz [data-ozv2="price"]'); await pg.wait_for_timeout(1500)
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=vw[0], f'нет прокрутки вбок ({sw})')
        ok(not errs, f'ошибок на странице нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё ок' if not fails else f'ошибок {len(fails)}: '+'; '.join(fails))
asyncio.run(main())

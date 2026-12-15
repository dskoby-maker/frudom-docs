"""Своя маржа товара (например 0% — продать по себестоимости): помощник держит её вместо 15–20%,
снижает цену после 3 дней без заказов (не ниже своей маржи), входит в акции с маржой не ниже неё, поднимает до неё, если ниже.
Сайт: «Своя маржа для этого товара» в карточке «Цены и остатки», в guard уходит mm/lo/hi. На чистом сервере; PH=1 — телефон."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
d4=(datetime.datetime.now(datetime.UTC)-datetime.timedelta(days=4)).strftime('%Y-%m-%dT10:00:00Z')
oz={'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},
    'products':[{'sku':333,'id':9001,'offer_id':'финики','name':'Финики'},{'sku':444,'id':9002,'offer_id':'изюм','name':'Изюм'}],
    'actions':[{'id':2,'title':'Бустинг','date_end':'2099-01-01T00:00:00Z'}], 'aprod':{}, 'acand':{'2':[]},
    'prices':{'финики':{'price':2500,'old_price':0,'min_price':0,'pid':9001},'изюм':{'price':600,'old_price':0,'min_price':0,'pid':9002}},
    'api':{'/v4/posting/fbs/list':{'result':{'postings':[],'has_next':False}},
           '/v3/posting/fbo/list':{'result':{'postings':[{'created_at':d4,'in_process_at':d4,'status':'delivered','products':[{'offer_id':a,'name':a,'quantity':1,'price':{'amount':p}}]} for a,p in (('финики',2500),('изюм',600))],'has_next':False}},
           '/v4/product/info/stocks':{'items':[{'offer_id':'финики','stocks':[{'type':'fbo','present':5}]},{'offer_id':'изюм','stocks':[{'type':'fbo','present':4}]}],'cursor':''}}}
G={'финики':{'n':'Финики','c':1000,'r':0.3,'fix':200,'p0':1839,'pt':2000,'mm':1,'lo':0,'hi':0},'изюм':{'n':'Изюм','c':100,'r':0.3,'fix':50,'p0':240,'pt':300}}
def setup(g):
    ev("__oz="+json.dumps(oz, ensure_ascii=False)+"; __ozCalls=[]; __trig=[]; ozKeysSet_({s1:{n:'ФД',c:'123456',k:'aaaa-bbbb-cccc-dddd-eeee-ffff'}});"
       "PropertiesService.getScriptProperties().setProperty('OZ_AGENT', JSON.stringify({on:true, mode:'auto', max:10, pm:{on:true}}));"
       "PropertiesService.getScriptProperties().deleteProperty('OZ_SUM_FILE');"
       "ozAgEdit_(s=>{ s.guard={at:new Date().toISOString(), by:'Даниил', rate:0.08, target:50, items:"+json.dumps(g, ensure_ascii=False)+"}; s.skip={}; s.log=[]; }); 1")
async def main():
    ok(evj("CODE_VER")==83, "Code.gs 83")
    setup(G); r=json.loads(evj("ozAgentTick()")); P=evj("__oz.prices")
    ok(P['финики']['price']==2375, f"финики (своя маржа 0%, нет заказов 4 дня): 2500 → 2375 ({P['финики']['price']})")
    ok(P['изюм']['price']==600, 'изюм (обычная маржа, 4 дня без заказов — меньше 7) — не трогает')
    lg=evj("ozAgGet_().log"); d=[x for x in lg if x['k']=='down']; ok(d and 'своя маржа 0%' in d[0]['title'] and 'не ниже 0%' in d[0]['why'], f"в журнале — «своя маржа 0%» ({d and (d[0]['title'], d[0]['why'])})")
    mn=[x for x in lg if x['k']=='min' and x['art']=='финики']; ok(mn and mn[0]['ap']<=1839, f"минимальная цена — по марже 0% ({mn and mn[0]['ap']})")
    # снижается до границы 0,5% (1853) и не ниже
    for _ in range(8): ev("ozAgEdit_(s=>{ s.skip={}; }); 1"); evj("ozAgentTick()")
    ok(evj("__oz.prices")['финики']['price']==1853, f"дошла до цены при марже 0,5% и ниже не опускает ({evj('__oz.prices')['финики']['price']})")
    # акция: по 1900 маржа ≈2% — для своей маржи 0% входит (обычный товар — нет)
    ev("__oz.prices['финики'].price=2400; __oz.acand['2']=[{id:9001, price:2400, action_price:0, max_action_price:1900},{id:9002, price:600, action_price:0, max_action_price:200}]; ozAgEdit_(s=>{ s.skip={}; }); 1"); evj("ozAgentTick()")
    a=evj("__oz.aprod['2']||[]"); ok(any(x['id']==9001 for x in a) and not any(x['id']==9002 for x in a), f"в бустинг по 1900 ₽ (маржа ≈2%) — вошли финики, изюм — нет ({a})")
    # своя маржа 10%: цена ниже — поднимает до неё
    G2=dict(G); G2['финики']=dict(G['финики'], lo=0.1, hi=0.1); setup(G2); ev("__oz.prices['финики'].price=1900; __oz.api['/v3/posting/fbo/list'].result.postings[0].created_at=new Date().toISOString(); __oz.api['/v3/posting/fbo/list'].result.postings[0].in_process_at=new Date().toISOString(); 1")
    evj("ozAgentTick()"); ok(evj("__oz.prices")['финики']['price']==2177, f"своя маржа 10%: 1900 → 2177 ({evj('__oz.prices')['финики']['price']})")
    # сайт
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    T=datetime.date.today(); ago=(datetime.datetime.now(datetime.UTC)-datetime.timedelta(days=3)).isoformat().replace('+00:00','Z')
    api={'/v3/product/list':{'result':{'items':[{'product_id':9002,'offer_id':'курага'}],'total':1,'last_id':''}},
      '/v3/product/info/list':{'items':[{'id':9002,'name':'Курага 1 кг','offer_id':'курага','sku':444,'price':'900'}]},
      '/v4/product/info/stocks':{'items':[{'product_id':9002,'stocks':[{'type':'fbo','present':44,'reserved':0}]}],'cursor':''},
      '/v5/product/info/prices':{'items':[{'product_id':9002,'offer_id':'курага','price':{'price':'900','old_price':'0','min_price':'0','marketing_seller_price':'900'},'commissions':{'sales_percent_fbo':30}}],'cursor':''},
      '/v3/posting/fbo/list':{'result':{'postings':[],'has_next':False,'cursor':''}},'/v4/posting/fbs/list':{'result':{'postings':[],'has_next':False}},'/v1/actions':{'result':[]},
      '/v3/supply-order/list':{'order_ids':[77],'last_id':''},
      '/v3/supply-order/get':{'orders':[{'order_id':77,'order_number':'2000076996117','created_date':ago,'state':'REPORTS_CONFIRMATION_AWAITING','supplies':[{'supply_id':5,'bundle_id':'b1','state':'REPORTS_CONFIRMATION_AWAITING'}]}]},
      '/v1/supply-order/bundle':{'items':[{'sku':444,'offer_id':'курага','name':'Курага','quantity':44}]},'/v1/supply-order/act/product/get':{'supply_acts':[]}}
    ev("__oz="+json.dumps({'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},'api':api,'products':[]}, ensure_ascii=False)+"; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon');['frudom-oz-prc','frudom-oz-sup'].forEach(k=>localStorage.removeItem(k))}catch(e){}")
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__ozw.prefs({ozCost:{'курага':300}, ozOwn:{}})")
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(3000)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#oz [data-ozv2="price"]'); await pg.wait_for_timeout(5000)
        await pg.click('#ozw [data-ozwo="9002"]'); await pg.wait_for_timeout(400)
        t=await pg.inner_text('#ozw [data-ozwid="9002"]'); ok('Своя маржа для этого товара'.lower() in t.lower() and 'Как у всех' in t, 'в карточке — «Своя маржа для этого товара»')
        ok('Уже едет' not in t, 'поставка на приёмке/с актом — не считается «едет» (товар уже на складе)')
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwmg="0"]'); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("__oz.prefs().ozMg['курага']")==0, 'своя маржа 0% сохранилась (ozMg)')
        t=await pg.inner_text('#ozw [data-ozwid="9002"]'); ok('держит маржу' in t and 'цель 0%' in t, 'подсказка и метка «цель 0%»')
        g=await pg.evaluate("__ozw.guard()['курага']"); ok(g and g.get('mm')==1 and g.get('lo')==0 and g['R20']==g['p0'], f'guard: mm=1, lo=0, цена цели = без убытка ({g})')
        # другая: 3%
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwmg="c"]'); await pg.fill('#ozw [data-ozwmgi="курага"]','3'); await pg.press('#ozw [data-ozwmgi="курага"]','Enter'); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("__oz.prefs().ozMg['курага']")==3, 'своя маржа 3% (поле «Другая»)')
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwmg=""]'); await pg.wait_for_timeout(500)
        ok('курага' not in (await pg.evaluate("__oz.prefs().ozMg")), '«Как у всех» снимает свою маржу')
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=vw[0], f'без прокрутки вбок ({sw})')
        if os.environ.get('SHOT'):
            await pg.click('#ozw [data-ozwid="9002"] [data-ozwmg="0"]'); await pg.wait_for_timeout(500)
            await pg.evaluate("document.querySelector('#ozw .ozw-mg').scrollIntoView({block:'center'})"); await pg.screenshot(path=os.environ['SHOT'])
        ok(not errs, 'без ошибок JS '+str(errs[:3]))
        await b.close()
    print('ошибок:', len(fails)); exit(1 if fails else 0)
asyncio.run(main())

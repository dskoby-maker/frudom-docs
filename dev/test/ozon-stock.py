"""Озон → «Цены и остатки» → «Склад Озона · FBO»: осталось (минус резерв), продажи в день по заказам, на сколько хватит,
сколько привезти (запас + 7 дней на дорогу − осталось − едет по «Поставкам»), подсветка «меньше 10 шт», товар Тани отдельно,
плитка, фильтр «Мало на складе», блок в карточке товара, «Скопировать список». PH=1 — телефон."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    now=datetime.datetime.now(datetime.UTC); iso=lambda d:(now-datetime.timedelta(days=d)).isoformat().replace('+00:00','Z')
    po=lambda d,art,q,st='delivered':{'status':st,'created_at':iso(d),'in_process_at':iso(d),'products':[{'offer_id':art,'quantity':q,'price':'500'}],'financial_data':{'products':[{'commission_amount':100*q}]}}
    prods=[(9001,'финики','Финики 1 кг',333),(9002,'курага','Курага 1 кг',444),(9003,'рис','Рис Лазер 1 кг',555),(9004,'миндаль','Миндаль 500 г',666)]
    api={
      '/v3/product/list':{'result':{'items':[{'product_id':i,'offer_id':a} for i,a,n,s in prods],'total':4,'last_id':''}},
      '/v3/product/info/list':{'items':[{'id':i,'name':n,'offer_id':a,'sku':s,'price':'500'} for i,a,n,s in prods]},
      '/v4/product/info/stocks':{'items':[{'product_id':9001,'stocks':[{'type':'fbo','present':6,'reserved':1}]},{'product_id':9002,'stocks':[{'type':'fbo','present':40,'reserved':0}]},
                                          {'product_id':9003,'stocks':[{'type':'fbo','present':0,'reserved':0},{'type':'rfbs','present':5,'reserved':0}]},{'product_id':9004,'stocks':[{'type':'fbo','present':200,'reserved':0}]}],'cursor':''},
      '/v5/product/info/prices':{'items':[{'product_id':i,'offer_id':a,'price':{'price':'500','old_price':'0','min_price':'0','marketing_seller_price':'500'},'commissions':{'sales_percent_fbo':20}} for i,a,n,s in prods],'cursor':''},
      '/v3/posting/fbo/list':{'result':{'postings':[po(3,'курага',14),po(20,'курага',16),po(20,'финики',9),po(20,'рис',6),po(2,'рис',3,'cancelled'),po(10,'миндаль',3)],'has_next':False,'cursor':''}},
      '/v4/posting/fbs/list':{'result':{'postings':[],'has_next':False}},
      '/v1/actions':{'result':[]},
      '/v3/supply-order/list':{'order_ids':[77,78],'last_id':''},
      '/v3/supply-order/get':{'orders':[{'order_id':77,'order_number':'2000123','created_date':iso(1),'state':'READY_TO_SUPPLY','timeslot':{},'dropoff_warehouse':{'name':'Ногинск'},
                                         'supplies':[{'supply_id':5,'bundle_id':'b1','state':'READY_TO_SUPPLY','storage_warehouse':{'name':'Ногинск'}}]},
                                        # уже принята, акт ждёт согласования — товар в остатке, «в пути» не считается (15.12.2026)
                                        {'order_id':78,'order_number':'2000124','created_date':iso(12),'state':'REPORTS_CONFIRMATION_AWAITING','timeslot':{},'dropoff_warehouse':{'name':'Ногинск'},
                                         'supplies':[{'supply_id':6,'bundle_id':'b2','state':'REPORTS_CONFIRMATION_AWAITING','storage_warehouse':{'name':'Ногинск'}}]}]},
      '/v1/supply-order/bundle':{'items':[{'sku':444,'offer_id':'курага','name':'Курага 1 кг','quantity':10}]},
    }
    ev("__oz="+json.dumps({'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},'api':api,'products':[]}, ensure_ascii=False)+"; __ozCalls=[]; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); await ctx.grant_permissions(['clipboard-read','clipboard-write'])
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon');['frudom-oz-prc','frudom-oz-sup','frudom-ozw-stk'].forEach(k=>localStorage.removeItem(k))}catch(e){}")
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__ozw.prefs({ozOwn:{'финики':'t'}, ozTp:{'финики':200}, ozCost:{'курага':200,'рис':100,'миндаль':150}})")
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(3000)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#oz [data-ozv2="price"]'); await pg.wait_for_timeout(5000)
        K={x['g']['art']:x['k'] for x in await pg.evaluate("__ozw.stock()")}
        ku,fi,ri=K.get('курага'),K.get('финики'),K.get('рис')
        ok(ku and ku['av']==40 and ku['q30']==30 and ku['q7']==14 and abs(ku['rate']-1.5)<1e-9, f"курага: осталось 40, за 30 дн 30, за 7 дн 14 → 1,5 шт/день ({ku})")
        ok(ku and ku['trq']==10 and ku['need']==6 and ku['st']=='ok', f"курага: едет 10 → привезти 56−40−10 = 6, запаса хватает ({ku and (ku['trq'],ku['need'],ku['st'])})")
        ok(fi and fi['av']==5 and fi['st']=='low' and fi['own'] and fi['need']==1, f"финики (Таня): 6 на складе − 1 резерв = 5, мало, привезти 1 ({fi})")
        ok(ri and ri['st']=='out' and ri['q30']==6 and ri['need']==8, f"рис: закончился, отмена не считается, привезти 8 ({ri})")
        ok('миндаль' in K and K['миндаль']['st']=='ok', 'миндаль: запаса хватает')
        t=await pg.inner_text('#ozw')
        ok('Мало на складе Озона' in t, 'плитка «Мало на складе Озона»')
        ok('Склад Озона · FBO' in t and 'закончились · 1' in t and 'меньше 10 шт · 1' in t, 'блок склада с итогами')
        rows=await pg.eval_on_selector_all('#ozws .ozws-r','e=>e.map(x=>x.dataset.ozwsgo)')
        ok(rows[:2]==['9003','9001'], f"сверху — закончился, потом мало ({rows})")
        ok('9004' not in rows and 'запаса хватает ›' in t, 'товары с запасом свёрнуты')
        rt=await pg.inner_text('#ozws [data-ozwsgo="9001"]'); ok('Таня' in rt and '5 шт' in rt and '1 шт' in rt, f'строка Тани ({rt!r})')
        # только Танины
        await pg.click('#ozws [data-ozwsw="t"]'); await pg.wait_for_timeout(300)
        rows=await pg.eval_on_selector_all('#ozws .ozws-r','e=>e.map(x=>x.dataset.ozwsgo)'); ok(rows==['9001'], f'«Танины» — только финики ({rows})')
        await pg.click('#ozws [data-ozwst="copy"]'); await pg.wait_for_timeout(300)
        cl=await pg.evaluate("navigator.clipboard.readText()"); ok('товар Тани' in cl and 'Финики 1 кг' in cl and '1 шт' in cl and 'Рис' not in cl, f'список к поставке Тани ({cl!r})')
        await pg.click('#ozws [data-ozwsw="all"]'); await pg.wait_for_timeout(300)
        # запас на 60 дней
        await pg.click('#ozws [data-ozwsd="60"]'); await pg.wait_for_timeout(300)
        K={x['g']['art']:x['k'] for x in await pg.evaluate("__ozw.stock()")}; ok(K['курага']['need']==51, f"запас 60 дн: курага 1,5×67=101 − 40 − 10 = 51 ({K['курага']['need']})")
        await pg.click('#ozws [data-ozwsd="30"]'); await pg.wait_for_timeout(300)
        # фильтр в списке
        await pg.click('#ozw [data-ozwf="stk"]'); await pg.wait_for_timeout(300)
        ids=await pg.eval_on_selector_all('#ozw .ozw-list [data-ozwid]','e=>e.map(x=>x.dataset.ozwid)'); ok(sorted(ids)==['9001','9003'], f'фильтр «Мало на складе» ({ids})')
        st=await pg.inner_text('#ozw .ozw-list [data-ozwid="9001"] .ozw-stk'); ok('склад Озона 6 шт' in st and 'хватит' in st, f'в строке товара подсвечен склад ({st!r})')
        hot=await pg.eval_on_selector('#ozw .ozw-list [data-ozwid="9001"] .ozw-fbo','e=>e.classList.contains("hot")'); ok(hot, 'остаток Тани подсвечен красным')
        # переход из блока в товар
        await pg.click('#ozws [data-ozwsgo="9003"]'); await pg.wait_for_timeout(600)
        bt=await pg.inner_text('#ozw [data-ozwid="9003"]'); ok('склад озона · fbo' in bt.lower() and 'закончился' in bt and 'Привезти' in bt and '8 шт' in bt, 'нажатие на строку открывает товар с блоком склада')
        await pg.click('#ozw [data-ozwo="9002"]'); await pg.wait_for_timeout(400)
        bt=await pg.inner_text('#ozw [data-ozwid="9002"]'); ok('Уже едет' in bt and '2000123' in bt and '2000124' not in bt and '6 шт' in bt, 'в карточке кураги — едет 10 шт по заявке № 2000123')
        # свернуть блок — помнится
        await pg.click('#ozws .ozws-h'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('frudom-ozw-stk')).o")==0 and await pg.locator('#ozws .ozws-b').count()==0, 'блок сворачивается и это помнится')
        await pg.click('#ozw [data-ozwstile]'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#ozws .ozws-b').count()==1, 'плитка раскрывает блок склада')
        if os.environ.get('SHOT'):
            await pg.evaluate("document.querySelector('#ozws').scrollIntoView()"); await pg.screenshot(path=os.environ['SHOT'], full_page=False)
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=vw[0], f'без прокрутки вбок ({sw})')
        ok(not errs, 'без ошибок JS '+str(errs[:3]))
        await b.close()
    print('ошибок:', len(fails)); exit(1 if fails else 0)
asyncio.run(main())

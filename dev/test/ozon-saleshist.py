"""Озон → «Цены и остатки» → карточка товара → «История продаж». PH=1 — телефон, на чистом сервере."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    T=datetime.date.today(); days={}
    for i in range(1,5):
        d=(T-datetime.timedelta(days=i)).isoformat(); u=f'10{i}-1'
        days[d]=[{'accrual_id':i*10+1,'accrued_category':'POSTING','date':d,'unit_number':u,'total_amount':{'amount':300},'posting':{'delivery_schema':'FBO','products':[{'sku':333,'offer_id':'финики','quantity':1,'seller_price':{'amount':300}}]}},
                 {'accrual_id':i*10+2,'accrued_category':'ITEM','date':d,'unit_number':u,'total_amount':{'amount':-105},'item_fees':{'fees':[{'sku':333,'quantity':1,'fees':[{'type_id':32,'accrued':{'amount':-100}},{'type_id':1,'accrued':{'amount':-5}}]}]}},
                 {'accrual_id':i*10+3,'accrued_category':'NON_ITEM','date':d,'unit_number':'x','total_amount':{'amount':-20},'non_item_fee':{'type_id':96,'accrued':{'amount':-20}}}]
    ago=(datetime.datetime.now(datetime.UTC)-datetime.timedelta(days=3)).isoformat().replace('+00:00','Z')
    def po(dd, st, q, p, n, city, op=0, pay=0):
        t=(datetime.datetime.now(datetime.UTC)-datetime.timedelta(days=dd, hours=2)).isoformat().replace('+00:00','Z')
        return {'posting_number':n,'status':st,'in_process_at':t,'created_at':t,'products':[{'offer_id':'финики','quantity':q,'price':str(p)}],
                'analytics_data':{'city':city,'warehouse_name':'КАЗАНЬ_РФЦ'},'financial_data':{'products':[{'commission_amount':p*q*0.3,'old_price':op,'payout':pay}]}}
    P=[po(20,'delivered',2,400,'A-1','Москва',600,250),po(18,'delivered',3,400,'A-2','Москва'),po(16,'delivered',2,400,'A-3','Казань'),po(14,'cancelled',1,400,'A-4','Москва'),
       po(12,'delivered',1,400,'A-5','Самара'),po(6,'delivered',1,600,'A-6','Москва'),po(2,'delivering',1,600,'A-7','Казань')]
    api={
      '/v3/product/list':{'result':{'items':[{'product_id':9001,'offer_id':'финики'},{'product_id':9002,'offer_id':'курага'}],'total':2,'last_id':''}},
      '/v3/product/info/list':{'items':[{'id':9001,'name':'Финики 1 кг','offer_id':'финики','sku':333,'price':'500'},{'id':9002,'name':'Курага 1 кг','offer_id':'курага','sku':444,'price':'900'}]},
      '/v4/product/info/stocks':{'items':[{'product_id':9001,'offer_id':'финики','stocks':[{'type':'fbo','present':12,'reserved':0}]},{'product_id':9002,'offer_id':'курага','stocks':[{'type':'fbo','present':5,'reserved':0}]}],'cursor':''},
      '/v5/product/info/prices':{'items':[{'product_id':9001,'offer_id':'финики','price':{'price':'500','old_price':'1200','min_price':'0','marketing_seller_price':'500','auto_action_enabled':'true'},'commissions':{'sales_percent_fbo':12,'sales_percent_fbs':15}},
                                          {'product_id':9002,'offer_id':'курага','price':{'price':'900','old_price':'0','min_price':'0','marketing_seller_price':'900'},'commissions':{'sales_percent_fbo':30}}],'cursor':''},
      '/v3/posting/fbo/list':{'result':{'postings':P,'has_next':False,'cursor':''}},
      '/v4/posting/fbs/list':{'result':{'postings':[],'has_next':False}},
      '/v2/actions/products':{'products':[{'id':9001,'price':{'amount':'500'},'action_price':{'amount':'290','currency':'RUB'}}],'last_id':''},
      '/v2/actions/products/deactivate':{'product_ids':[]},
      '/v1/actions/products/update':{'active_product_ids':[],'deactivated_product_ids':['9001'],'rejected':[]},
    }

    oz={'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[{'id':32,'name':'Logistic'},{'id':1,'name':'Acquiring'},{'id':96,'name':'AcceleratedReviewCollection'}]},'days':days,'api':api,
        'products':[{'sku':333,'id':9001,'offer_id':'финики','name':'Финики 1 кг'}],
        'actions':[{'id':1,'title':'Чёрная пятница','date_end':'2099-01-01T00:00:00Z','participating_products_count':1}],'aprod':{'1':[{'id':9001,'price':500,'action_price':290}]},
        'prices':{'финики':{'price':500,'old_price':1200,'min_price':0},'курага':{'price':900,'old_price':0,'min_price':0}}}
    ev("__oz="+json.dumps(oz, ensure_ascii=False)+"; __ozCalls=[]; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon');localStorage.removeItem('frudom-oz-prc')}catch(e){}")
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__ozw.prefs({ozOwn:{'финики':'t'}, ozTp:{'финики':200}, ozCost:{}})")
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(3000)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        # загрузить 30 дней начислений
        await pg.evaluate("__ozw.sync30()"); await pg.wait_for_timeout(2500)
        await pg.click('#oz [data-ozv2="price"]'); await pg.wait_for_timeout(3500)
        await pg.evaluate("__ozw.items()")
        await pg.click('#ozw [data-ozwo]'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#ozw .osh-open').count()>0, 'в карточке товара — кнопка «История продаж»')
        await pg.locator('#ozw .osh-open').first.click(); await pg.wait_for_timeout(2500)
        t=await pg.inner_text('#fd-dcard')
        ok('История продаж' in t or 'история продаж' in t, 'окно «История продаж» открылось')
        ok('10 шт' in t, 'заказали 10 шт (без отменённых) — '+t[:300].replace('\n',' | '))
        ok('Отменили' in t and '1 шт' in t, 'отменённые отдельно')
        ok('A-6' in t and 'A-1' in t and 'Доставляется' in t and 'Отменён' in t, 'список заказов с номерами и статусами')
        ok('Москва' in t and 'Куда везут' in t, 'города покупателей')
        ok('Цена и продажи' in t and 'реже' in t, 'подсказка: после подъёма цены заказывают реже')
        ok('Озон перечислит' in t, 'сколько Озон перечислит по заказу')
        ok(await pg.locator('#fd-dcard .osh-ch .osh-bar').count()==30, 'график на 30 дней')
        await pg.locator('#fd-dcard [data-oshf="cancel"]').click(); await pg.wait_for_timeout(300)
        t2=await pg.inner_text('#fd-dcard .osh-sec:last-of-type'); ok('A-4' in t2 and 'A-6' not in t2, 'нажатие на «Отменили» — только отменённые')
        await pg.locator('#fd-dcard [data-oshf="cancel"]').click(); await pg.wait_for_timeout(300)
        await pg.locator('#fd-dcard [data-oshd="7"]').click(); await pg.wait_for_timeout(400)
        t3=await pg.inner_text('#fd-dcard'); ok('A-1' not in t3 and 'A-6' in t3, 'период 7 дней — без нового запроса, только свежие заказы')
        await pg.locator('#fd-dcard [data-oshd="30"]').click(); await pg.wait_for_timeout(400)
        bars=pg.locator('#fd-dcard .osh-ch .osh-bar.sel'); ok(await bars.count()==0, 'день не выбран')
        await pg.evaluate("[...document.querySelectorAll('#fd-dcard .osh-ch .osh-bar')].find(g=>g.querySelector('.q')).dispatchEvent(new MouseEvent('click',{bubbles:true}))"); await pg.wait_for_timeout(300)
        ok(await pg.locator('#fd-dcard .osh-dc').count()==1, 'нажатие на день — фильтр по дню')
        sw=await pg.evaluate("[document.documentElement.scrollWidth, document.querySelector('#fd-dcard').scrollWidth-document.querySelector('#fd-dcard').clientWidth]")
        ok(sw[0]<=vw[0] and sw[1]<=2, f'нет прокрутки вбок ({sw})')
        if os.environ.get('SHOT'): await pg.locator('#fd-dcard [data-oshday=""]').click(); await pg.evaluate("document.querySelector('#fd-dcard').scrollTop=0"); await pg.wait_for_timeout(300); await pg.screenshot(path=os.environ['SHOT'], full_page=False)
        ok(not errs, f'без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё ок' if not fails else f'ошибок {len(fails)}: '+'; '.join(fails))
asyncio.run(main())

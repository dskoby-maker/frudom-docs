"""Озон → «Цены и остатки»: реальная цена продажи (акция), комиссия по заказам, на р/с с 1 шт после налога, прибыль,
товар Тани, «Исправить» (убрать из акции в минус + цена до маржи 20% + минимальная цена), экономика для помощника. PH=1 — телефон."""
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
    api={
      '/v3/product/list':{'result':{'items':[{'product_id':9001,'offer_id':'финики'},{'product_id':9002,'offer_id':'курага'}],'total':2,'last_id':''}},
      '/v3/product/info/list':{'items':[{'id':9001,'name':'Финики 1 кг','offer_id':'финики','sku':333,'price':'500'},{'id':9002,'name':'Курага 1 кг','offer_id':'курага','sku':444,'price':'900'}]},
      '/v4/product/info/stocks':{'items':[{'product_id':9001,'offer_id':'финики','stocks':[{'type':'fbo','present':12,'reserved':0}]},{'product_id':9002,'offer_id':'курага','stocks':[{'type':'fbo','present':5,'reserved':0}]}],'cursor':''},
      '/v5/product/info/prices':{'items':[{'product_id':9001,'offer_id':'финики','price':{'price':'500','old_price':'1200','min_price':'0','marketing_seller_price':'500','auto_action_enabled':'true'},'commissions':{'sales_percent_fbo':12,'sales_percent_fbs':15}},
                                          {'product_id':9002,'offer_id':'курага','price':{'price':'900','old_price':'0','min_price':'0','marketing_seller_price':'900'},'commissions':{'sales_percent_fbo':30}}],'cursor':''},
      '/v3/posting/fbo/list':{'result':{'postings':[{'status':'delivered','created_at':ago,'products':[{'offer_id':'финики','quantity':2,'price':'500'}],'financial_data':{'products':[{'commission_amount':400}]}},
                                                    {'status':'cancelled','created_at':ago,'products':[{'offer_id':'финики','quantity':1,'price':'500'}],'financial_data':{'products':[{'commission_amount':10}]}}],'has_next':False,'cursor':''}},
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
        t=await pg.inner_text('#ozw'); ok('Финики 1 кг' in t and 'Курага 1 кг' in t, 'раздел показывает товары')
        it=[x for x in await pg.evaluate("__ozw.items()") if x['art']=='финики'][0]['e']
        ok(abs(it['cp']-0.4)<1e-6 and it['csrc']=='orders', f"комиссия по заказам 40% ({it['cp']}, {it['csrc']})")
        ok(it['pe']==290, f"продаётся по цене акции 290 ({it['pe']})")
        ok(abs(it['fix']-100)<0.01 and abs(it['gen']-20)<0.01, f"доставка 100 и доля общих 20 за шт ({it['fix']}, {it['gen']})")
        ok(it['own'] and it['cost']==200, 'товар Тани, себестоимость Тани 200')
        ok(it['st']=='loss' and it['p0']==572 and it['p20']==906, f"в минус; без убытка 572, маржа 20% — 906 ({it['st']}, {it['p0']}, {it['p20']})")
        ok(abs(it['u']-(-152.98))<0.5, f"прибыль с 1 шт ≈ −153 ({it['u']})")
        kur=[x for x in await pg.evaluate("__ozw.items()") if x['art']=='курага'][0]['e']
        ok(kur['st']=='nocost' and kur['approx'], 'курага: нет себестоимости, расходы — примерно (среднее)')
        ok('Продаётся в минус' in t and 'Исправить' in t, 'плашка «Исправить» и метка «в минус»')
        # раскрыть и посмотреть расчёт
        await pg.click('#ozw [data-ozwo="9001"]'); await pg.wait_for_timeout(400)
        t=await pg.inner_text('#ozw [data-ozwid="9001"]')
        ok('Комиссия Озона' in t and 'по вашим заказам' in t and 'Чёрная пятница' in t and 'Убрать из акции' in t, 'расчёт: комиссия по заказам, акция с кнопкой «Убрать»')
        ok('За 30 дней продано 4 шт' in t, 'факт за 30 дней')
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT'], full_page=True)
        # живой пересчёт цены
        await pg.fill('#ozw [data-ozwp="9001"]','1000'); await pg.wait_for_timeout(200)
        pv=(await pg.inner_text('#ozw-prev-9001')).replace('\xa0',' ').replace('\u202f',' '); ok('По 1 000 ₽' in pv and 'прибыль' in pv, f'живой пересчёт при вводе цены ({pv})')
        # себестоимость кураги
        await pg.click('#ozw [data-ozwo="9002"]'); await pg.wait_for_timeout(300)
        await pg.fill('#ozw [data-ozwcost="курага"]','300'); await pg.press('#ozw [data-ozwcost="курага"]','Tab'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("__oz.prefs().ozCost[\"курага\"]")==300, 'себестоимость кураги сохранилась (мой товар)')
        # как продаётся и чей товар — по схеме
        t=await pg.inner_text('#ozw [data-ozwid="9002"]'); ok('Как продаётся' in t and 'FBO · склад Озона' in t and 'realFBS · свой склад' in t, 'в карточке выбор «Как продаётся»')
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwsch="R"]'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("__oz.prefs().ozSch[\"курага\"]")=='R', 'отмечено realFBS')
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwown="t"]'); await pg.wait_for_timeout(400)
        pr=await pg.evaluate("__oz.prefs().ozOwn"); ok(pr.get('R:курага')=='t' and pr.get('курага')!='t', f'на realFBS товар Тани (ключ R:) {pr}')
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwsch="F"]'); await pg.wait_for_timeout(400)
        t=await pg.inner_text('#ozw [data-ozwid="9002"]'); ok('Чей товар на FBO' in t, 'на FBO — свой выбор')
        await pg.click('#ozw [data-ozwid="9002"] [data-ozwown="m"]'); await pg.click('#ozw [data-ozwid="9002"] [data-ozwsch=""]'); await pg.wait_for_timeout(400)
        p2=await pg.evaluate("__oz.prefs()"); ok('курага' not in (p2.get('ozSch') or {}), '«определять само» снимает отметку')
        await pg.evaluate("(()=>{const p=__oz.prefs(); delete p.ozOwn['R:курага']; __oz.setPref('ozOwn', p.ozOwn);})()"); await pg.wait_for_timeout(300)
        # исправить всё
        await pg.click('#ozw [data-ozwfix]'); await pg.wait_for_timeout(400)
        d=await pg.inner_text('#fd-dcard'); ok('Финики 1 кг' in d and '906' in d and 'Чёрная пятница' in d, f'окно «Исправить»: новая цена и акция')
        btn=pg.locator('#fd-dcard [data-ozwfixgo]'); await btn.click(); await btn.click(); await pg.wait_for_timeout(2500)
        C=evj("__ozCalls")
        de=[c for c in C if c['path']=='/v2/actions/products/deactivate']; up=[c for c in C if c['path']=='/v1/actions/products/update']; pr=[c for c in C if c['path']=='/v1/product/import/prices']
        ok(de and de[-1]['b']['product_ids']==['9001'], 'сначала новый способ убрать из акции (v2)')
        ok(up and up[-1]['b']['products'][0]['action_price']['amount']=='791', f"не «Промокоды» — предельная цена в акции 791 ₽ (маржа 15%) → Озон убрал ({up and up[-1]['b']})")
        x=pr and [q for q in pr[-1]['b']['prices'] if q['offer_id']=='финики']
        ok(x and x[0]['price']=='906' and x[0]['min_price']=='572' and x[0]['old_price']=='1200', f"цена 906, минимальная 572, зачёркнутая осталась ({x})")
        ok('✓ Финики' in await pg.inner_text('#fd-dcard'), 'отчёт об исправлении')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        g=await pg.evaluate("__ozw.guard()['финики']")
        ok(g and g['t']==1 and g['p0']==572 and g['c']==200 and abs(g['r']-0.41)<0.001 and g['fix']==120, f'экономика для помощника и по товару Тани ({g})')
        G=await pg.evaluate("__oz.agGuard().M['финики']"); ok(G and G['p0']==572, 'помощник получает эту экономику')
        ok(g['pe']==906 and g['u']>0, f"после исправления продаётся по 906 и в плюсе ({g['pe']}, {g['u']})")
        t=await pg.inner_text('#ozw'); ok('Продаются в минус\n0' in t or 'Продаются в минус0' in t.replace('\n',''), 'после исправления в минус — 0')
        h0=await pg.evaluate("document.querySelector('#ozw .ozw-agi').getBoundingClientRect().height"); ok(h0<2 and 'Свернуть' not in await pg.inner_text('#ozw .ozw-agh'), f'помощник свёрнут по умолчанию ({h0})')
        await pg.click('#ozw [data-ozwagf]'); await pg.wait_for_timeout(450)
        h1=await pg.evaluate("document.querySelector('#ozw .ozw-agi').getBoundingClientRect().height"); ok(h1>40 and 'FBO: поднимает' in await pg.inner_text('#ozw .ozw-ag'), f'раскрывается ({h1})')
        if os.environ.get('AGSHOT'): await pg.locator('#ozw .ozw-ag').screenshot(path=os.environ['AGSHOT'])
        await pg.click('#ozw [data-ozwagf]'); await pg.wait_for_timeout(450)
        ok(await pg.evaluate("document.querySelector('#ozw .ozw-agi').getBoundingClientRect().height")<2, 'сворачивается обратно')
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=vw[0], f'без прокрутки вбок ({sw})')
        ok(not errs, 'без ошибок JS '+str(errs[:3]))
        await b.close()
    print('ошибок:', len(fails)); exit(1 if fails else 0)
asyncio.run(main())

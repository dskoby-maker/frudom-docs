"""Озон → «Поставки» (03.12.2026): заявки FBO, заявлено (состав) и принято по акту, расхождения; себестоимость своих товаров в «Чьих товарах».
Тестовый Озон — __oz.api {путь: ответ}. Чистый тестовый сервер. PH=1 — телефон."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    api={
      '/v3/supply-order/list':{'order_ids':[501], 'last_id':''},
      '/v3/supply-order/get':{'orders':[{'order_id':501,'order_number':'2000123','created_date':'2026-11-10T08:00:00Z','state':'COMPLETED','state_updated_date':'2026-11-20T10:00:00Z',
         'timeslot':{'timeslot':{'from':'2026-11-14T07:00:00Z','to':'2026-11-14T08:00:00Z'}},'dropoff_warehouse':{'name':'Пункт Москва'},
         'supplies':[{'supply_id':9001,'bundle_id':'b-1','state':'COMPLETED','storage_warehouse':{'name':'Электроугли'}}]}]},
      '/v1/supply-order/bundle':{'items':[{'sku':111,'offer_id':'финики','name':'Финики 1 кг','quantity':100},{'sku':222,'offer_id':'курага','name':'Курага 1 кг','quantity':50}],'total_count':2,'has_next':False},
      '/v1/supply-order/act/product/get':{'supply_id':9001,'supply_acts':[{'act_id':1,'items':[
          {'declared_quantity':100,'fact_quantity':98,'approved_quantity':98,'sku_info':{'sku':111,'offer_id':'финики','name':'Финики 1 кг'}},
          {'declared_quantity':50,'fact_quantity':50,'approved_quantity':50,'sku_info':{'sku':222,'offer_id':'курага','name':'Курага 1 кг'}}]}],
          'skus_defects':[{'sku':111,'defect_reasons':['Повреждена упаковка']}]},
      '/v1/supply-order/act/summary/get':{'supplies_acts':[{'supply_id':9001,'is_agreement_completed':True,'supply_acts':[{'act_id':1,'created_date':'2026-11-16T12:00:00Z'}]}]},
    }
    oz={'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},'api':api}
    ev("__oz="+json.dumps(oz, ensure_ascii=False)+"; __ozCalls=[]; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); localStorage.removeItem('frudom-oz-sup'); localStorage.removeItem('frudom-oz-ui')}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(2500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        ev("__ozCalls=[]; 1")
        await pg.click('#oz [data-ozv2="sup"]'); await pg.wait_for_timeout(3000)
        # 10.12.2026: по умолчанию — текущий месяц; поставка за ноябрь не видна, её состав и акт не запрашиваются
        cur=datetime.date.today().strftime('%Y-%m')
        if cur!='2026-11':
            e=await pg.inner_text('#oz #ozsup')
            ok('поставок нет' in e and 'всего заявок: 1' in e, 'текущий месяц — пусто, подсказка про другой период')
            cl=[c['path'] for c in evj("__ozCalls||[]")]
            ok('/v1/supply-order/bundle' not in cl and '/v1/supply-order/get' not in cl or '/v1/supply-order/bundle' not in cl, f'вне периода состав не грузится {cl}')
            ev("__ozCalls=[]; 1")
            await pg.click('#oz [data-ozsupk="all"]'); await pg.wait_for_timeout(2500)
            cl=[c['path'] for c in evj("__ozCalls||[]")]
            ok('/v1/supply-order/bundle' in cl, f'«Всё время» — догружает состав {cl}')
        card=pg.locator('#oz .ozsv[data-ozsupo="501"]')
        ok(await card.count()==1, 'заявка № 2000123 в списке')
        t=await card.inner_text()
        ok('150 шт' in t and '148 шт' in t, f'заявлено 150, принято 148')
        ok('недостача 2 шт' in t, 'расхождение — недостача 2 шт')
        ok('Электроугли' in t and 'Завершена' in t, 'склад и статус')
        ok('16 нояб' in t, 'дата приёмки — по акту')
        tl=await pg.eval_on_selector_all('#oz .ozst4 .oztile b','L=>L.map(x=>x.textContent)')
        ok(tl==['1','0','1','1'], f'плитки {tl}')
        await card.click(); await pg.wait_for_timeout(300)
        d=await pg.inner_text('#oz .ozsv-d')
        ok('Финики 1 кг' in d and '−2' in d and 'Повреждена упаковка' in d, 'по товарам: финики −2, брак')
        await pg.click('#oz [data-ozsupf="act"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#oz .ozsv').count()==0, 'фильтр «Едут и на приёмке» — пусто')
        await pg.click('#oz [data-ozsupf="act"]'); await pg.wait_for_timeout(200)
        # повторная загрузка: завершённая поставка с актом второй раз не запрашивается
        ev("__ozCalls=[]; 1"); await pg.click('#oz [data-ozsupr]'); await pg.wait_for_timeout(2500)
        cl=[c['path'] for c in evj("__ozCalls||[]")]
        ok('/v1/supply-order/act/product/get' not in cl and '/v1/supply-order/bundle' not in cl, f'повтор — без состава и акта {cl}')
        await pg.click('#oz [data-ozsupk="m"]'); await pg.wait_for_timeout(300)
        n=await pg.locator('#oz .ozsv').count()
        while n==0 and 'Ноябрь 2026' not in await pg.inner_text('#oz .ozsper'):
            await pg.click('#oz [data-ozsupm="-1"]'); await pg.wait_for_timeout(300); n=await pg.locator('#oz .ozsv').count()
        ok(n==1, '‹ месяц › — ноябрь показывает заявку')
        await pg.click('#oz [data-ozsupk="c"]'); await pg.wait_for_timeout(300)
        await pg.fill('#ozs-a','2026-11-15'); await pg.fill('#ozs-b','2026-11-30'); await pg.dispatch_event('#ozs-b','change'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#oz .ozsv').count()==0, 'свои даты 15–30.11 — заявки от 14.11 нет')
        await pg.fill('#ozs-a','2026-11-01'); await pg.dispatch_event('#ozs-a','change'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#oz .ozsv').count()==1, 'свои даты 01–30.11 — заявка есть')
        if ph:
            sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'без прокрутки вбок {sw}')
        if os.environ.get('DBG'): print(await pg.evaluate("""(()=>{const e=document.querySelector('#oz .ozsq'); if(!e) return 'closed'; return [e,e.parentElement,e.firstElementChild,e.children[1]].map(x=>[x.className, getComputedStyle(x).display, getComputedStyle(x).gridTemplateColumns, x.getBoundingClientRect().width])})()"""))
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT']+('-ph' if ph else '')+'.png')
        ok(not errs, f'без ошибок {errs[:3]}')
        await b.close()
    print('\nошибок:', len(fails)); raise SystemExit(1 if fails else 0)
asyncio.run(main())

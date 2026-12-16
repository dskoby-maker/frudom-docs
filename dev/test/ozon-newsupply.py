"""Озон → «Поставки» → «+ Новая поставка» (16.12.2026): таблица (вставка или лист «озон» таблицы «Склад Мелитопольская») →
товары → кластеры → черновик → склад → время → заявка → сразу «Коробки и этикетки» с этой раскладкой.
Тестовый Озон — __oz.apiFn, лист «озон» — ctx.__ext. Чистый тестовый сервер. PH=1 — телефон. SHOT=путь — снимок."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
# лист «озон» — как у Даниила: дата в A начинает блок, пустая строка/нули — конец блока, пустое название — товар строки выше
SHEET=[["Дата поставки","Дата приемки","Наименование","к-во коробок","в коробке шт","Всего шт","цена"],
 ["20.10","","Грецкий орех600г","5","10","50","216"],["","","Ореховая смесь 800г","12","16","192","410"],["","","","1","15","14","410"],
 ["","","Всего:","13","31","206",""],["","","","","","","",""],
 ["","","Компот 1кг","2","8","16","120"],["","","Курага 1кг","9","4","36","220"],["","","","2","8","16","220"],["","","","1","5","5","220"],
 ["","","Ореховая смесь 800г","1","19","19","290"],["","","Ореховая смесь 900г","4","18","72","320"],["","","","1","13","13","320"],
 ["","","Фисташка 900","1","4","4","1220"],["","","нут 900","6","9","54","100"],["","","","2","8","16","100"],["","","","","","0",""],["","","","","","","","358 535,00"]]
FN=r"""
(function(){ const S=globalThis.__ons={calls:[], made:0};
  const P={c:{sku:'111',offer_id:'Компотная смесь 1 кг',name:'Компотная смесь высшего сорта 1 кг'}, k:{sku:'222',offer_id:'курага 1 кг',name:'Курага Натуральная 1кг Высший Сорт Без Косточки'},
    n8:{sku:'333',offer_id:'207001109',name:'Ореховая смесь с изюмом натуральная 800гр'}, n9:{sku:'444',offer_id:'ореховая смесь 900',name:'Ореховая смесь с изюмом натуральная 900гр'},
    f:{sku:'555',offer_id:'фисташки 900',name:'Фисташки жареные соленые США'}, t:{sku:'666',offer_id:'нут 900',name:'Нут сырой крупный для хумуса и проращивания, Индия, 900 г'},
    g:{sku:'777',offer_id:'орех 600',name:'Грецкий орех очищенный 600 гр'}};
  const bySku=Object.fromEntries(Object.values(P).map(x=>[x.sku,x]));
  globalThis.__oz.apiFn=(pth,b)=>{ S.calls.push(pth);
    if(pth==='/v3/product/list') return {result:{items:Object.values(P).map((x,i)=>({product_id:700+i, offer_id:x.offer_id})), last_id:''}};
    if(pth==='/v3/product/info/list') return {items:Object.values(P).map((x,i)=>({id:700+i, offer_id:x.offer_id, name:x.name, sku:+x.sku}))};
    if(pth==='/v1/cluster/list') return {clusters:[{id:4039, name:'Москва, МО и Дальние регионы', type:'CLUSTER_TYPE_OZON', logistic_clusters:[]},{id:2, name:'Санкт-Петербург и СЗО', logistic_clusters:[]},{id:154, name:'Казань', logistic_clusters:[]}]};
    if(pth==='/v1/draft/create'){ S.draft=b; return {operation_id:'op-draft'}; }
    if(pth==='/v1/draft/create/info'){ S.infoN=(S.infoN||0)+1; if(S.infoN<2) return {status:'CALCULATION_STATUS_IN_PROGRESS'};
      return {status:'CALCULATION_STATUS_SUCCESS', draft_id:30957724, errors:[], clusters:[{cluster_id:4039, cluster_name:'Москва, МО и Дальние регионы', warehouses:[
        {supply_warehouse:{warehouse_id:1020000759116000, name:'ХОРУГВИНО_РФЦ', address:'Московская обл., Солнечногорск'}, status:{is_available:false, state:'WAREHOUSE_SCORING_STATUS_NOT_AVAILABLE', invalid_reason:'WAREHOUSE_SCORING_INVALID_REASON_NOT_AVAILABLE_MATRIX'}, total_rank:1},
        {supply_warehouse:{warehouse_id:1020000089903000, name:'ГРИВНО_РФЦ', address:'Московская обл., Подольск'}, status:{is_available:true, state:'WAREHOUSE_SCORING_STATUS_FULL_AVAILABLE'}, total_rank:2, travel_time_days:1},
        {supply_warehouse:{warehouse_id:1020000115166000, name:'ПУШКИНО_2_РФЦ', address:'Пушкино'}, status:{is_available:true, state:'WAREHOUSE_SCORING_STATUS_FULL_AVAILABLE'}, total_rank:3, travel_time_days:1}]}]}; }
    if(pth==='/v1/draft/timeslot/info'){ S.ts=b; const d=new Date(Date.now()+2*864e5).toISOString().slice(0,10), d2=new Date(Date.now()+3*864e5).toISOString().slice(0,10);
      return {drop_off_warehouse_timeslots:[{drop_off_warehouse_id:+b.warehouse_ids[0], warehouse_timezone:'Europe/Moscow', days:[
        {date_in_timezone:d+'T00:00:00Z', timeslots:[{from_in_timezone:d+'T09:00:00Z', to_in_timezone:d+'T10:00:00Z'},{from_in_timezone:d+'T14:00:00Z', to_in_timezone:d+'T15:00:00Z'}]},
        {date_in_timezone:d2+'T00:00:00Z', timeslots:[{from_in_timezone:d2+'T11:00:00Z', to_in_timezone:d2+'T12:00:00Z'}]}]}]}; }
    if(pth==='/v1/draft/supply/create'){ S.sc=b; return {operation_id:'op-sc'}; }
    if(pth==='/v1/draft/supply/create/status'){ S.made=1; return {status:'DraftSupplyCreateStatusSuccess', result:{order_ids:['888']}, error_messages:[]}; }
    if(pth==='/v3/supply-order/list') return {order_ids:S.made?[888]:[], last_id:''};
    if(pth==='/v3/supply-order/get') return {orders:[{order_id:888, order_number:'2000079000001', created_date:new Date().toISOString(), state:'DATA_FILLING',
      timeslot:{timeslot:{from:new Date(Date.now()+2*864e5).toISOString(), to:new Date(Date.now()+2*864e5+36e5).toISOString()}}, dropoff_warehouse:{name:'ГРИВНО_РФЦ'},
      supplies:[{supply_id:9201, bundle_id:'nb-1', state:'DATA_FILLING', storage_warehouse:{name:'ГРИВНО_РФЦ'}}]}]};
    if(pth==='/v1/supply-order/bundle'){ const L=(S.draft&&S.draft.items)||[]; return {items:L.map(x=>({sku:x.sku, offer_id:bySku[String(x.sku)].offer_id, name:bySku[String(x.sku)].name, quantity:x.quantity})), has_next:false}; }
    return null; };
  return 1; })()
"""
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    ev("__oz="+json.dumps({'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},'api':{}}, ensure_ascii=False)+"; __ozCalls=[]; 1"); ev(FN)
    ev("this.__ext={'1zIpjnYnpmJoGqmQLwTan7fpGcoqD-xCT1tRlj91sGkU':{name:'Склад Мелитопольская', sheets:{'озон':"+json.dumps(SHEET, ensure_ascii=False)+"}}}; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctxb=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctxb.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); Object.keys(localStorage).filter(k=>/frudom-oz/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(2500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#oz [data-ozv2="sup"]'); await pg.wait_for_timeout(2000)
        ok(await pg.locator('#oz [data-ozns]').count()==1, 'кнопка «+ Новая поставка»')
        await pg.click('#oz [data-ozns]'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('#fd-dcard #ons').count()==1, 'окно «Новая заявка на поставку»')
        await pg.click('#fd-dcard [data-ons="sheet"]'); await pg.wait_for_timeout(1500)
        G=await pg.evaluate("__ons.st.sh&&__ons.st.sh.G.map(g=>[g.lab,g.rows.length,g.boxes,g.pcs])")
        ok(G and len(G)==2 and G[0][0]=='Поставка 20.10' and G[0][2]==18 and G[1][2]==29 and G[1][3]==251, f'лист «озон» — 2 блока, последний 29 кор / 251 шт {G}')
        ok(await pg.evaluate("__ons.st.shSel")==1, 'по умолчанию выбран последний блок')
        await pg.click('#fd-dcard [data-ons="shuse"]'); await pg.wait_for_timeout(1500)
        rows=await pg.evaluate("__ons.st.rows.map(r=>[r.txt,r.n,r.q,r.sku])")
        exp={'Компот 1кг':'111','Курага 1кг':'222','Ореховая смесь 800г':'333','Ореховая смесь 900г':'444','Фисташка 900':'555','нут 900':'666'}
        ok(len(rows)==10 and all(exp[r[0]]==r[3] for r in rows), f'10 строк, товары подобраны сами {rows}')
        ok(await pg.evaluate("__ons.st.sel")==['4039'], 'кластер Москвы отмечен сам')
        await pg.click('#fd-dcard [data-ons="draft"]'); await pg.wait_for_timeout(6000)
        d=evj("__ons.draft")
        ok(d and d['type']=='CREATE_TYPE_DIRECT' and d['cluster_ids']==['4039'] and sorted([[x['sku'],x['quantity']] for x in d['items']])==[[111,16],[222,57],[333,19],[444,85],[555,4],[666,70]], f'draft/create — состав и кластер {d}')
        W=await pg.eval_on_selector_all('#fd-dcard [data-onsw]','L=>L.map(x=>[x.dataset.onsw,x.disabled,x.classList.contains("on")])')
        ok(W and W[0]==['1020000089903000',False,True] and W[-1][1]==True, f'склады: доступный выбран сам, недоступный — внизу и не нажимается {W}')
        t=await pg.inner_text('#fd-dcard #ons'); ok('склад не принимает эти товары' in t, 'причина по-русски')
        ts=evj("__ons.ts"); ok(ts and ts['draft_id']==30957724 and ts['warehouse_ids']==['1020000089903000'], f'timeslot/info {ts}')
        ok(await pg.locator('#fd-dcard [data-onsday]').count()==2, 'два дня со свободным временем')
        await pg.locator('#fd-dcard [data-onst2]').nth(1).click(); await pg.wait_for_timeout(200)
        t=await pg.inner_text('#fd-dcard #ons'); ok('14:00–15:00' in t and 'ГРИВНО_РФЦ' in t and '251 шт' in t, 'итог: склад, время, 251 шт')
        if os.environ.get('SHOT'): await pg.locator('#fd-dcard').screenshot(path=os.environ['SHOT']+('-ph' if ph else '')+'-flow.png')
        await pg.click('#fd-dcard [data-ons="go"]'); await pg.wait_for_timeout(200)
        ok('Точно?' in await pg.inner_text('#fd-dcard [data-ons="go"]'), 'создание — в два нажатия')
        ok(evj("__ons.sc||null") is None, 'после первого нажатия ничего не отправлено')
        await pg.click('#fd-dcard [data-ons="go"]'); await pg.wait_for_timeout(8000)
        sc=evj("__ons.sc"); ok(sc and sc['draft_id']==30957724 and sc['warehouse_id']==1020000089903000 and sc['timeslot']['from_in_timezone'].endswith('T14:00:00Z'), f'draft/supply/create {sc}')
        ok(await pg.locator('#fd-dcard #ozb').count()==1, 'сразу открылись «Коробки и этикетки»')
        t=await pg.inner_text('#fd-dcard #ozb'); ok('2000079000001' in t and 'создана' in t and 'совпадают' in t, 'новая заявка, раскладка уже на месте и совпадает')
        st=await pg.evaluate("[__ozb.st.rows.length, __ozb.plan().boxes, __ozb.plan().total]"); ok(st==[10,29,251], f'в коробках 10 строк, 29 коробок, 251 шт {st}')
        ev_=sum(1 for r in json.loads(urllib.request.urlopen(BASE+'/dump').read().decode()).get('События',[]) if 'Новая поставка FBO' in str(r))
        ok(ev_>=1, f'запись в «Событиях» {ev_}')
        if ph:
            sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'без прокрутки вбок {sw}')
        if os.environ.get('SHOT'):
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600); ok(await pg.locator('#fd-dcard #ons').count()==1, 'Esc из коробок — назад в «Новую поставку»')
            await pg.screenshot(path=os.environ['SHOT']+('-ph' if ph else '')+'.png', full_page=False)
        ok(not errs, f'без ошибок страницы {errs[:3]}')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

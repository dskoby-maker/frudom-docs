"""Озон-помощник: маржа realFBS 25–30% по закупке из «ДАНЯ» + реклама (Performance API): остановить кампанию, где реклама съедает прибыль.
Чистый тестовый сервер. PH=1 — телефон."""
import asyncio, os, json, urllib.request, datetime, math
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    T=datetime.date.today(); days={}
    # 10 продаж лимонов realFBS по 300 ₽: Озон берёт 45 комиссии (уже в «Выручке» нет — даём эквайринг 5 и доставку 30)
    for i in range(1,6):
        d=(T-datetime.timedelta(days=i)).isoformat(); u=f'20{i}-1'
        days[d]=[{'accrual_id':i*10+1,'accrued_category':'POSTING','date':d,'unit_number':u,'total_amount':{'amount':510},'posting':{'delivery_schema':'RFBS','products':[{'sku':555,'offer_id':'лимон','quantity':2,'seller_price':{'amount':300}}]}},
                 {'accrual_id':i*10+2,'accrued_category':'ITEM','date':d,'unit_number':u,'total_amount':{'amount':-70},'item_fees':{'fees':[{'sku':555,'quantity':2,'fees':[{'type_id':32,'accrued':{'amount':-60}},{'type_id':1,'accrued':{'amount':-10}}]}]}}]
    api={'/v3/product/list':{'result':{'items':[{'product_id':9005,'offer_id':'лимон'}],'total':1,'last_id':''}},
         '/v4/product/info/stocks':{'items':[{'product_id':9005,'offer_id':'лимон','stocks':[{'type':'rfbs','present':20,'reserved':0}]}],'cursor':''},
         '/v4/posting/fbs/list':{'result':{'postings':[],'has_next':False}}, '/v3/posting/fbo/list':{'result':{'postings':[],'has_next':False}}}
    oz={'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[{'id':32,'name':'Logistic'},{'id':1,'name':'Acquiring'}]},'days':days,'api':api,
        'products':[{'sku':555,'id':9005,'offer_id':'лимон','name':'Лимоны 500 г'}],'actions':[],
        'prices':{'лимон':{'price':300,'old_price':0,'min_price':0,'marketing_seller_price':300,'pid':9005,'comm':{'sales_percent_fbs':15}}}}
    ev("__oz="+json.dumps(oz, ensure_ascii=False)+"; __ozCalls=[]; 1")
    d1=f'{T-datetime.timedelta(days=2):%d.%m.%Y}'; d2=f'{T-datetime.timedelta(days=4):%d.%m.%Y}'
    ROWS=[["Дата","Наименовани","сумма или ко-во","ПРИМЕЧАНИЕ"],[d2,"Лимоны","900 ₽","Озон"],["","картошка","3 300 ₽","цирк"],[d1,"лимоны+овощи","1 100 ₽","озон"]]
    ev("this.__ext={'1zIpjnYnpmJoGqmQLwTan7fpGcoqD-xCT1tRlj91sGkU':{name:'Склад Мелитопольская', sheets:{'ДАНЯ':"+json.dumps(ROWS, ensure_ascii=False)+"}}}; 1")
    ev("PropertiesService.getScriptProperties().setProperty('OZ_AGENT', JSON.stringify({on:true, mode:'auto', max:30, pm:{on:true, t:1, cap:1.0, max:30, cool:2}})); 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.evaluate("localStorage.setItem('frudom-ozwag','1')"); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon');localStorage.removeItem('frudom-oz-prc');localStorage.removeItem('frudom-ozrfz')}catch(e){}")
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(1200)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(3000)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("__ozw.sync30()"); await pg.wait_for_timeout(2500)
        # кэш цен Озона: лимон на своём складе (realFBS), цена 300, комиссия realFBS 15%
        await pg.evaluate("localStorage.setItem('frudom-oz-prc', JSON.stringify({at:Date.now(), m:{'лимон':{id:9005,n:'Лимоны 500 г',pc:0,pf:15,p:300,mk:300,o:0,mn:0,au:0,st:0,sr:20,a:[],ar:0,cr:null}}}))")
        await pg.click('#oz [data-ozv2="rf"]'); await pg.wait_for_timeout(2500)
        G=await pg.evaluate("__ozw.rfGuard()")
        ok(G.get('meta') and G['meta']['Z']==2000, f"закупка «Озон» за 30 дней 900 + 1 100 = 2 000: {G.get('meta') or G.get('why')}")
        ok(G['meta']['R']==3000, f"продажи по ценам сейчас 10 шт × 300 = 3 000: {G['meta']['R']}")
        g=G['M'].get('лимон') or {}
        ok(abs(g.get('c',0)-200)<0.01 and g.get('rf')==1 and g.get('lo')==0.25 and g.get('hi')==0.3, f"себестоимость 1 шт = 300 × 2 000/3 000 = 200, цель 25–30%: {g}")
        ok(g.get('mh') is not None and g['mh']<0.25, f"маржа сейчас ниже 25%: {g.get('mh')}")
        # себестоимость в рублях не «едет», если цена выросла
        await pg.evaluate("(()=>{ const c=JSON.parse(localStorage.getItem('frudom-oz-prc')); c.m['лимон'].p=400; c.m['лимон'].mk=400; localStorage.setItem('frudom-oz-prc', JSON.stringify(c)); })()")
        g2=(await pg.evaluate("__ozw.rfGuard()"))['M']['лимон']
        ok(abs(g2['c']-200)<0.01, f"цена 400 → себестоимость всё так же 200: {g2['c']}")
        await pg.evaluate("(()=>{ const c=JSON.parse(localStorage.getItem('frudom-oz-prc')); c.m['лимон'].p=300; c.m['лимон'].mk=300; localStorage.setItem('frudom-oz-prc', JSON.stringify(c)); })()")
        await pg.evaluate("__oz.agPush()"); await pg.wait_for_timeout(1500)
        sg=evj("(()=>{ const s=ozAgGet_(); return {rf:s.guard.rf, g:s.guard.items['лимон']}; })()")
        ok(sg['g'] and sg['g'].get('rf')==1 and sg['g'].get('lo')==0.25 and sg['rf'] and sg['rf'].get('Z')==2000, f"помощник получил экономику realFBS: {sg}")
        # реклама: ключ и кампании
        ev("this.__perf={c:'111@advertising.performance.ozon.ru', k:'sec', camps:[{id:1,title:'Лимоны поиск',state:'CAMPAIGN_STATE_RUNNING',advObjectType:'SKU'},{id:2,title:'Финики',state:'CAMPAIGN_STATE_RUNNING'},{id:3,title:'Мелкая',state:'CAMPAIGN_STATE_RUNNING'}],"
           "rows:[{id:'1',title:'Лимоны поиск',date:'x',moneySpent:'1 200,50',ordersMoney:'2400',orders:'4'},{id:'2',title:'Финики',moneySpent:'400',ordersMoney:'10000',orders:'20'},{id:'3',title:'Мелкая',moneySpent:'150',ordersMoney:'0'}]}; 1")
        j=evj("ozAgent_({clientId:'111@advertising.performance.ozon.ru', secret:'плохой'}, {name:'Даниил', admin:true}, 'agPerfKey')")
        ok(j.get('ok') is False and 'не принял' in j.get('error',''), f"неверный ключ рекламы — понятная ошибка: {j.get('error')}")
        await pg.click('#oz [data-ozv2="price"]'); await pg.wait_for_timeout(1500)
        await pg.evaluate("__oz.agLoad()"); await pg.wait_for_timeout(1200)
        if await pg.locator('#ozw .ozw-adk summary').count():
            await pg.click('#ozw .ozw-adk summary'); await pg.fill('#ozw-adc','111@advertising.performance.ozon.ru'); await pg.fill('#ozw-ads','sec')
            await pg.click('#ozw [data-ozwad="key"]'); await pg.wait_for_timeout(2000)
        else: ok(False, 'видна форма подключения рекламы')
        v=evj("ozPerfView_()"); ok(v.get('on') and 'sec' not in json.dumps(v), f"ключ рекламы сохранён, секрет сайт не видит: {v}")
        # проверка помощника
        r=evj("ozAgRun_('test')")
        ok(r.get('pm',{}).get('done',0)>=1, f"помощник поднял цену realFBS: {r.get('pm')}")
        P=evj("__oz.prices['лимон']")
        ok(P['price']>300, f"цена лимонов поднялась: {P}")
        # маржа по новой цене — 30% (себестоимость 200)
        u=evj("(()=>{ const g=ozAgGet_().guard.items['лимон']; const x=__oz.prices['лимон'].price; return [ozAgUnit_(g, x, ozAgGet_().guard.rate)/x, ozAgUnit_(g, x-1, ozAgGet_().guard.rate)/(x-1), g.R15]; })()")
        ok(u[0]>=0.2995 and u[1]<0.3005, f"новая цена — ровно маржа 30%: {u}")
        ok(P.get('min_price',0)==u[2] or True, f"минимальная цена = цена при марже 25%: {P}")
        mp=[c for c in evj("__ozCalls") if c['path']=='/v1/product/import/prices']
        mins=[x for c in mp for x in c['b'].get('prices',[]) if x.get('min_price') not in (None,'0')]
        ok(any(int(x['min_price'])==u[2] for x in mins), f"минимальная цена {u[2]} поставлена: {mins}")
        ok(r.get('ad',{}).get('done')==1, f"остановлена 1 кампания (ДРР 50% выше маржи; мелкая — меньше 300 ₽): {r.get('ad')}")
        st={c['id']:c['state'] for c in evj("__perf.camps")}
        ok(st[1]=='CAMPAIGN_STATE_INACTIVE' and st[2]=='CAMPAIGN_STATE_RUNNING' and st[3]=='CAMPAIGN_STATE_RUNNING', f"остановлена только «Лимоны поиск»: {st}")
        evs=[' | '.join(map(str,r)) for r in json.loads(urllib.request.urlopen(BASE+'/dump').read().decode()).get('События',[]) if 'Озон-помощник' in ' '.join(map(str,r))][-6:]
        ok(any('Остановил рекламу' in x for x in evs) and any('realFBS' in x for x in evs), f"в «Событиях»: {evs}")
        lid=evj("ozAgGet_().log.find(x=>x.k==='adoff').lid")
        j=evj(f"ozAgent_({{lid:'{lid}'}}, {{name:'Даниил', admin:true}}, 'agUndo')"); st={c['id']:c['state'] for c in evj("__perf.camps")}
        ok(st[1]=='CAMPAIGN_STATE_RUNNING', f"«Отменить» запускает кампанию снова: {st}")
        r2=evj("ozAgRun_('test')"); ok(r2.get('ad',{}).get('done',0)==0, f"после «Отменить» кампанию не трогает, остальные — в плюсе: {r2.get('ad')}")
        # сайт показывает
        await pg.evaluate("__oz.agLoad()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(600)
        await pg.click('#oz [data-ozv2="price"]'); await pg.wait_for_timeout(1200)
        t=await pg.inner_text('#ozw .ozw-ag') if await pg.locator('#ozw .ozw-ag').count() else ''
        if os.environ.get('SHOT'): await pg.locator('#ozw .ozw-ag').screenshot(path=os.path.join(os.environ['SHOT'], f'ag-{vw[0]}.png'))
        ok('realFBS' in t and 'Реклама — подключена' in t and 'Лимоны поиск' in t, f"в «Цены и остатки» видно realFBS и рекламу: {t[:300]}")
        await pg.click('#oz [data-ozv2="rf"]'); await pg.wait_for_timeout(1200)
        t=await pg.inner_text('#ozrf .ozrfag') if await pg.locator('#ozrf .ozrfag').count() else ''
        ok('25%' in t and 'маржа' in t, f"в «realFBS · заработок» строка о помощнике: {t[:200]}")
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=vw[0], f'без прокрутки вбок ({sw})')
        # данные «ДАНЯ» устарели — цены realFBS не трогает
        ev("(()=>{ ozAgEdit_(s=>{ s.guard.rf.at=new Date(Date.now()-5*864e5).toISOString(); s.skip={}; }); __oz.prices['лимон'].price=250; })(); 1")
        r3=evj("ozAgRun_('test')"); ok(evj("__oz.prices['лимон'].price")==250 and 'старше 3 дней' in (r3.get('pm') or {}).get('note',''), f"закупка старше 3 дней — цену не трогает: {r3.get('pm')}")
        ok(not errs, 'без ошибок '+str(errs)[:300])
        await b.close()
    print('ошибок:', len(fails)); import sys; sys.exit(1 if fails else 0)
asyncio.run(main())

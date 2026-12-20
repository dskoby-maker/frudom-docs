"""Озон: реклама «Оплата за заказ: все товары» (кампания без товаров) — по доле выплаты, не по мелким кампаниям (20.12.2026).
Чистый тестовый сервер, XLSXJS (npm pack xlsx@0.18.5). PH=1 — телефон."""
import asyncio, os, datetime, tempfile, json, urllib.request
from playwright.async_api import async_playwright
import openpyxl
PORT=os.environ.get('PORT','8787'); BASE=f'http://localhost:{PORT}'; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
T=datetime.date.today(); D=T-datetime.timedelta(days=45); D=D-datetime.timedelta(days=D.weekday())+datetime.timedelta(days=2)
def mk(path):
    wb=openpyxl.Workbook(); ws=wb.active; ws.title='Начисления'
    ws.append([f'Период: {D:%d.%m.%Y}-{D:%d.%m.%Y}'])
    ws.append(['ID начисления','Дата начисления','Группа услуг','Тип начисления','Артикул','SKU','Название товара','Количество','Цена продавца','Дата принятия заказа в обработку','Площадка продажи','Схема работы','Индекс локализации','Средняя доставка','Вознаграждение','Сумма итого, руб.'])
    d=datetime.datetime(D.year,D.month,D.day)
    rows=[('0001-0001-1','Продажи','Выручка','смесь','111','Ореховая смесь 800 г',1,1000,'FBO',1000),
          ('0003-0001-1','Продажи','Выручка','изюм','333','Изюм малаяр',1,1000,'FBO',1000),
          ('','Услуги FBO','Размещение на складе','','','',0,0,'',-1000),
          ('','Продвижение','Оплата за клик','','','',0,0,'',-1000),
          ('','Услуги FBO','Кросс-докинг','','','',0,0,'',-100),
          ('','Прочее','Ускоренный сбор отзывов','','','',0,0,'',-40)]
    for r in rows: ws.append([r[0],d,r[1],r[2],r[3],r[4],r[5],r[6],r[7],d,'Ozon',r[8],0,None,None,r[9]])
    wb.save(path)
async def main():
    ev("__oz0={keys:{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},types:{types:[]},days:{},api:{'/v1/report/placement/by-products/create':{code:'R1'},'/v1/report/info':{result:{status:'success',file:'https://x/f.xlsx'}},'/v3/supply-order/list':{order_ids:[1],last_id:''},'/v3/supply-order/get':{orders:[{order_id:1,state:'COMPLETED',timeslot:{timeslot:{from:'"+f'{D-datetime.timedelta(days=1):%Y-%m-%d}'+"T08:00:00Z'}},supplies:[{supply_id:5,bundle_id:'B1',state:'COMPLETED'}]}]},'/v1/supply-order/bundle':{items:[{offer_id:'смесь',quantity:30},{offer_id:'изюм',quantity:10}]}},products:[{id:1,sku:'1',offer_id:'изюм'},{id:2,sku:'2',offer_id:'смесь'}]};"
       "PropertiesService.getScriptProperties().setProperty('OZ_PERF', JSON.stringify({c:'pc',k:'pk'})); __perf={c:'pc',k:'pk',camps:[{id:7},{id:8},{id:9}],rows:[{id:7,moneySpent:'150'},{id:8,moneySpent:'50'},{id:9,moneySpent:'800'}],objs:{'7':{list:[{id:'2'}]},'8':{list:[{id:'1'},{id:'2'}]},'9':{list:[]}}};"
       "__plCalls=0;"
       "ozPlRows_=function(u){ __plCalls++; return [['Дата','SKU','Артикул','Склад','Начисленная стоимость размещения'],['x','1','изюм','Казань','750,00'],['x','2','смесь','Пушкино','250,00'],['x','3','курага','Пушкино','0,00']]; }; 1")
    ph=os.environ.get('PH')=='1'; W=390 if ph else 1300
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':W,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/xlsx.full.min.js', lambda r: r.fulfill(path=os.environ['XLSXJS']))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); localStorage.removeItem('frudom-oz-ui'); localStorage.removeItem('frudom-ozpl')}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        f=tempfile.mktemp(suffix='.xlsx'); mk(f); await pg.set_input_files('#oz-file', f); await pg.wait_for_timeout(1500)
        ev("__oz=__oz0; ozKeysSet_({s1:{n:'ФД',c:'123456',k:'aaaa-bbbb-cccc-dddd-eeee-ffff'}}); 1")
        await pg.evaluate("__oz.setPref('ozOwn', {'смесь':'t'})"); await pg.wait_for_timeout(300)
        k=await pg.evaluate(f"__oz.pers(30).find(x=>x.a<='{D:%Y-%m-%d}'&&x.b>='{D:%Y-%m-%d}').k")
        await pg.evaluate(f"__oz.pay('{k}')"); await pg.wait_for_timeout(4000)
        x=await pg.evaluate(f"(()=>{{const x=__oz.pay('{k}'); return [x.X.st, x.X.stT, x.X.tg, x.tanya, x.X.tk];}})()")
        x=await pg.evaluate(f"(()=>{{const X=__oz.pay('{k}').X; return [X.tg, X.tk, X.rest, (X.OWN||[]).map(o=>o.k+':'+o.t.toFixed(2)).join(','), X.plWhy];}})()")
        # реклама 1000: 800 — «все товары» (без товаров) → по доле; 200 — по кампаниям → Таня 175
        ok(x[3]=='st:-250.00,ad:-175.00,sp:-75.00', f'по товарам: реклама только 200 из 1000 ({x[3]}; {x[4]})')
        ok(abs(x[2]+840)<0.01 and abs(x[0]-(-500-840*x[1]))<0.01, f'остальное (800 рекламы + отзывы) по доле ({x[0]:.2f}, rest {x[2]})')
        ok('Оплата за заказ' in (x[4] or ''), 'пояснение про «Оплату за заказ»')
        n=int(ev("JSON.stringify(__plCalls)").strip('"')); ok(n==1, f'отчёт заказан у Озона один раз ({n})')
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(1500)
        ok(int(ev("JSON.stringify(__plCalls)").strip('"'))==1, 'после обновления страницы — из памяти, без нового отчёта')
        for _ in range(3):
            if await pg.locator(f'#oz .ozpr[data-ozpay="{k}"]').count(): break
            await pg.click('#oz [data-ozpm="-1"]'); await pg.wait_for_timeout(600)
        rep=await pg.evaluate(f"__ozTRep('{k}')")
        ok('Из чего состоит доля общих расходов' in rep and 'по доле выплаты' in rep and 'часть по её товару' in rep and '× 0,92' in rep, 'в отчёте — таблица общих расходов')
        open('/tmp/rep.html','w').write(rep)
        # старая настройка «все на мне» — Тане ничего общего
        await pg.evaluate("__oz.setPref('ozTgen','me')"); await pg.wait_for_timeout(300)
        y=await pg.evaluate(f"__oz.pay('{k}').X.tg"); ok(abs(y)<0.01, '«Все на мне» — общие расходы Тане не идут')
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=W, f'нет прокрутки вбок ({sw})')
        ok(not errs, f'без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё ок' if not fails else f'ошибок {len(fails)}: '+'; '.join(fails))
asyncio.run(main())

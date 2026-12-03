"""«Озон» — только выплаты на р/с (03.12.2026): список выплат по месяцу, «Пришло», своя сумма, деление «ваши / Тане», «За что эти деньги».
Чистый тестовый сервер, XLSXJS (npm pack xlsx@0.18.5). PH=1 — телефон."""
import asyncio, os, datetime, tempfile
from playwright.async_api import async_playwright
import openpyxl
PORT=os.environ.get('PORT','8787'); BASE=f'http://localhost:{PORT}'
fails=[]
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: fails.append(m)
num=lambda s: float(s.replace(' ','').replace('\xa0','').replace('₽','').replace('−','-').replace('≈','').replace('?','').replace(',','.'))
T=datetime.date.today(); D=T-datetime.timedelta(days=45); D=D-datetime.timedelta(days=D.weekday())+datetime.timedelta(days=2)   # среда, 6+ недель назад
def mk(path):
    wb=openpyxl.Workbook(); ws=wb.active; ws.title='Начисления'
    ws.append([f'Период: {D:%d.%m.%Y}-{D:%d.%m.%Y}'])
    ws.append(['ID начисления','Дата начисления','Группа услуг','Тип начисления','Артикул','SKU','Название товара','Количество','Цена продавца','Дата принятия заказа в обработку','Площадка продажи','Схема работы','Индекс локализации','Средняя доставка','Вознаграждение','Сумма итого, руб.'])
    d=datetime.datetime(D.year,D.month,D.day)
    rows=[('0001-0001-1','Продажи','Выручка','смесь','111','Ореховая смесь 800 г',1,1000,'FBO',1000),
          ('0001-0001-1','Вознаграждение Ozon','Вознаграждение за продажу','смесь','111','Ореховая смесь 800 г',1,1000,'FBO',-400),
          ('0002-0001-1','Продажи','Выручка','курага','222','Курага 1 кг',2,900,'RFBS',1800),
          ('0002-0001-1','Вознаграждение Ozon','Вознаграждение за продажу','курага','222','Курага 1 кг',2,900,'RFBS',-100),
          ('','Услуги FBO','Размещение на складе','','','',0,0,'',-300)]
    for r in rows: ws.append([r[0],d,r[1],r[2],r[3],r[4],r[5],r[6],r[7],d,'Ozon',r[8],0,None,None,r[9]])
    wb.save(path); return sum(r[9] for r in rows)
async def main():
    ph=os.environ.get('PH')=='1'; W=390 if ph else 1300
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':W,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/xlsx.full.min.js', lambda r: r.fulfill(path=os.environ['XLSXJS']))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); localStorage.removeItem('frudom-oz-ui')}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        f=tempfile.mktemp(suffix='.xlsx'); tot=mk(f)
        await pg.set_input_files('#oz-file', f); await pg.wait_for_timeout(1500)
        txt=await pg.inner_text('#oz')
        for gone in ['Сводка','Заказы','Чаты','Акции','Контроль цен','Куда ушли деньги','Чистая прибыль']:
            ok(gone not in txt, f'на странице нет «{gone}»')
        k=await pg.evaluate(f"__oz.pers(30).find(x=>x.a<='{D:%Y-%m-%d}'&&x.b>='{D:%Y-%m-%d}').k")
        row=pg.locator(f'#oz .ozpr[data-ozpay="{k}"]')
        ok(await row.count()==1 and 'ask' in (await row.get_attribute('class')), 'прошлая выплата — «Ждут отметки»')
        ok(abs(num(await row.locator('.ozpr-a b').inner_text())-tot)<0.01, f'сумма выплаты = начислено {tot}')
        ok(await pg.locator('#oz .ozask').count()==1, 'плашка «Пришли ли эти деньги?»')
        # товар Тани
        await pg.click('#oz [data-ozv2="own"]'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#fd-dcard[open]').count()==0, '«Чьи товары» — раздел вкладки, не окно')
        g=await pg.eval_on_selector_all('#oz .ozog', 'L=>L.map(g=>[g.querySelector(".ozogh b").textContent, [...g.querySelectorAll(".ozor")].map(r=>r.dataset.n)])')
        ok(len(g)==2 and g[0][0]=='FBO' and g[1][0]=='realFBS' and any('смесь' in n for n in g[0][1]) and any('курага' in n for n in g[1][1]), f'FBO и realFBS отдельно, все проданные товары {g}')
        await pg.fill('#oz-oq','кура'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#oz .ozor:visible').count()==1, 'поиск по товарам')
        await pg.fill('#oz-oq',''); await pg.wait_for_timeout(200)
        await pg.click('#oz [data-ozownk="смесь"] [data-ozown="t"]'); await pg.wait_for_timeout(400)
        x=await pg.evaluate(f"(()=>{{const x=__oz.pay('{k}'); return [x.W,x.tanya];}})()")
        ok(x[1]>0, f'Тане посчитано {x[1]:.2f}')
        await pg.click('#oz [data-ozownk="R:курага"] [data-ozown="t"]'); await pg.wait_for_timeout(400)
        y=await pg.evaluate(f"__oz.pay('{k}').tanya")
        ok(y>x[1]+1000, f'курага на realFBS — тоже Тани: {y:.2f}')
        await pg.click('#oz [data-ozownk="R:курага"] [data-ozown="m"]'); await pg.wait_for_timeout(400)
        y=await pg.evaluate(f"__oz.pay('{k}').tanya"); ok(abs(y-x[1])<0.01, 'сняли — снова как было')
        ci=pg.locator('#oz [data-ozownk="R:курага"]').locator('xpath=..').locator('input[data-ozc="курага"]')
        ok(await ci.count()==1, 'у своего товара есть поле себестоимости')
        await ci.fill('300'); await ci.press('Enter'); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("__oz.prefs().ozCost['курага']")==300, 'своя себестоимость сохранилась')
        if ph:
            sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'раздел без прокрутки вбок {sw}')
        await pg.click('#oz [data-ozv2="pay"]'); await pg.wait_for_timeout(500)
        ok('Тане' in await row.inner_text(), 'в строке — «Тане …»')
        # одно нажатие «Пришло»
        await row.locator('[data-ozpfok]').click(); await pg.wait_for_timeout(500)
        pr=await pg.evaluate("__oz.prefs()")
        ok(abs(pr['ozPf'][k]-tot)<0.01 and pr['ozPfD'][k], f'«Пришло» → сумма и дата сохранены {pr["ozPf"].get(k)} {pr["ozPfD"].get(k)}')
        pm=pr['ozPfD'][k][:7]
        # перейти на месяц выплаты
        for _ in range(4):
            cur=await pg.evaluate("__oz.OZU.pm||new Date().toISOString().slice(0,7)")
            if cur<=pm: break
            await pg.click('#oz [data-ozpm="-1"]'); await pg.wait_for_timeout(500)
        row=pg.locator(f'#oz .ozpr[data-ozpay="{k}"]')
        ok(await row.count()==1 and 'got' in (await row.get_attribute('class')), 'выплата — в «Пришли в …» своего месяца')
        tl=await pg.eval_on_selector_all('#oz .ozmt .oztile b','L=>L.map(x=>x.textContent)')
        ok(abs(num(tl[0])-tot)<0.6 and abs(num(tl[1])-(tot-x[1]))<0.6 and abs(num(tl[2])-x[1])<0.6, f'плитки месяца: пришло / ваши / Танины {tl}')
        # окно выплаты: своя сумма
        await row.click(); await pg.wait_for_timeout(600)
        t=await pg.inner_text('#fd-dcard')
        ok('За что эти деньги' in t and 'Чьи это деньги' in t and 'Ореховая смесь' in t and 'Курага' in t, 'в окне — «Чьи это деньги» и «За что эти деньги» с товарами')
        ok('Чистыми по схемам' not in t, 'в окне нет схем')
        ok('Останется вам' in t and '600,00' in t, 'своя закупка: курага 2 × 300 = 600 и «Останется вам»')
        await pg.click('#fd-dcard [data-ozpfe]'); await pg.fill('#fd-dcard #oz-pf2', str(tot-50)); await pg.click('#fd-dcard [data-ozpfs]'); await pg.wait_for_timeout(600)
        tl=await pg.eval_on_selector_all('#fd-dcard .ozmt .oztile b','L=>L.map(x=>x.textContent)')
        ok(abs(num(tl[0])-(tot-50))<0.01 and abs(num(tl[1])-(tot-50-x[1]))<0.01, f'пришло на 50 меньше — разница у вас {tl}')
        ok('меньше, чем Озон начислил' in await pg.inner_text('#fd-dcard'), 'пояснение про разницу')
        await pg.click('#fd-dcard [data-ozpaid="on"]'); await pg.wait_for_timeout(500)
        ok('Отдал Тане' in await pg.inner_text('#fd-dcard .ozpaid'), '«Отдал Тане» отмечено')
        if ph:
            sw=await pg.evaluate("(()=>{const d=document.querySelector('#fd-dcard'); return [d.scrollWidth,d.clientWidth]})()")
            ok(sw[0]<=sw[1]+2, f'окно без прокрутки вбок {sw}')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        if ph:
            sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'страница без прокрутки вбок {sw}')
        ok(not errs, f'без ошибок на странице {errs[:3]}')
        await b.close()
    print('\nошибок:', len(fails)); raise SystemExit(1 if fails else 0)
asyncio.run(main())

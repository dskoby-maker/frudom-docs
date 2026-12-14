"""Озон → «realFBS · заработок» (14.12.2026): продажи realFBS из начислений, закупка одной суммой по дням из таблицы «Склад Мелитопольская» → «ДАНЯ».
Чистый тестовый сервер, XLSXJS. PH=1 — телефон. SHOT=папка — снимок."""
import asyncio, os, sys, tempfile, json, importlib.util, urllib.request, datetime
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('oz', os.path.join(os.path.dirname(__file__),'ozon.py')); oz=importlib.util.module_from_spec(spec); spec.loader.exec_module(oz)
BASE=oz.BASE; fails=[]
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: fails.append(m)
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
D1=oz.D1; d1=f'{D1:%d.%m.%Y}'; prev=f'{D1-datetime.timedelta(days=3):%d.%m.%Y}'
ROWS=[["Дата","Наименовани","сумма или ко-во","ПРИМЕЧАНИЕ"],
      [prev,"Арбуз","999 ₽","Озон"],                       # до периода — не считается
      [d1,"Курага 1кг","500 ₽","Озон"],
      ["","Финик","200 ₽",""],                            # пометка со строки выше → Озон
      ["","Картошка 150кг","3 300 ₽","цирк"],             # не Озон
      ["","Выплата Озон за 09.12","11 377 ₽","Таня"],     # выплата — не закупка
      ["","возврат","-500 ₽","озон"],                     # минус — не закупка
      ["","Изюм","2 шт","озон"],                          # количество, не сумма
      ["","Лимон озон","300р",""]]
num=lambda s: float(s.replace(' ','').replace('\xa0','').replace('₽','').replace('−','-').replace('+','').replace(',','.'))
async def main():
    ph=os.environ.get('PH')=='1'; W=390 if ph else 1300
    ev("ctx_ext=1; this.__ext={'1zIpjnYnpmJoGqmQLwTan7fpGcoqD-xCT1tRlj91sGkU':{name:'Склад Мелитопольская', sheets:{'ДАНЯ':"+json.dumps(ROWS, ensure_ascii=False)+"}}}; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':W,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/xlsx.full.min.js', lambda r: r.fulfill(path=os.environ['XLSXJS']))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); localStorage.removeItem('frudom-oz-ui'); localStorage.removeItem('frudom-ozrfz')}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        f=tempfile.mktemp(suffix='.xlsx'); oz.mk_xlsx(f); await pg.set_input_files('#oz-file', f); await pg.wait_for_timeout(1500)
        await pg.click('#oz [data-ozv2="rf"]'); await pg.wait_for_timeout(1500)
        ok(await pg.locator('#ozrf').count()==1, 'раздел «realFBS · заработок» открылся')
        tl=await pg.locator('#ozrf .oztile b').all_inner_texts()
        ok(len(tl)==5, f'5 плиток: {tl}')
        ok(abs(num(tl[0])-1746)<0.01, f'Озон перечислил за realFBS 1 746: {tl[0]}')
        ok(abs(num(tl[1])-1000)<0.01, f'закупка из таблицы 500+200+300 = 1 000: {tl[1]}')
        ok(abs(num(tl[2])+139.68)<0.01, f'налог 8%: {tl[2]}')
        ok(abs(num(tl[3])-606.32)<0.01, f'заработали 1746 − 139,68 − 1000 = 606,32: {tl[3]}')
        ok('Склад Мелитопольская' in await pg.inner_text('#ozrf .ozrfst'), 'видно, откуда закупка')
        await pg.click(f'#ozrf [data-ozrfd="{D1:%Y-%m-%d}"]'); await pg.wait_for_timeout(300)
        rows=await pg.locator('#ozrf .ozrfr').all_inner_texts()
        ok(len(rows)==3 and any('со строки выше' in r for r in rows), f'в дне 3 строки закупки, у «Финик» — пометка со строки выше: {rows}')
        await pg.locator('#ozrf .ozrfr', has_text='Финик').locator('input').uncheck(); await pg.wait_for_timeout(500)
        tl=await pg.locator('#ozrf .oztile b').all_inner_texts()
        ok(abs(num(tl[1])-800)<0.01, f'сняли «Финик» — закупка 800: {tl[1]}')
        x=await pg.evaluate("JSON.stringify(Object.keys(localStorage).filter(k=>/prefs/.test(k)).map(k=>localStorage.getItem(k)))")
        ok('финик' in x, f'исключение запомнилось: {x}')
        ok(await pg.locator('#ozrf .ozrfr.off').count()==1, 'строка зачёркнута, день остался раскрытым')
        sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'без прокрутки вбок {sw}')
        if os.environ.get('SHOT'): await pg.screenshot(path=os.path.join(os.environ['SHOT'], f'ozrf-{W}.png'), full_page=False)
        # старый Code.gs — понятная подсказка
        ev("this.__ozOld=1; 1")
        ok(not errs, 'без ошибок '+str(errs)[:300])
        await b.close()
    print('ошибок:', len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

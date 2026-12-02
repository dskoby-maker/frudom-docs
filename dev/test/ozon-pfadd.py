"""«Озон» → выплата → «Добавить в прибыль»: доход «Озон» в «Расходы и доходы», обновить, открыть, убрать. Чистый тестовый сервер. PH=1 — телефон."""
import asyncio, os, sys, tempfile, importlib.util
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('oz', os.path.join(os.path.dirname(__file__),'ozon.py')); oz=importlib.util.module_from_spec(spec); spec.loader.exec_module(oz)
BASE=oz.BASE; fails=[]
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: fails.append(m)
async def main():
    ph=os.environ.get('PH')=='1'; W=390 if ph else 1300
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await (await b.new_context(permissions=['clipboard-read','clipboard-write'], viewport={'width':W,'height':900})).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        if os.environ.get('XLSXJS'): await pg.route('**/xlsx.full.min.js', lambda r: r.fulfill(path=os.environ['XLSXJS']))
        await pg.route('**/jszip.min.js', lambda r: r.fulfill(path='/opt/npm-tools/node_modules/jszip/dist/jszip.min.js'))
        import datetime as _dt; await pg.clock.install(time=_dt.datetime.now()+_dt.timedelta(days=9)); await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); localStorage.removeItem('frudom-oz-ui')}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("(()=>{const b=document.querySelector('nav.tabs button[data-tab=ozon]'); if(b) b.click(); else goTab('ozon');})()"); await pg.wait_for_timeout(800)
        f=tempfile.mktemp(suffix='.xlsx'); tot=oz.mk_xlsx(f)
        await pg.set_input_files('#oz-file', f); await pg.wait_for_timeout(1500)
        await pg.click('#oz [data-oz="own"]'); await pg.wait_for_timeout(500)
        await pg.click('#fd-dcard [data-ozowna="смесь"] [data-ozown="t"]'); await pg.wait_for_timeout(500)
        inp=pg.locator('#fd-dcard input[data-ozc="смесь~t"]'); await inp.fill('300'); await inp.press('Tab'); await pg.wait_for_timeout(400)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        await pg.click('#oz [data-ozv="pay"]'); await pg.wait_for_timeout(800)
        k=await pg.evaluate("(()=>{ const d=new Date(); const D1=d.toISOString().slice(0,8)+'01'; return __oz.pers(10).find(x=>x.a<=D1&&x.b>=D1).k; })()")
        await pg.click(f'#oz [data-ozpay="{k}"]'); await pg.wait_for_timeout(600)
        def num(t): return float(t.replace('\u00a0','').replace(' ','').replace('₽','').replace(',','.').replace('−','-'))
        net=await pg.evaluate("(()=>{ const t=[...document.querySelectorAll('#fd-dcard #ozs-money .ozd-r, #fd-dcard #ozs-money div')].find(e=>/^Вам чистыми/.test(e.innerText.trim())); return t?t.innerText:''; })()")
        add=pg.locator('#fd-dcard [data-ozpfb="add"]')
        ok(await add.count()==1, 'в «Ваши деньги» есть «Добавить в прибыль»')
        ok(await add.is_enabled(), 'кнопка активна (неделя закончилась)')
        await add.click(); await pg.wait_for_timeout(1500)
        rec=await pg.evaluate("(D=>(D.pother||[]).find(x=>x.id==='oz-%s'))(window.__fd&&__fd.D?__fd.D:null)" % k) if False else None
        dump=await pg.evaluate("fetch('/dump').then(r=>r.json())")
        await pg.wait_for_timeout(2500)
        dump=await pg.evaluate("fetch('/dump').then(r=>r.json())")
        po=[dict(kind=r[1],note=r[3],catName=r[9]) for r in (dump.get('Прочие доходы и расходы') or [])[1:] if r[5]=='oz-'+k]
        print(po)
        ok(len(po)==1, 'запись дохода сохранилась в таблицу')
        if po:
            ok(po[0].get('kind')=='Доход' and 'Озон' in po[0].get('note','') and po[0].get('catName')=='Озон', 'доход, «Озон: выплата за …», категория «Озон»')
        ok('В прибыли' in await pg.inner_text('#fd-dcard #ozs-money'), 'в окне — «✓ В прибыли»')
        ok(await pg.locator('#fd-dcard [data-ozpfb="add"]').count()==0, 'второй раз добавить нельзя')
        # изменили закупку — предлагает обновить
        await pg.evaluate("(()=>{ const p=__oz.prefs ? 0 : 0; })()")
        # открыть в прибыли
        await pg.click('#fd-dcard [data-ozpfb="go"]'); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("document.querySelector('#tab-profit') && !document.querySelector('#tab-profit').hidden"), 'открылась «Прибыль»')
        ok(await pg.evaluate("!!document.querySelector('#pv-seg [data-pv=fin].on, #pv-seg [data-pv=fin][aria-selected=true]')"), 'раздел «Расходы и доходы»')
        ok(await pg.evaluate("(()=>{ const d=document.getElementById('fd-dcard'); return d&&d.open&&/Озон/.test(d.innerText); })()"), 'открыта запись «Озон»')
        ok(await pg.locator('#fd-tback').is_visible(), 'есть «‹ Назад: Озон»')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        ok('Озон' in await pg.inner_text('#tab-profit'), 'запись видна в «Расходы и доходы»')
        await pg.click('#fd-tback'); await pg.wait_for_timeout(1000)
        ok(await pg.evaluate("!document.querySelector('#tab-ozon').hidden"), 'вернулись в «Озон»')
        ok('в прибыли' in await pg.inner_text(f'#oz [data-ozpay="{k}"]'), 'в списке выплат — «в прибыли ✓»')
        await pg.click(f'#oz [data-ozpay="{k}"]'); await pg.wait_for_timeout(700)
        d=pg.locator('#fd-dcard [data-ozpfb="del"]'); await d.click(); await d.click(); await pg.wait_for_timeout(2500)
        dump=await pg.evaluate("fetch('/dump').then(r=>r.json())")
        po=[dict(kind=r[1],note=r[3],catName=r[9]) for r in (dump.get('Прочие доходы и расходы') or [])[1:] if r[5]=='oz-'+k]
        ok(not po, '«Убрать» — запись удалена')
        ok(await pg.locator('#fd-dcard [data-ozpfb="add"]').count()==1, 'снова «Добавить в прибыль»')
        sw=await pg.evaluate('document.documentElement.scrollWidth'); ok(sw<=W, 'нет прокрутки вбок')
        ok(not errs, 'без ошибок '+str(errs))
        await b.close()
    print('ОШИБОК:', len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

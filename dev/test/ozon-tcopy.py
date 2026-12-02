"""«Озон» → выплата → «Скопировать кратко»: в буфере короткий отчёт для Тани. Чистый тестовый сервер, XLSXJS. PH=1 — телефон."""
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
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); localStorage.removeItem('frudom-oz-ui')}catch(e){}"); await pg.reload()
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
        b2=pg.locator('#fd-dcard [data-oztcopy]')
        ok(await b2.count()==1, 'есть кнопка «Скопировать кратко»')
        await b2.click(); await pg.wait_for_timeout(500)
        t=await pg.evaluate("window.__ozTShort||''"); print(t)
        clip=await pg.evaluate("navigator.clipboard.readText().catch(()=> '')")
        ok(clip==t and len(t)>40, 'текст в буфере')
        for w in ['Озон · товар Тани','смесь','Тане к выплате','налог']: ok(w.lower() in t.lower(), 'в тексте есть «'+w+'»')
        ok('-' not in t.replace('−',''), 'без двойных минусов')
        ok(await pg.locator('#fd-toasts').inner_text()!='' , 'уведомление «скопирован»')
        sw=await pg.evaluate('document.documentElement.scrollWidth'); ok(sw<=W, 'нет прокрутки вбок')
        ok(not errs, 'без ошибок '+str(errs))
        await b.close()
    print('ОШИБОК:', len(fails)); sys.exit(1 if fails else 0)
asyncio.run(main())

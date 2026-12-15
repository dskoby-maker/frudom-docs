"""Склад (Таня) видит вкладку «Озон» — всё как у Даниила, настройки общие (15.12.2026)."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def call(d):
    r=urllib.request.urlopen(urllib.request.Request(BASE+'/exec', data=json.dumps(d).encode(), method='POST')); return json.loads(r.read().decode())
async def login(pg, who, pw):
    await pg.goto(BASE+'/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900); today=datetime.date.today().isoformat()
    ev("__oz="+json.dumps({'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{today:[]},'products':[]})+"; __ozCalls=[]; 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        # Даниил: ключ + своя себестоимость и «товар Тани»
        c1=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await c1.new_page()
        await login(pg,'Даниил','1111')
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(1000)
        await pg.click('#oz [data-oz="keys"]') if await pg.locator('#oz [data-oz="keys"]').is_visible() else await pg.evaluate("document.querySelector('#oz [data-oz=\"keys\"]').click()")
        await pg.wait_for_timeout(500)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(2500)
        call({'action':'setPrefs','user':'Даниил','key':'1111','data':json.dumps({'ozCost':{'ART1':123},'ozOwn':{'ART2':'t','R:TAN3':'t'}})})
        await c1.close()
        # Склад
        c2=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await c2.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await login(pg,'Склад','4444')
        vis=await pg.evaluate("!document.querySelector('nav.tabs button[data-tab=ozon]').hidden"); ok(vis,'у Склада видна вкладка «Озон»')
        hid=await pg.evaluate("['profit','events','purchase'].every(t=>{ const b=document.querySelector('nav.tabs button[data-tab='+t+']'); return !b||b.hidden; })"); ok(hid,'«Прибыль», «События», «Закупка» по-прежнему скрыты')
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(4000)
        h=await pg.inner_text('#oz'); ok('общее с Даниилом' in h, 'в шапке «общее с Даниилом»')
        ok('Подключите Озон API' not in h, 'ключ виден (сайт сам обновляется)')
        pr=await pg.evaluate("window.__oz.prefs()"); ok((pr.get('ozCost') or {}).get('ART1')==123 and (pr.get('ozOwn') or {}).get('ART2')=='t', 'настройки Озона — как у Даниила')
        await pg.reload(); await pg.wait_for_timeout(3500)
        ok(await pg.evaluate("!document.querySelector('#tab-ozon').hidden"), 'после обновления страницы остаётся на «Озоне»')
        await pg.wait_for_timeout(5000)
        pr=await pg.evaluate("window.__oz.prefs()"); ok((pr.get('ozOwn') or {}).get('ART2')=='t', 'после обновления страницы и загрузки своих настроек — товары Тани на месте')
        ok(not errs, 'без ошибок на странице: '+'; '.join(errs[:3]))
        # Склад меняет себестоимость на сайте → у Даниила то же
        await pg.evaluate("window.__oz.setPref('ozCost', Object.assign({}, window.__oz.prefs().ozCost||{}, {ART9:77}))")
        await pg.wait_for_timeout(2500)
        d=call({'action':'ozon','user':'Даниил','key':'1111','op':'prefs'}).get('prefs',{})
        ok((d.get('ozCost') or {}).get('ART9')==77 and (d.get('ozCost') or {}).get('ART1')==123, 'себестоимость, вписанная Таней, — у Даниила: '+json.dumps(d.get('ozCost')))
        # Даниил (новый сайт) сохраняет все настройки со старым Озоном — Танина правка не пропадает
        call({'action':'setPrefs','user':'Даниил','key':'1111','data':json.dumps({'_ozs':1,'ozCost':{'ART1':123},'tabs':['doc']})})
        d=call({'action':'ozon','user':'Даниил','key':'1111','op':'prefs'}).get('prefs',{})
        ok((d.get('ozCost') or {}).get('ART9')==77, 'сохранение всех настроек Даниила не затирает Танину себестоимость')
        login_ok=call({'action':'login','user':'Склад','key':'4444'}); ok(login_ok.get('me',{}).get('oz') is True, 'сервер: у Склада отметка oz')
        for d_ in [{'op':'agCfg'},{'op':'bankOz'},{'op':'api','id':'x','path':'/v1/actions/products/deactivate','method':'post','w':'акция'}]:
            j=call(dict({'action':'ozon','user':'Склад','key':'4444'},**d_)); e_=str(j.get('error',''))
            ok(j.get('error')!='forbidden' and 'Только просмотр' not in e_, f"сервер: {d_.get('op')} {d_.get('path','')} — можно ({e_[:60]})")
        j=call({'action':'ozon','user':'Гриша','key':'3333','op':'data'}); ok(j.get('error')=='forbidden','Гриша Озон не видит')
        await b.close()
    print('ИТОГ:', 'всё ок' if not fails else f'ошибок {len(fails)}'); exit(1 if fails else 0)
asyncio.run(main())

"""Склад (Таня) видит вкладку «Озон» — только смотреть, с настройками Даниила (15.12.2026)."""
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
        h=await pg.inner_text('#oz'); ok('только просмотр' in h, 'в шапке «только просмотр»')
        ok('Подключите Озон API' not in h, 'ключ виден (сайт сам обновляется)')
        pr=await pg.evaluate("window.__oz.prefs()"); ok((pr.get('ozCost') or {}).get('ART1')==123 and (pr.get('ozOwn') or {}).get('ART2')=='t', 'настройки Озона — как у Даниила')
        await pg.reload(); await pg.wait_for_timeout(3500)
        ok(await pg.evaluate("!document.querySelector('#tab-ozon').hidden"), 'после обновления страницы остаётся на «Озоне»')
        await pg.wait_for_timeout(5000)
        pr=await pg.evaluate("window.__oz.prefs()"); ok((pr.get('ozOwn') or {}).get('ART2')=='t', 'после обновления страницы и загрузки своих настроек — товары Тани на месте')
        ok(not errs, 'без ошибок на странице: '+'; '.join(errs[:3]))
        # сервер: Склад не может менять
        r=pg  # noqa
        login_ok=call({'action':'login','user':'Склад','key':'4444'}); ok(login_ok.get('me',{}).get('oz') is True, 'сервер: у Склада отметка oz')
        for d,ok_exp in [({'op':'keys'},True),({'op':'data'},True),({'op':'prefs'},True),({'op':'del','id':'x'},False),({'op':'agCfg'},False),
                         ({'op':'api','id':'x','path':'/v1/product/import/prices','method':'post'},False),({'op':'api','id':'x','path':'/v3/product/info/list','method':'post','w':'Цена'},False)]:
            j=call(dict({'action':'ozon','user':'Склад','key':'4444'},**d))
            e_=str(j.get('error','')); ro=('Только просмотр' in e_) or ('Тани' in e_) or ('ключ' in e_)
            ok((not ro and j.get('error')!='forbidden') if ok_exp else ro, f"сервер: {d.get('op')} {d.get('path','')} — {'можно' if ok_exp else 'нельзя'}")
        ev("__oz.api={'/v3/product/info/list':{items:[{id:111,offer_id:'ART2'},{id:222,offer_id:'MY1'},{id:333,offer_id:'TAN3'}]},'/v1/product/import/prices':{result:[{updated:true}]}}; 1")
        kid=(call({'action':'ozon','user':'Склад','key':'4444','op':'keys'}).get('keys') or [{}])[0].get('id','')
        pr=lambda pid,art:{'prices':[{'product_id':pid,'offer_id':art,'price':'500','currency_code':'RUB'}]}
        S={'action':'ozon','user':'Склад','key':'4444','op':'api','path':'/v1/product/import/prices','w':'Цена'}
        j=call(dict(S,id=kid,body=pr(111,'ART2'))); ok(j.get('ok') is True, 'Склад меняет цену товара Тани (FBO): '+str(j.get('error','')))
        j=call(dict(S,id=kid,body=pr(333,'TAN3'))); ok(j.get('ok') is True, 'Склад меняет цену товара Тани (realFBS): '+str(j.get('error','')))
        j=call(dict(S,id=kid,body=pr(222,'MY1'))); ok('только цены товаров Тани' in str(j.get('error','')), 'чужой товар — нельзя')
        j=call(dict(S,id=kid,body=pr(222,'ART2'))); ok('только цены товаров Тани' in str(j.get('error','')), 'подмена артикула — нельзя')
        j=call(dict(S,id=kid,path='/v1/actions/products/deactivate',body={})); ok('Только просмотр' in str(j.get('error','')), 'акции — по-прежнему нельзя')
        j=call({'action':'ozon','user':'Гриша','key':'3333','op':'data'}); ok(j.get('error')=='forbidden','Гриша Озон не видит')
        await b.close()
    print('ИТОГ:', 'всё ок' if not fails else f'ошибок {len(fails)}'); exit(1 if fails else 0)
asyncio.run(main())

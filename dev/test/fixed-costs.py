"""Прибыль → Долги → «Постоянные расходы»: сайт сам находит ежемесячные траты в «Расходах и доходах», разовые не берёт;
ИИ склеивает написания и отмечает обязательные; свои решения (не считать, своя сумма, объединить, своя статья) помнятся.
Сервер: AI_FAKE=/tmp/fx/ai.json node test/server.js (ответ ИИ тест пишет сам). PH=1 — телефон."""
import asyncio, json, os, re, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.load(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')))
NB=lambda s:(s or '').replace('\u00a0',' ').replace('\u202f',' ')
SEED=r"""(()=>{ const pp=getPrefs(); pp.fx={}; setPrefs(pp,true); const A=pfArr("pother"), add=(d,k,cat,note,s)=>A.push({id:"t"+Math.random().toString(36).slice(2,9), date:d, kind:k, cat, note, sum:String(s), by:"Даниил"});
 const M=["2026-06","2026-07","2026-08","2026-09","2026-10","2026-11"];
 M.forEach((m,i)=>{ add(m+"-05","Расход","c-zp", i===3?"зарплата Гриша за сентябрь":"ЗП Гриша", 60000);
   add(m+"-03","Расход","c-rent","Аренда склада",48750);
   add(m+"-08","Расход","c-fuel","бензин",4000+i*300); add(m+"-21","Расход","c-fuel","Бензин",5000+(i%2)*2500);
   add(m+"-15","Личное","","Ипотека",30506); });
 add("2026-12-05","Расход","c-zp","ЗП Гриша",60000); add("2026-12-09","Расход","c-fuel","бензин",4200);
 add("2026-08-12","Расход","c-etc","Ремонт холодильника",30000); add("2026-10-11","Расход","c-tel","Мегафон",1500); add("2026-11-11","Расход","c-tel","мегафон",1500);
 add("2026-09-20","Личное","","Подарок маме",7000); add("2026-11-02","Доход","c-inc","Возврат",9000);
 ["2026-09","2026-10","2026-11"].forEach(m=>add(m+"-07","Расход","c-etc","Оплата субаренды помещения Кольская восемь корпус один семнадцать Н детский центр",120000));
 return A.length; })()"""
HTML=None
async def main():
    HTML=re.sub(r'\}\)\(\);\s*</script>', 'window.T={ev:s=>eval(s)};})();</script>', urllib.request.urlopen('http://localhost:8787/page').read().decode(), count=1)
    PH=os.environ.get('PH')=='1'; W,H=(390,844) if PH else (1300,900)
    ev("PropertiesService.getScriptProperties().setProperty('CLAUDE_KEY','sk-ant-test-key-000000000000'); 'ok'")
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/page', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML)); await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__fd.D().pfv=Object.assign(__fd.D().pfv||{}, {dv:'book', v:'fin'})")
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1800)
        await pg.evaluate('s=>T.ev(s)', SEED)
        await pg.click('[data-pv="debt"]'); await pg.wait_for_timeout(500)
        await pg.click('[data-dbv="fix"]'); await pg.wait_for_timeout(600)
        L=pg.locator('#pv-debt .fx > .fxl .fxr')
        names=[NB(t) for t in await L.locator('.fxn b').all_inner_texts()]
        ok(set(names)>={'ЗП Гриша','Аренда склада','Бензин','Ипотека'} or set(n.lower() for n in names)>={'зп гриша','аренда склада','бензин','ипотека'}, f'нашёл постоянные: {names}')
        ok(not any('Ремонт' in n or 'Подарок' in n or 'Возврат' in n for n in names), 'разовые и доходы не попали')
        t=NB(await pg.inner_text('.fxkpi')); ok('Обязательные в месяц' in t, f'плитки: {t[:160]!r}')
        rent=pg.locator('.fxr', has_text='Аренда склада').first; rt=NB(await rent.inner_text())
        ok('48 750' in rt and 'ещё не платили' in rt, f'аренда 48 750, в декабре ещё не платили: {rt!r}')
        zp=pg.locator('.fxr', has_text='ЗП Гриша').first; zt=NB(await zp.inner_text()); ok('60 000' in zt and 'заплачено' in zt, f'ЗП — заплачено: {zt!r}')
        cand=NB(await pg.inner_text('#pv-debt')); ok('Похоже на постоянные' in cand and 'Мегафон' in cand, 'Мегафон — в «Похоже на постоянные»')
        # ИИ: склеить зарплату, Мегафон — обязательный, ремонт — нет
        data=await pg.evaluate("__fx.aiData()")
        idx=lambda f:[d['i'] for d in data if any(f(x.lower()) for x in d['примеры'])]
        g=[{"name":"Зарплата Гриша","items":idx(lambda x:'гриш' in x),"mandatory":True,"why":"зарплата водителя каждый месяц"},
           {"name":"Связь Мегафон","items":idx(lambda x:'мегафон' in x),"mandatory":True,"why":"связь каждый месяц"},
           {"name":"Ремонт","items":idx(lambda x:'ремонт' in x),"mandatory":False,"why":"разовый ремонт"}]
        used={i for x in g for i in x['items']}; g+= [{"name":d['примеры'][0] if d['примеры'] else 'x',"items":[d['i']],"mandatory":None} for d in data if d['i'] not in used]
        open('/tmp/fx/ai.json','w').write(json.dumps({"groups":g}, ensure_ascii=False))
        await pg.click('[data-fxai]'); await pg.wait_for_timeout(2500)
        names=[NB(t) for t in await pg.locator('#pv-debt .fx > .fxl .fxr .fxn b').all_inner_texts()]
        ok('Зарплата Гриша' in names and 'Связь Мегафон' in names, f'после ИИ: {names}')
        zp=pg.locator('.fx > .fxl .fxr', has_text='Зарплата Гриша').first; zt=NB(await zp.inner_text()); ok('6 из 6' in zt, f'зарплата склеена — 6 из 6 мес.: {zt!r}')
        # раскрыть, своя сумма
        await zp.locator('.fxh').click(); await pg.wait_for_timeout(300)
        ok(await pg.locator('.fxbars .fxbar').count()==7, 'график по месяцам (6 + текущий)')
        ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), 'раскрытая статья с длинным «Объединить с» не шире экрана')
        inp=pg.locator('.fxr.open [data-fxsum]'); await inp.fill('65000'); await inp.press('Enter'); await pg.wait_for_timeout(400)
        zt=NB(await pg.locator('.fx > .fxl .fxr', has_text='Зарплата Гриша').first.inner_text()); ok('65 000' in zt and 'своя' in zt, 'своя сумма 65 000')
        # не считать обязательной → уходит в «Не считаю»
        await pg.locator('.fxr.open [data-fxon$="|0"]').click(); await pg.wait_for_timeout(400)
        names=[NB(t) for t in await pg.locator('#pv-debt .fx > .fxl .fxr .fxn b').all_inner_texts()]
        offt=NB(await pg.inner_text('.fxoff')) if await pg.locator('.fxoff').count() else ''
        ok('Зарплата Гриша' not in names and 'Не считаю обязательными' in offt, f'исключена → «Не считаю обязательными»: {names} / {offt[:80]!r}')
        # своя статья
        await pg.click('[data-fxadd]'); await pg.fill('#fx-an','Аренда офиса'); await pg.fill('#fx-as','20000'); await pg.fill('#fx-ad','10'); await pg.click('[data-fxadds]'); await pg.wait_for_timeout(400)
        ok(await pg.locator('.fx > .fxl .fxr', has_text='Аренда офиса').count()==1, 'своя статья добавлена')
        # фильтр «Личные»
        await pg.click('[data-fxf="per"]'); await pg.wait_for_timeout(300)
        names=[NB(t) for t in await pg.locator('#pv-debt .fx > .fxl .fxr .fxn b').all_inner_texts()]; ok(names==['Ипотека'], f'«Личные»: {names}')
        await pg.click('[data-fxf="all"]'); await pg.wait_for_timeout(300)
        # помнит после перезагрузки (личные настройки)
        P=await pg.evaluate('s=>T.ev(s)', "JSON.stringify(getPrefs().fx||{})"); P=json.loads(P)
        ok(P.get('man') and any(v.get('on')==0 for v in P['it'].values()), 'решения записаны в личные настройки')
        ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), 'без прокрутки вбок')
        await pg.screenshot(path=f'/tmp/fx/shot{W}.png', full_page=True)
        ok(not errs, f'ошибок нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'{len(fails)} ошибок')
asyncio.run(main())

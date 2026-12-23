"""«Прибыль» → «Деньги» → «Скрыть личные» (23.12.2026): личные счета, долги с видом «Личное» и личные кредиты уходят из плиток, окон,
списка и графика; долг без вида считается бизнесом с предупреждением; вернуть; помнится; данные, ИИ и прогноз не меняются.
Запуск: тестовый сервер на :8787 (чистый), PH=1 — телефон, SHOTS — папка снимков."""
import asyncio, os, re, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE='http://localhost:8787'; SHOT=os.environ.get('SHOTS','/tmp'); W=int(os.environ.get('W','390')) if os.environ.get('PH') else 1300
HTML=re.sub(r'\}\)\(\);\s*</script>', 'window.T={ev:s=>eval(s)};})();</script>', urllib.request.urlopen(BASE+'/page').read().decode(), count=1)
N=lambda s: re.sub(r'\s',' ',s or '')
money=lambda s: float(re.sub(r'[^\d,−-]','',N(s)).replace('−','-').replace(',','.'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH')); ctx=await b.new_context(viewport={'width':W,'height':900}, has_touch=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/page', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML))
        await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        ev=lambda s: pg.evaluate("s=>T.ev(s)", s)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1800)
        await ev("""(()=>{ const d=n=>jIso(new Date(Date.now()-n*864e5)), acc=(id,t,own,bal,h)=>({id,title:t,bank:'Озон Банк',own,sup:'',kind:'man',bal:String(bal),cur:'RUB',at:new Date().toISOString(),acc:'',arch:'',ord:'1',data:JSON.stringify({h})});
          D.money=[acc('mn-b','Озон · ИП','Бизнес',200000,[[d(5),100000],[d(0),200000]]), acc('mn-p','Т-Банк — личный','Личный',13000,[[d(5),9000],[d(0),13000]])];
          const db=(id,side,name,sum)=>({id,date:todayISO(),side,name,sum:String(sum),paid:'0',due:'',note:'',closed:'',pays:'[]',by:'Даниил'});
          D.debts=[db('d1',DB_OUT,'Саид',50000), db('d2',DB_OUT,'Вова',7000), db('d3',DB_IN,'Герион',30000), db('d4',DB_IN,'Друг',4000), db('d5',DB_OUT,'Петя',1000)];
          const pr=getPrefs(); pr.dbCat={d1:'sup',d2:'me',d3:'sup',d4:'me'}; setPrefs(pr,true); DBT.v=null;
          const cr=(id,title,own,cur,bal)=>({id,title,kind:'loan',bank:'',own:own==='me'?'Личный':'Бизнес',debt:'',next:'',nsum:'',arch:'',ord:'1',upd:'',by:'',data:JSON.stringify({own,cur,bal0:String(bal),rate:'10',pmt:'1000',first:d(-10),ops:[],docs:[],info:''})});
          D.credits=[cr('c1','Оборотный','biz','RUB',500000), cr('c2','Машина','me','EUR',10000)]; MNU.at=Date.now(); saveLocal(); })()""")
        await pg.click('#pv-seg [data-pv="money"]'); await pg.wait_for_timeout(900)
        T=lambda k: pg.text_content(f'[data-mnt="{k}"] b')
        async def tiles(): return [money(await T(k)) for k in ('acc','in','out','net')]
        inv=await ev("mnTot().inv"); crb,crm=await ev("[crCalc(D.credits[0]).debt, crCalc(D.credits[1]).debt*100]")
        a=await tiles(); ok(a==[213000, inv+34000, round(58000+crb+crm,2), round(213000+inv+34000-58000-crb-crm,2)], f'со всеми: {a}')
        ok(await pg.locator('[data-mnbiz]').count()==1 and 'Скрыть личные' in N(await pg.text_content('[data-mnbiz]')), 'кнопка «Скрыть личные» рядом с заголовком'); ai0=await ev("JSON.stringify(mnAi())"); cn0=await ev("mnCashNow().s"); await pg.screenshot(path=f'{SHOT}/mnbiz-{W}-0.png')
        await pg.click('[data-mnbiz]'); await pg.wait_for_timeout(170); mid=money(await T('acc')); await pg.screenshot(path=f'{SHOT}/mnbiz-{W}-1.png'); ok(200000<mid<213000, f'сумма плавно набегает ({mid})'); await pg.wait_for_timeout(900)
        c=await tiles(); ok(c==[200000, inv+30000, round(51000+crb,2), round(200000+inv+30000-51000-crb,2)], f'только бизнес: {c}'); await pg.screenshot(path=f'{SHOT}/mnbiz-{W}-2.png')
        t=N(await pg.text_content('#pv-money')); ok('Показан только бизнес' in t and 'Бизнес должен' in t and 'Бизнесу должны' in t and 'Свободно у бизнеса' in t, 'подписи — про бизнес, видно, что личное скрыто'); ok('Т-Банк — личный' not in t and await pg.locator('.mng').count()==1, 'личных счетов в списке нет, лишних блоков не осталось')
        ok('1 долг на 1 000,00 ₽ без вида: Петя' in t, 'долг без вида — предупреждение'); hh=await ev("mnHist(90,true).slice(-1)[0].v"); ok(hh==200000 and 'на счетах бизнеса' in t, 'график — только счета бизнеса')
        ok(await ev("JSON.stringify(mnAi())")==ai0 and await ev("mnCashNow().s")==cn0, 'ИИ и прогноз считают всё, как раньше')
        await pg.click('[data-mnt="out"]'); await pg.wait_for_timeout(800); w=N(await pg.text_content('#fd-dcard')); ok('Саид' in w and 'Оборотный' in w and 'Вова' not in w and 'Машина' not in w and 'только бизнес' in w, 'окно «Бизнес должен» — без личных'); rows=[money(x) for x in await pg.locator('#fd-dcard .pvddr em').all_text_contents()]; ok(abs(sum(rows)-c[2])<0.01, 'строки окна складываются в сумму плитки'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.click('[data-mnt="in"]'); await pg.wait_for_timeout(800); w=N(await pg.text_content('#fd-dcard')); ok('Герион' in w and 'Друг' not in w, 'окно «Бизнесу должны» — без личных'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.click('#pv-seg [data-pv="ov"]'); await pg.wait_for_timeout(400); await pg.click('#pv-seg [data-pv="money"]'); await pg.wait_for_timeout(600); ok(await tiles()==c, 'выбор помнится')
        cut=await pg.evaluate("(()=>{const e=document.querySelector('[data-mnt=out] b'), t=e.textContent; e.textContent='−2 987 190,91 ₽'; const r=e.scrollWidth>e.clientWidth; e.textContent=t; return r})()"); ok(not cut, 'миллионы в плитке не обрезаются')
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=W, f'без прокрутки вбок {sw}')
        await pg.click('[data-mnbiz]'); await pg.wait_for_timeout(1000); ok(await tiles()==a and await pg.locator('.mng').count()==2, 'вернули личные — всё как было')
        for _ in range(5): await pg.click('[data-mnbiz]'); await pg.wait_for_timeout(90)
        await pg.wait_for_timeout(1000); ok(await tiles()==c and await pg.locator('.mng').count()==1, 'быстрые нажатия — итог верный')
        await pg.click('[data-mnnone]'); await pg.wait_for_timeout(900); w=N(await pg.text_content('#db-list')); ok('Петя' in w and 'Саид' not in w, '«Отметить ›» — в книжке только долги без вида')
        ok(not errs, f'ошибок страницы нет {errs[:2]}'); await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

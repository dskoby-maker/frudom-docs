"""Категория «Фудсити» (23.12.2026): записи «Фудсити» из «Доставки» один раз переносятся в свою категорию. Чистый тестовый сервер. PH=1 — телефон."""
import asyncio, json, os, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
B='http://localhost:'+os.environ.get('PORT','8787'); PH=bool(os.environ.get('PH'))
JS_CAT="s=>T.ev(s)"
SEED=r"""(()=>{ const m=todayISO().slice(0,8), P=pfArr('pother'), L=pvCats().map(c=>c.id==='c-tax'?Object.assign({},c,{n:'Банки'}):c), p=getPrefs(); delete p.fudCat; p.poCats=L.filter(c=>c.id!=='c-fud').concat([{id:'c-my',n:'Ростислав',i:'user',h:8,k:'exp'}]); setPrefs(p,true);
  const a=(id,d,k,s,n,c,cn)=>{ P.push({id,date:m+d,kind:k,sum:String(s),note:n,cat:c,catName:cn,by:'Даниил'}); dirty('pother',id); };
  a('f1','01',PO_EXP,200,'Фудсити','c-dlv','Доставка'); a('f2','02',PO_EXP,100,'фудсити ','c-dlv','Фудсити парковка'); a('f3','03',PO_EXP,300,'Фуд Сити','c-dlv','Доставка');
  a('d1','03',PO_EXP,4000,'Доставка яндекс','c-dlv','Доставка'); a('d2','03',PO_EXP,500,'Бензин до фудсити','c-fuel','Бензин и машина'); a('p1','04',PO_PER,900,'Фудсити фрукты домой','',''); saveLocal(); changed(); })()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH')); ctx=await b.new_context(viewport={'width':360,'height':800} if PH else {'width':1300,'height':850}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        async def html(r):
            import re
            x=await r.fetch(); await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=re.sub(r'\}\)\(\);\s*</script>','window.T={ev:s=>eval(s)};})();</script>',await x.text(),count=1))
        await pg.route('**/page',html); ev=lambda s: pg.evaluate(JS_CAT,s)
        async def login():
            await pg.goto(B+'/page'); await pg.wait_for_timeout(1500)
            if await pg.locator('#fd-who [data-who="Даниил"]').is_visible(): await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter')
            await pg.wait_for_timeout(2500)
        cats=lambda: ev("Object.fromEntries(pfArr('pother').map(x=>[x.id,(x.cat||'')+'|'+(x.catName||'')]))")
        await login(); await ev("goTab('profit')"); await pg.wait_for_timeout(2500); await ev(SEED); await pg.wait_for_timeout(3500)
        tot0=await ev("JSON.stringify(pfArr('pother').map(x=>[x.id,x.date,x.kind,x.sum,x.note]))")
        await login(); await ev("goTab('profit')"); await pg.wait_for_timeout(3000); c=await cats()
        ok(all(c[k].startswith('c-fud|') for k in ('f1','f2','f3')),f'три записи «Фудсити» — в новой категории')
        ok(c['d1'].startswith('c-dlv') and c['d2'].startswith('c-fuel') and c['p1']=='|','доставка, бензин и личное не тронуты')
        ok(tot0==await ev("JSON.stringify(pfArr('pother').map(x=>[x.id,x.date,x.kind,x.sum,x.note]))"),'даты, суммы и подписи те же')
        L=await ev("pvCats().map(x=>x.n)"); ok(L.index('Фудсити')==L.index('Доставка')+1 and 'Банки' in L and 'Ростислав' in L,f'категория после «Доставки», свои категории на месте')
        t=await pg.text_content('#fd-toasts'); ok('3 записи' in t and '600' in t,'уведомление: '+t[:90]); await pg.screenshot(path=os.environ.get('SHOTS','/tmp')+'/fud'+('-ph' if PH else '')+'.png')
        await pg.wait_for_timeout(2500); d=urllib.request.urlopen(B+'/dump').read().decode(); ok('c-fud' in d and d.count('"c-fud"')+d.count('c-fud')>=3,'ушло в таблицу')
        # новая запись — категория подставляется сама
        await ev("pvItemOpen(null,'exp')"); await pg.wait_for_timeout(500); await pg.fill('#pvi-note','Фудсити'); await pg.wait_for_timeout(500); ok(await ev("PVI.cat")=='c-fud','новая «Фудсити» — категория «Фудсити» сама'); await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        # отмена
        await pg.locator('#fd-toasts .ta',has_text='Отменить').first.click(); await pg.wait_for_timeout(2500); c=await cats(); ok(c['f1'].startswith('c-dlv') and c['f3'].startswith('c-dlv'),'«Отменить» — вернулись в «Доставку»')
        await login(); await ev("goTab('profit')"); await pg.wait_for_timeout(2500); c=await cats(); ok(c['f1'].startswith('c-dlv'),'второй раз сам не переносит'); ok(not errs,f'ошибок JS нет {errs[:2]}'); await b.close()
    print('ИТОГ: ошибок:',len(fails),fails)
asyncio.run(main())

"""Банковские гарантии — в «Банки», не в «Кредиты» (23.12.2026): старые переносятся один раз, новые из банка и вписанные руками — сразу. Чистый тестовый сервер. PH=1 — телефон."""
import asyncio, json, os, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
B='http://localhost:'+os.environ.get('PORT','8787'); PH=bool(os.environ.get('PH'))
JS_CAT="s=>T.ev(s)"
SEED=r"""(()=>{ const m=todayISO().slice(0,8), P=pfArr('pother'), p=getPrefs(); delete p.bgCat; p.fudCat={ids:[]}; p.poCats=pvCats().map(c=>c.id==='c-tax'?Object.assign({},c,{n:'Банки'}):c.id==='c-bank'?Object.assign({},c,{n:'Кредиты'}):c); setPrefs(p,true);
  const a=(id,d,s,n,c,by)=>{ P.push({id,date:m+d,kind:PO_EXP,sum:String(s),note:n,cat:c,catName:'',by:by||'Даниил',at:m+d+'T10:00:00.000Z'}); dirty('pother',id); };
  a('g1','02',3600,'Банковские гарантии','c-tax'); a('g2','09',1250,'Банковские гарантии','c-bank'); a('g3','10',900,'бг цирк','c-bank'); a('bg-a1','07',1200,'Банковские гарантии № 9991-4R1/1 · Скобёлкин','c-bank','банк'); a('bg-a2','11',1800,'Банковские гарантии № 9991-4R1/2 · Скобёлкин','c-bank','банк');
  a('k1','01',27476,'Проценты по кредиту «Тбанк личный»','c-bank'); a('k2','14',2300,'Овердрафт','c-bank'); a('k3','20',45500,'Яндекс','c-bank'); saveLocal(); changed(); })()"""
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
        S="JSON.stringify(pfArr('pother').map(x=>[x.id,x.date,x.kind,x.sum,x.note]))"; tot0=await ev(S); G=('g1','g2','g3','bg-a1','bg-a2'); K=('k1','k2','k3')
        await login(); await ev("goTab('profit')"); await pg.wait_for_timeout(3000); c=await cats()
        ok(all(c[k].startswith('c-tax|') for k in G),'все гарантии — в «Банки»'); ok(all(c[k].startswith('c-bank|') for k in K),'овердрафт, проценты и Яндекс остались в «Кредитах»'); ok(tot0==await ev(S),'даты, суммы и подписи те же')
        t=await pg.text_content('#fd-toasts'); ok('4 записи' in t and '5\xa0150' in t,'уведомление: '+t[:110]); await pg.wait_for_timeout(2500); ok('"bgCat' in urllib.request.urlopen(B+'/dump').read().decode().replace('\\',''),'ушло в таблицу')
        # новые из банка
        d=await ev("todayISO()"); N=[{'id':'new1','date':d,'sum':1800,'sid':'','name':'ТБанк','purpose':'Комиссия за выдачу банковской гарантии № 9991-4R1/3'}]
        n=await ev("window.__bg.put("+json.dumps(N)+")"); c=await cats(); ok(n==1 and c['bg-new1']=='c-tax|Банки','новая гарантия из банка — сразу в «Банки»')
        # последняя ручная в «Кредитах» правило не сбивает; руками — тоже сразу «Банки»
        await ev("(()=>{ pfArr('pother').push({id:'z',date:todayISO(),kind:PO_EXP,sum:'10',note:'Банковские гарантии',cat:'c-bank',by:'Даниил'}); dirty('pother','z'); })()"); ok(await ev("window.__bg.cat().id")=='c-tax','ошибочная ручная запись правило не сбивает')
        await ev("pvItemOpen(null,'exp')"); await pg.wait_for_timeout(500); await pg.fill('#pvi-note','Банковские гарантии'); await pg.wait_for_timeout(400); ok(await ev("PVI.cat")=='c-tax','вписываете руками — «Банки» сами'); await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        # старая версия на другом устройстве записала в «Кредиты» — поправится; поправленное руками — нет; переименовали — та же категория
        await ev("(()=>{ [['bg-o1',''],['bg-o2','Даниил']].forEach(([id,u])=>{ pfArr('pother').push({id,date:todayISO(),kind:PO_EXP,sum:'1200',note:'Банковские гарантии № 9',cat:'c-bank',by:'банк',updBy:u}); dirty('pother',id); }); const p=getPrefs(); p.poCats=pvCats().map(c=>c.id==='c-tax'?Object.assign({},c,{n:'Комиссии'}):c); setPrefs(p,true); window.__bg.fix(); })()"); c=await cats(); ok(c['bg-o1'].startswith('c-tax|Комиссии') and c['bg-o2'].startswith('c-bank') and c['z'].startswith('c-bank'),'записанное старой версией поправлено, исправленное руками не тронуто, переименование не мешает')
        # отмена
        await pg.wait_for_timeout(2500); await pg.locator('#fd-toasts .fd-toast',has_text='4 записи').locator('.ta').click(); await pg.wait_for_timeout(2500); c=await cats(); ok(c['g2'].startswith('c-bank') and c['bg-a1'].startswith('c-bank') and c['g1'].startswith('c-tax'),'«Отменить» — вернулись')
        await login(); await ev("goTab('profit')"); await pg.wait_for_timeout(2500); c=await cats(); ok(c['g2'].startswith('c-bank'),'второй раз сам не переносит'); ok(not errs,f'ошибок JS нет {errs[:2]}'); await b.close()
    print('ИТОГ: ошибок:',len(fails),fails)
asyncio.run(main())

"""«Распознать с ИИ»: в одной заявке два адреса (блоки «Адрес поставки: …») → две накладные, у каждой свой адрес и свои товары.
Сервер: AI_FAKE=/tmp/claude-0/ai2.json (на чистом сервере). PH=1 — телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')).read().decode())
os.makedirs('/tmp/claude-0', exist_ok=True); F='/tmp/claude-0/zayavka-2addr.txt'; open(F,'w').write('Заявка\n')
PH=os.environ.get('PH')
async def main():
    ev("PropertiesService.getScriptProperties().setProperty('GEMINI_KEY','AIzaTEST0000000000000000000'); 1")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':390 if PH else 1300,'height':800}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        c=await pg.evaluate("(()=>{const c=__fd.D().customers.find(x=>x.id!=='__priv'&&!(x.branches||[]).length)||__fd.D().customers[0]; c.ship='г. Москва, ул. Орджоникидзе, д. 15\\nг. Москва, Напольный проезд, д. 9'; return {name:c.name, inn:c.inn||''}})()")
        P=await pg.evaluate("__fd.D().products.slice(0,3).map(p=>p.name)")
        json.dump({"customer":c['name'],"inn":c['inn'],"date":"07.12.2026","address":"ул. Орджоникидзе, д. 15","items":[
            {"name":P[0],"unit":"шт","price":159.33,"qty":24,"address":"ул. Орджоникидзе, д. 15 (Контактный телефон - 89057741261)"},
            {"name":P[1],"unit":"шт","price":108.61,"qty":22,"address":"Напольный проезд, д. 9"},
            {"name":P[2],"unit":"кг","price":492.24,"qty":0.9,"address":"Напольный проезд, д. 9"}]}, open('/tmp/claude-0/ai2.json','w'), ensure_ascii=False)
        await pg.set_input_files('#imp-aifile', F)
        await pg.wait_for_selector('#aiw[open]', timeout=20000); await pg.click('#aiw .aiwok'); await pg.wait_for_timeout(600)
        g=await pg.evaluate("IMP&&IMP.r?IMP.r.groups.map(g=>({ship:g.ship, n:g.items.length+g.miss.length})):null") if False else await pg.evaluate("(()=>{const m=__fd.D().multi; return m?m.docs.map(d=>({ship:d.dr.ship||'', n:d.dr.lines.filter(l=>l.productId).length})):null})()")
        ok(g is not None and len(g)==2, f'две накладные ({g})')
        if g and len(g)==2:
            ok('Орджоникидзе' in g[0]['ship'] and g[0]['n']==1, 'первая — Орджоникидзе, 1 товар')
            ok('Напольный' in g[1]['ship'] and g[1]['n']==2, 'вторая — Напольный, 2 товара')
        t=await pg.text_content('#tab-doc'); ok('Контактный' not in t, 'телефон в адрес не попал')
        sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'без прокрутки вбок {sw}')
        ok(not errs, f'без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
    if fails: raise SystemExit(1)
asyncio.run(main())

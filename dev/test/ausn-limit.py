"""Лимит АУСН на вкладке «Поставщики»: пришло (оплаты накладных за год + прочие доходы ИП + вручную), ещё придёт (неоплаченные + жду), прогноз, превышение. PH=1 — телефон."""
import asyncio, os, re
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SHOT=os.environ.get('SHOTS','/tmp'); PH=os.environ.get('PH')=='1'
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
num=lambda s: float(re.sub(r'[^\d,]','',s).replace(',','.') or 0)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
    ctx=await b.new_context(viewport={'width':390 if PH else 1300,'height':860}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate("""()=>{const D=__fd.D(), c=D.customers[0], s=D.suppliers[0]; window.__cid=c.id; window.__sid=s.id;
      D.products.push({id:'au-a', name:'Яблоки', code:'', unit:'кг', country:'', price:'1000'}); D.prices[c.id]=D.prices[c.id]||{}; D.prices[c.id]['au-a']='1000';}""")
    for i,q in enumerate(['100','30']):
        await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'aud{i}', customerId:window.__cid, supplierId:window.__sid, number:'', date:'2026-12-20', lines:[{{productId:'au-a',qty:'{q}',price:'1000'}}]}}); }}""")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1300)
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(2000)
    # aud0 (100 000) оплачена в январе 2027, aud1 (30 000) не оплачена; прочий доход 5 000 с этим ИП в 2027
    await pg.evaluate("""()=>{const D=__fd.D(), j=D.journal.find(x=>x.id==='aud0'); __fd.setPay(j, 100000, '2027-01-10', true);
      D.pother=D.pother||[]; D.pother.push({id:'au-po', date:'2027-02-01', kind:'Доход', sum:'5000', note:'тест', supplierId:window.__sid});}""")
    await pg.evaluate(TAB+"('suppliers')"); await pg.wait_for_timeout(1200)
    card=pg.locator('#ausn-card'); ok(await card.is_visible(), 'блок «Лимит АУСН» виден у Даниила')
    yr=await card.locator('[data-auy][aria-pressed="true"]').text_content(); ok(yr.strip()=='2027', f'по умолчанию 2027 год: {yr}')
    c=card.locator('article.au-c').first
    dd=await c.locator('.au-dl dd').all_text_contents()
    ok(abs(num(dd[0])-105000)<1, f'пришло 105 000 (оплата + прочий доход): {dd[0]}')
    ok(abs(num(dd[1])-30000)<1, f'ещё придёт 30 000 (неоплаченная): {dd[1]}')
    left=await c.locator('.au-left strong').text_content(); ok(abs(num(left)-(60000000-105000))<1, f'осталось {left}')
    await c.locator('[data-auk="o"]').fill('2000000'); await c.locator('[data-auk="o"]').press('Tab'); await pg.wait_for_timeout(500)
    c=card.locator('article.au-c').first; dd=await c.locator('.au-dl dd').all_text_contents()
    ok(abs(num(dd[0])-2105000)<1, f'вручную +2 млн: {dd[0]}')
    await c.locator('[data-auk="p"]').fill('59000000'); await c.locator('[data-auk="p"]').press('Tab'); await pg.wait_for_timeout(500)
    c=card.locator('article.au-c').first; msg=await c.locator('.au-msg').text_content()
    ok('больше лимита' in msg, f'прогноз больше лимита — предупреждение: {msg[:90]}')
    v=await pg.evaluate("__fd.getPrefs ? __fd.getPrefs().ausn : null")
    await pg.screenshot(path=f'{SHOT}/ausn{"-ph" if PH else ""}.png', full_page=False)
    await card.locator('[data-auy="2026"]').click(); await pg.wait_for_timeout(400)
    c=card.locator('article.au-c').first; dd=await c.locator('.au-dl dd').all_text_contents()
    ok(num(dd[0])==0, f'2026: оплат ещё нет: {dd[0]}')
    if PH: w=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(w[0]<=w[1], f'на телефоне не шире экрана {w}')
    # Наталья не видит
    ok(not errs, f'ошибок на странице нет {errs[:2]}')
    await b.close()
  print('ошибок:', len(fails))
asyncio.run(main())

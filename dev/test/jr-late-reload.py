"""После «Не отправлено в ЕИС/ПП» и обновления страницы журнал снова «14 дней», без фильтра ЕИС (02.12.2026). PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'
async def login(pg):
  await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}, has_touch=PH, is_mobile=PH); pg=await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    await login(pg)
    await pg.evaluate("""()=>{ const D=__fd.D(); const c=D.customers.find(x=>!x.priv); c.gov='eis';
      const t=new Date(); t.setDate(t.getDate()-3); const dt=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
      D.journal.push({id:'rl1', number:'951', date:dt, customerId:c.id, supplierId:D.suppliers[0].id, sum:'100', snap:{dr:{number:'951',date:dt},c:{name:c.name},meta:{},lines:[]}}); __govLate.re(); }""")
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(600)
    await pg.click('#jr-gl')
    await pg.wait_for_timeout(500)
    ok(await pg.evaluate("__fd.D().jf.gov")=='late', 'до перезагрузки фильтр включён')
    await pg.reload(); await pg.wait_for_timeout(500)
    if await pg.is_visible('#fd-pass'): await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter')
    await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(700)
    f=await pg.evaluate("({gov:__fd.D().jf.gov||'', per:__fd.D().jf.per})")
    ok(f['gov']=='' and f['per']=='14d', f'после обновления — 14 дней и все документы ({f})')
    ok(not errs, f'без ошибок {errs}')
    await b.close()
asyncio.run(main())
print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')

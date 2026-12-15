"""«Не отправлено в ЕИС/ПП» (01.12.2026; с 11.12.2026 — все с прошедшей датой): уведомление раз в день, кнопка-фильтр в журнале. Телефон — PH=1."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}, has_touch=PH, is_mobile=PH); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate("""()=>{ const D=__fd.D(); const c=D.customers.find(x=>!x.priv); c.gov='eis'; window.__cid=c.id;
      const t=new Date(); const d=i=>{const x=new Date(t); x.setDate(x.getDate()-i); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
      const mk=(id,num,dt,sent)=>({id, number:num, date:dt, customerId:c.id, supplierId:D.suppliers[0].id, sum:'100', snap:{dr:{number:num,date:dt},c:{name:c.name},meta:sent?{sent:{k:'eis',by:'Даниил',at:'x'}}:{}, lines:[]}});
      D.journal.push(mk('gl1','901',d(3)), mk('gl2','902',d(1)), mk('gl3','903',d(4),true), mk('gl4','904','2026-10-01'), mk('gl5','905',d(0)));
      localStorage.removeItem('frudom-govlate:Даниил'); window.__toasts=[]; }""")
    await pg.evaluate("__govLate.tick()"); await pg.wait_for_timeout(500)
    t=await pg.evaluate("[...document.querySelectorAll('#fd-toasts .fd-toast')].map(x=>x.textContent).join(' | ')")
    ok('Не отправлено в ЕИС: 3' in t, f'уведомление: сегодня и раньше, без отправленных и старых до 15.11 ({t[:160]})')
    await pg.evaluate("__govLate.tick()"); await pg.wait_for_timeout(300)
    n=await pg.evaluate("[...document.querySelectorAll('#fd-toasts .fd-toast')].filter(x=>/Не отправлено в ЕИС/.test(x.textContent)).length")
    ok(n==1, f'второй раз за день не повторяется ({n})')
    await pg.screenshot(path=f'/tmp/gl-toast-{"ph" if PH else "pc"}.png')
    await pg.locator('#fd-toasts .fd-toast', has_text='Не отправлено').locator('button', has_text='Показать').click(); await pg.wait_for_timeout(900)
    ok(await pg.evaluate("__govLate.tab()")=='journal', '«Показать» — открыл журнал')
    ids=await pg.evaluate("[...document.querySelectorAll('#jr-body [data-card]')].map(x=>x.dataset.card)")
    ok(sorted(ids)==['gl1','gl2','gl5'], f'в журнале только не отправленные с датой сегодня и раньше ({ids})')
    ok(await pg.is_visible('#jr-gl') and await pg.get_attribute('#jr-gl','aria-pressed')=='true', 'кнопка «Не отправлено в ЕИС/ПП» нажата')
    await pg.screenshot(path=f'/tmp/gl-jr-{"ph" if PH else "pc"}.png')
    await pg.click('#jr-gl'); await pg.wait_for_timeout(500)
    ok(await pg.evaluate("__fd.D().jf.gov")=='', 'повторное нажатие снимает фильтр')
    await pg.evaluate("()=>{ __fd.D().journal.filter(x=>x.id==='gl1'||x.id==='gl2'||x.id==='gl5').forEach(j=>j.snap.meta.sent={k:'eis',by:'Даниил',at:'x'}); __govLate.re(); }"); await pg.wait_for_timeout(300)
    ok(await pg.is_hidden('#jr-gl'), 'всё отправлено — кнопки нет')
    sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=(390 if PH else 1300), f'нет прокрутки вбок ({sw})')
    ok(not errs, f'без ошибок {errs}')
    await b.close()
asyncio.run(main())
print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')

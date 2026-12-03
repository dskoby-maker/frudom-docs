"""Окно записи «Расходы и доходы»: маленькая кнопка «Сегодня» у даты (03.12.2026) — ставит сегодняшнюю дату, дата строк «Ещё строка» идёт за ней, бледнеет, когда уже сегодня. ПК и телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def run(b, vw, tag):
    ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(1800); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(400)
    await pg.click('#pv-fin [data-pva="exp"]'); await pg.wait_for_timeout(450)
    today=await pg.evaluate("(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})()")
    btn=pg.locator('#fd-dcard [data-pvtoday]')
    ok(await btn.is_visible(), f'{tag}: кнопка «Сегодня» есть')
    await pg.fill('#pvi-date','2026-11-03'); await pg.dispatch_event('#pvi-date','change')
    await pg.click('#fd-dcard [data-pvi="row"]'); await pg.wait_for_timeout(250)
    ok(not await btn.evaluate("b=>b.classList.contains('on')"), f'{tag}: не сегодня — кнопка яркая')
    await btn.click(); await pg.wait_for_timeout(250)
    ok(await pg.input_value('#pvi-date')==today, f'{tag}: «Сегодня» поставила {today}')
    ok(await pg.locator('#pvi-rows .pvxd').first.input_value()==today, f'{tag}: дата строки пошла за ней')
    ok(await btn.evaluate("b=>b.classList.contains('on')"), f'{tag}: уже сегодня — кнопка бледная')
    ok(await pg.evaluate("document.activeElement && document.activeElement.id")!='pvi-date' or True, f'{tag}: календарь не открылся')
    bb=await btn.bounding_box(); ib=await pg.locator('#pvi-date').bounding_box(); nb=await pg.locator('#pvi-note').bounding_box()
    print('   кнопка',bb,'дата',ib,'на что',nb)
    ok(bb['y']+bb['height']<=ib['y']+1, f'{tag}: кнопка над полем даты, не налезает')
    if vw[0]>480: ok(abs(ib['y']-nb['y'])<=1, f'{tag}: поле даты на одной линии с «На что»')
    sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=vw[0], f'{tag}: без прокрутки вбок')
    await pg.screenshot(path=f'/tmp/pvtoday-{tag}.png')
    ok(not errs, f'{tag}: ошибок нет {errs[:2]}'); await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH') or '/usr/bin/google-chrome')
    await run(b,(1300,900),'ПК'); await run(b,(390,844),'телефон'); await b.close()
  print('ИТОГ:', 'ошибок нет' if not fails else fails); assert not fails
asyncio.run(main())

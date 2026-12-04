"""«Расходы и доходы» → Календарь: выбран день → «Расход / Доход / Личное» открывают запись сразу на этот день (04.12.2026).
Без выбранного дня и в «Списке» — как раньше (сегодня). PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH') or '/usr/bin/google-chrome')
    vw=(390,844) if os.environ.get('PH') else (1300,900)
    ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(1800); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(400)
    await pg.click('#pv-fin [data-pvv="cal"]'); await pg.wait_for_timeout(400)
    today=await pg.evaluate("(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')})()")
    day=today[:8]+('02' if today[8:]!='02' else '03')
    # пустой день — запись на этот день, сохраняем, чтобы у дня были записи
    await pg.click(f'#pv-fin [data-pvday="{day}"]'); await pg.wait_for_timeout(450)
    ok(await pg.input_value('#pvi-date')==day, 'пустой день — новая запись на него (как было)')
    await pg.fill('#pvi-sum','150'); await pg.fill('#pvi-note','Тест дня'); await pg.click('#fd-dcard [data-pvi="save"]'); await pg.wait_for_timeout(600)
    # выбрали день → кнопки
    await pg.click(f'#pv-fin [data-pvday="{day}"]'); await pg.wait_for_timeout(400)
    ok(await pg.locator(f'#pv-fin [data-pvday="{day}"].sel').count()==1, 'день выбран')
    for k in ('exp','inc','per'):
        await pg.click(f'#pv-fin [data-pva="{k}"]'); await pg.wait_for_timeout(450)
        ok(await pg.input_value('#pvi-date')==day, f'«{k}»: дата = выбранный день {day}')
        if k=='exp':
            await pg.click('#fd-dcard [data-pvi="row"]'); await pg.wait_for_timeout(200)
            ok(await pg.locator('#pvi-rows .pvxd').first.input_value()==day, 'строка «Ещё строка» — тоже на этот день')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    # сняли выбор дня — снова сегодня
    await pg.click(f'#pv-fin [data-pvday="{day}"]'); await pg.wait_for_timeout(400)
    await pg.click('#pv-fin [data-pva="exp"]'); await pg.wait_for_timeout(450)
    ok(await pg.input_value('#pvi-date')==today, 'день не выбран — дата сегодня')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    ok(not errs, f'ошибок нет {errs[:2]}')
    await b.close()
  print('ИТОГ:', 'ошибок нет' if not fails else fails); assert not fails
asyncio.run(main())

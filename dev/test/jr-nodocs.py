"""«Без документов» в журнале: плашка над списком (как кнопка в календаре), окно «куда и на какую дата»,
нажатие на поставку — календарь на этот день с «‹ Назад: Журнал», «Сделать ›» — новый документ с «‹ Назад: Журнал». PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
TAB="(t=>document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click())"
async def main():
    W,H=(390,844) if os.environ.get('PH') else (1300,900)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(500)
        ok(await pg.locator('#jr-nd').is_hidden(), 'пока поставок без документов нет — плашки нет')
        cid,day=await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.find(c=>!c.priv)||D.customers[0]; const d=new Date(); d.setDate(d.getDate()-2); const iso=d.toISOString().slice(0,10); return [c.id, iso]})()""")
        await pg.evaluate(TAB+"('calendar')"); await pg.wait_for_timeout(600)
        await pg.evaluate(f"(()=>{{const c=__fd.D().cal; c.sel='{day}'; c.ym='{day[:7]}';}})()"); await pg.evaluate(TAB+"('journal')"); await pg.evaluate(TAB+"('calendar')"); await pg.wait_for_timeout(500)
        await pg.locator(f'#cal-grid button[data-d="{day}"]').click(); await pg.wait_for_timeout(300)
        await pg.fill('#dt-text','Отвезти пробник'); await pg.select_option('#dt-cus', cid); await pg.wait_for_timeout(200)
        await pg.locator('#dt-add label.dt-docs').click(); await pg.click('#dt-add button[type=submit]'); await pg.wait_for_timeout(600)
        await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(700)
        t=await pg.inner_text('#jr-nd'); ok(await pg.locator('#jr-nd').is_visible() and 'Нужно сделать документы' in t and 'уже отвезли' in t, f'в журнале плашка: {t!r}')
        ok(await pg.locator('#jr-nd.late').count()==1, 'день прошёл — плашка «поздняя» (красная)')
        ok(day[8:10]+'.'+day[5:7] in t, 'на плашке видна дата поставки')
        cut=await pg.evaluate("(()=>{const l=document.querySelector('#jr-nd .jnd-l'), s=l.querySelector('.jnd-c span'), c=l.querySelector('.jnd-c').getBoundingClientRect(), r=l.getBoundingClientRect(), m=getComputedStyle(l).maskImage; return [m, s.scrollWidth<=s.clientWidth, c.left>=r.left-1 && c.right<=r.right+1]})()")
        ok(cut==['none',True,True], f'название заказчика видно целиком, без растворения у края: {cut}')
        if os.environ.get('SHOT'): await pg.locator('#jr-nd').screenshot(path=os.environ['SHOT'])
        await pg.click('#jr-nd'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#fd-dcard .ndr').count()>=1 and 'Журнал' in await pg.inner_text('#fd-dcard .dc-kicker'), 'окно «Без документов» из журнала')
        await pg.locator('#fd-dcard .ndr', has_text='пробник').locator('[data-dtdgo]').click(); await pg.wait_for_timeout(800)
        st=await pg.evaluate("[location.hash, __fd.D().cal.sel]")
        ok(st[0]=='#kalendar' and st[1]==day, f'нажатие на поставку — календарь на этот день: {st}')
        ok('Журнал' in (await pg.inner_text('#fd-tback')), 'сверху «‹ Назад: Журнал»')
        await pg.click('#fd-tback'); await pg.wait_for_timeout(600)
        ok(await pg.evaluate("location.hash")=='#zhurnal', 'назад — снова журнал')
        await pg.click('#jr-nd'); await pg.wait_for_timeout(500)
        await pg.locator('#fd-dcard .ndr', has_text='пробник').locator('[data-dtdok]').click(); await pg.wait_for_timeout(600)
        ok(await pg.locator('#jr-nd').is_hidden(), '«Уже сделаны» — плашка в журнале пропала')
        ok(await pg.evaluate("document.documentElement.scrollWidth")==W, 'без прокрутки вбок')
        ok(not errs, f'ошибок JS нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

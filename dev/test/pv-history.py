"""«Расходы и доходы» → «История»: записи по времени добавления, кто, за какую дату, вид; фильтры, поиск, открытие записи и «Назад»."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
N=lambda s: (s or '').replace('\xa0',' ').replace(' ',' ')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}, has_touch=PH, is_mobile=PH); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(1800); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(400)
    # старая запись без времени, но с событием в журнале
    await pg.evaluate("""()=>{ const D=__fd.D(); const L=D.pother||(D.pother=[]); const t=new Date(); const d=i=>{const x=new Date(t); x.setDate(x.getDate()-i); return x.toISOString().slice(0,10)};
      L.push({id:'hold',date:d(10),kind:'Расход',sum:'1500',note:'Старый бензин',by:'Наталья'}); L.push({id:'hnone',date:d(40),kind:'Доход',sum:'300',note:'Совсем старое',by:'Даниил'}); }""")
    # новая запись через окно
    await pg.click('#pv-fin [data-pva="per"]'); await pg.wait_for_timeout(400)
    await pg.fill('#pvi-sum','2500'); await pg.fill('#pvi-note','Продукты домой'); await pg.click('[data-pvi="save"]'); await pg.wait_for_timeout(600)
    at=await pg.evaluate("(__fd.D().pother.find(x=>x.note==='Продукты домой')||{}).at||''")
    ok(at.startswith('20'), f'у новой записи есть время добавления ({at})')
    await pg.click('#pv-fin [data-pva="hist"]'); await pg.wait_for_timeout(1500)
    ok(await pg.is_visible('#fd-dcard #pvh'), 'окно «История» открылось')
    rows=[N(x) for x in await pg.locator('#pvh .pvhr').all_inner_texts()]
    ok(rows and 'Продукты домой' in rows[0] and 'Личное' in rows[0] and 'Даниил' in rows[0], f'сверху — только что добавленная, с видом и кто ({rows[:1]})')
    days=[N(x) for x in await pg.locator('#pvh .pvwday b').all_inner_texts()]
    ok(days[0].startswith('Сегодня') and days[-1].startswith('Раньше'), f'по дням добавления, без времени — внизу ({days})')
    await pg.screenshot(path=f'/tmp/pvh-{"ph" if PH else "pc"}.png')
    await pg.click('#pvh [data-pvhf="inc"]'); await pg.wait_for_timeout(200)
    rows=[N(x) for x in await pg.locator('#pvh .pvhr').all_inner_texts()]
    ok(rows and all('Доход' in r for r in rows), f'фильтр «Доходы» ({len(rows)})')
    await pg.click('#pvh [data-pvhf=""]'); await pg.fill('#pvh-q','бензин'); await pg.wait_for_timeout(350)
    rows=[N(x) for x in await pg.locator('#pvh .pvhr').all_inner_texts()]
    ok(len(rows)>=1 and all('бензин' in r.lower() for r in rows), f'поиск ({len(rows)})')
    await pg.locator('#pvh .pvhr').first.click(); await pg.wait_for_timeout(700)
    ok(await pg.is_visible('#pvi-sum'), 'нажатие — открылась запись')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
    ok(await pg.is_visible('#fd-dcard #pvh'), 'Esc — снова «История»')
    sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=(390 if PH else 1300), f'нет прокрутки вбок ({sw})')
    ok(not errs, f'без ошибок {errs}')
    await b.close()
asyncio.run(main())
print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')

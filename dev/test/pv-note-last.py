"""Окно «Новая запись»: нажали «На что» — 3 последние записи (разные по тексту), нажатие подставляет «на что», сумму и категорию; ↑↓ Enter; при наборе прячется."""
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
    await pg.click('#pv-fin [data-pva="exp"]'); await pg.wait_for_timeout(450)
    await pg.evaluate("""()=>{ const D=__fd.D(); const L=D.pother||(D.pother=[]); const B=[...document.querySelectorAll('#pvi-cats [data-pvcat]')]; window.__c1=B[0].dataset.pvcat; window.__c2=B[1].dataset.pvcat;
      const t=new Date(); const d=i=>{const x=new Date(t); x.setDate(x.getDate()-i); return x.toISOString().slice(0,10)};
      [['Бензин Гриша',2400,1,__c1],['Бензин Гриша',2300,2,__c1],['Интернет',900,3,__c2],['Мойка',500,4,__c1],['Старое',100,30,__c1]].forEach(([n,s,i,c],k)=>L.push({id:'nl'+k,date:d(i),kind:'Расход',sum:String(s),note:n,cat:c,by:'Даниил'}));
      L.push({id:'nlinc',date:d(0),kind:'Доход',sum:'777',note:'Проценты',by:'Даниил'}); }""")
    c1=await pg.evaluate("__c1")
    await pg.click('#pvi-note'); await pg.wait_for_timeout(300)
    ok(await pg.is_visible('#pvi-last'), 'нажали «На что» — список виден')
    names=[N(x).split('\n')[0] for x in await pg.locator('#pvi-last .pvln').all_inner_texts()]
    ok(names==['Бензин Гриша','Интернет','Мойка'], f'3 последние, без повторов, без доходов ({names})')
    await pg.wait_for_timeout(500); await pg.screenshot(path=f'/tmp/pvlast-{"ph" if PH else "pc"}.png')
    await pg.locator('#pvi-last [data-pvlast]').first.click(); await pg.wait_for_timeout(250)
    ok(await pg.input_value('#pvi-note')=='Бензин Гриша' and N(await pg.input_value('#pvi-sum'))=='2 400', 'подставились «на что» и сумма')
    ok(await pg.evaluate(f"!!document.querySelector('#pvi-cats [data-pvcat=\"{c1}\"].on')"), 'и категория')
    ok(not await pg.is_visible('#pvi-last'), 'список закрылся')
    await pg.fill('#pvi-note',''); await pg.click('#pvi-note'); await pg.wait_for_timeout(250)
    names=[N(x).split('\n')[0] for x in await pg.locator('#pvi-last .pvln').all_inner_texts()]
    ok(names==['Бензин Гриша','Мойка','Старое'], f'с выбранной категорией — только её записи ({names})')
    await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(250)
    ok(await pg.input_value('#pvi-note')=='Мойка' and await pg.is_visible('#fd-dcard'), '↓↓ Enter — выбрал «Мойка», окно не сохранилось')
    await pg.fill('#pvi-note',''); await pg.click('#pvi-note'); await pg.wait_for_timeout(200); await pg.keyboard.type('Бен'); await pg.wait_for_timeout(200)
    ok(not await pg.is_visible('#pvi-last'), 'начали печатать — список спрятался')
    await pg.fill('#pvi-note',''); await pg.click('#pvi-note'); await pg.wait_for_timeout(200); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
    ok(not await pg.is_visible('#pvi-last') and await pg.is_visible('#fd-dcard'), 'Esc — закрыл только список')
    await pg.click('#pvi-kind [data-pvk="inc"]'); await pg.wait_for_timeout(300); await pg.click('#pvi-note'); await pg.wait_for_timeout(250)
    names=[N(x).split('\n')[0] for x in await pg.locator('#pvi-last .pvln').all_inner_texts()]
    ok(names==['Проценты'], f'доход — свои записи ({names})')
    sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=(390 if PH else 1300), f'нет прокрутки вбок ({sw})')
    ok(not errs, f'без ошибок {errs}')
    await b.close()
asyncio.run(main())
print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')

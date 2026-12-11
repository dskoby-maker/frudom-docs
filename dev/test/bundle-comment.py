"""Комментарий к комплекту: в окне комплекта, хранится у всех накладных (meta.bcm), значок у строки комплекта в журнале,
нажатие на значок открывает комплект на комментарии, «Важное» подсвечивает комплект, виден в окне накладной, меню правой кнопкой."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'; TG='тел' if PH else 'ПК'
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
def meta(jid):
    d=json.load(urllib.request.urlopen('http://localhost:8787/dump')).get('Журнал') or [[]]; h=d[0]
    for r in d[1:]:
        x=dict(zip(h,r))
        if x.get('ID')==jid: return (json.loads(x.get('Данные документа (не редактировать)') or '{}').get('meta') or {})
    return {}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    P='bc'+('m' if PH else 'p')
    await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.find(x=>x.id!=='private-buyer'&&!x.priv); window.__cid=c.id; window.__s=D.suppliers[0].id; D.products.push({id:'bc-a', name:'Груши', unit:'кг', price:'150'});})()""")
    for i in range(2):
      await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{P}{i}', supplierId:window.__s, customerId:window.__cid, number:'', date:(()=>{{const x=new Date(); x.setDate(x.getDate()-{'2' if PH else '1'}-{i}); return x.toISOString().slice(0,10)}})(), lines:[{{productId:'bc-a',qty:'{i+1}',price:'150'}}]}}); }}""")
      await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1100)
    # объединяем вторую в комплект с первой: та же дата и одна отметка комплекта
    await pg.evaluate(f"""()=>{{const D=__fd.D(); const a=D.journal.find(j=>j.id==='{P}0'), b=D.journal.find(j=>j.id==='{P}1'); b.date=a.date; b.snap.dr.date=a.date; a.snap.meta.batch=b.snap.meta.batch='b{P}'; }}""")
    await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(600)
    row=pg.locator('#jr-body tr.grp', has_text='Комплект'); ok(await row.count()>=1, f'{TG}: комплект в журнале')
    await pg.evaluate("document.querySelector('#jr-body tr.grp [data-gcard]').click()"); await pg.wait_for_timeout(700)
    btn=pg.locator('#fd-dcard [data-cmopen]'); ok(await btn.count()==1 and 'комплекту' in await btn.inner_text(), f'{TG}: в окне комплекта кнопка «Оставить комментарий к комплекту»')
    await btn.click(); await pg.wait_for_timeout(450)
    ok(await pg.evaluate("document.activeElement&&document.activeElement.id==='dc-cmt'"), f'{TG}: поле раскрылось, курсор в нём')
    await pg.fill('#dc-cmt','Весь комплект — к 9 утра'); await pg.click('#dc-cmimp'); await pg.click('#dc-cm [data-cm="save"]'); await pg.wait_for_timeout(1800)
    m0,m1=meta(P+'0'),meta(P+'1')
    ok((m0.get('bcm') or {}).get('t')=='Весь комплект — к 9 утра' and (m1.get('bcm') or {}).get('t')=='Весь комплект — к 9 утра' and (m0.get('bcm') or {}).get('imp')==1, f'{TG}: сохранено у обеих накладных в таблице')
    ok(not m0.get('cm') and not m1.get('cm'), f'{TG}: свои комментарии накладных не тронуты')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelector('#fd-dcard[open] [data-dc=\"close\"]')&&document.querySelector('#fd-dcard[open] [data-dc=\"close\"]').click()"); await pg.wait_for_timeout(500)
    await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(600)
    g=pg.locator('#jr-body tr.grp').filter(has=pg.locator('.jcm')).first
    ok(await g.count()==1, f'{TG}: у строки комплекта значок комментария')
    ok(await g.evaluate("e=>e.classList.contains('jimp')"), f'{TG}: важный — строка комплекта подсвечена')
    tip=await g.locator('.jcm').get_attribute('title'); ok('Комплект:' in (tip or '') and 'к 9 утра' in tip, f'{TG}: подсказка значка ({tip})')
    await g.locator('.jcm').click(); await pg.wait_for_timeout(900)
    ok(await pg.input_value('#dc-cmt')=='Весь комплект — к 9 утра' and await pg.evaluate("document.activeElement&&document.activeElement.id==='dc-cmt'"), f'{TG}: значок открыл комплект на комментарии')
    await pg.click('#fd-dcard .dc-dh'); await pg.wait_for_timeout(800)
    ok(await pg.locator('#fd-dcard .dc-bcm').count()==1 and 'к 9 утра' in await pg.inner_text('#fd-dcard .dc-bcm'), f'{TG}: в окне накладной виден комментарий к комплекту')
    ok('комплекту' not in (await pg.inner_text('#fd-dcard [data-cmopen]') if await pg.locator('#fd-dcard [data-cmopen]').count() else ''), f'{TG}: у накладной свой комментарий отдельно')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    # фильтры «С комментарием» и «Важные» учитывают комментарий комплекта
    ok(await pg.is_visible('#jr-imp') and await pg.is_visible('#jr-cm'), f'{TG}: видны «Комментарии» и «Важные»')
    # удаление
    await pg.evaluate("document.querySelector('#jr-body tr.grp .jcm').click()"); await pg.wait_for_timeout(900)
    await pg.fill('#dc-cmt',''); await pg.click('#dc-cm [data-cm="save"]'); await pg.wait_for_timeout(1800)
    ok(not meta(P+'0').get('bcm') and not meta(P+'1').get('bcm'), f'{TG}: пустой — удалён у обеих')
    sw=await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"); ok(sw, f'{TG}: без прокрутки вбок')
    ok(not errs, f'{TG}: ошибок нет {errs[:2]}')
    await b.close()
  print('ИТОГ:', 'всё OK' if not fails else f'{len(fails)} FAIL')
asyncio.run(main())

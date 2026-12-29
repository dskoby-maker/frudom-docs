"""Долги: комментарий к закрытию («Всё погашено», «Закрыть без оплаты»), правка комментария в истории, поиск, отмена, сохранение в таблицу. На чистом сервере."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
P=os.environ.get('PORT','8787'); B=f'http://localhost:{P}'; S=os.environ.get('SHOTS','/tmp'); fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def row(n):
    T=json.load(urllib.request.urlopen(B+'/dump')).get('Долги') or [[]]; r=[dict(zip(T[0],r)) for r in T[1:]]; return next((x for x in r if x.get('Кто')==n),{})
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
    for W,H in ((1300,900),(390,844),(360,740)):
      pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(B+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
      await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500); await pg.click('[data-pv="debt"]'); await pg.wait_for_timeout(500)
      async def add(n,s):
        await pg.evaluate("(()=>{const b=document.querySelector('.dbnew'); if(b&&getComputedStyle(b).display!='none'&&!b.classList.contains('on')) b.click();})()"); await pg.wait_for_timeout(150); await pg.fill('#db-name',n); await pg.fill('#db-sum',s); await pg.click('[data-dbadd]'); await pg.wait_for_timeout(500)
      card=lambda n: pg.locator('.dbc',has_text=n)
      async def op(n):
        if await card(n).get_attribute('class') and 'open' not in (await card(n).get_attribute('class')).split(): await card(n).locator('[data-dbopen]').click(); await pg.wait_for_timeout(500)
      D=lambda n: pg.evaluate("n=>{const x=__fd.D().debts.find(x=>x.name===n); return x&&{closed:x.closed,paid:+x.paid,pays:JSON.parse(x.pays)}}",n)
      v,u,z=f'Вова {W}',f'Уля {W}',f'Зоя {W}'
      await add(v,'20325'); await op(v); c=card(v)
      ok(await c.locator('.dbclp').evaluate("e=>e.inert && e.getBoundingClientRect().height<2"), f'{W}: блок закрытия свёрнут')
      await c.locator('[data-dball]').click(); await pg.wait_for_timeout(600)
      ok(await pg.evaluate("document.activeElement.id")=='db-clnote' and await c.locator('.dbpart').evaluate("e=>e.getBoundingClientRect().height<2"), f'{W}: раскрылось «Закрываем долг», курсор в комментарии')
      ok((await D(v))['closed']!='1', f'{W}: само не закрылось')
      await c.screenshot(path=f'{S}/dn-close-{W}.png')
      await pg.fill('#db-clnote','черновик'); await pg.evaluate("document.querySelector('#pv-seg [data-pv=\"debt\"]').click()"); await pg.wait_for_timeout(500)
      ok(await pg.input_value('#db-clnote')=='черновик', f'{W}: перерисовка не теряет набранное')
      await pg.focus('#db-clnote'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
      ok(await card(v).locator('.dbclp').evaluate("e=>e.inert") and await pg.input_value('#db-paynote')=='черновик', f'{W}: Esc — назад, текст остался')
      await card(v).locator('[data-dball]').click(); await pg.wait_for_timeout(500); await card(v).locator('[data-dbcc="С прихода от "]').click(); await pg.keyboard.type('Оренбурга'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
      x=await D(v); ok(x['closed']=='1' and x['paid']==20325 and x['pays'][-1]['note']=='С прихода от Оренбурга', f'{W}: закрыт с комментарием {x}')
      ok(await card(v).count()==0, f'{W}: ушёл из «Открытых»')
      await pg.click('#db-tools [data-dbf="all"]'); await pg.wait_for_timeout(300)
      ok('С прихода от Оренбурга' in await card(v).locator('.dbcln').inner_text(), f'{W}: комментарий виден в списке')
      await pg.fill('#db-q','оренбург'); await pg.wait_for_timeout(300); ok(await pg.locator('.dbc').count()==1, f'{W}: поиск по комментарию'); await pg.fill('#db-q',''); await pg.wait_for_timeout(300)
      await op(v); await card(v).locator('[data-dben]').click(); await pg.fill('#db-ennote','Через Таню <b>'); await card(v).screenshot(path=f'{S}/dn-edit-{W}.png'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
      ok((await D(v))['pays'][-1]['note']=='Через Таню <b>' and 'Через Таню <b>' in await card(v).locator('.dbcln').inner_text(), f'{W}: комментарий поправлен после закрытия')
      await card(v).screenshot(path=f'{S}/dn-done-{W}.png')
      # без оплаты
      await add(u,'5000'); await op(u); await pg.fill('#db-pay','1000'); await card(u).locator('[data-dbpay]').click(); await pg.wait_for_timeout(600)
      ok(await card(u).locator('.dbhn.no').count()==1, f'{W}: у погашения без комментария — «+ комментарий»')
      await card(u).locator('.dbed summary').click(); await card(u).locator('[data-dbclose]').click(); await pg.wait_for_timeout(600); await pg.fill('#db-clnote','простил'); await card(u).locator('[data-dbclgo]').click(); await pg.wait_for_timeout(700)
      x=await D(u); ok(x['closed']=='1' and x['paid']==1000 and x['pays'][-1].get('cl')==1 and x['pays'][-1]['note']=='простил', f'{W}: без оплаты: погашено 1 000, комментарий')
      t=await card(u).inner_text(); ok('закрыт без оплаты' in t and 'простил' in t, f'{W}: видно в карточке')
      await card(u).locator('[data-dbre]').click(); await pg.wait_for_timeout(600); x=await D(u); ok(x['closed']!='1' and len(x['pays'])==1, f'{W}: снова открыт — отметка закрытия снята')
      # запись ушла в таблицу, пока «Прибыль» ждала ответ, — устаревший ответ её не убирает
      g=f'Гонка {W}'
      await pg.evaluate("(()=>{const f=window.fetch; let n=0; window.fetch=async(u,o)=>{ const p=String(u)+String(o&&o.body||''), r=await f(u,o); if(!n && /profit/.test(p) && !/sync/.test(p)){ n=1; window.__late=1; await new Promise(q=>setTimeout(q,3500)); } return r; };})()")
      await pg.evaluate("__fd.loadProfit?__fd.loadProfit(true):0; 0"); await pg.wait_for_timeout(300)
      if await pg.evaluate("window.__late===1"):
        await add(g,'777'); await pg.evaluate("__fd.flush()"); await pg.wait_for_timeout(5500); ok(await card(g).count()==1, f'{W}: долг не пропадает при загрузке «Прибыли»')
      else: ok(False, f'{W}: не удалось вызвать загрузку «Прибыли»')
      # закрыть без комментария
      await add(z,'300'); await op(z); await card(z).locator('[data-dball]').click(); await pg.wait_for_timeout(400); await card(z).locator('[data-dbclgo]').click(); await pg.wait_for_timeout(600)
      ok((await D(z))['closed']=='1' and await card(z).locator('.dbcln').count()==0, f'{W}: комментарий необязателен')
      await pg.evaluate('__fd.flush()'); await pg.wait_for_timeout(1800); r=row(v); ok(r.get('Закрыт')=='1' and 'Через Таню <b>' in r.get('Погашения (не редактировать)',''), f'{W}: сохранено в таблице')
      ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), f'{W}: нет прокрутки вбок'); ok(not errs, f'{W}: ошибок нет {errs[:2]}'); await pg.close()
    await b.close()
  print('ПРОВАЛЕНО:',len(fails)) if fails else print('ВСЁ ОК')
asyncio.run(main())

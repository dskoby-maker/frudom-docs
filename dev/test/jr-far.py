"""Журнал: документы на послезавтра и дальше приглушены (класс far), сегодня/завтра/прошлое — обычные; меню «Ещё» непрозрачное и поверх строк."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'; PORT=os.environ.get('PORT','8787')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH") or None)
    pg=await b.new_page(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(f'http://localhost:{PORT}/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate("""(()=>{ const D=__fd.D(), c=D.customers.find(c=>c.id!=='__private'), d=n=>{const x=new Date(); x.setDate(x.getDate()+n); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
      const mk=(id,n,num,bt)=>({id, date:d(n), number:num, supplierId:D.suppliers[0].id, customerId:c.id, sum:'100', snap:{s:D.suppliers[0], c, dr:{ship:'', lines:[]}, lines:[], meta:Object.assign({created:new Date().toISOString()}, bt?{batch:bt}:{})}});
      D.journal.push(mk('f-1',-1,'901'), mk('f0',0,'902'), mk('f1',1,'903'), mk('f2',2,'904'), mk('f13',13,'905'), mk('g1',5,'906','bb'), mk('g2',5,'907','bb')); })()""")
    await pg.evaluate("__fd.go('journal')"); await pg.wait_for_timeout(800); await pg.evaluate("const s=document.getElementById('jr-sort'); s.value='dt_d'; s.dispatchEvent(new Event('change',{bubbles:true}))"); await pg.wait_for_timeout(1500)
    far=lambda i: pg.evaluate(f"document.querySelector('#jr-body [data-card=\"{i}\"]').closest('tr').classList.contains('far')")
    for i,w in (('f-1',0),('f0',0),('f1',0),('f2',1),('f13',1),('g1',1)): ok(await far(i)==bool(w), f'{i}: {"приглушён" if w else "обычный"}')
    ok(await pg.evaluate("document.querySelectorAll('#jr-body tr.grp.far').length")==1,'комплект приглушён')
    ok(await pg.evaluate("document.querySelectorAll('#jr-body tr.dsep.far').length")==3,'дни-разделители: 3 приглушены')
    op=lambda i: pg.evaluate(f"getComputedStyle(document.querySelector('#jr-body [data-card=\"{i}\"]')).opacity")
    await pg.mouse.move(2,2); await pg.wait_for_timeout(400)
    ok(await op('f2')=='0.55' and await op('f1')=='1','прозрачность: послезавтра 0.55, завтра 1')
    await pg.evaluate("document.querySelector('#jr-body tr.dsep.far').scrollIntoView(); scrollBy(0,-160)"); await pg.wait_for_timeout(400)
    await pg.screenshot(path=f'/tmp/far{"-ph" if PH else ""}.png')
    s=pg.locator('#jr-body tr:has([data-card="f13"]) details.more summary'); await s.click(); await pg.wait_for_timeout(300)
    ok(await pg.evaluate("""(()=>{const m=document.querySelector('#jr-body tr.far details[open] .menu'); if(!m) return false; let e=m; while(e&&e.id!=='jr-body'){ if(getComputedStyle(e).opacity!=='1') return false; e=e.parentElement; }
      const r=m.querySelector('[data-copy]').getBoundingClientRect(), h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return !!h&&m.contains(h); })()"""),'меню «Ещё» непрозрачное и сверху')
    ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"),'нет прокрутки вбок')
    ok(not errs, f'ошибок JS нет {errs[:2]}')
    await b.close()
  print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

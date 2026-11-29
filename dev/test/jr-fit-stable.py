"""Журнал на ПК не «мигает» (29.11.2026, склад): класс jw (перенос кнопок строки) не переключается по кругу.
Раньше: jw → строки выше → появляется полоса прокрутки → обёртка уже/шире → jw снимается → и так каждые полсекунды.
Перебираем ширину около порога и высоту окна (где полоса прокрутки то нужна, то нет)."""
import asyncio, os, sys
from playwright.async_api import async_playwright
N=int(os.environ.get('N','4'))
SEED="""(()=>{const D=__fd.D(), c=D.customers.find(x=>!x.priv)||D.customers[0], s=D.suppliers[0].id, t=new Date();
 const iso=k=>{const d=new Date(t); d.setDate(d.getDate()-k); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 for(let k=0;k<NN;k++){ const id='fs'+k; D.journal.push({id, number:String(300+k), date:iso(k%3), customerId:c.id, supplierId:s, sum:12345.6, arch:'',
   snap:{dr:{customerId:c.id, supplierId:s, date:iso(k%3), lines:[]}, c:{name:'МГУ, ОП Столовые диетического питания'}, s:{}, meta:{batch:(k<NB?'b1':'')}}}); }
 document.querySelector('nav.tabs button[data-tab="doc"]').click(); document.querySelector('nav.tabs button[data-tab="journal"]').click(); })()""".replace('NN',str(N)).replace('NB',str(int(os.environ.get('NB','3'))))
CNT="""()=>new Promise(r=>{const t=document.querySelector('#jr-body').closest('table');let n=0;
 const mo=new MutationObserver(()=>n++);mo.observe(t,{attributes:true,attributeFilter:['class']});setTimeout(()=>{mo.disconnect();r(n)},450)})"""
JW="()=>document.querySelector('#jr-body').closest('table').classList.contains('jw')"
async def main():
  bad=0
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH') or '/usr/bin/google-chrome', ignore_default_args=['--hide-scrollbars'])
    pg=await b.new_page(viewport={'width':1300,'height':700}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Склад"]'); await pg.fill('#fd-pass','4444'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate(SEED); await pg.wait_for_timeout(800)
    await pg.evaluate("(()=>{const g=document.querySelector('#jr-body tr.grp td'); if(g) g.click();})()"); await pg.wait_for_timeout(500)
    print('комплект раскрыт:', await pg.evaluate("!!document.querySelector('#jr-body tr.kids')"))
    thr=None
    for w in range(1700,700,-4):
      await pg.set_viewport_size({'width':w,'height':3000}); await pg.wait_for_timeout(50)
      if await pg.evaluate(JW): thr=w; break
    print('строк', await pg.evaluate("document.querySelector('#jr-body').closest('table').rows.length"), 'порог', thr)
    assert thr, 'перенос кнопок не включился'
    for w in range(thr-4, thr+24, 3):
      for h in range(300,1300,25):
        await pg.set_viewport_size({'width':w,'height':h}); await pg.wait_for_timeout(40)
        r=await pg.evaluate(CNT)
        if r>2: bad+=1; print('МИГАЕТ', w, h, r)
        if bad>3: break
      if bad>3: break
    # широкое окно — снова в одну строку
    await pg.set_viewport_size({'width':1700,'height':900}); await pg.wait_for_timeout(400)
    wide=await pg.evaluate(JW)
    await b.close()
  print('мигание:', bad, '· на широком jw:', wide, '· ошибки:', errs[:2])
  assert bad==0 and not wide and not errs
asyncio.run(main())

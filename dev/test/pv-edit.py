"""Окно просмотра: «Изменить» — правка текста на листе перед печатью/PDF, в журнал не сохраняется. ПК и телефон (PH=1)."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
PH=os.environ.get('PH')=='1'; VW=(390,800) if PH else (1300,900)
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={'width':VW[0],'height':VW[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        P='pve'+str(VW[0])
        await pg.evaluate("""(()=>{const D=__fd.D(); const c=D.customers.find(x=>x.id!=='private-buyer'&&!x.priv); window.__cid=c.id; D.products.push({id:'pve-a', name:'Киви зелёный', unit:'кг', price:'100'});})()""")
        await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{P}', customerId:window.__cid, number:'', date:'2026-12-10', lines:[{{productId:'pve-a',qty:'2',price:'100'}}]}}); }}""")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1200)
        await pg.evaluate(TAB+"('journal')"); await pg.wait_for_timeout(900)
        await pg.evaluate(f"""()=>{{ const b=document.querySelector('#jr-body [data-jk="{P}"] [data-p="invoice"]'); b.scrollIntoView({{block:'center'}}); b.click(); }}""")
        await pg.wait_for_timeout(900)
        ok(await pg.locator('#pv-edit').is_visible(), 'кнопка «Изменить» есть')
        h0=await pg.evaluate("document.querySelector('#pv-pages .sheet').getBoundingClientRect().height")
        await pg.click('#pv-edit'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("document.querySelector('#pv-pages .sheet').isContentEditable"), 'лист стал редактируемым')
        h1=await pg.evaluate("document.querySelector('#pv-pages .sheet').getBoundingClientRect().height")
        ok(abs(h1-h0)<2, f'лист в режиме правки той же высоты ({h0:.0f} → {h1:.0f}) — низ не съезжает')
        ok(await pg.get_attribute('#pv-edit','aria-pressed')=='true', 'кнопка нажата (галочка)')
        ok(await pg.locator('#pv-edn').is_visible(), 'пояснение «только для печати» видно')
        # правим название товара в ячейке
        await pg.evaluate("""()=>{ const td=[...document.querySelectorAll('#pv-pages .sheet td')].find(x=>x.textContent.trim()==='Киви зелёный'); const r=document.createRange(); r.selectNodeContents(td); const s=getSelection(); s.removeAllRanges(); s.addRange(r); td.closest('.sheet').focus(); }""")
        await pg.keyboard.type('Киви золотой')
        await pg.wait_for_timeout(200)
        ok('Вернуть как было' in await pg.text_content('#pv-edn'), 'появилось «Вернуть как было»')
        await pg.click('#pv-edit'); await pg.wait_for_timeout(300)
        ok(not await pg.evaluate("document.querySelector('#pv-pages .sheet').isContentEditable"), '«Готово» — правка выключена')
        ok(await pg.evaluate("[...document.querySelectorAll('#pv-pages .sheet td')].some(x=>x.textContent.trim()==='Киви золотой')"), 'на листе новый текст')
        # печать и подпись при правках — правки остаются
        await pg.evaluate("""()=>{ const D=__fd.D(); const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='; D.suppliers.forEach(s=>{s.stamp=png; s.sign=png;}); D.signOn=false; }""")
        await pg.evaluate("()=>document.getElementById('pv-sign').dispatchEvent(new Event('change'))") if False else None
        vis=await pg.evaluate("()=>{ syncSignUI && 0; const w=document.getElementById('pv-signw'); return w; }") if False else None
        await pg.evaluate("()=>{ const c=document.getElementById('pv-sign'); c.checked=true; c.dispatchEvent(new Event('change')); }"); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("[...document.querySelectorAll('#pv-pages .sheet td')].some(x=>x.textContent.trim()==='Киви золотой')"), 'после галочки «С печатью» правка осталась')
        ok(await pg.evaluate("document.querySelectorAll('#pv-pages img.sti, #pv-pages img.sgi').length")>0, 'печать/подпись появились')
        await pg.evaluate("()=>{ const c=document.getElementById('pv-sign'); c.checked=false; c.dispatchEvent(new Event('change')); }"); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("document.querySelectorAll('#pv-pages img.sti, #pv-pages img.sgi').length")==0 and await pg.evaluate("[...document.querySelectorAll('#pv-pages .sheet td')].some(x=>x.textContent.trim()==='Киви золотой')"), 'сняли галочку — печать убрана, правка осталась')
        await pg.evaluate("()=>{ const c=document.getElementById('pv-sign'); c.checked=true; c.dispatchEvent(new Event('change')); }"); await pg.wait_for_timeout(400)
        # печать берёт изменённый лист
        await pg.evaluate("""()=>{ window.__pw=null; const o=window.open; window.open=(...a)=>{ const w={document:{write:h=>window.__pw=(window.__pw||'')+h, open(){}, close(){}}, focus(){}, print(){}, close(){}, addEventListener(){}, onload:null}; return w; }; }""")
        # печать через скрытую рамку: перехватываем srcdoc / write
        await pg.evaluate("""()=>{ const ow=HTMLIFrameElement.prototype; const d=Object.getOwnPropertyDescriptor(ow,'srcdoc'); if(d&&d.set){ Object.defineProperty(ow,'srcdoc',{set(v){ window.__pw=v; d.set.call(this,v); }, get(){ return d.get.call(this); }, configurable:true}); } }""")
        await pg.click('#pv-print'); await pg.wait_for_timeout(1200)
        html=await pg.evaluate("(window.__pw||'') + [...document.querySelectorAll('iframe')].map(f=>{try{return f.contentDocument.documentElement.outerHTML}catch(e){return ''}}).join('')")
        ok('Киви золотой' in html, 'в печать ушёл изменённый текст')
        ok('class="sti' in html or 'class="sgi' in html, 'в печати есть печать/подпись')
        # журнал не изменился
        nm=await pg.evaluate(f"""()=>{{ const j=__fd.D().journal.find(x=>x.id==='{P}'); return JSON.stringify(j.snap.lines||j.snap); }}""")
        ok('золотой' not in nm, 'в журнале документ прежний')
        # «Вернуть как было»
        await pg.click('#pv-edn [data-pvedr]'); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("[...document.querySelectorAll('#pv-pages .sheet td')].some(x=>x.textContent.trim()==='Киви зелёный')"), '«Вернуть как было» — снова как в журнале')
        ok(await pg.locator('#pv-edn').is_hidden(), 'пояснение пропало')
        await pg.click('#pv-edit'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok(not await pg.evaluate("document.querySelector('#pv-pages .sheet').isContentEditable"), 'Esc выключает правку')
        await pg.click('#pv-close'); await pg.wait_for_timeout(300)
        # новое открытие — чистое
        await pg.evaluate(f"""()=>document.querySelector('#jr-body [data-jk="{P}"] [data-p="invoice"]').click()"""); await pg.wait_for_timeout(800)
        ok('Изменить' in await pg.text_content('#pv-edit') and await pg.locator('#pv-edn').is_hidden(), 'повторное открытие — без правок')
        ok(await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), 'нет прокрутки вбок')
        await pg.screenshot(path=f'/tmp/pve-{VW[0]}.png')
        ok(not errs, f'ошибок нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'всё ок' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

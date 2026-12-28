"""Заказчики в списках выбора — по алфавиту (по видимому названию): «Новый документ» (внутри групп), журнал, календарь, заявка, карточка. Порядок D.customers не меняется."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SORTED=r"""(L)=>{const k=t=>t.replace(/^[\s«»"'(]+/,'').replace(/^(ООО|ГАУ|ФГУП|ФГБУ|ГБУЗ|АО|ФГБНУ|ГУП|ГБПОУ|ГАПОУ)(?=[\s«"'])[\s«»"'(]*/,''); return L.every((t,i)=>!i||k(L[i-1]).localeCompare(k(t),'ru',{numeric:true,sensitivity:'base'})<=0)}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for W in (1300,390):
            pg=await b.new_page(viewport={'width':W,'height':850}); pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.goto(f"http://localhost:{os.environ.get('PORT','8787')}/page"); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            before=await pg.evaluate("""(()=>{const D=__fd.D(); for(let i=0;i<4;i++) D.customers.push({id:'abc'+i,name:['ООО «Яблоко»','ГАУ «Московский зоопарк»','«Астория»','ФГУП «Чермет»'][i],short:['','Зоопарк','',''][i],inn:'',addresses:'',acct:'bank'});
              const s0=D.suppliers[0].id; D.contracts=(D.contracts||[]).filter(x=>x.supplierId!==s0); ['abc0','abc1','abc2'].forEach((c,i)=>D.contracts.push({id:'abk'+i,customerId:c,supplierId:s0,basis:'Договор № '+i})); D.draft.supplierId=s0; const L=D.customers.filter(c=>c.id!=='private-buyer'); ['Цирк','Звенигород','Колледж23','МГУ','ООО Застава'].forEach((n,i)=>{if(L[i])L[i].short=n}); return D.customers.map(c=>c.id).join()})()""")
            for tab,sel in (('doc','#d-cus'),('order','#o-cus'),('journal','#jr-cus'),('calendar','#cal-cus'),('customers','#tab-customers select.pick')):
                await pg.evaluate(f"document.querySelector('nav.tabs button[data-tab=\"{tab}\"]').click()"); await pg.wait_for_timeout(500)
                G=await pg.evaluate("""(q)=>{const s=document.querySelector(q), T=o=>o.textContent.trim(), g=[...s.querySelectorAll('optgroup')];
                  return g.length?g.map(x=>[...x.children].map(T)):[[...s.children].filter(o=>o.value&&!(q==='#d-cus'&&o.value==='private-buyer')).map(T)]}""", sel)
                r=[await pg.evaluate(SORTED,x) for x in G]
                if tab=='doc': ok(len(G)==2 and len(G[0])==3, f'{W}: две группы заказчиков')
                ok(all(r) and sum(map(len,G))>=5, f'{W} {tab}: по алфавиту {G}')
            J=await pg.evaluate("[...document.querySelectorAll('#jr-cus option')].map(o=>o.textContent.trim())")
            ok(J.index('Звенигород')>J.index('ООО Застава')>J.index('«Астория»') and J.index('ООО Застава')<J.index('МГУ'), f'{W}: «ООО Застава» стоит на «З»')
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(300)
            await pg.click('#tab-doc .cpkw:has(#d-cus) .cpk'); await pg.wait_for_timeout(400); await pg.screenshot(path=f'/tmp/claude-0/abc{W}.png'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            tgt=await pg.evaluate("__fd.D().customers.find(c=>c.short==='Звенигород').id")
            await pg.select_option('#d-cus',tgt); await pg.wait_for_timeout(300)
            ok(await pg.evaluate("__fd.D().draft.customerId")==tgt, f'{W}: выбор ставит того же заказчика')
            ok(await pg.evaluate("__fd.D().customers.map(c=>c.id).join()")==before, f'{W}: порядок в данных прежний')
            await pg.close()
        ok(not errs, f'ошибок на странице: {errs}')
        await b.close()
    print('ИТОГ:', 'всё хорошо' if not fails else fails); raise SystemExit(bool(fails))
asyncio.run(main())

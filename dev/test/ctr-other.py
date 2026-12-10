"""Позиция из другого договора того же заказчика (10.12.2026, просьба Даниила — школа: договор «Фрукты» и отдельный «Огурцы, помидоры»):
строка красная с «Убрать строку» / «Нет, это по договору …», плашка над товарами, метка в подсказках, «Сохранить» не срабатывает, пока не решено.
Чей товар: по названию договора, по «Товарам по договору», по прошлым накладным. Закончившийся договор не в счёт. PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SETUP="""(()=>{const D=__fd.D(), c=D.customers.find(x=>!x.priv&&x.id!=='private-buyer'), s=D.suppliers[0];
  const mk=(id,name)=>{ let p=D.products.find(x=>x.id===id); if(!p){ p={id,name,unit:'кг',price:'',code:'',country:''}; D.products.push(p);} return p; };
  const T=mk('t-tom','Томаты (помидоры)'), O=mk('t-og','Огурцы свежие'), M=mk('t-man','Мандарины'), L=mk('t-lim','Лаймы');
  D.prices=D.prices||{}; D.prices[c.id]=Object.assign(D.prices[c.id]||{}, {'t-tom':'272.55','t-og':'200','t-man':'186.9','t-lim':'267'});
  const a={id:'ct-f',customerId:c.id,supplierId:s.id,basis:'Гражданско-правовой договор № 5-2026 от 26.01.2026',short:'Фрукты',dateTo:'2026-12-31'};
  const b={id:'ct-o',customerId:c.id,supplierId:s.id,basis:'Договор № 7-2026 от 01.02.2026',short:'Огурцы, помидоры',dateTo:'2026-12-31'};
  D.contracts=D.contracts.filter(x=>x.customerId!==c.id).concat([a,b]);
  D.draft.customerId=c.id; D.draft.supplierId=s.id; D.draft.contractId='ct-f'; D.draft.basis=a.basis; D.draft.date='2026-12-10'; D.draft.id='dr-test';
  D.draft.lines=[{productId:'t-man',qty:'15',price:'186.9'},{productId:'t-lim',qty:'10',price:'267'},{productId:'t-tom',qty:'3',price:'272.55'}];
  return c.id})()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); PH=os.environ.get('PH')
        W,H=(390,844) if PH else (1300,900)
        pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        cid=await pg.evaluate(SETUP)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(800)
        st=await pg.evaluate("""[...document.querySelectorAll('#d-lines .line[data-i]')].map(e=>[e.classList.contains('ocx'), !!e.querySelector('.ocnote')])""")
        ok(st[:3]==[[False,False],[False,False],[True,True]], f'помидоры в договоре «Фрукты» — красная строка с пометкой: {st}')
        box=await pg.evaluate("(b=>b&&!b.hidden?b.textContent:'')(document.querySelector('#d-ocwarn'))")
        ok('из другого договора' in box and 'Огурцы, помидоры' in box, f'плашка над товарами: {box[:120]}')
        # подсказки
        inp=pg.locator('#d-lines .line[data-i="0"] input.ps'); await inp.click(); await inp.fill('том'); await pg.wait_for_timeout(300)
        sg=await pg.evaluate("[...document.querySelectorAll('.psm button[data-psi]')].map(e=>e.textContent)")
        ok(any('Томаты' in x and 'из договора «Огурцы, помидоры»' in x for x in sg), f'в подсказках метка договора: {sg[:3]}')
        await pg.keyboard.press('Escape')
        # сохранить — не срабатывает
        n0=await pg.evaluate("__fd.D().journal.length")
        await pg.evaluate("document.querySelector('#d-save').click()"); await pg.wait_for_timeout(800)
        n1=await pg.evaluate("__fd.D().journal.length")
        ok(n1==n0, f'«Сохранить» не сохранил ({n0}→{n1})')
        t=await pg.evaluate("[...document.querySelectorAll('.toast,.fdtoast,[class*=toast]')].map(e=>e.textContent).join(' | ')")
        ok('другого договора' in t, f'уведомление: {t[:140]}')
        # «Нет, это по договору Фрукты» → сохраняется
        await pg.click('#d-lines .line[data-i="2"] [data-ocok]'); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!document.querySelector('#d-lines .line.ocx') && document.querySelector('#d-ocwarn').hidden"), 'после подтверждения — пометка ушла')
        # прошлые накладные по «Фрукты»: мандарины и лаймы (как у школы — № 1989 и раньше); другой договор → снова спрашивает
        await pg.evaluate("""(cid=>{const D=__fd.D(); D.journal.push({id:'h0', customerId:cid, supplierId:D.draft.supplierId, number:'1989', date:'2026-11-26', snap:{dr:{contractId:'ct-f', lines:[{productId:'t-man',qty:'5',price:'1'},{productId:'t-lim',qty:'5',price:'1'}]}, meta:{}}}); })(""" + repr(cid) + ")")
        await pg.evaluate("(s=>{s.value='ct-o';s.dispatchEvent(new Event('change',{bubbles:true}))})(document.querySelector('#d-ctr'))"); await pg.wait_for_timeout(500)
        st=await pg.evaluate("[...document.querySelectorAll('#d-lines .line[data-i]')].map(e=>e.classList.contains('ocx'))")
        ok(st[:3]==[True,True,False], f'договор «Огурцы, помидоры»: мандарины и лаймы — из другого договора: {st}')
        await pg.click('#d-lines .line[data-i="0"] [data-ocdel]'); await pg.wait_for_timeout(300)
        nm=await pg.evaluate("__fd.D().draft.lines.map(l=>l.productId)")
        ok(nm[:2]==['t-lim','t-tom'], f'«Убрать строку» убрала мандарины: {nm}')
        # по прошлым накладным: договоры с ничего не говорящими названиями
        await pg.evaluate("""(cid=>{const D=__fd.D(); const f=D.contracts.find(x=>x.id==='ct-f'), o=D.contracts.find(x=>x.id==='ct-o'); f.short='Договор 1'; o.short='Договор 2';
          const mkj=(id,k,pid)=>({id, customerId:cid, supplierId:D.draft.supplierId, number:id, date:'2026-11-01', snap:{dr:{contractId:k, lines:[{productId:pid,qty:'3',price:'1'}]}, meta:{}}});
          D.journal=D.journal.filter(j=>j.id!=='h0'); D.journal.push(mkj('h1','ct-o','t-og'), mkj('h2','ct-o','t-og'), mkj('h3','ct-f','t-man'));
          D.draft.contractId='ct-f'; D.draft.lines=[{productId:'t-man',qty:'1',price:'186.9'},{productId:'t-og',qty:'2',price:'200'}]; })(""" + repr(cid) + ")")
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(700)
        st=await pg.evaluate("[...document.querySelectorAll('#d-lines .line[data-i]')].map(e=>e.classList.contains('ocx'))")
        ok(st[:2]==[False,True], f'по прошлым накладным: огурцы возили по «Договор 2»: {st}')
        # закончившийся договор не в счёт
        await pg.evaluate("__fd.D().contracts.find(x=>x.id==='ct-o').dateTo='2026-06-30'"); await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"); await pg.wait_for_timeout(700)
        ok(not await pg.evaluate("!!document.querySelector('#d-lines .line.ocx')"), 'закончившийся договор не мешает')
        ok(await pg.evaluate("document.documentElement.scrollWidth")<=W, 'без прокрутки вбок')
        ok(not errs, f'ошибок JS нет {errs[:2]}')
        await b.close()
    print('ПРОВАЛОВ:',len(fails))
asyncio.run(main())

"""Акт сверки: «Заказчики и цены» → «Акт сверки» → период → просмотр. Сальдо начальное, продажи, оплаты (банк + вручную), сальдо конечное.
PH=1 — телефон."""
import asyncio, os, json
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
SHOT=os.environ.get('SHOTS','/tmp'); PH=os.environ.get('PH')
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
    ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.wait_for_timeout(800)
    if await pg.locator('#fd-who').is_visible():
      await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter')
    await pg.wait_for_timeout(2500)
    await pg.evaluate("""()=>{const D=__fd.D(); const c={id:'aks-c', name:'ГУП «Тестовый заказчик»', inn:'7700000001', kpp:'770001001', address:'Москва', ship:'Москва', acct:'bank', bank:'', bik:'', rs:'', ks:''}; D.customers.push(c);
      window.__sid=D.suppliers[0].id; D.products.push({id:'aks-p', name:'Груши', code:'', unit:'кг', country:'', price:'100'}); }""")
    plan=[('ak1','2026-10-20','10'),('ak2','2026-11-03','20'),('ak3','2026-11-10','30'),('ak4','2026-12-01','7')]
    for id,d,q in plan:
        await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{id}', date:'{d}', customerId:'aks-c', supplierId:window.__sid, number:'', branchId:'', contractId:'', basis:'', lines:[{{productId:'aks-p',qty:'{q}',price:'100'}}]}}); }}""")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300)
        await pg.evaluate(f"()=>{{const D=__fd.D(); D.draft.date='{d}'; D.draft.customerId='aks-c'; D.draft.lines=[{{productId:'aks-p',qty:'{q}',price:'100'}}];}}")
        await pg.click('#d-save'); await pg.wait_for_timeout(1300)
        if await pg.locator('#d-qck .btn, .qcknote .btn').count():
            await pg.click('#d-save'); await pg.wait_for_timeout(1000)
    got=await pg.evaluate("__fd.D().journal.filter(j=>j.customerId==='aks-c').map(j=>[j.id,j.date,j.number])")
    ok(len(got)==4, f'4 накладные: {got}')
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(1800)
    await pg.evaluate("""()=>{const D=__fd.D(), J=id=>D.journal.find(x=>x.id===id);
      __fd.setPay(J('ak2'), 2000, '2026-11-15', true);
      D.bank=D.bank||{ops:[]}; D.bank.ops=D.bank.ops||[]; D.bank.ops.push({id:'tb-aks1', opId:'aks1', date:'2026-11-15', sum:'2000', supplierId:window.__sid, payerInn:'7700000001', status:'done', docs:JSON.stringify([{id:'ak2', s:2000}])});
      __fd.setPay(J('ak3'), 1000, '2026-11-20', true); }""")
    await pg.evaluate(TAB+"('customers')"); await pg.wait_for_timeout(600)
    await pg.select_option('#cus-editor select.pick', 'aks-c'); await pg.wait_for_timeout(400)
    ok(await pg.locator('#cus-editor [data-aksopen]').count()==1, 'кнопка «Акт сверки» в карточке заказчика')
    await pg.click('#cus-editor [data-aksopen]'); await pg.wait_for_timeout(1200)
    ok(await pg.locator('#fd-dcard.aksd #aks').is_visible(), 'окно акта сверки открылось')
    await pg.evaluate("__rpg.set('aks','2026-11-01','2026-11-30')"); await pg.wait_for_timeout(300)
    R=await pg.evaluate("__aks.calc({})")
    ok(abs(R['open']-1000)<.01 and abs(R['deb']-5000)<.01 and abs(R['cred']-3000)<.01 and abs(R['close']-3000)<.01, f"сальдо 1000 → продажи 5000, оплаты 3000 → 3000: {R['open']},{R['deb']},{R['cred']},{R['close']}")
    pays=[(m['d'],m['s'],m.get('bank')) for m in R['rows'] if m['k']=='pay']
    ok(pays==[('2026-11-15',2000,True),('2026-11-20',1000,False)], f'оплаты: банк 15.11 и вручную 20.11: {pays}')
    t=' '.join((await pg.locator('#fd-dcard #aks').text_content()).split())
    ok('3 000,00' in t and 'заказчик должен' in t, 'плитки: сальдо конечное 3 000,00 — заказчик должен')
    sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth, (d=>{const x=[...d.querySelectorAll('*')].filter(e=>!e.closest('#fd-toasts,.fd-toast')&&e.getBoundingClientRect().right>d.getBoundingClientRect().right+1).map(e=>e.tagName+'.'+e.className); return x.length?x.slice(0,4):true;})(document.querySelector('#fd-dcard'))]")
    ok(sw[0]<=sw[1] and sw[2] is True, f'нет прокрутки вбок {sw}')
    print('  уведомления:', await pg.evaluate("[...document.querySelectorAll('.fd-toast')].map(t=>t.textContent.trim().slice(0,90))"))
    await pg.screenshot(path=f'{SHOT}/aks-form{"-ph" if PH else ""}.png')
    await pg.click('#fd-dcard [data-aksgo]'); await pg.wait_for_timeout(900)
    ok(await pg.locator('#pv').is_visible(), 'просмотр акта открылся')
    txt=' '.join((await pg.locator('#pv-pages').text_content()).split())
    for s in ['Акт сверки','взаимных расчетов за период: Ноябрь 2026 г.','ИНН 7700000001','Сальдо начальное','Обороты за период','Сальдо конечное','5 000,00','Оплата (п/п от 15.11.2026)','Приход (','Три тысячи рублей','М.П.']:
        ok(s in txt, f'в акте есть «{s}»')
    ok('7 от' not in txt and '700,00' not in txt, 'накладная 01.12 в акт не попала')
    title=await pg.locator('#pv-title').text_content(); ok('Акт сверки' in title, f'заголовок: {title}')
    await pg.screenshot(path=f'{SHOT}/aks-pv{"-ph" if PH else ""}.png', full_page=False)
    # без стороны заказчика
    await pg.click('#pv-close'); await pg.wait_for_timeout(900)
    ok(await pg.locator('#fd-dcard.aksd').is_visible(), '«Закрыть» вернул к окну акта')
    await pg.click('#fd-dcard [data-aks="mirror"]'); await pg.wait_for_timeout(200)
    await pg.click('#fd-dcard [data-aksgo]'); await pg.wait_for_timeout(700)
    cnt=await pg.evaluate("document.querySelectorAll('#pv-pages tbody tr')[1].querySelectorAll('td')[5].textContent.trim()")
    ok(cnt=='', 'без галочки сторона заказчика пустая')
    # много строк → несколько листов
    await pg.click('#pv-close'); await pg.wait_for_timeout(700)
    await pg.evaluate("__rpg.set('aks','2026-01-01','2026-12-31')")
    n=await pg.evaluate("""()=>{ const o=Object.assign({},__aks.st); const D=__fd.D(); const base=D.journal.find(x=>x.id==='ak2');
      for(let i=0;i<70;i++){ const j=JSON.parse(JSON.stringify(base)); j.id='akx'+i; j.number=String(500+i); j.date='2026-06-'+String(1+i%28).padStart(2,'0'); D.journal.push(j); }
      return 1; }""")
    await pg.click('#fd-dcard [data-aksgo]'); await pg.wait_for_timeout(900)
    pn=await pg.locator('#pv-pages .sheet').count(); ok(pn>=2, f'длинный акт — {pn} листа, «Лист N из M»')
    last=' '.join((await pg.locator('#pv-pages .sheet').last.text_content()).split()); ok('Сальдо конечное' in last and 'М.П.' in last, 'подписи на последнем листе')
    over=await pg.evaluate("[...document.querySelectorAll('#pv-pages .sheet')].map(s=>s.scrollHeight<=s.clientHeight+2 && s.scrollWidth<=s.clientWidth+2)")
    ok(all(over), f'листы не переполнены: {over}')
    await pg.click('#pv-close'); await pg.wait_for_timeout(500)
    await pg.evaluate("()=>{const D=__fd.D(); D.journal=D.journal.filter(j=>!/^akx/.test(j.id));}")
    ok(not errs, f'ошибок на странице нет {errs[:3]}')
    await b.close()
  print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

"""История актов сверки (10.12.2026): «Открыть акт сверки» сохраняет PDF в акты заказчика, тот же акт — один раз, «История · N», открыть/удалить.
Старое описание: Акт сверки: «Заказчики и цены» → «Акт сверки» → период → просмотр. Сальдо начальное, продажи, оплаты (банк + вручную), сальдо конечное.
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
    ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}); pg=await ctx.new_page(); errs=[]
    H2C='/tmp/pdflibs/html2canvas-1.4.1/package/dist/html2canvas.min.js'; JSPDF='/tmp/pdflibs/jspdf-2.5.1/package/dist/jspdf.umd.min.js'
    await pg.route('**/html2canvas.min.js', lambda r: r.fulfill(path=os.environ.get('H2C',H2C), content_type='application/javascript'))
    await pg.route('**/jspdf.umd.min.js', lambda r: r.fulfill(path=os.environ.get('JSPDF',JSPDF), content_type='application/javascript')); pg.on('pageerror',lambda e:errs.append(str(e)))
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
    await pg.evaluate("fetch('/eval',{method:'POST',body:\"upsertList_('customers',{upsert:[{id:'aks-c',name:'ГУП «Тестовый заказчик»',inn:'7700000001'}]}); 1\"})"); await pg.wait_for_timeout(300)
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
    async def hist(): return await pg.evaluate("(__aks.hist.list||[]).map(x=>[x.id,x.name,x.mime,x.month])")
    async def go():
        await pg.click('#fd-dcard [data-aksgo]'); await pg.wait_for_timeout(600)
        for _ in range(40):
            if await pg.evaluate("__aks.hist.saving===0"): break
            await pg.wait_for_timeout(250)
    h0=await hist(); ok(h0==[], f'история сначала пустая: {h0}')
    btn=' '.join((await pg.locator('#fd-dcard [data-aksh]').text_content()).split()); ok('История · 0' in btn, f'кнопка «{btn}»')
    await go()
    print('  toasts:', await pg.evaluate("[...document.querySelectorAll('.fd-toast')].map(t=>t.textContent.trim().slice(0,160))"))
    print('  st:', await pg.evaluate("JSON.stringify({cid:__aks.hist.cid, st:__aks.st.cid, err:__aks.hist.err})"))
    h1=await hist(); ok(len(h1)==1 and h1[0][2]=='application/pdf' and h1[0][3]=='2026-11' and 'сальдо 3 000,00' in h1[0][1], f'после открытия — 1 PDF в истории: {h1}')
    srv=await pg.evaluate("fetch('/dump').then(r=>r.json()).then(d=>(d.cakts||d['Акты заказчиков']||[]).length).catch(()=>-1)")
    print('  в таблице актов:', srv)
    await pg.click('#pv-close'); await pg.wait_for_timeout(900)
    btn=' '.join((await pg.locator('#fd-dcard [data-aksh]').text_content()).split()); ok('История · 1' in btn, f'кнопка «{btn}»')
    await go(); await pg.click('#pv-close'); await pg.wait_for_timeout(800)
    ok(len(await hist())==1, 'тот же акт второй раз не сохранился')
    await pg.evaluate("__rpg.set('aks','2026-10-01','2026-11-30')"); await pg.wait_for_timeout(300)
    await go(); await pg.click('#pv-close'); await pg.wait_for_timeout(800)
    h2=await hist(); ok(len(h2)==2, f'другой период — второй акт: {[x[1] for x in h2]}')
    await pg.click('#fd-dcard [data-aksh]'); await pg.wait_for_timeout(400)
    ok(await pg.locator('#fd-dcard .aksh-i').count()==2, 'в истории 2 строки')
    await pg.screenshot(path=f'{SHOT}/aks-hist{"-ph" if PH else ""}.png')
    await pg.click('#fd-dcard .aksh-i >> nth=0 >> [data-akshv]'); await pg.wait_for_timeout(1500)
    ok(await pg.locator('dialog.skview iframe').count()==1, 'сохранённый акт открывается')
    await pg.click('dialog.skview .dc-x'); await pg.wait_for_timeout(400)
    d=pg.locator('#fd-dcard .aksh-i >> nth=0 >> [data-akshd]'); await d.click(); await pg.wait_for_timeout(200); await pg.locator('#fd-dcard .aksh-i >> nth=0 >> [data-akshd]').click(); await pg.wait_for_timeout(1200)
    ok(len(await hist())==1, 'удаление в два нажатия')
    sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'нет прокрутки вбок {sw}')
    ok(not errs, f'ошибок на странице нет {errs[:3]}')
    await b.close()
  print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

"""Инфолист для «Вектора»: строка в форме, дата среза, PDF с печатью, окно накладной; у других заказчиков и у Склада не виден.
LIB — папка node_modules с html2canvas и jspdf; STAMP/SIGN — картинки (необязательно); OUT — куда сложить PDF."""
import asyncio, os, base64
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
LIB=os.environ.get('LIB','/tmp/lib/node_modules'); OUT=os.environ.get('OUT','/tmp/'); URL='http://localhost:%s/page'%os.environ.get('PORT','8787')
PX='data:image/svg+xml;base64,'+base64.b64encode(b'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="36" fill="none" stroke="#15a" stroke-width="4"/></svg>').decode()
img=lambda k: 'data:image/png;base64,'+base64.b64encode(open(os.environ[k],'rb').read()).decode() if os.environ.get(k) else PX
async def login(pg,who,pw):
    await pg.goto(URL); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
SET="""([st,sg,num])=>{const D=__fd.D(); let c=D.customers.find(x=>x.inn==='7107137160'); if(!c){ c={id:'vektest1',name:'ООО «ВЕКТОР»',inn:'7107137160',kpp:'710701001',address:'301900, Тульская обл., рп Теплое',acct:'bank'}; D.customers.push(c); D.prices[c.id]={}; }
 const P=[['tkap','Капуста белокочанная'],['tper','Перец свежий сладкий'],['tluk','Лук репчатый']]; P.forEach(([id,n])=>{ if(!D.products.some(p=>p.id===id)) D.products.push({id,name:n,unit:'кг',code:'',country:'643',price:'50'}); });
 const s=D.suppliers.find(s=>/Скоб/.test(s.name)); s.stamp=st; s.sign=sg; const d=D.draft; delete d.cut; d.supplierId=s.id; d.customerId=c.id; d.number=num; d.numManual=true; d.date='2026-10-14'; d.ship=''; d.lines=[['tkap',4000],['tper',416.5],['tluk',500]].map(([i,q])=>({productId:i,qty:String(q),price:'50',qOk:String(q),pOk:'50'})); d.dOk=d.date; }"""
RE="document.querySelector('nav.tabs button[data-tab=\"journal\"]').click(); document.querySelector('nav.tabs button[data-tab=\"doc\"]').click()"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for n,vw in enumerate([(1300,900),(390,844),(360,740)]):
            pg=await b.new_page(viewport={'width':vw[0],'height':vw[1]}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.route('**/html2canvas.min.js', lambda r: r.fulfill(path=LIB+'/html2canvas/dist/html2canvas.min.js', content_type='text/javascript'))
            await pg.route('**/jspdf.umd.min.js', lambda r: r.fulfill(path=LIB+'/jspdf/dist/jspdf.umd.min.js', content_type='text/javascript'))
            T=f'{vw[0]}: '; await login(pg,'Даниил','1111')
            ok(await pg.locator('#d-infw').is_hidden(), T+'у другого заказчика строки нет')
            await pg.evaluate("__fd.D().signOn=false"); num=str(9408+n)
            await pg.evaluate(SET,[img('STAMP'),img('SIGN'),num]); await pg.evaluate(RE); await pg.wait_for_timeout(500)
            ok(await pg.locator('#d-infw').is_visible(), T+'у Вектора строка видна'); n0=await pg.evaluate("__fd.D().journal.length")
            await pg.click('#d-inf'); await pg.wait_for_timeout(500)
            ok(await pg.evaluate("__fd.D().journal.length")==n0, T+'без даты среза не сохраняет и не скачивает')
            await pg.fill('#d-cut','2026-10-20'); await pg.click('#d-inf'); await pg.wait_for_timeout(500)
            ok(await pg.evaluate("__fd.D().journal.length")==n0, T+'дата среза позже поставки — стоп')
            await pg.fill('#d-cut','2026-08-01'); ok('74 дня' in await pg.inner_text('#d-infh'), T+'подсказка про 30 суток')
            await pg.fill('#d-cut','2026-09-28'); ok(await pg.inner_text('#d-infh')=='', T+'обычная дата — без подсказки')
            await pg.locator('#tab-doc .dmk').screenshot(path=OUT+f'inf-form-{vw[0]}.png')
            async with pg.expect_download(timeout=60000) as dl: await pg.click('#d-inf')
            f=await dl.value; await f.save_as(OUT+f'inf-{vw[0]}.pdf')
            ok(f.suggested_filename.startswith(f'Информационный лист № {num} от 14.10.2026'), T+'файл: '+f.suggested_filename)
            await pg.wait_for_timeout(800)
            j=await pg.evaluate("n=>{const j=__fd.D().journal.find(x=>String(x.number)===n); return {id:j.id,cut:j.snap.dr.cut,dl:(j.snap.meta||{}).dl||''}}",num)
            ok(j['cut']=='2026-09-28' and not j['dl'], T+'накладная сохранена вместе с датой среза, отметки «скачан» нет')
            # окно накладной
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"journal\"]').click()"); await pg.wait_for_timeout(300)
            await pg.select_option('#jr-per','all',force=True); await pg.wait_for_timeout(600)
            await pg.evaluate("id=>{const e=document.querySelector(`#jr-body [data-edit=\"${id}\"]`); (e.closest('tr').querySelector('.jwho button,.jwho a,.jwho [data-card]')||e.closest('tr').querySelector('.jwho')).click()}",j['id']); await pg.wait_for_timeout(700)
            await pg.click('#fd-dcard [data-dc="info"]'); await pg.wait_for_timeout(700)
            ok(await pg.input_value('#inf-cut')=='2026-09-28', T+'в окне накладной дата подставлена')
            await pg.screenshot(path=OUT+f'inf-card-{vw[0]}.png')
            await pg.fill('#inf-cut','2026-10-01')
            async with pg.expect_download(timeout=60000) as dl: await pg.click('[data-infgo="pdf"]')
            await (await dl.value).save_as(OUT+f'inf-card-{vw[0]}.pdf'); await pg.wait_for_timeout(500)
            await pg.click('[data-infgo="view"]'); await pg.wait_for_timeout(900); t=await pg.inner_text('#pv-pages')
            for w in ['к партии свежей капусты, перца и лука','28.09.2026' if 0 else '01.10.2026','14 октября 2026 года','Накладная № '+num,'4916,5 кг','ИП Скобёлкин','Россия']: ok(w in t.replace('\xa0',' '), T+'на листе: '+w)
            ok(await pg.locator('#pv-pages .inf-st').count()==1 and await pg.locator('#pv-pages .inf-sg').count()==1, T+'печать и подпись стоят при снятой галочке')
            ok(await pg.locator('#pv-signw').is_hidden(), T+'галочка в просмотре скрыта')
            await pg.click('#pv-close'); ok(await pg.evaluate("document.documentElement.scrollWidth")==vw[0], T+'нет прокрутки вбок')
            ok(not errs, T+f'нет ошибок JS {errs[:2]}'); await pg.close()
        pg=await b.new_page(viewport={'width':1300,'height':900}); await login(pg,'Склад','4444'); await pg.evaluate(SET,[PX,PX,'9500']); await pg.evaluate(RE); await pg.wait_for_timeout(400)
        ok(await pg.locator('#d-infw').is_hidden(), 'Склад: не виден'); await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'провалов {len(fails)}')
asyncio.run(main())

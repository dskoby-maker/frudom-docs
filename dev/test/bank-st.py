"""Поступления → «Выписка другого банка»: Excel (как у Озон Банка) и 1С (.txt). Только поступления, с даты — в «Поступления», раньше — для лимита АУСН,
выплаты Озона и свои переводы — сами в «Не накладные», оплата накладной разносится сама, повтор файла не задваивает, «Убрать».
Чистый сервер. PH=1 — телефон. XLSXJS — путь к xlsx.full.min.js."""
import asyncio, os, json, urllib.request, datetime, openpyxl, tempfile
from playwright.async_api import async_playwright
PORT=os.environ.get('PORT','8787'); BASE=f'http://localhost:{PORT}'; fails=[]
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def dump(t): return json.load(urllib.request.urlopen(BASE+'/dump')).get(t) or []
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
T=datetime.date.today(); M0=T.replace(day=1)
def d(x): return x.strftime('%d.%m.%Y')
OLD=M0-datetime.timedelta(days=20); NEW=T
def mk_xlsx(path, inn):
    wb=openpyxl.Workbook(); ws=wb.active; ws.title='Выписка'
    for r in [[None,'ООО "ОЗОН БАНК"'],[None,f'Выписка по счету с {d(OLD)} по {d(NEW)}'],[None,'Клиент:',None,None,None,'ИП Тест'],[None,'ИНН:',None,None,None,inn],[None,'Счет:',None,None,None,'40802810400000114656'],[],
              [None,'Дата','Номер документа','Дебет','Кредит','Контрагент',None,None,'Назначение платежа'],[None,None,None,None,None,'Наименование, ИНН','Cчёт, БИК банка']]: ws.append(r)
    rows=[[None,d(OLD),'1',None,50000,'ООО Старое\r\nИНН:7700000001','',None,'Оплата старая'],
          [None,d(NEW),'2',1990,None,'ООО "ОЗОН Банк"\r\nИНН:9703077050','',None,'Комиссия'],
          [None,d(NEW),'3',None,80000,f'ИП ТЕСТ\r\nИНН:{inn}','',None,'Перевод собственных средств. НДС не облагается'],
          [None,d(NEW),'4',None,37830.5,'Интернет Решения, ООО\r\nИНН:7704217370','',None,'Оплата за тов. по дог. ИР-41107/24 от 07.02.2024'],
          [None,d(NEW),'5',None,28815,'ООО "СБЕРБАНК ФАКТОРИНГ"\r\nИНН:7802754982','',None,'Оплата за ООО "ИНТЕРНЕТ РЕШЕНИЯ" ИНН 7704217370 по реестру 1, дог. ИР-41107/24'],
          [None,d(NEW),'6',None,1000,'ООО Аврора\r\nИНН:9724123821','',None,'Оплата по накладной № 1'],
          [None,d(NEW),'7',None,777,'Иванов И.И.\r\nИНН:500100732259','',None,'Возврат займа']]
    for r in rows: ws.append(r)
    wb.save(path)
async def main():
    ph=os.environ.get('PH')=='1'; W=390 if ph else 1300
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg=await b.new_page(viewport={'width':W,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        if os.environ.get('XLSXJS'): await pg.route('**/xlsx.full.min.js', lambda r: r.fulfill(path=os.environ['XLSXJS'], content_type='application/javascript'))
        await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        info=await pg.evaluate("""()=>{const D=__fd.D(), c=D.customers[0], s=D.suppliers[0]; c.inn='9724123821'; s.inn='773120115806'; window.__cid=c.id; window.__sid=s.id;
          D.products.push({id:'bs-a', name:'Рис', code:'', unit:'кг', country:'', price:'100'}); D.prices[c.id]=D.prices[c.id]||{}; D.prices[c.id]['bs-a']='100'; return {sid:s.id, cid:c.id}; }""")
        await pg.evaluate("""()=>{const D=__fd.D(); Object.assign(D.draft,{id:'bsd1', customerId:window.__cid, supplierId:window.__sid, number:'1', lines:[{productId:'bs-a',qty:'10',price:'100'}]}); }""")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
        await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(2000)
        await pg.click('#pv-seg [data-pv="bank"]'); await pg.wait_for_timeout(600)
        await pg.click('#pv-bank [data-bn="st"]'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#fd-dcard .bnst-drop').count()==1, 'окно «Выписка другого банка» открылось')
        tmp=tempfile.mkdtemp(); xp=os.path.join(tmp,'Выписка Озон Банк.xlsx'); mk_xlsx(xp, '773120115806')
        await pg.set_input_files('#bnst-file', xp); await pg.wait_for_timeout(1500)
        t=await pg.inner_text('#bnst-body')
        ok('ОЗОН БАНК' in t and '…4656' in t, f'банк и счёт из шапки: {t[:200]}')
        ok('Поступлений' in t and '\n6\n' in t, 'поступлений 6 (комиссия-списание не взята)')
        sel=await pg.eval_on_selector('#bnst-sid','e=>e.value'); ok(sel==info['sid'], 'ИП выбран сам по ИНН из выписки')
        ok('выплаты Озона (2)' in t, f'выплаты Озона распознаны (и через фактора): {t[t.find("попадут"):t.find("попадут")+300]}')
        if ph:
            sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=W, f'без прокрутки вбок ({sw})')
        await pg.click('#fd-dcard [data-bnst="go"]'); await pg.wait_for_timeout(3000)
        rows=dump('Поступления (банк)'); st=[r for r in rows[1:] if str(r[8]).startswith('st-')] if rows else []
        H=rows[0] if rows else []
        ix=lambda k: H.index(k)
        by={str(r[ix('Сумма')]):r for r in st}
        ok(len(st)==6, f'в таблице 6 строк «st-…»: {len(st)}')
        ok(by.get('50000') and by['50000'][ix('Код статуса')]=='hist', 'строка раньше даты — только для лимита АУСН (hist)')
        ok(all(r[ix('Счёт')]=='ОЗОН БАНК …4656' for r in st), f'счёт подписан: {st[0][ix("Счёт")] if st else ""}')
        S=await pg.evaluate("Object.fromEntries(__fd.D().bank.ops.filter(o=>/^st-/.test(o.id)).map(o=>[o.sum,o.status]))")
        ok(S.get('80000')=='skip', f'перевод своих денег — «Не накладные»: {S}')
        ok(S.get('37830.5')=='skip' and S.get('28815')=='skip', 'выплаты Озона — «Не накладные»')
        ok(S.get('1000')=='auto', 'оплата накладной № 1 разнесена сама')
        ok(S.get('777')=='wait', 'чужой платёж ждёт решения')
        ok('50000' not in S, 'старый платёж в «Поступления» не попал')
        # повтор той же выписки
        await pg.set_input_files('#bnst-file', xp); await pg.wait_for_timeout(1200)
        await pg.click('#fd-dcard [data-bnst="go"]'); await pg.wait_for_timeout(2500)
        toast=await pg.evaluate("[...document.querySelectorAll('#fd-toasts .fd-toast')].map(x=>x.textContent).join(' | ')")
        ok('уже были: 6' in toast, f'повтор файла ничего не задвоил: {toast[-200:]}')
        ok(len([r for r in dump('Поступления (банк)')[1:] if str(r[8]).startswith('st-')])==6, 'строк по-прежнему 6')
        # 1С
        own='40802810900000000099'
        txt=f"""1CClientBankExchange\nВерсияФормата=1.03\nКодировка=Windows\nОтправитель=Бухгалтерия Сбербанк\nРасчСчет={own}\nСекцияДокумент=Платежное поручение\nНомер=11\nДата={d(NEW)}\nСумма=1500.00\nПлательщикСчет=40702810000000000001\nПлательщикИНН=7700000002\nПлательщик1=ООО Ромашка\nПолучательСчет={own}\nПолучательИНН=773120115806\nДатаПоступило={d(NEW)}\nНазначениеПлатежа=Оплата по счету 5\nКонецДокумента\nСекцияДокумент=Платежное поручение\nНомер=12\nДата={d(NEW)}\nСумма=300.00\nПлательщикСчет={own}\nПлательщикИНН=773120115806\nПолучательСчет=40702810000000000009\nДатаСписано={d(NEW)}\nНазначениеПлатежа=Оплата аренды\nКонецДокумента\nКонецФайла\n"""
        tp=os.path.join(tmp,'kl_to_1c.txt'); open(tp,'wb').write(txt.encode('cp1251'))
        await pg.set_input_files('#bnst-file', tp); await pg.wait_for_timeout(1200)
        t=await pg.inner_text('#bnst-body'); ok('1С' in t and '\n1\n' in t and 'списаний пропущено: 1' in t, f'1С-выписка: 1 поступление, списание пропущено: {t[:220]}')
        await pg.click('#fd-dcard [data-bnst="go"]'); await pg.wait_for_timeout(2500)
        S=await pg.evaluate("Object.fromEntries(__fd.D().bank.ops.filter(o=>/^st-/.test(o.id)).map(o=>[o.sum,o.account]))")
        ok('1500' in S and 'Сбербанк' in S['1500'], f'1С загружена: {S}')
        # «Убрать»
        t=await pg.inner_text('#bnst-body'); ok('Уже загружены' in t and 'ОЗОН БАНК …4656' in t, 'список загруженных выписок')
        btn=pg.locator('#fd-dcard .bnst-gr', has_text='Сбербанк').locator('[data-bnst="del"]')
        await btn.click(); await btn.click(); await pg.wait_for_timeout(2000)
        S=await pg.evaluate("__fd.D().bank.ops.filter(o=>/^st-/.test(o.id)).map(o=>o.sum)")
        ok('1500' not in S, f'выписка Сбербанка убрана: {S}')
        ok(len(errs)==0, 'без ошибок '+str(errs)[:300])
        await b.close()
    print('ошибок:', len(fails)); import sys; sys.exit(1 if fails else 0)
asyncio.run(main())

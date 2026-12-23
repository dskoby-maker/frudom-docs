"""«Такая запись уже есть» (23.12.2026): в окне записи «Расходы и доходы» сайт предупреждает, если за этот день уже есть то же самое.
Запуск: чистый тестовый сервер. PH=1 — телефон (W=360). SHOTS — папка для снимков."""
import asyncio, os, re
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
B='http://localhost:'+os.environ.get('PORT','8787'); SHOT=os.environ.get('SHOTS','/tmp'); PH=bool(os.environ.get('PH'))
N=lambda s: re.sub(r'\s+',' ',(s or '').replace('\u00a0',' ').replace('\u202f',' ')).strip()
async def main():
    W,H=(int(os.environ.get('W',386)),860) if PH else (1300,900)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH'))
        ctx=await b.new_context(viewport={'width':W,'height':H},is_mobile=PH,has_touch=PH,device_scale_factor=2 if PH else 1); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        async def html(r):
            x=await r.fetch(); t=re.sub(r'\}\)\(\);\s*</script>','window.T={ev:s=>eval(s)};})();</script>',await x.text(),count=1); await r.fulfill(status=200,content_type='text/html; charset=utf-8',body=t)
        await pg.route('**/page',html); ev=lambda s: pg.evaluate("s=>T.ev(s)",s)
        await pg.goto(B+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await ev("goTab('profit')"); await pg.wait_for_timeout(2000); await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(500)
        m=(await ev("todayISO()"))[:7]
        await ev(r"""(()=>{ const P=pfArr('pother'), p=(id,d,k,s,n,cat)=>{ P.push({id,date:'%s-'+d,kind:k,sum:String(s),note:n,cat:cat||'',by:'Даниил',at:new Date().toISOString()}); dirty('pother',id); };
          p('d-1','17',PO_EXP,200,'Фудсити','c-etc'); p('d-2','17',PO_EXP,3000,'Бензин Гриша','c-fuel'); p('d-3','17',PO_EXP,500,'Достависта МГУ','c-dlv'); p('d-4','17',PO_PER,900,'Кафе'); p('d-5','17',PO_INC,700,'Проценты'); p('d-6','18',PO_EXP,100,'Такси','c-etc'); saveLocal(); drawProfit(); })()"""%m)
        sim=lambda a,b: pg.evaluate("([a,b])=>__dup.sim(a,b)",[a,b])
        for a,c,w in [('Фудсити','фудсити','same'),('Фуд сити','Фудсити','same'),('Фудситти','Фудсити','same'),('Бензин','Бензин Гриша','part'),('Достависта МГУ','Достависта МОК',''),('Достависта МГУ 2','Достависта МГУ','part'),('Такси','Кафе',''),('Банковские гарантии № 1','бг','part'),('ЗП Гриша','ЗП Саша',''),('Масир','Амир','')]:
            g=await sim(a,c); ok(g==w,f'«{a}» и «{c}» → {g or "разное"}')
        cnt=lambda: ev("pfArr('pother').length"); save='#fd-dcard [data-pvi="save"]'
        opened=lambda: pg.evaluate("document.querySelector('#pvi-dup').classList.contains('open')")
        async def new(k,d): await ev(f"pvItemOpen(null,'{k}','{m}-{d}')"); await pg.wait_for_timeout(450)
        async def close(): await pg.click('#fd-dcard .dc-x'); await pg.wait_for_timeout(500)
        # 1. то же самое
        await new('exp','17'); ok(not await opened(),'пустая форма — предупреждения нет'); n0=await cnt()
        await pg.fill('#pvi-sum','350'); await pg.fill('#pvi-note','фудсити'); await pg.evaluate("document.querySelector('#pvi-note').blur()"); await pg.wait_for_timeout(500)
        t=N(await pg.text_content('#pvi-dup')); ok(await opened() and 'Похоже, это уже записано' in t and '17 ' in t and 'Фудсити' in t and '200,00 ₽' in t and 'сегодня в' in t,'предупреждение сразу при вводе: '+t)
        await pg.evaluate("document.querySelector('#fd-dcard').scrollTop=9999"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f'{SHOT}/dup1{"-ph" if PH else ""}.png')
        await pg.click(save); await pg.wait_for_timeout(500)
        ok(await cnt()==n0 and await pg.locator('#pvi-dup').count()==1,'первое нажатие «Добавить» — не записало'); ok(N(await pg.text_content(save))=='Всё равно добавить' and 'Точно добавить ещё раз?' in N(await pg.text_content('#pvi-dup')),'кнопка «Всё равно добавить»')
        await pg.screenshot(path=f'{SHOT}/dup2{"-ph" if PH else ""}.png')
        await pg.fill('#pvi-sum','200'); await pg.wait_for_timeout(100); ok(N(await pg.text_content(save))=='Добавить' and 'Такая запись уже есть' in N(await pg.text_content('#pvi-dup')),'сумма стала той же — «Такая запись уже есть», спросит заново')
        # другая дата — предупреждение уходит
        await pg.fill('#pvi-date',m+'-18'); await pg.dispatch_event('#pvi-date','change'); await pg.wait_for_timeout(450); ok(not await opened(),'другая дата — предупреждения нет')
        await pg.fill('#pvi-date',m+'-17'); await pg.dispatch_event('#pvi-date','change'); await pg.wait_for_timeout(450); ok(await opened(),'вернули 17-е — снова есть')
        # открыть найденную и вернуться
        await pg.click('#fd-dcard [data-pvi="row"]'); await pg.wait_for_timeout(200); await pg.fill('#pvi-rows .pvxn','Парковка'); await pg.fill('#pvi-rows .pvxs','1500')
        await pg.click('[data-duprec="d-1"]'); await pg.wait_for_timeout(700)
        ok(N(await pg.text_content('#fd-dcard .dc-kicker'))=='Изменить запись' and await pg.input_value('#pvi-note')=='Фудсити' and not await opened(),'строка предупреждения открывает ту запись (и на неё саму не ругается)')
        await pg.click('#fd-dcard [data-navback]'); await pg.wait_for_timeout(700)
        g=[N(await pg.input_value(x)) for x in ('#pvi-sum','#pvi-note','#pvi-date','#pvi-rows .pvxn','#pvi-rows .pvxs')]; ok(g==['200','фудсити',m+'-17','Парковка','1 500'],f'«Назад» — всё набранное на месте {g}')
        ok(await opened(),'и предупреждение тоже')
        await pg.click(save); await pg.wait_for_timeout(300); ok(N(await pg.text_content(save))=='Всё равно добавить (2)','с «Ещё строкой» — «Всё равно добавить (2)»')
        await pg.click(save); await pg.wait_for_timeout(600); ok(await cnt()==n0+2,'второе нажатие — записало обе')
        # 2. похожая — только подсказка
        await new('exp','17'); await pg.fill('#pvi-sum','2500'); await pg.fill('#pvi-note','Бензин'); await pg.wait_for_timeout(450)
        ok('Есть похожая запись' in N(await pg.text_content('#pvi-dup')),'«Бензин» при «Бензин Гриша» — мягкая подсказка'); n=await cnt()
        await pg.click(save); await pg.wait_for_timeout(600); ok(await cnt()==n+1,'мягкая подсказка не мешает — записалось сразу')
        # 3. другой вид
        await new('exp','17'); await pg.fill('#pvi-sum','900'); await pg.fill('#pvi-note','Кафе'); await pg.wait_for_timeout(400)
        t=N(await pg.text_content('#pvi-dup')); ok('Такая запись уже есть' in t and 'в личных' in t,'то же самое уже в «Личных»: '+t); await close()
        await new('inc','17'); await pg.fill('#pvi-sum','10'); await pg.fill('#pvi-note','Проценты'); await pg.wait_for_timeout(400); ok(await opened(),'доход — тоже предупреждает'); await close()
        await new('per','17'); await pg.fill('#pvi-sum','10'); await pg.fill('#pvi-note','Проценты'); await pg.wait_for_timeout(400); ok(not await opened(),'личное против дохода — не сравнивает'); await close()
        # 4. «Ещё строка»: с записанным и друг с другом
        await new('exp','18'); await pg.fill('#pvi-sum','300'); await pg.fill('#pvi-note','Мойка'); await pg.click('#fd-dcard [data-pvi="row"]'); await pg.wait_for_timeout(200)
        await pg.fill('#pvi-rows .pvxr:nth-child(1) .pvxn','такси'); await pg.fill('#pvi-rows .pvxr:nth-child(1) .pvxs','250'); await pg.click('#fd-dcard [data-pvi="row"]'); await pg.wait_for_timeout(200)
        await pg.fill('#pvi-rows .pvxr:nth-child(2) .pvxn','Мойка'); await pg.fill('#pvi-rows .pvxr:nth-child(2) .pvxs','300'); await pg.wait_for_timeout(300)
        L=[N(x) for x in await pg.locator('#pvi-rows .dupx').all_text_contents()]; ok(len(L)==2 and L[0].startswith('18 ') and 'Такси — 100,00 ₽' in L[0] and L[1].startswith('Повтор в этом же окне: Мойка'),f'строки: {L}')
        await pg.screenshot(path=f'{SHOT}/dup3{"-ph" if PH else ""}.png')
        n=await cnt(); await pg.click(save); await pg.wait_for_timeout(300); ok(await cnt()==n and N(await pg.text_content(save))=='Всё равно добавить (3)','строки тоже переспрашивает')
        await pg.click('#pvi-rows .pvxr:nth-child(2) .pvxdel'); await pg.wait_for_timeout(500); ok(N(await pg.text_content(save))=='Добавить (2)','убрали строку — кнопка обычная'); await close()
        # 5. правка старой записи: сумму меняем свободно, дату на занятую — спросит
        await ev("pvItemOpen(pfArr('pother').find(x=>x.id==='d-1'))"); await pg.wait_for_timeout(450); ok(not await opened(),'правка: пока дата и «на что» прежние — молчит')
        await pg.fill('#pvi-sum','210'); await pg.click(save); await pg.wait_for_timeout(600); ok(await ev("pfArr('pother').find(x=>x.id==='d-1').sum")=='210','правка суммы сохраняется сразу')
        await ev("pvItemOpen(pfArr('pother').find(x=>x.id==='d-6'))"); await pg.wait_for_timeout(450); await pg.fill('#pvi-note','Фудсити'); await pg.fill('#pvi-date',m+'-17'); await pg.dispatch_event('#pvi-date','change'); await pg.wait_for_timeout(400)
        await pg.click(save); await pg.wait_for_timeout(300); ok(N(await pg.text_content(save))=='Всё равно сохранить','правка: перенесли на день, где такое уже есть — переспросил'); await close()
        # 6. пустое «на что»: сравнивается категория
        await new('exp','17'); await pg.fill('#pvi-sum','5'); await pg.click('#pvi-cats [data-pvcat="c-zp"]'); await pg.wait_for_timeout(300); ok(not await opened(),'только категория — чужие записи не мешают')
        sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth, document.querySelector('#pvi-f').scrollWidth-document.querySelector('#pvi-f').clientWidth]"); ok(sw[0]<=sw[1] and sw[2]<=0,f'без прокрутки вбок {sw}'); await close()
        ok(not errs,f'ошибок JS нет {errs}'); await b.close()
    print('ИТОГ:', 'ошибок: 0' if not fails else 'ошибок: %d %s'%(len(fails),fails))
asyncio.run(main())

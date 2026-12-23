"""«Прибыль → Расходы и доходы» как дашборд (15.12.2026): три прибыли (сверка с docProfit), график с подсказкой, «Требует внимания»,
окно карточки и путь назад, день рядом с календарём, таблица с быстрой правкой (и отмена), бюджеты, деньги на 30 дней, ИИ-анализ (Claude — тестовый),
телефон без прокрутки вбок. Запуск: тестовый сервер на :8787 (на чистом сервере), PH=1 — телефон."""
import asyncio, os, re, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE='http://localhost:8787'; SHOT=os.environ.get('SHOTS','/tmp')
HTML=re.sub(r'\}\)\(\);\s*</script>', 'window.T={ev:s=>eval(s)};})();</script>', urllib.request.urlopen(BASE+'/page').read().decode(), count=1)
def srv(js):
    r=urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=js.encode(), method='POST')).read().decode()
    try:
        x=json.loads(r); return x if isinstance(x,str) else r
    except Exception: return r
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
N=lambda s: re.sub(r'[   ]',' ',s or '')
def money(s): return float(N(s).replace(' ','').replace('₽','').replace('−','-').replace('+','').replace(',','.'))
async def run(b, vw, tag):
    ctx=await b.new_context(viewport={'width':vw[0],'height':vw[1]}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.route('**/page', lambda r: r.fulfill(status=200, content_type='text/html; charset=utf-8', body=HTML))
    await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    ev=lambda s: pg.evaluate("s=>T.ev(s)", s)
    ym=await ev("(()=>{const D=__fd.D(), c=D.customers[0]; window.__cid=c.id; D.products.push({id:'pd-a', name:'Яблоки', code:'', unit:'кг', country:'', price:'100'}); D.prices[c.id]=D.prices[c.id]||{}; D.prices[c.id]['pd-a']='100'; return todayISO().slice(0,7);})()")
    td=await ev("todayISO()"); d1=ym+'-01'
    docs=[('pda',d1,'10'),('pdb',d1,'20'),('pdc',td,'5'),('pdd',d1,'3')]
    for i,(id_,day,q) in enumerate(docs):
        await ev(f"Object.assign(__fd.D().draft,{{id:'{id_}', customerId:window.__cid, number:'', date:'{day}', lines:[{{productId:'pd-a',qty:'{q}',price:'100',qOk:'{q}'}}]}})")
        await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1200)
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(2000)
    await ev("""(()=>{ const D=__fd.D(), J=id=>D.journal.find(x=>x.id===id); const src=(id,s)=>{ const j=J(id), dc=dcUpsert(j), L=dcLines(dc); L._src=[{n:'Саид',s:String(s)}]; dc.lines=JSON.stringify(L); dirty('doccosts', dc.id); };
      src('pda',600); src('pdb',1500); src('pdd',400); __fd.setPay(J('pda'), __fd.payOf(J('pda')).tot, todayISO(), true);
      const pm=pvShift(todayISO().slice(0,7),-1)+'-10', P=pfArr('pother');
      P.push({id:'po1', date:todayISO(), kind:PO_EXP, sum:'300', note:'Бензин', cat:'c-fuel', catName:'Бензин и машина', by:'Даниил'}, {id:'po2', date:todayISO(), kind:PO_INC, sum:'200', note:'Возврат', cat:'c-inc', by:'Даниил'},
        {id:'po3', date:todayISO(), kind:PO_PER, sum:'150', note:'Кафе', by:'Даниил'}, {id:'po4', date:pm, kind:PO_EXP, sum:'1000', note:'Бензин', cat:'c-fuel', by:'Даниил'});
      ['po1','po2','po3','po4'].forEach(i=>dirty('pother', i));
      pfArr('debts').push({id:'db1', date:todayISO(), side:DB_OUT, name:'Таня', sum:'700', paid:'0', due:pvdAdd(todayISO(),5), note:'', closed:'', pays:'[]', by:'Даниил'}); dirty('debts','db1');
      saveLocal(); const p=PV(); p.cr=null; p.m=todayISO().slice(0,7); p.fv='cal'; p.fday=''; p.fk=''; p.fcat=''; p.lt='feed'; })()""")
    await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(700)
    # --- три прибыли: сверка с docProfit напрямую ---
    exp=await ev("""(()=>{ const ids=['pda','pdb','pdc','pdd'], D=__fd.D(); let fact=0, expect=0, miss=0;
      ids.forEach(id=>{ const j=D.journal.find(x=>x.id===id), x=__fd.docProfit(j), p=x.profit-x.exp, pay=__fd.payOf(j); if(x.miss){ miss++; return; } expect+=p; fact+=p*(pay.tot>0?Math.min(1,pay.s/pay.tot):0); });
      return {fact:Math.round((fact+200-300)*100)/100, expect:Math.round((expect+200-300)*100)/100, miss, per:150}; })()""")
    k=lambda n: pg.text_content(f'#pv-kpi [data-pvdk="{n}"] .pvdkv')
    vf=money(await k('fact')); ve=money(await k('expect')); vp=money(await k('prelim')); vr=money(await k('rest'))
    ok(abs(vf-exp['fact'])<0.01, f'{tag}: фактическая {vf} = {exp["fact"]}')
    ok(abs(ve-exp['expect'])<0.01, f'{tag}: ожидаемая {ve} = {exp["expect"]}')
    ok(exp['miss']==1 and vp>ve, f'{tag}: предварительная {vp} > ожидаемой (накладная без закупки оценена)')
    ok(abs(vr-(exp['expect']-150))<0.01, f'{tag}: остаётся вам {vr} = ожидаемая − личные')
    # --- требует внимания ---
    att=N(await pg.text_content('#pv-fin .pvdatt'))
    ok('Нет закупочной цены' in att and 'Накладные в минус' in att and 'Вернуть долг: Таня' in att, f'{tag}: «Требует внимания» — закупка, минус, долг ({att[:120]})')
    # --- график ---
    ok(await pg.locator('#pv-fin .pvdsvg path.ln').count()==1, f'{tag}: линия графика есть')
    cc=await ev("(()=>{ const FR=pvFinR(), P=pvdProfit(pvFinTot(FR.d1,FR.d2)); return [PVD.S[PVD.S.length-1].cum, P.prelim]; })()"); ok(abs(cc[0]-cc[1])<0.01, f'{tag}: график к концу месяца = предварительной {cc}')
    await pg.locator('#pv-fin .pvdsvg').scroll_into_view_if_needed(); box=await pg.locator('#pv-fin .pvdsvg').bounding_box(); await pg.mouse.move(box['x']+5, box['y']+box['height']/2); await pg.wait_for_timeout(200)
    tip=N(await pg.text_content('#pv-fin .pvdtip')); ok('итого' in tip and await pg.locator('#pv-fin .pvdtip').is_visible(), f'{tag}: подсказка графика ({tip[:60]})')
    await pg.screenshot(path=f'{SHOT}/pvdash-{tag}-top.png', full_page=False)
    # --- окно карточки и путь назад ---
    await pg.click('#pv-kpi [data-pvdk="expect"]'); await pg.wait_for_timeout(500)
    ok(await pg.locator('#fd-dcard.pvd-d').count()==1 and 'Ожидаемая' in N(await pg.text_content('#fd-dcard h3')), f'{tag}: окно «Ожидаемая»')
    big=money(await pg.text_content('#fd-dcard .pvdkt b')); ok(abs(big-ve)<0.01, f'{tag}: в окне то же число {big}')
    # «По факту на сегодня» в окнах «Ожидаемая» и «Остаётся вам» (23.12.2026)
    f1=pg.locator('#fd-dcard .pvdnow'); v1=money(await f1.locator('em').text_content()); ok(abs(v1-exp['fact'])<0.01, f'{tag}: в «Ожидаемой» — по факту на сегодня {v1}'); await pg.screenshot(path=f'{SHOT}/pvdash-{tag}-now.png')
    await f1.click(); await pg.wait_for_timeout(500); ok('Фактическая' in await pg.text_content('#fd-dcard h3') and abs(money(await pg.text_content('#fd-dcard .pvdkt b'))-exp['fact'])<0.01, f'{tag}: нажатие — из чего сложилось'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600); ok('Ожидаемая' in await pg.text_content('#fd-dcard h3'), f'{tag}: назад — в «Ожидаемую»')
    await ev("pvdKpiCard('rest')"); await pg.wait_for_timeout(500); f1=pg.locator('#fd-dcard .pvdnow'); v2=money(await f1.locator('em').text_content()); ok(abs(v2-(exp['fact']-150))<0.01, f'{tag}: в «Остаётся вам» — по факту {v2}'); await pg.screenshot(path=f'{SHOT}/pvdash-{tag}-now2.png')
    await f1.click(); await pg.wait_for_timeout(500); rr=[money(x) for x in await pg.locator('#fd-dcard .pvdr em').all_text_contents()]; ok(len(rr)==4 and abs(sum(rr)-v2)<0.01 and abs(money(await pg.text_content('#fd-dcard .pvdkt b'))-v2)<0.01, f'{tag}: строки складываются в ту же сумму {rr}')
    sw=await pg.evaluate("(()=>{const d=document.querySelector('#fd-dcard'), R=d.getBoundingClientRect(); return [...d.querySelectorAll('.pvdr,.pvdr *')].filter(e=>e.getBoundingClientRect().right>R.right).length})()"); ok(sw==0, f'{tag}: строки не вылезают за окно')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    if await pg.locator('#fd-dcard').count()==0: await pg.click('#pv-kpi [data-pvdk="expect"]'); await pg.wait_for_timeout(500)
    await pg.click('#fd-dcard [data-pvddoc="pdb"]'); await pg.wait_for_timeout(600)
    ok(await pg.locator('#fd-dcard.pvd-d').count()==0, f'{tag}: строка накладной открывает окно накладной')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
    ok(await pg.locator('#fd-dcard.pvd-d').count()==1, f'{tag}: Esc возвращает в окно карточки')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
    # --- календарь + день сбоку ---
    await pg.click('#pv-fin [data-pvv="cal"]'); await pg.wait_for_timeout(500)
    await pg.click(f'#pv-fin .pvcd[data-pvday="{d1}"]'); await pg.wait_for_timeout(400)
    pan=pg.locator('#pv-fin .pvdp'); ok(await pan.locator('[data-pvddoc]').count()==3, f'{tag}: в боковой панели 3 накладные дня {d1}')
    await pg.screenshot(path=f'{SHOT}/pvdash-{tag}-cal.png', full_page=False)
    await pan.locator('[data-pvdadd="exp"]').click(); await pg.wait_for_timeout(500)
    dv=await pg.input_value('#pvi-date'); ok(dv==d1, f'{tag}: «− Расход» в панели — на выбранный день ({dv})')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    await pg.evaluate("(()=>{const c=document.querySelector('#pv-fin [data-pvall]'); if(c) c.click();})()"); await pg.wait_for_timeout(400)
    # --- таблица и быстрая правка ---
    await pg.evaluate("document.querySelectorAll('#pv-fin .pvfold:not(.open) [data-pvfold]').forEach(b=>b.click())"); await pg.wait_for_timeout(300)
    await pg.click('#pv-fin [data-pvdlt="tbl"]'); await pg.wait_for_timeout(400)
    ok(await pg.locator('#pv-fin table.pvdt tbody tr').count()==7, f'{tag}: в таблице 3 записи + 4 накладные')
    await pg.click('#pv-fin [data-pvdts="s"]'); await pg.wait_for_timeout(300)
    await pg.locator('#pv-fin tr[data-pvdrow="po1"] [data-pvdte="sum"]').click(); await pg.wait_for_timeout(200)
    await pg.fill('#pv-fin [data-pvdti]', '350'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    s1=await ev("pfArr('pother').find(x=>x.id==='po1').sum"); ok(s1=='350', f'{tag}: сумма поправлена прямо в таблице ({s1})')
    ok('350' in N(await pg.text_content('#pv-fin tr[data-pvdrow="po1"]')), f'{tag}: строка показывает новую сумму')
    await pg.locator('#pv-fin tr[data-pvdrow="po1"] [data-pvdte="note"]').click(); await pg.wait_for_timeout(200)
    await pg.fill('#pv-fin [data-pvdti]', 'Что-то другое'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
    n1=await ev("pfArr('pother').find(x=>x.id==='po1').note"); ok(n1=='Бензин', f'{tag}: Esc — правка отменена ({n1})')
    await pg.locator('#pv-fin tr[data-pvdrow="po1"] [data-pvdte="cat"]').click(); await pg.wait_for_timeout(200)
    await pg.select_option('#pv-fin select[data-pvdti]', 'c-dlv'); await pg.wait_for_timeout(400)
    c1=await ev("pfArr('pother').find(x=>x.id==='po1').cat"); ok(c1=='c-dlv', f'{tag}: категория сменена в таблице ({c1})')
    await pg.evaluate("[...document.querySelectorAll('#fd-toasts .fd-toast .ta')].reverse().find(b=>/Отменить/.test(b.textContent))?.click()"); await pg.wait_for_timeout(400)
    c2=await ev("pfArr('pother').find(x=>x.id==='po1').cat"); ok(c2=='c-fuel', f'{tag}: «Отменить» вернул категорию ({c2})')
    await pg.screenshot(path=f'{SHOT}/pvdash-{tag}-tbl.png', full_page=False)
    await pg.click('#pv-fin [data-pvdlt="feed"]'); await pg.wait_for_timeout(300)
    # --- бюджеты ---
    await pg.click('#pv-fin [data-pvdc="bud"]'); await pg.wait_for_timeout(400)
    await pg.fill('#fd-dcard [data-pvdbud="c-fuel"]', '200'); await pg.click('#fd-dcard [data-pvdbs="save"]'); await pg.wait_for_timeout(500)
    r=pg.locator('#pv-fin .pvdbr[data-pvf="exp:c-fuel"]'); ok('over' in (await r.get_attribute('class')) and 'перерасход' in N(await r.text_content()), f'{tag}: бюджет «Бензин» превышен')
    # --- деньги на 30 дней ---
    await pg.click('#pv-fin [data-pvdc="bal"]'); await pg.wait_for_timeout(400); await pg.fill('#pvd-bal','100'); await pg.click('#fd-dcard [data-pvdb="save"]'); await pg.wait_for_timeout(500)
    cash=N(await pg.text_content('#pv-fin .pvdcash')); ok('остаток на счетах 100,00' in cash, f'{tag}: остаток на счетах учтён ({cash[:80]})')
    cf=await ev("(()=>{ const C=pvdCash(); return {db:C.F.filter(x=>x.t==='db').map(x=>x.v), inn:C.F.filter(x=>x.t==='in').length}; })()")
    ok(cf['db']==[-700], f'{tag}: долг Тане — расход в прогнозе ({cf})')
    await pg.click('#pv-fin [data-pvdw="0"]'); await pg.wait_for_timeout(400); ok(await pg.locator('#fd-dcard.pvd-d .pvddr').count()>=2, f'{tag}: неделя открывает список движений'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    # --- ИИ-анализ ---
    reqs=[]; pg.on('request', lambda r: reqs.append(r.post_data or '') if r.method=='POST' else None)
    await pg.click('#pv-fin [data-pvdai]'); await pg.wait_for_timeout(3500)
    t=N(await pg.text_content('#fd-dcard #pvd-ai')); ok('Анализ от' in t, f'{tag}: ИИ-анализ показан ({t[:60]})')
    q=[json.loads(x) for x in reqs if '"aiChat"' in x]; q=q[-1] if q else {}
    ok('финансовый аналитик' in q.get('system','') and 'фактическая_прибыль' in q.get('msgs','') and 'Яблоки' in q.get('msgs','') and not q.get('tools'), f'{tag}: в Claude ушли данные периода, без инструментов (ничего менять не может)')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
    pmask=await ev("JSON.stringify(pfArr('pother').map(x=>[x.id,x.sum,x.note,x.cat||'']))")
    ok(pmask==json.dumps([["po1","350","Бензин","c-fuel"],["po2","200","Возврат","c-inc"],["po3","150","Кафе",""],["po4","1000","Бензин","c-fuel"]], ensure_ascii=False, separators=(',',':')), f'{tag}: записи не изменились ничем, кроме правки ({pmask})')
    await pg.evaluate("scrollTo(0,0)"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=f'{SHOT}/pvdash-{tag}-full.png', full_page=True)
    sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'{tag}: без прокрутки вбок {sw}')
    ok(not errs, f'{tag}: ошибок JS нет {errs}')
    await ctx.close()
async def main():
    srv("PropertiesService.getScriptProperties().setProperty('CLAUDE_KEY','sk-ant-test-key-000000000000'); 'ok'")
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH") or None)
        await run(b,(390,844),'ph') if os.environ.get('PH') else await run(b,(1360,900),'pc')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

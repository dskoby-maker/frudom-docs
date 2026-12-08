"""Ночной смотритель (08.12.2026): карточка в «Данные», «Проверить сейчас», пропавшая/переписанная накладная в отчёте,
сбои устройства уходят в таблицу, утреннее уведомление, расписание ставится само. На чистом сервере. PH=1 — телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
PH=os.environ.get('PH')=='1'; fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(code): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=code.encode(), method='POST')).read())
async def login(b, who, pw):
    ctx=await b.new_context(viewport={'width':390,'height':844} if PH else {'width':1300,'height':900}, is_mobile=PH, has_touch=PH)
    pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return pg, errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
    ev("PropertiesService.getScriptProperties().setProperty('CLAUDE_KEY','sk-ant-test-key-000000000000'); 1")
    pg,errs=await login(b,'Даниил','1111')
    for i in range(2):
        await pg.evaluate(f"""()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'wd{i}', customerId:D.customers[0].id, supplierId:D.suppliers[0].id, date:'2026-12-0{i+1}', number:'', lines:[{{productId:D.products[0].id,qty:'5',price:'50',pOk:'50',qOk:'5'}}]}}); }}""")
        await pg.evaluate("(()=>{document.querySelector('nav.tabs button[data-tab=journal]').click(); document.querySelector('nav.tabs button[data-tab=doc]').click()})()")
        await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1500)
    await pg.wait_for_timeout(1500)
    ok('watchTick' in ev("JSON.stringify(typeof __trig!=='undefined'?__trig:[])"), 'расписание смотрителя поставилось само при входе Даниила')
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=data]').click()"); await pg.wait_for_timeout(1500)
    ok(await pg.is_visible('#wt-card'), 'карточка «Ночной смотритель» видна')
    ok('Ещё не проверял' in await pg.inner_text('#wt-box'), 'до первой проверки — «Ещё не проверял»')
    await pg.click('#wt-box [data-wt="run"]'); await pg.wait_for_function("!document.querySelector('#wt-box [data-wt=run][disabled]') && document.querySelector('#wt-box .sv-sum')", timeout=20000)
    t=await pg.inner_text('#wt-box'); ok('накладных 2' in t, f'первая проверка показана: накладных 2 ({t[:120]!r})')
    ok(await pg.locator('#wt-box .wtai').count()==1, 'есть отчёт от Claude')
    # пропала одна накладная, у другой переписали номер
    ev("(()=>{const j=read_('journal'); const a=j.find(r=>r.id==='wd0'); write_('journal', j.filter(r=>r.id!=='wd0').map(r=>{ if(r.id==='wd1') r.number='77'; return r; })); return 1})()")
    await pg.click('#wt-box [data-wt="run"]'); await pg.wait_for_timeout(500); await pg.wait_for_function("!document.querySelector('#wt-box [data-wt=run][disabled]')", timeout=20000); await pg.wait_for_timeout(500)
    t=await pg.inner_text('#wt-box')
    ok('пропала из таблицы' in t, 'пропавшая накладная — в отчёте')
    ok('→ 77' in t, 'переписанный номер — в отчёте')
    ok('Нашёл проблемы' in t, 'итог красный «Нашёл проблемы»')
    ok(await pg.locator('#wt-box .wthc').count()==2, 'история: 2 проверки')
    await pg.click('#wt-box .wthc >> nth=1'); await pg.wait_for_timeout(200)
    ok('пропала' not in await pg.inner_text('#wt-box'), 'нажатие на прошлую проверку показывает её')
    ok('Смотритель' in ev("readEvents_(3).map(e=>e.user).join(',')"), 'запись в «Событиях» от «Смотритель»')
    # сбой устройства уходит в таблицу
    await pg.evaluate("__wt.note('save','тестовый сбой сохранения')"); await pg.evaluate("__wt.note('save','тестовый сбой сохранения')")
    await pg.evaluate("__wt.send()"); await pg.wait_for_timeout(1200)
    dv=ev("JSON.stringify(watchGet_().dev)"); ok('тестовый сбой сохранения' in dv and 'Даниил' in dv and '"n":2' in dv, f'сбой устройства записан (2 раза одной строкой): {dv[:160]}')
    ok(await pg.evaluate("__wt.q().length")==0, 'очередь на устройстве опустела после отправки')
    # утреннее уведомление после новой загрузки
    await pg.evaluate("localStorage.removeItem('frudom-wtseen')"); await pg.reload(); await pg.wait_for_timeout(8000)
    ok('Ночной смотритель' in await pg.evaluate("(document.getElementById('fd-toasts')||{}).textContent||''"), 'утром — уведомление «Ночной смотритель» с «Открыть»')
    sw=await pg.evaluate("document.documentElement.scrollWidth"); vw=await pg.evaluate("innerWidth"); ok(sw<=vw, f'без прокрутки вбок ({sw}/{vw})')
    ok(not errs, f'ошибок нет {errs[:2]}')
    # Гриша: карточки нет, сбой отправляется
    pg2,errs2=await login(b,'Гриша','3333')
    await pg2.evaluate("__wt.note('pend','правки не уходят (тест)')"); await pg2.evaluate("__wt.send()"); await pg2.wait_for_timeout(1200)
    ok('Гриша' in ev("JSON.stringify(watchGet_().dev)"), 'сбой с устройства Гриши тоже доходит')
    r=ev("JSON.stringify(watch_({op:'get'},{name:'Гриша',role:'staff',admin:false}))"); ok('forbidden' in r, 'отчёты Грише не отдаются')
    await b.close()
  print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

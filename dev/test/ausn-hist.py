"""Лимит АУСН: выписка Т-Бизнеса с 1 января (bank op «hist», Code.gs ≥ 73) и «убрать ИП из блока». PH=1 — телефон, на чистом сервере."""
import asyncio, os, re, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(code): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=code.encode(), method='POST')).read())
def dump(t): return json.load(urllib.request.urlopen('http://localhost:8787/dump')).get(t) or []
SHOT=os.environ.get('SHOTS','/tmp'); PH=os.environ.get('PH')=='1'
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
num=lambda s: float(re.sub(r'[^\d,]','',s).replace(',','.') or 0)
TOK='tok-test-ausn-hist-0000000000000001'
def op(i,d,s,inn='7714061756',p='Оплата',t='Credit'): return {'operationId':i,'operationDate':d+'T09:00:00Z','typeOfOperation':t,'accountAmount':s,'payPurpose':p,'counterParty':{'inn':inn,'name':'Плательщик '+i}}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
    ctx=await b.new_context(viewport={'width':390 if PH else 1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    sid=await pg.evaluate("__fd.D().suppliers[0].id")
    # банк подключён с ноября: на листе только ноябрьский приход
    ev("__tb="+json.dumps({'tokens':{TOK:{'accounts':['40802810000000000009'],'ops':[op('n1','2026-11-20',1000)]}}}))
    ev("PropertiesService.getScriptProperties().setProperty('TB_KEYS', JSON.stringify({"+json.dumps(sid)+":{k:"+json.dumps(TOK)+",acc:['40802810000000000009'],last:'',err:''}}))")
    ev("bankSync_(null)")
    # в банке есть и старые операции
    ev("__tb.tokens["+json.dumps(TOK)+"].ops=__tb.tokens["+json.dumps(TOK)+"].ops.concat("+json.dumps([op('h1','2026-02-03',200000,p='Оплата по счёту'), op('h2','2026-05-10',50000,inn='7704217370',p='Озон выплата'), op('h4','2026-04-01',30000,inn='1',p='Перевод собственных средств'), op('h5','2026-03-01',999,t='Debit'), op('h6','2025-12-20',4444)])+")")
    await pg.evaluate(TAB+"('suppliers')"); await pg.wait_for_timeout(1500)
    card=pg.locator('#ausn-card'); await card.locator('[data-auy="2026"]').click(); await pg.wait_for_timeout(4000)
    c=card.locator(f'article.au-c[data-ausid="{sid}"]')
    dd=await c.locator('.au-dl dd').all_text_contents(); src=await c.locator('.au-dl small').first.text_content()
    ok('с 1 января' in src, f'считается по выписке с 1 января: {src}')
    ok(abs(num(dd[0])-251000)<1, f'пришло 1 000 + 200 000 + 50 000 (без своих переводов, расходов и 2025): {dd[0]}')
    st={r[8]:r[11] for r in dump('Поступления (банк)')[1:]}
    ok(st.get('tb-h1')=='hist' and st.get('tb-h2')=='hist', f'старые приходы на листе со статусом hist: {st}')
    ok('tb-h6' not in st and 'tb-h5' not in st, 'приход 2025 и расход не записаны')
    ok(st.get('tb-n1')!='hist', 'ноябрьский — как раньше')
    # Байдаров скрыт, × и возврат
    names=await card.locator('article.au-c .au-h b').all_text_contents()
    ok(not any('Байдаров' in n for n in names), f'Байдарова нет: {names}')
    ok(await card.locator('[data-auon]').count()==1, 'внизу «Скрыты: Байдаров»')
    await c.locator('[data-auoff]').click(); await pg.wait_for_timeout(300)
    ok(await card.locator(f'article.au-c[data-ausid="{sid}"]').count()==0, 'карточку можно убрать ×')
    await card.locator(f'[data-auon="{sid}"]').click(); await pg.wait_for_timeout(300)
    ok(await card.locator(f'article.au-c[data-ausid="{sid}"]').count()==1, 'и вернуть')
    await pg.screenshot(path=f'{SHOT}/ausn-hist{"-ph" if PH else ""}.png', full_page=False)
    # в «Поступлениях» старых нет
    await pg.evaluate(TAB+"('profit')"); await pg.wait_for_timeout(1500)
    n=await pg.evaluate("__fd.D().bank.ops.filter(o=>o.status==='hist').length")
    ok(n==0, 'в «Поступлениях» старых приходов нет')
    if PH: w=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(w[0]<=w[1], f'на телефоне не шире экрана {w}')
    ok(not errs, f'ошибок на странице нет {errs[:2]}')
    await b.close()
  print('ошибок:', len(fails))
asyncio.run(main())

"""Налоги АУСН за месяц в «Прибыль → Долги»: сайт сам заводит «Я должен» налоговой за прошлый месяц (оценка 8% от поступлений по выписке
Т-Бизнеса), срок — 25-е; «Сумма от налоговой» фиксирует сумму, пересчёт её не трогает; «Оплатил налог» закрывает; налоги видны в «Деньгах».
Запуск на чистом тестовом сервере (часы — настоящие, ожидается декабрь 2026). PH=1 — только телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
N=lambda t:(t or '').replace('\xa0',' ').replace('\u202f',' ')
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(code): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=code.encode(), method='POST')).read())
def debts():
    d=json.load(urllib.request.urlopen('http://localhost:8787/dump')).get('Долги') or [[]]; h=d[0]; return [dict(zip(h,r)) for r in d[1:] if any(str(x) for x in r)]
SHOT=os.environ.get('SHOTS','/tmp'); TOK='tok-test-tax-0000000000000000000001'; ACC='40802810000000000099'
async def login(b, W):
    ctx=await b.new_context(viewport={'width':W,'height':900}, has_touch=W<500, is_mobile=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return ctx, pg, errs
async def pv(pg, v):
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500)
    await pg.click(f'#pv-seg [data-pv="{v}"]'); await pg.wait_for_timeout(1500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        if not os.environ.get('PH'):
            ctx,pg,errs=await login(b,1300)
            await pg.evaluate("__fd.flush && __fd.flush()"); await pg.wait_for_timeout(2000)
            sid=await pg.evaluate("(__fd.D().suppliers.find(s=>!/Байдаров/.test(s.name||'') && (!s.vat||s.vat==='none'))||{}).id")
            ok(bool(sid), f'есть ИП без НДС ({sid})')
            ops=[{'operationId':'t1','operationDate':'2026-11-03T09:00:00Z','typeOfOperation':'Credit','accountAmount':100000,'payPurpose':'Оплата по счёту','counterParty':{'inn':'7714061756','name':'Заказчик'}},
                 {'operationId':'t2','operationDate':'2026-11-20T09:00:00Z','typeOfOperation':'Credit','accountAmount':50000,'payPurpose':'Оплата за продукты','counterParty':{'inn':'7729082090','name':'МГУ'}},
                 {'operationId':'t3','operationDate':'2026-11-21T09:00:00Z','typeOfOperation':'Credit','accountAmount':70000,'payPurpose':'Перевод собственных средств','counterParty':{'inn':'1','name':'Я'}},
                 {'operationId':'t4','operationDate':'2026-12-05T09:00:00Z','typeOfOperation':'Credit','accountAmount':90000,'payPurpose':'Оплата декабрь','counterParty':{'inn':'7729082090','name':'МГУ'}}]
            ev("__tb="+json.dumps({'tokens':{TOK:{'accounts':[ACC],'ops':ops}}}))
            ev("PropertiesService.getScriptProperties().setProperty('TB_KEYS', JSON.stringify("+json.dumps({sid:{'k':TOK,'acc':[ACC],'last':'','err':''}})+"))")
            await pg.reload(); await pg.wait_for_timeout(2500); await pv(pg,'bank')
            for _ in range(30):
                if await pg.evaluate("((__fd.D().bank||{}).ops||[]).length"): break
                await pg.wait_for_timeout(1000)
            n=await pg.evaluate("__tax.sync()")
            ok(n>=1, f'налог заведён сам ({n})')
            x=await pg.evaluate(f"JSON.stringify(__fd.D().debts.find(d=>d.id==='tax-{sid}-2026-11')||null)"); x=json.loads(x)
            ok(x and x['sum']=='12000' and x['side']=='Я должен', f'ноябрь: 8% от 150 000 = 12 000, «Я должен» ({x and x["sum"]})')
            ok(x and x['due']=='2026-12-25', f'заплатить до 25.12.2026 ({x and x["due"]})')
            ok(x and 'оценка' in x['note'], 'помечен как оценка')
            ok(await pg.evaluate(f"!__fd.D().debts.some(d=>d.id==='tax-{sid}-2026-12')"), 'за текущий месяц (декабрь) налога ещё нет')
            ok(await pg.evaluate("__fd.D().debts.filter(d=>/^tax-/.test(d.id)).every(d=>!/Байдаров/.test(d.name))"), 'Байдаров не считается')
            # Долги
            await pv(pg,'debt')
            ok(await pg.locator('.dbcats [data-dbc="tax"]').count()==1, 'в «Долгах» есть вид «Налоги»')
            await pg.click('.dbcats [data-dbc="tax"]'); await pg.wait_for_timeout(400)
            c=pg.locator(f'.dbc[data-id="tax-{sid}-2026-11"]'); ok(await c.count()==1, 'карточка налога в списке')
            ok(await pg.locator('#db-list .dbc').count()==await pg.locator('#db-list .dbc[data-id^="tax-"]').count(), 'фильтр «Налоги» — только налоги')
            await c.locator('.pdh').click(); await pg.wait_for_timeout(600)
            t=N(await c.text_content()); ok('примерная' in t and 'На подпись' in t, 'объяснение: сумма примерная, где взять точную')
            await pg.fill('#tax-sum','13 500'); await pg.click('[data-taxset]'); await pg.wait_for_timeout(600)
            x=json.loads(await pg.evaluate(f"JSON.stringify(__fd.D().debts.find(d=>d.id==='tax-{sid}-2026-11'))"))
            ok(x['sum']=='13500' and 'сумма от налоговой' in x['note'], f'«Сумма от налоговой» сохранена ({x["sum"]})')
            await pg.evaluate("__tax.sync()"); x=json.loads(await pg.evaluate(f"JSON.stringify(__fd.D().debts.find(d=>d.id==='tax-{sid}-2026-11'))"))
            ok(x['sum']=='13500', 'пересчёт сумму от налоговой не трогает')
            # Деньги
            await pv(pg,'money'); t=N(await pg.locator('[data-mnt="out"]').text_content()); ok('налоги' in t and '13' in t, f'«Деньги» → «Вы должны»: налоги ({t[:80]})')
            await pg.click('[data-mnt="out"]'); await pg.wait_for_selector('#fd-dcard[open]'); await pg.wait_for_timeout(300)
            ok('Налог АУСН' in N(await pg.text_content('#fd-dcard')), 'в расшифровке «Вы должны» — налог')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            # Оплатил
            await pv(pg,'debt'); c=pg.locator(f'.dbc[data-id="tax-{sid}-2026-11"]')
            if not await c.locator('[data-taxpaid]').count(): await c.locator('.pdh').click(); await pg.wait_for_timeout(500)
            await c.locator('[data-taxpaid]').click(); await pg.wait_for_timeout(200); await c.locator('[data-taxpaid]').click(); await pg.wait_for_timeout(700)
            x=json.loads(await pg.evaluate(f"JSON.stringify(__fd.D().debts.find(d=>d.id==='tax-{sid}-2026-11'))"))
            ok(x['closed']=='1' and x['paid']=='13500', f'«Оплатил налог» закрыл долг ({x["paid"]})')
            await pg.evaluate("__fd.flush && __fd.flush()"); await pg.wait_for_timeout(2500)
            R=[r for r in debts() if str(r.get('ID (не менять)','')).startswith('tax-')]
            ok(len(R)>=1 and any(str(r.get('Сумма'))=='13500' and str(r.get('Закрыт'))=='1' for r in R), f'в таблице «Долги» — запись налога ({len(R)})')
            await pg.screenshot(path=f'{SHOT}/tax-pc.png', full_page=True)
            ok(not errs, f'ПК без ошибок {errs[:2]}')
            await ctx.close()
        ctx,pg,errs=await login(b,390); await pv(pg,'debt')
        await pg.evaluate("__tax.sync()"); await pg.wait_for_timeout(300)
        c=pg.locator('.dbc[data-id^="tax-"]').first
        if await c.count(): await c.locator('.pdh').click(); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("document.documentElement.scrollWidth")==390, 'телефон: без прокрутки вбок')
        await pg.screenshot(path=f'{SHOT}/tax-ph.png', full_page=True)
        ok(not errs, f'телефон без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'{len(fails)} ошибок'); return fails
if __name__=='__main__': raise SystemExit(1 if asyncio.run(main()) else 0)

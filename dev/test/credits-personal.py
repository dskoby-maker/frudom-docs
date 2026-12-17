"""«Кредиты» → подраздел «Личные кредиты» (17.12.2026): переключатель «Все / Бизнес / Личные кредиты»,
кредит в евро (суммы в €, в «Расходы и доходы» не пишется, в рублёвый прогноз денег не идёт),
документы-ссылки и «Полезная информация» в карточке кредита. Запуск на чистом тестовом сервере. PH=1 — только телефон."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
fails=[]
N=lambda t:(t or '').replace('\xa0',' ').replace('\u202f',' ')
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def rows(t):
    d=json.load(urllib.request.urlopen('http://localhost:8787/dump')).get(t) or [[]]; h=d[0]; return [dict(zip(h,r)) for r in d[1:] if any(str(x) for x in r)]
D5=(datetime.date.today()+datetime.timedelta(days=5)).isoformat()
END=(datetime.date.today()+datetime.timedelta(days=5+30*54)).isoformat()
async def login(b, W):
    ctx=await b.new_context(viewport={'width':W,'height':880}, has_touch=W<500, is_mobile=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return ctx, pg, errs
async def goCr(pg):
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500)
    await pg.click('#pv-seg [data-pv="debt"]'); await pg.wait_for_timeout(400)
    await pg.click('#mb-sw [data-dbv="credit"]'); await pg.wait_for_timeout(500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in ((390,) if os.environ.get('PH') else (1300,390)):
            ctx,pg,errs=await login(b,W); await goCr(pg)
            B=f'Бизнес-кредит {W}'
            await pg.click('[data-cra="new:loan"]'); await pg.wait_for_selector('#cr-dlg[open]')
            await pg.fill('#cre-title', B); await pg.fill('#cre-bal0','100000'); await pg.fill('#cre-rate','12'); await pg.fill('#cre-pmt','10000'); await pg.fill('#cre-first', D5)
            await pg.evaluate("document.querySelector('#cr-dlg [data-crd=save]').click()"); await pg.wait_for_timeout(700)
            ok(await pg.locator('.crowf').count()==1, f'{W}: переключатель «Все / Бизнес / Личные кредиты» есть')
            await pg.click('.crowf [data-crf="me"]'); await pg.wait_for_timeout(500)
            ok(N(await pg.locator('.cr h2').text_content())=='Личные кредиты', f'{W}: заголовок «Личные кредиты»')
            ok(await pg.locator('.crc', has_text=B).count()==0, f'{W}: кредит бизнеса в «Личных» не виден')
            if not await pg.locator('.crc').count(): ok('Личных кредитов пока нет' in N(await pg.locator('.cr').text_content()), f'{W}: пустой подраздел с подсказкой')
            T=f'Машина {W}'
            await pg.click('[data-cra="new:loan"]'); await pg.wait_for_selector('#cr-dlg[open]'); await pg.wait_for_timeout(200)
            ok(await pg.locator('#cr-dlg .crown2 [data-cro="me"].on').count()==1, f'{W}: новый кредит в «Личных» — сразу «Личный»')
            await pg.select_option('#cre-cur','EUR'); await pg.wait_for_timeout(250)
            lbl=N(await pg.locator('#cr-dlg').text_content())
            ok('Осталось долга сейчас, €' in lbl and 'не в рублях' in lbl, f'{W}: валюта евро — подписи в €, пояснение про «Расходы и доходы»')
            await pg.fill('#cre-title', T); await pg.fill('#cre-bank','Santander Consumer'); await pg.fill('#cre-bal0','12880,82'); await pg.fill('#cre-sum','15917,83')
            await pg.fill('#cre-rate','8,99'); await pg.fill('#cre-pmt','286,85'); await pg.fill('#cre-first', D5); await pg.fill('#cre-end', END)
            await pg.click('[data-crd="docadd"]'); await pg.wait_for_timeout(150)
            await pg.fill('[data-crdn="0"]','Договор кредита'); await pg.fill('[data-crdu="0"]','drive.google.com/file/d/test')
            await pg.fill('#cre-info','Как закрыть досрочно:\n• Позвонить в банк\n• Попросить сумму на дату\n\nТелефон банка: 900 108 898')
            await pg.evaluate("document.querySelector('#cr-dlg [data-crd=save]').click()"); await pg.wait_for_timeout(800)
            card=pg.locator('.crc', has_text=T); ok(await card.count()==1, f'{W}: личный кредит появился в «Личных»')
            t=N(await card.text_content()); ok('12 880,82 €' in t and '₽' not in t, f'{W}: в карточке суммы в евро, без ₽')
            ok(await card.locator('.crdocs a[href="https://drive.google.com/file/d/test"]').count()==1, f'{W}: документ — ссылка (https:// подставлен сам)')
            await card.locator('.crinf>summary').click(); await pg.wait_for_timeout(250)
            ok(await card.locator('.crinf[open] .crib b', has_text='Как закрыть досрочно').count()==1 and await card.locator('.crinf li').count()==2, f'{W}: «Полезная информация» — заголовок и список')
            kp=N(await pg.locator('.crkpi').text_content()); ok('€' in kp and '₽' not in kp and '286,85 €' in N(await pg.locator('.crkpi>div').nth(2).text_content()), f'{W}: плитки «Личных» в евро ({" ".join(kp.split())[:120]})')
            await card.locator('[data-cra="op:pay"]').click(); await pg.wait_for_selector('#cr-dlg[open] #cro-pct')
            ok(await pg.locator('#cro-rec').count()==0 and 'Сумма, €' in N(await pg.locator('#cr-dlg').text_content()), f'{W}: окно платежа в €, галочки «Расходы и доходы» нет')
            await pg.evaluate("document.querySelector('#cr-dlg [data-crd=save]').click()"); await pg.wait_for_timeout(700)
            po=await pg.evaluate(f"__fd.D().pother.filter(x=>/{T}/.test(x.note)).length"); ok(po==0, f'{W}: платёж в евро не попал в «Расходы и доходы»')
            await pg.click('.crowf [data-crf="all"]'); await pg.wait_for_timeout(400)
            kp=N(await pg.locator('.crkpi').text_content()); ok('₽' in kp and '€' not in kp.split('Платежи')[0], f'{W}: «Все» — всё в рублях по курсу 100 ({" ".join(kp.split())[:90]})')
            ok(not errs, f'{W}: без ошибок на странице {errs[:2]}')
            await ctx.close()
        await asyncio.sleep(1.5)
        R=[r for r in rows('Кредиты') if str(r.get('Кредит','')).startswith('Машина')]
        d=json.loads(R[0]['Настройки и операции (не редактировать)']) if R else {}
        ok(R and R[0].get('Чей')=='Личный' and d.get('cur')=='EUR' and d.get('docs') and d.get('info'), f'в таблице: «Личный», cur EUR, docs и info в data')
        await b.close()
    print('\nИТОГ:', 'все проверки прошли' if not fails else f'ошибок {len(fails)}: {fails}')
asyncio.run(main())

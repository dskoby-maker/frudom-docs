"""«Прибыль» → «Деньги»: остатки Т-Бизнеса подтягиваются сами (bank op:'bal', Code.gs ≥ 87), ручные счета (Озон Банк, личные) —
заготовки и ввод остатка, итоги «на счетах / вам должны / вы должны / свободные деньги», скрыть и удалить счёт, прогноз «Деньги на 30 дней»
берёт остаток отсюда, телефон без прокрутки вбок. Тестовый банк — ctx.__tb в test/server.js. Запуск на чистом тестовом сервере. PH=1 — только телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
N=lambda t:(t or '').replace('\xa0',' ').replace('\u202f',' ')
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(code): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=code.encode(), method='POST')).read())
RU={'id':'ID (не менять)','bal':'Остаток','kind':'Откуда остаток','title':'Счёт','data':'История остатков (не редактировать)'}
def rows(t='Деньги на счетах'):
    d=json.load(urllib.request.urlopen('http://localhost:8787/dump')).get(t) or [[]]; h=d[0]; L=[dict(zip(h,r)) for r in d[1:] if any(str(x) for x in r)]
    return [{k:x.get(v,'') for k,v in RU.items()} for x in L]
SHOT=os.environ.get('SHOTS','/tmp')
TOK='tok-test-money-skobelkin-0000000001'; ACC='40802810000000000077'
async def login(b, W):
    ctx=await b.new_context(viewport={'width':W,'height':900}, has_touch=W<500, is_mobile=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return ctx, pg, errs
async def goMoney(pg):
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500)
    await pg.click('#pv-seg [data-pv="money"]'); await pg.wait_for_timeout(1800)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        if not os.environ.get('PH'):
            ctx,pg,errs=await login(b,1300)
            await pg.evaluate("__fd.flush && __fd.flush()"); await pg.wait_for_timeout(2000)
            sid=await pg.evaluate("__fd.D().suppliers[0].id")
            ev("__tb="+json.dumps({'tokens':{TOK:{'accounts':[ACC],'bal':{ACC:123456.78},'ops':[]}}}))
            ev("PropertiesService.getScriptProperties().setProperty('TB_KEYS', JSON.stringify("+json.dumps({sid:{'k':TOK,'acc':[ACC],'last':'','err':''}})+"))")
            await goMoney(pg)
            ok(N(await pg.locator('#pv-money h2').text_content())=='Деньги', 'раздел «Деньги» открыт')
            ok(await pg.evaluate("[...document.querySelectorAll('#tab-profit>.card')].filter(c=>c.offsetParent&&!c.classList.contains('pfv-money')).length")==0, 'в «Деньгах» не видно карточек «Обзора»')
            r=pg.locator('.mnr[data-mnid="tb-'+ACC+'"]'); ok(await r.count()==1, 'счёт Т-Бизнеса подтянулся сам при открытии')
            t=N(await r.text_content()); ok('123 456,78' in t and 'из банка в' in t, f'остаток из банка и время ({t[:120]})')
            m=[x for x in rows() if x['id']=='tb-'+ACC]; ok(m and m[0]['bal']=='123456.78' and m[0]['kind']=='api', 'в таблице — строка счёта с остатком')
            # заготовки ручных счетов
            ok(await pg.locator('[data-mnpre]').count()>=4, 'предложены заготовки: Т-Банк личный, Озон Банк ×3')
            await pg.click('[data-mnpre="*"]'); await pg.wait_for_timeout(700)
            ok(await pg.locator('.mnr').count()==5, 'добавлены 4 ручных счёта')
            ok(await pg.locator('[data-mnpre]').count()==0, 'заготовки пропали после добавления')
            ok(await pg.evaluate("document.activeElement && document.activeElement.id")=='mn-bal', 'курсор сразу в поле остатка первого счёта')
            await pg.fill('#mn-bal','50000'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
            T=N(await pg.locator('[data-mnt="acc"]').text_content()); ok('173 456,78' in T, f'«На счетах сейчас» = 123 456,78 + 50 000 ({T})')
            ok(await pg.locator('.mnstale').count()==1 and 'Озон' in N(await pg.locator('.mnstale').text_content()), 'предупреждение: у Озон-счетов остаток не вписан')
            # открыть Озон ИП и вписать
            oz=pg.locator('.mnr', has_text='Озон Банк · ИП Скобёлкин'); await oz.locator('.mnh').click(); await pg.wait_for_timeout(300)
            await pg.fill('#mn-bal','10 000,50'); await pg.click('[data-mnbal]'); await pg.wait_for_timeout(600)
            T=N(await pg.locator('[data-mnt="acc"]').text_content()); ok('183 457,28' in T, f'добавили Озон 10 000,50 → итого 183 457,28 ({T})')
            ok('бизнес' in T and 'личные' in T, 'в плитке разбивка бизнес / личные')
            # группы
            ok(await pg.locator('.mng h3', has_text='Личные').count()==1, 'есть группа «Личные»')
            await pg.evaluate("__fd.flush && __fd.flush()"); await pg.wait_for_timeout(2500)
            M=rows(); ok(len(M)==5 and any(x['title']=='Озон Банк · ИП Скобёлкин' and x['bal']=='10000.5' for x in M), f'все счета и остаток — в таблице ({len(M)})')
            h=json.loads([x for x in M if x['title']=='Озон Банк · ИП Скобёлкин'][0]['data'])['h']; ok(len(h)==1 and h[0][1]==10000.5, f'история остатка записана ({h})')
            # плитки нажимаются
            await pg.click('[data-mnt="net"]'); await pg.wait_for_selector('#fd-dcard[open]'); await pg.wait_for_timeout(300)
            t=N(await pg.text_content('#fd-dcard')); ok('Свободные деньги' in t and 'Итого' in t, 'плитка «Свободные деньги» → окно с расчётом')
            await pg.click('#fd-dcard [data-mngo="out"]'); await pg.wait_for_timeout(400)
            ok('Вы должны' in N(await pg.text_content('#fd-dcard')), 'из расчёта — глубже в «Вы должны»')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
            ok('Свободные деньги' in N(await pg.text_content('#fd-dcard')), 'Esc — назад к «Свободные деньги»')
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
            # обновить из банка
            ev("__tb.tokens["+json.dumps(TOK)+"].bal["+json.dumps(ACC)+"]=99000")
            await pg.click('[data-mnsync]'); await pg.wait_for_timeout(1500)
            ok('99 000,00' in N(await r.text_content()), 'кнопка «Обновить из банка» — новый остаток')
            # скрыть и удалить
            me=pg.locator('.mnr', has_text='Т-Банк — личный'); await me.locator('.mnh').click(); await pg.wait_for_timeout(300)
            await me.locator('[data-mnhide]').click(); await pg.wait_for_timeout(500)
            ok(await pg.locator('.mnr', has_text='Т-Банк — личный').count()==0, 'счёт скрыт из списка')
            T=N(await pg.locator('[data-mnt="acc"]').text_content()); ok('109 000,50' in T, f'скрытый не считается в итоге ({T})')
            z=pg.locator('.mnr', has_text='Озон Банк — личный'); await z.locator('.mnh').click(); await pg.wait_for_timeout(300)
            await z.locator('[data-mndel]').click(); await pg.wait_for_timeout(200); await pg.locator('.mnr', has_text='Озон Банк — личный').locator('[data-mndel]').click(); await pg.wait_for_timeout(500)
            ok(await pg.locator('.mnr', has_text='Озон Банк — личный').count()==0, 'ручной счёт удалён в два нажатия')
            ok(await pg.locator('.mnr[data-mnid^="tb-"] [data-mndel]').count()==0, 'у счёта из банка нет «Удалить»')
            # новый счёт через окно
            await pg.click('[data-mnadd]'); await pg.wait_for_selector('#fd-dcard[open] #mne-t')
            await pg.fill('#mne-t','Наличные в кассе'); await pg.fill('#mne-b','Наличные'); await pg.fill('#mne-v','5000'); await pg.click('[data-mne="save"]'); await pg.wait_for_timeout(600)
            ok(await pg.locator('.mnr', has_text='Наличные в кассе').count()==1, 'новый счёт через «+ Счёт»')
            await pg.screenshot(path=f'{SHOT}/money-pc.png', full_page=True)
            # прогноз «Деньги на 30 дней» берёт остаток отсюда
            await pg.click('#pv-seg [data-pv="fin"]'); await pg.wait_for_timeout(1500)
            c=pg.locator('.pvdcash')
            if await c.count(): t=N(await c.text_content()); ok('остаток на счетах 114 000,50' in t, f'«Деньги на 30 дней» — остаток из «Деньги» ({t[:90]})')
            else: ok(False, 'нет блока «Деньги на 30 дней»')
            ai=await pg.evaluate("JSON.stringify(__mn.ai())"); ok('свободные_деньги' in ai and '114000.5' in ai, 'данные для ИИ-анализа есть')
            # старый скрипт: добавлять нельзя
            await pg.evaluate("__mn.oldSrv()"); await pg.wait_for_timeout(300)
            ok(await pg.locator('[data-mnadd][disabled]').count()==1 and 'Code.gs' in N(await pg.locator('.mnerr').text_content()), 'со старым скриптом — плашка и «+ Счёт» закрыт')
            ok(not errs, f'ПК без ошибок {errs[:2]}')
            await ctx.close()
        ctx,pg,errs=await login(b,390); await goMoney(pg)
        ok(await pg.evaluate("document.documentElement.scrollWidth")==390, 'телефон: без прокрутки вбок')
        ov=await pg.evaluate("[...document.querySelectorAll('#pv-seg button, #pv-seg .pvs')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.textContent.trim())")
        ok(not ov, f'телефон: подписи разделов не обрезаны {ov}')
        ok(await pg.locator('.mnr').count()>=1, 'телефон: счета видны')
        ok(await pg.evaluate("[...document.querySelectorAll('#tab-profit>.card')].filter(c=>c.offsetParent&&!c.classList.contains('pfv-money')).length")==0, 'телефон: в «Деньгах» только «Деньги»')
        await pg.screenshot(path=f'{SHOT}/money-ph.png', full_page=True)
        await pg.click('#pv-seg [data-pv="money"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{SHOT}/money-ph-top.png')
        ok(not errs, f'телефон без ошибок {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'{len(fails)} ошибок'); return fails
if __name__=='__main__': raise SystemExit(1 if asyncio.run(main()) else 0)

"""Прибыль → Долги: «Я должен Тане» — сумма из таблицы «Склад Мелитопольская», вкладка «ДАНЯ» (верхняя строка F1; по-старому — число под «Всего:»).
Плюс — я должен Тане, минус — она мне; плитки и фильтры учитывают; карточка только для чтения; «Обновить из таблицы»."""
import asyncio, json, os, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.load(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')))
NB=lambda s:(s or '').replace('\u00a0',' ').replace('\u202f',' ')
def rows(total):
    return [['на 9.11 .2026','долг даня ОБЩИЙ','105 924 ₽','','',''],
            ['03.12.2026','Аренда склада','-48 750 ₽','Таня','',''],
            ['','картошка','94 ₽','','','Всего:'],
            ['','','','','',total],
            ['16.12.2026','шиповник 10кг','1 800 ₽','цырк','',''],
            ['','курага набор 3шт','1 050 ₽','озон','','']]
def top(total):   # с 29.12.2026: итог в закреплённой верхней строке, «Всего:» нет
    return [['','','','','',total,'Пометка для ИИ: Если минус то таня мне должна. Если без минуса то я тане'],
            ['Дата','Наименовани','сумма или ко-во','ПРИМЕЧАНИЕ','','','']]+[r for r in rows('') if 'Всего:' not in r and any(r)]
def put(total, rows=rows):
    ev("this.__ext={'1zIpjnYnpmJoGqmQLwTan7fpGcoqD-xCT1tRlj91sGkU':{name:'Склад Мелитопольская', sheets:{'ДАНЯ':"+json.dumps(rows(total), ensure_ascii=False)+"}}}; 1")
async def main():
    put('136 333 ₽')
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for W,H in ((1300,900),(390,844)):
            pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.evaluate("localStorage.removeItem('frudom-dbtanya')")
            await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500)
            await pg.click('[data-pv="debt"]'); await pg.wait_for_timeout(1500)
            card=pg.locator('.dbc[data-id="tanya-sheet"]')
            ok(await card.count()==1, f'{W}: карточка Тани есть')
            t=NB(await card.inner_text()); ok('Таня' in t and '136 333' in t and 'Я должен' in t and 'из таблицы' in t, f'{W}: Таня · Я должен · 136 333: {t[:120]!r}')
            ok(await pg.evaluate("document.querySelector('#db-list .dbc').dataset.id")=='tanya-sheet', f'{W}: Таня первой в списке')
            k=NB(await pg.text_content('.dbkpi .due')); ok('136 333' in k, f'{W}: плитка «Я должен» считает Таню: {k!r}')
            await card.locator('[data-dbopen]').click(); await pg.wait_for_timeout(500)
            bt=NB(await card.inner_text()); ok('Вы должны Тане 136 333' in bt and 'курага набор' in bt and '−48 750' in bt, f'{W}: раскрыта: сумма и последние записи')
            ok(await card.locator('#db-pay').count()==0, f'{W}: нет формы погашения (правится в таблице)')
            await pg.click('[data-dbf="in"]'); await pg.wait_for_timeout(200)
            ok(await card.count()==0, f'{W}: в «Мне должны» Тани нет')
            await pg.click('[data-dbf="out"]'); await pg.wait_for_timeout(200)
            ok(await card.count()==1, f'{W}: в «Я должен» Таня есть')
            # сумма в таблице поменялась на минус — Таня должна мне
            put('-2 500 ₽')
            if not await card.evaluate("c=>c.classList.contains('open')"): await card.locator('[data-dbopen]').click(); await pg.wait_for_timeout(500)
            await card.locator('[data-dbtre]').click(); await pg.wait_for_timeout(1500)
            await pg.click('[data-dbf="all"]'); await pg.wait_for_timeout(200)
            t=NB(await card.inner_text()); ok('Мне должны' in t and '2 500' in t, f'{W}: после «Обновить» минус → «Мне должны 2 500»: {t[:100]!r}')
            # итог перенесли в верхнюю строку
            put('-50 666 ₽', top); await card.locator('[data-dbtre]').click(); await pg.wait_for_timeout(1500)
            t=NB(await card.inner_text()); ok('Таня должна вам 50 666' in t and 'не нашёл' not in t, f'{W}: итог из верхней строки, минус → «Таня должна вам 50 666»')
            k=NB(await pg.text_content('.dbkpi')); ok('50 666' in k, f'{W}: плитки считают новый итог: {k[:120]!r}')
            put('38 826 ₽', top); await card.locator('[data-dbtre]').click(); await pg.wait_for_timeout(1500)
            t=NB(await card.inner_text()); ok('Вы должны Тане 38 826' in t, f'{W}: верхняя строка с плюсом → «Вы должны Тане»')
            sw=await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"); ok(sw, f'{W}: без прокрутки вбок')
            ok(not errs, f'{W}: ошибок нет {errs[:2]}')
            put('136 333 ₽')
            await pg.close()
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'{len(fails)} ошибок')
asyncio.run(main())

"""Прибыль → Долги: вид долга «Поставщики / Личное» — выбор при добавлении, фильтр, плитки, смена в карточке, вид по имени. PH=1 — телефон."""
import asyncio, os
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
NB=lambda s:(s or '').replace('\u00a0',' ').replace('\u202f',' ')
async def main():
    W,H=(390,844) if os.environ.get('PH') else (1300,900)
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"profit\"]').click()"); await pg.wait_for_timeout(1500)
        await pg.click('[data-pv="debt"]'); await pg.wait_for_timeout(500)
        async def add(side, name, s, cat):
            await pg.evaluate(f"[...document.querySelectorAll('[data-dbk]')][{side}].click()"); await pg.wait_for_timeout(150)
            await pg.evaluate("(()=>{const b=document.querySelector('.dbnew'); if(b&&getComputedStyle(b).display!='none'&&!b.classList.contains('on')) b.click();})()"); await pg.wait_for_timeout(80); await pg.fill('#db-name', name); await pg.wait_for_timeout(100)
            if cat: await pg.click(f'[data-dbac="{cat}"]')
            await pg.fill('#db-sum', s); await pg.click('[data-dbadd]'); await pg.wait_for_timeout(400)
        await add(1,'Герионпродукт','100000','sup')
        await add(1,'Саид','30000','sup')
        await add(1,'Вова','20000','me')
        cm=await pg.evaluate("__fd.D()&&1"); 
        m=await pg.evaluate("(()=>{const D=__fd.D(); return D.debts.map(x=>[x.name, (window.getPrefs?getPrefs():{}).dbCat?.[x.id]])})()")
        print(m)
        # фильтр
        await pg.click('[data-dbc="sup"]'); await pg.wait_for_timeout(300)
        names=await pg.evaluate("[...document.querySelectorAll('#db-list .dbc .dbwho b')].map(b=>b.textContent)")
        ok(set(names)>={'Герионпродукт','Саид'} and 'Вова' not in names, f'Поставщики: {names}')
        kp=NB(await pg.text_content('.dbkpi')); ok('130 000' in kp, f'плитка «Я должен» по поставщикам: {kp[:120]}')
        await pg.click('[data-dbc="me"]'); await pg.wait_for_timeout(300)
        names=await pg.evaluate("[...document.querySelectorAll('#db-list .dbc .dbwho b')].map(b=>b.textContent)")
        ok(names==['Вова'], f'Личное: {names}')
        ok(await pg.evaluate("document.querySelector('[data-dbac=me]').classList.contains('on')"), 'в форме вид «Личное» при фильтре «Личное»')
        # вид по имени: новый долг Саиду при фильтре Личное -> подставится поставщик
        await pg.evaluate("(()=>{const b=document.querySelector('.dbnew'); if(b&&getComputedStyle(b).display!='none'&&!b.classList.contains('on')) b.click();})()"); await pg.wait_for_timeout(80); await pg.fill('#db-name','саид'); await pg.wait_for_timeout(150)
        ok(await pg.evaluate("document.querySelector('[data-dbac=sup]').classList.contains('on')"), 'имя «Саид» подставило «Поставщик»')
        await pg.evaluate("(()=>{const b=document.querySelector('.dbnew'); if(b&&getComputedStyle(b).display!='none'&&!b.classList.contains('on')) b.click();})()"); await pg.wait_for_timeout(80); await pg.fill('#db-name','')
        # смена в карточке
        await pg.click('[data-dbc=""]'); await pg.wait_for_timeout(300)
        c=pg.locator('.dbc', has_text='Вова'); (await c.locator('[data-dbopen]').click()) if not await c.evaluate('c=>c.classList.contains("open")') else None; await pg.wait_for_timeout(400)
        await c.locator('[data-dbcat$="|sup"]').click(); await pg.wait_for_timeout(500)
        await pg.click('[data-dbc="sup"]'); await pg.wait_for_timeout(300)
        names=await pg.evaluate("[...document.querySelectorAll('#db-list .dbc .dbwho b')].map(b=>b.textContent)")
        ok('Вова' in names, f'Вова перенесён в поставщики: {names}')
        # вид «Работа»: форма, фильтр, карточка
        await pg.click('[data-dbc=""]'); await add(0,'Оренбург','7000','work'); await pg.click('[data-dbc="work"]'); await pg.wait_for_timeout(400)
        names=await pg.evaluate("[...document.querySelectorAll('#db-list .dbc .dbwho b')].map(b=>b.textContent)"); ok(names==['Оренбург'], f'Работа: {names}')
        ok('работа' in await pg.text_content('#db-list .dbk.c-work') and '1' in await pg.text_content('[data-dbc="work"]'), 'метка и счётчик «Работа»')
        await pg.evaluate("(()=>{const b=document.querySelector('.dbnew'); if(b&&getComputedStyle(b).display!='none'&&!b.classList.contains('on')) b.click();})()"); await pg.wait_for_timeout(500)
        g=await pg.evaluate("(()=>{const s=document.querySelector('#db-ac'), i=s.querySelector('i').getBoundingClientRect(), o=s.querySelector('.on').getBoundingClientRect(); return [s.querySelector('.on').textContent, Math.abs(i.left-o.left), [...s.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1)]})()"); ok(g[0]=='Работа' and g[1]<4 and g[2], f'переключатель ровно, подписи влезают {g}')
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT'].replace('.png','-w.png'))
        await pg.click('[data-dbc="sup"]'); await pg.wait_for_timeout(300)
        chip=await pg.evaluate("[...document.querySelectorAll('#db-list .dbk.c-sup')].length"); ok(chip>=3, f'метки «поставщик»: {chip}')
        sw=await pg.evaluate("document.documentElement.scrollWidth"); ok(sw<=W, f'без прокрутки вбок {sw}')
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT'], full_page=False)
        ok(not errs, f'ошибок страницы нет {errs[:2]}')
        await b.close()
    print('ВСЁ ХОРОШО' if not fails else 'ОШИБКИ: '+str(fails))
asyncio.run(main())

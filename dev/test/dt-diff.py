"""«Что изменилось в задаче» (10.12.2026): правка текста задачи запоминает было/стало (поле hist), в «Событиях» под «Изменена» — «Что изменилось ›»,
окно: добавлено/убрано, «Было», «Стало» целиком; Ctrl+Z историю не стирает; после перезагрузки (из таблицы) — тоже открывается. PH=1 — телефон."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
OLD="С базы: Хлеб 2800 Изюм малаяр 3кг Судак 10кг " + "Рис пропаренный 10кг "*30 + "Капуста 15кг 1700"
NEW="С базы: Хлеб 3000 Изюм малаяр 3кг Судак 10кг " + "Рис пропаренный 10кг "*30 + "Капуста 15кг 1700 Огурцы 20кг"
async def login(pg):
    await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); PH=os.environ.get('PH'); W,H=(390,844) if PH else (1300,900)
        pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await login(pg)
        await pg.evaluate("location.hash='#kalendar'"); await pg.wait_for_timeout(800)
        ta=pg.locator('#dt-text'); await ta.fill(OLD); await pg.click('#dt-add button[type=submit]'); await pg.wait_for_timeout(800)
        n=await pg.evaluate("__fd.D().daytasks.length"); ok(n>=1, f'задача добавлена ({n})')
        tid=await pg.evaluate("__fd.D().daytasks.find(x=>x.text.startsWith('С базы')).id")
        await pg.locator(f'#dt-list [data-dt="{tid}"] [data-dtedit]').first.click(); await pg.wait_for_timeout(400)
        ed=pg.locator('#dt-list textarea.dt-edit'); await ed.fill(NEW); await ed.press('Enter'); await pg.wait_for_timeout(600)
        x=await pg.evaluate(f"__fd.D().daytasks.find(x=>x.id==='{tid}')")
        h=json.loads(x.get('hist') or '[]'); ok(x['text']==NEW and len(h)==1 and h[0]['o']==OLD and h[0]['n']==NEW, 'история: было/стало целиком')
        # Ctrl+Z — история не пропадает
        await pg.evaluate("document.activeElement&&document.activeElement.blur()"); await pg.keyboard.press('Control+z'); await pg.wait_for_timeout(600)
        x=await pg.evaluate(f"__fd.D().daytasks.find(x=>x.id==='{tid}')")
        ok(x['text']==OLD and len(json.loads(x.get('hist') or '[]'))==1, f'после «Отменить» текст старый, история осталась ({x["text"][:20]})')
        await pg.wait_for_timeout(4000)   # отправка в таблицу
        # в таблице есть колонка hist
        dump=json.loads(urllib.request.urlopen('http://localhost:8787/dump').read())
        rows=dump.get('daytasks') or dump.get('Задачи на день') or []
        txt=json.dumps(rows,ensure_ascii=False); ok('Хлеб 3000' in txt and 'Хлеб 2800' in txt, 'история ушла в таблицу')
        # «События»: перезагрузка — данные из таблицы
        await pg.evaluate("indexedDB.deleteDatabase('frudom-docs')"); await pg.goto('http://localhost:8787/page#sobytiya'); await pg.wait_for_timeout(1500)
        if await pg.locator('#fd-who').is_visible(): await login(pg)
        await pg.evaluate("location.hash='#sobytiya'"); await pg.wait_for_timeout(2500)
        df=pg.locator('#ev-body [data-tdref]').first; ok(await df.count()>0, 'в «Событиях» есть «Что изменилось ›»')
        await df.click(); await pg.wait_for_timeout(700)
        ins=await pg.evaluate("[...document.querySelectorAll('#fd-dcard .tdtx ins')].map(e=>e.textContent).join('|')")
        dl=await pg.evaluate("[...document.querySelectorAll('#fd-dcard .tdtx del')].map(e=>e.textContent).join('|')")
        ok('3000' in ins and 'Огурцы' in ins and '2800' in dl and 'Рис' not in ins+dl, f'изменения: добавлено «{ins}», убрано «{dl}»')
        await pg.click('#fd-dcard [data-tdv="o"]'); await pg.wait_for_timeout(400)
        t=await pg.evaluate("document.querySelector('#fd-dcard .tdtx').textContent"); ok(t==OLD, '«Было» — целиком')
        await pg.click('#fd-dcard [data-tdv="n"]'); await pg.wait_for_timeout(400)
        t=await pg.evaluate("document.querySelector('#fd-dcard .tdtx').textContent"); ok(t==NEW, '«Стало» — целиком')
        ok(await pg.evaluate("document.documentElement.scrollWidth")<=W, 'без прокрутки вбок')
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT'])
        await pg.click('#fd-dcard [data-dc="tdcal"]'); await pg.wait_for_timeout(800)
        ok(await pg.evaluate("location.hash")=='#kalendar', '«Открыть задачу в календаре» ведёт в календарь')
        ok(not errs, f'ошибок JS нет {errs[:2]}')
        await b.close()
    print('ПРОВАЛОВ:',len(fails))
asyncio.run(main())

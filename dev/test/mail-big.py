"""Большие вложения в письме (Code.gs ≥ 59, посредник mail:4): файл уходит в таблицу кусками, посредник забирает куски сам — до 20 МБ.
Сценарии: 5 МБ + 1 МБ уходят и собираются байт в байт; старый посредник — понятная ошибка; больше 20 МБ — не отправляет. На чистом сервере."""
import asyncio, os, json, urllib.request, base64, hashlib
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')).read().decode())
async def until(pg, js, n=120):
    for _ in range(n):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(250)
    return False
async def main():
    ev("__mail={pxv:3, boxes:{'frudom.ru@mail.ru':{pass:'pw1',uidv:5,msgs:[]}},sent:[]}; __tb={proxy:{key:'k1'}}; PropertiesService.getScriptProperties().setProperty('TB_PROXY', JSON.stringify({url:'https://functions.yandexcloud.net/dtest', key:'k1'})); 1")
    big=os.urandom(5*1048576+123); small=os.urandom(1048576)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("location.hash='#pochta'"); await pg.wait_for_timeout(1500)
        await pg.click('#ml [data-ml="set"]'); await until(pg,"!!document.querySelector('#mla-pass')")
        if not await pg.locator('#mla-pass').count(): print('  DBG', (await pg.text_content('#ml'))[:400], errs)
        await pg.fill('#mla-pass','pw1'); await pg.click('#ml [data-ml="accsave"]')
        ok(await until(pg,"document.querySelectorAll('#ml .mlsa').length===1"), 'ящик подключён')
        ok('нужно обновить' in await pg.text_content('#ml'), 'посредник mail:3 — подсказка обновить код ради больших вложений')
        await pg.click('#ml [data-ml="setclose"]'); await pg.wait_for_timeout(500)
        async def compose(files):
            await pg.click('#ml [data-ml="new"]'); await pg.wait_for_timeout(400)
            await pg.fill('#mlc-to','buh@msu.ru'); await pg.fill('#mlc-sub','Акт сверки'); await pg.fill('#mlc-text','Добрый день')
            await pg.set_input_files('#mlc-file', files=files); await pg.wait_for_timeout(400)
        await compose([{'name':'Акт.pdf','mimeType':'application/pdf','buffer':big},{'name':'Счёт.pdf','mimeType':'application/pdf','buffer':small}])
        t=await pg.text_content('#ml .mlcomp'); ok('так не уйдёт' not in t and 'до минуты' in t, 'вложения 6 МБ — без «так не уйдёт», подсказка «до минуты»')
        await pg.click('#ml [data-ml="send"]')
        ok(await until(pg,"[...document.querySelectorAll('.fd-toast')].some(t=>/старый/.test(t.textContent))"), 'старый посредник — ошибка «код посредника старый», письмо не ушло')
        ok(json.loads(ev("JSON.stringify(__mail.sent)"))==[], 'ничего не отправлено без вложений')
        ev("__mail.pxv=4; 1")
        await pg.click('#ml [data-ml="send"]')
        ok(await until(pg,"!document.querySelector('#mlc-to')"), 'с новым посредником письмо ушло')
        S=json.loads(ev("JSON.stringify(__mail.sent)"))
        A=S[0]['msg']['atts'] if S else []
        ok(len(A)==2 and all(x.get('pulled') for x in A), 'оба файла посредник забрал кусками из таблицы')
        ok(A and hashlib.md5(base64.b64decode(A[0]['data'])).digest()==hashlib.md5(big).digest() and hashlib.md5(base64.b64decode(A[1]['data'])).digest()==hashlib.md5(small).digest(), 'файлы собрались байт в байт')
        left=ev("Object.keys(__cache||{}).filter(k=>/^mpl_/.test(k)).length"); ok(left==0, 'одноразовый ключ удалён')
        ok(ev("(()=>{const r=read_('mail').find(x=>x.dir==='sent'); const A=JSON.parse(r.atts); return A.length===2 && A.every(a=>a.f) && A[0].s>5e6;})()"), 'в «Отправленных» оба файла сохранены целиком')
        # больше 20 МБ
        await compose([{'name':'Огромный.zip','mimeType':'application/zip','buffer':os.urandom(21*1048576)}])
        ok('не больше 20 МБ' in await pg.text_content('#ml .mlcomp'), 'больше 20 МБ — красная подсказка')
        await pg.click('#ml [data-ml="send"]'); await pg.wait_for_timeout(1500)
        ok(len(json.loads(ev("JSON.stringify(__mail.sent)")))==1, 'больше 20 МБ — не отправляется')
        # маленькое письмо — по-старому, одним запросом
        await pg.evaluate("document.querySelector('#ml [data-ml=cclose]').click()"); await pg.wait_for_timeout(300)
        await compose([{'name':'мелкий.txt','mimeType':'text/plain','buffer':b'hello'}])
        await pg.click('#ml [data-ml="send"]'); ok(await until(pg,"!document.querySelector('#mlc-to')"), 'маленькое вложение уходит как раньше')
        S=json.loads(ev("JSON.stringify(__mail.sent)")); ok(S[-1]['msg']['atts'][0]['data']==base64.b64encode(b'hello').decode(), 'маленькое — данными прямо в запросе')
        ok(not errs, f'ошибок на странице нет {errs[:2]}')
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок: {len(fails)}')
asyncio.run(main())

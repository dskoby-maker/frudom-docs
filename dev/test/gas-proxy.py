"""Обход блокировки Google (30.11.2026): у Натальи не открывается script.googleusercontent.com.
Сайт проверяет связь, видит, что адрес закрыт, и ходит к таблице через посредника (/gas, ответ сжат gzip).
Здесь: script.googleusercontent.com и прямой адрес таблицы «заблокированы», посредник — подмена, которая пересылает запрос в тестовый сервер."""
import asyncio, os, json, gzip, base64, urllib.request
from playwright.async_api import async_playwright
PX='https://functions.yandexcloud.net/dtest'
fails=[]; calls=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE_PATH') or '/usr/bin/google-chrome')
    pg=await b.new_page(viewport={'width':1300,'height':900}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    blocked={'on':True}
    async def gu(route): await route.abort('timedout')
    await pg.route('**/script.googleusercontent.com/**', gu)
    async def direct(route):
      if blocked['on'] and not route.request.headers.get('x-fromproxy'): await route.abort('timedout')
      else: await route.continue_()
    await pg.route('http://localhost:8787/exec*', direct)
    async def px(route):
      req=route.request
      if req.method=='OPTIONS': await route.fulfill(status=204, headers={'Access-Control-Allow-Origin':'*'}); return
      d=json.loads(req.post_data); calls.append(d.get('q','')[:20])
      url='http://localhost:8787/exec'+d.get('q','')
      r=urllib.request.Request(url, data=(d['b'].encode() if d.get('b') is not None else None), method='POST' if d.get('b') is not None else 'GET')
      body=urllib.request.urlopen(r, timeout=30).read()
      await route.fulfill(status=200, headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},
        body=json.dumps({'code':200,'gz':base64.b64encode(gzip.compress(body)).decode()}))
    await pg.route(PX, px)
    await pg.goto('http://localhost:8787/page?gpx='+PX)
    await pg.click('#fd-who [data-who="Наталья"]'); await pg.fill('#fd-pass','2222'); await pg.click('#fd-enter')
    await pg.wait_for_timeout(9000)
    st=await pg.evaluate("window.__gpx.st()")
    ok(st['on'], f'режим «через посредника» включён: {st}')
    ok(await pg.evaluate("!document.querySelector('nav.tabs').hidden"), 'вход прошёл (вкладки видны)')
    ok(any('action=load' in c for c in calls) or len(calls)>=2, f'таблица загружена через посредника: {calls[:4]}')
    ok(await pg.evaluate("document.querySelector('#fd-status').dataset.s")!='err', 'статус не «ошибка»')
    # сохранение через посредника
    n0=len(calls)
    await pg.evaluate("document.querySelector('#fd-status').click()"); await pg.wait_for_timeout(3000)
    ok(len(calls)>n0, 'обновление по кнопке — тоже через посредника')
    ok(await pg.evaluate("localStorage.getItem('frudom-gpx')")==PX, 'ссылка на посредника запомнена на устройстве')
    # Google снова открыт — после сброса сайт идёт напрямую
    await pg.unroute('**/script.googleusercontent.com/**')
    async def gu2(route): await route.fulfill(status=200, body='')
    await pg.route('**/script.googleusercontent.com/**', gu2)
    blocked['on']=False
    await pg.evaluate("window.__gpx.reset()"); n1=len(calls)
    await pg.evaluate("document.querySelector('#fd-status').click()"); await pg.wait_for_timeout(3000)
    ok(not (await pg.evaluate("window.__gpx.st()"))['on'] and len(calls)==n1, 'Google открыт — напрямую, без посредника')
    ok(not errs, f'ошибок страницы нет {errs[:2]}')
    await b.close()
  print('ИТОГ:', 'ошибок нет' if not fails else fails); assert not fails
asyncio.run(main())

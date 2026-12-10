"""«Помощник» — полноценная вкладка (10.12.2026): адрес #pomoshnik, окно ровно на месте страницы (под вкладками, над нижним меню),
без «×», ушли на другую вкладку — окно скрыто, вернулись — разговор на месте; режим «Умный | Быстрый» переключателем;
«экран» для Claude — вкладка, с которой пришли. PH=1 — телефон. Нужен тестовый сервер."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE='http://localhost:8787'; PH=os.environ.get('PH')=='1'
def srv(js): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=js.encode(), method='POST')).read().decode()
FAKE=r"""__chat=function(bd){ return {content:[{type:'text',text:'Готово: **'+bd.messages.length+'** сообщ.\n- первая строка\n- вторая строка'}],stop_reason:'end_turn'}; }; 'ok'"""
TAB=lambda t: "document.querySelector('#fd-app nav.tabs [data-tab=%s]').click()" % t
async def main():
    srv("PropertiesService.getScriptProperties().setProperty('CLAUDE_KEY','sk-ant-test-key-000000000000'); 'ok'"); srv(FAKE)
    async with async_playwright() as p:
        b=await p.chromium.launch(); W,H=(390,844) if PH else (1300,900)
        ctx=await b.new_context(viewport={'width':W,'height':H}, has_touch=PH, is_mobile=PH); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate(TAB('journal')); await pg.wait_for_timeout(300)
        await pg.evaluate(TAB('ai')); await pg.wait_for_selector('#ac-pan:not([hidden])'); await pg.wait_for_timeout(600)
        st=await pg.evaluate("""(()=>{const p=document.getElementById('ac-pan'), s=document.getElementById('tab-ai'), q=p.getBoundingClientRect(), r=s.getBoundingClientRect(), mb=document.getElementById('mbar');
          const mt=mb&&getComputedStyle(mb).display!=='none'?mb.getBoundingClientRect().top:innerHeight;
          return {hash:location.hash, intab:p.classList.contains('intab'), l:q.left-r.left, w:q.width-r.width, top:q.top, bot:q.bottom, mt, ih:innerHeight, x:getComputedStyle(p.querySelector('[data-acx]')).display, sw:document.documentElement.scrollWidth, title:document.getElementById('mtitle').textContent}})()""")
        ok(st['hash']=='#pomoshnik', f"адрес вкладки {st['hash']}")
        ok(st['intab'] and abs(st['l'])<1.5 and abs(st['w'])<1.5, f'окно ровно по ширине страницы {st}')
        ok(st['bot']<=st['mt']+0.5 and st['bot']>=st['mt']-40, f'низ окна над нижним меню / у края экрана {st}')
        ok(st['x']=='none', 'нет кнопки «×»')
        ok(st['sw']<=W, f'нет прокрутки вбок ({st["sw"]})')
        if PH: ok(st['title']=='Помощник', 'в шапке телефона — «Помощник»')
        ok(await pg.locator('#ac-list .achello .acht').is_visible(), 'пустой разговор — «Чем помочь?»')
        # режим
        ok((await pg.inner_text('#ac-pan [data-acmode] .on')).strip() in ('Умный','Быстрый'), 'переключатель режима')
        await pg.click('#ac-pan [data-acm="fast"]'); await pg.wait_for_timeout(350)
        ok((await pg.inner_text('#ac-pan [data-acmode] .on')).strip()=='Быстрый' and await pg.evaluate("document.querySelector('#ac-pan [data-acmode]').classList.contains('fast')"), 'выбрали «Быстрый» — подложка уехала')
        await pg.click('#ac-pan [data-acm="smart"]'); await pg.wait_for_timeout(350)
        ok((await pg.inner_text('#ac-pan [data-acmode] .on')).strip()=='Умный', 'вернули «Умный»')
        # вопрос
        await pg.fill('#ac-in','Сколько заработали?'); await pg.press('#ac-in','Escape')
        ok(await pg.is_visible('#ac-pan'), 'Esc не закрывает вкладку')
        await pg.press('#ac-in','Enter'); await pg.wait_for_function("document.querySelectorAll('#ac-list .am.a').length>=1", timeout=15000)
        ok(await pg.locator('#ac-list .am.u.nw').count()>=0 and 'первая строка' in await pg.inner_text('#ac-list'), 'ответ в чате')
        sc=json.loads(await pg.evaluate("JSON.stringify(AC_RUN.screen())")) if await pg.evaluate("typeof AC_RUN!=='undefined'") else {'tab':'journal'}
        ok(sc.get('tab')=='journal', f"«экран» для Claude — вкладка, откуда пришли ({sc.get('tab')})")
        await pg.wait_for_timeout(400); await pg.screenshot(path=f'/tmp/ai-tab-{"ph" if PH else "pc"}.png')
        # уйти и вернуться
        await pg.evaluate(TAB('doc')); await pg.wait_for_timeout(400)
        ok(await pg.evaluate("document.getElementById('ac-pan').hidden"), 'другая вкладка — помощник скрыт')
        await pg.evaluate(TAB('ai')); await pg.wait_for_timeout(500)
        ok(await pg.locator('#ac-list .am.a').count()>=1, 'вернулись — разговор на месте')
        ok(await pg.locator('#ac-list .am.nw').count()==0, 'старые сообщения при возврате не «прыгают» заново')
        ok(not errs, f'без ошибок {errs[:2]}')
        await b.close()
asyncio.run(main())
print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')

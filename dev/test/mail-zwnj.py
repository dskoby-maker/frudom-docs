"""Почта: коды &zwnj; &nbsp; &#8203; и невидимые знаки в тексте письма (рассылки Озона) не показываются — ни в письме, ни в начале письма в списке.
Запуск: тестовый сервер (node test/server.js)."""
import asyncio, os, json, urllib.request, datetime, re
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')).read().decode())
NOW=datetime.datetime.now(datetime.UTC).replace(tzinfo=None)
def iso(h): return (NOW-datetime.timedelta(hours=h)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
def msg(uid,h,n,a): return {'uid':uid,'date':iso(h),'from':{'n':n,'a':a},'to':[{'n':'','a':'frudom.ru@mail.ru'}],'cc':[],'replyTo':'','subject':f'Тема {uid}','msgid':f'<a{uid}@t.ru>','inReply':'','refs':'','text':'Текст','html':'','atts':[]}
M=[msg(700,1,'Отсрочка для бизнеса','b2b.bnpl@finance.ozon.ru')]
M[0]['text']='Оплатим вашу закупку сейчас — а деньги вернёте позже\n'+'&zwnj; '*80+'\n&zwnj;&nbsp;\u200b\n\n\n\nКак работает отсрочка &amp; &#8203;проценты &#x2014; 0%'
M[0]['subject']='Отсрочка платежа для бизнеса'
async def main():
    acc=[{'id':'mru','email':'frudom.ru@mail.ru','name':'','color':'','ih':'imap.mail.ru','ip':993,'sh':'smtp.mail.ru','sp':465,'user':'frudom.ru@mail.ru','pass':'p','uidv':'','last':0,'at':'','err':''}]
    PX='k'*24
    ev("__mail={boxes:{'frudom.ru@mail.ru':{pass:'p',uidv:7,msgs:%s}},sent:[]}; __tb={proxy:{key:'%s'}}; var P=PropertiesService.getScriptProperties(); P.setProperty('TB_PROXY',JSON.stringify({url:'https://functions.yandexcloud.net/dtest',key:'%s'})); P.setProperty('MAIL_ACC',%s); P.deleteProperty('MAIL_SYNC_AT'); write_('mail', []); write_('mailtags', []); 1" % (json.dumps(M,ensure_ascii=False),PX,PX,json.dumps(json.dumps(acc))))
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in (1300,390):
            ctx=await b.new_context(viewport={'width':W,'height':860}, has_touch=W<500, is_mobile=W<500); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.route('**/s2/favicons**', lambda r: r.abort()); await pg.route('**gravatar**', lambda r: r.abort())
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("location.hash='#pochta'"); await pg.wait_for_timeout(1200)
            if W>500: await pg.click('#ml [data-ml="sync"]', timeout=3000)
            row='#ml-list .mlr'
            for _ in range(60):
                if await pg.locator(row).count()>=1: break
                await pg.wait_for_timeout(250)
            sn=await pg.locator(row).first.inner_text()
            ok('Оплатим вашу закупку' in sn and 'zwnj' not in sn and 'nbsp' not in sn and not sn.rstrip().endswith('&'), f'{W}: в списке начало письма без кодов ({sn[-90:]!r})')
            await pg.locator(row).first.click(); 
            bd='#ml-view .mlbody' if W>500 else '#ml-ov .mlbody'
            for _ in range(40):
                t=await pg.locator(bd).first.inner_text() if await pg.locator(bd).count() else ''
                if 'Как работает' in t: break
                await pg.wait_for_timeout(250)
            ok('Как работает' in t and 'zwnj' not in t and 'nbsp' not in t and '\u200b' not in t, f'{W}: в письме нет кодов ({t[:80]!r})')
            ok('отсрочка & проценты — 0%' in t, f'{W}: &amp; и &#x2014; стали знаками')
            ok('\n\n\n' not in t, f'{W}: нет длинных пустых промежутков')
            sw=await pg.evaluate('document.documentElement.scrollWidth'); ok(sw==W, f'{W}: без прокрутки вбок ({sw})')
            ok(not errs, f'{W}: без ошибок {errs[:2]}'); await ctx.close()
        await b.close()
    print('ИТОГ:', 'ошибок нет' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

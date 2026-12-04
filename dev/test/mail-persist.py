"""Почта: отметки не пропадают (04.12.2026).
1) Сервер: проверка ящиков / вложение со старой копией листа больше не затирает отметку, поставленную за это время.
2) Сайт: отметка не дошла до таблицы (нет связи) → хранится на устройстве, видна после обновления страницы и сама уходит в таблицу.
На чистом сервере."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')).read().decode())
def api(user, pw, body):
    body=dict(body, user=user, key=pw); r=urllib.request.urlopen(urllib.request.Request('http://localhost:8787/exec', data=json.dumps(body).encode(), method='POST', headers={'content-type':'text/plain'})).read().decode()
    return json.loads(r)
PX='k'*24
MSG=lambda uid,subj,frm: {'uid':uid,'date':'2026-12-0%dT0%d:00:00.000Z'%(uid, uid),'from':{'n':frm,'a':frm.lower().replace(' ','')+'@test.ru'},'to':[{'n':'','a':'frudom.ru@mail.ru'}],'cc':[],'replyTo':'','subject':subj,'msgid':'<%d@t>'%uid,'inReply':'','refs':'','text':'Текст '+subj,'html':'','atts':[]}
BOX=[MSG(1,'Заявка на пятницу','Цирк'), MSG(2,'Реклама упаковки','Фасет'), MSG(3,'Вопрос по счёту','МГУ')]
def order(i):
    S=api('Даниил','1111',{'action':'mail','op':'list'}); r=[x for x in S['rows'] if x['id']==i][0]
    try: return json.loads(r['order'] or '{}')
    except Exception: return {'BAD':r['order']}
async def until(pg, js, n=80):
    for _ in range(n):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(250)
    return False
async def main():
    ev("__mail={boxes:{'frudom.ru@mail.ru':{pass:'p1',uidv:5,msgs:%s}},sent:[]}; PropertiesService.getScriptProperties().setProperty('TB_PROXY', JSON.stringify({url:'https://functions.yandexcloud.net/dtest', key:'%s'})); __tb={proxy:{key:'%s'}};"
       " PropertiesService.getScriptProperties().setProperty('MAIL_ACC', JSON.stringify([{id:'mA',email:'frudom.ru@mail.ru',name:'ФД',ih:'imap.mail.ru',ip:993,sh:'smtp.mail.ru',sp:465,user:'frudom.ru@mail.ru',pass:'p1',uidv:'',last:0}]));"
       " PropertiesService.getScriptProperties().deleteProperty('MAIL_SYNC_AT'); write_('mail', []); write_('mailtags', []); mailSync_(true); 1" % (json.dumps(BOX,ensure_ascii=False), PX, PX))
    L=api('Даниил','1111',{'action':'mail','op':'list'}); ids={r['subject']:r['id'] for r in L['rows']}
    z, adv, q = ids['Заявка на пятницу'], ids['Реклама упаковки'], ids['Вопрос по счёту']
    # 1) сервер: старая копия листа (как у долгой проверки ящиков) не затирает отметку
    r=ev("(()=>{ const stale=read_('mail'); const now=read_('mail'); const i=now.findIndex(x=>x.id===%s); now[i].order=JSON.stringify({todo:{by:'Наталья',at:'t'}}); write_('mail', now); MEMO_.mail=stale; upsertList_('mail',{upsert:[{id:%s, atts:'[]'}]}); delete MEMO_.mail; return read_('mail').find(x=>x.id===%s).order; })()" % (json.dumps(z), json.dumps(q), json.dumps(z)))
    ok('todo' in str(r), f'сервер: отметка, поставленная во время проверки ящиков, сохранилась ({r})')
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':390 if os.environ.get('PH') else 1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__fd.go?__fd.go('mail'):document.querySelector('nav.tabs button[data-tab=\"mail\"]').click()")
        ok(await until(pg, "Array.isArray(__mlOwn.rows()) && __mlOwn.rows().length>=3"), 'письма загрузились')
        # 2) связь с таблицей пропала: отметки «Неважные» и «Обработано» не доходят
        blocked={'n':0}
        async def route(rt):
            d=rt.request.post_data or ''
            if '"op":"set"' in d and '"mail"' in d: blocked['n']+=1; await rt.abort(); return
            await rt.continue_()
        await pg.route('**/exec*', route)
        await pg.evaluate(f"__mlQ.bulk({json.dumps(adv)},'minor')")
        await pg.evaluate(f"__mlQ.bulk({json.dumps(q)},'done')")
        await pg.wait_for_timeout(1500)
        ok(blocked['n']>=1, 'запрос отметки не дошёл (связь «оборвана»)')
        qq=await pg.evaluate("__mlQ.get()")
        ok(adv in qq and q in qq, f'отметки лежат на устройстве и ждут отправки ({len(qq)})')
        ok('minor' not in order(adv), 'в таблице пока нет (до этого исправления отметка так и терялась)')
        # обновили страницу — связь вернулась
        await pg.unroute('**/exec*', route)
        await pg.reload(); await pg.wait_for_timeout(2500)
        if await pg.query_selector('#fd-pass'):
            await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("__fd.go?__fd.go('mail'):document.querySelector('nav.tabs button[data-tab=\"mail\"]').click()")
        ok(await until(pg, "Object.keys(__mlQ.get()).length===0", 80), 'после обновления страницы отметки сами ушли в таблицу')
        o1, o2 = order(adv), order(q)
        ok(o1.get('minor')==1, f'«Неважные» сохранилось в таблице ({o1})')
        ok('done' in o2, f'«Обработано» сохранилось в таблице ({o2})')
        ok(await until(pg, f"(()=>{{ const r=__mlOwn.rows().find(x=>x.id==={json.dumps(adv)}); try{{ return JSON.parse(r.order||'{{}}').minor==1; }}catch(e){{ return false; }} }})()"), 'на экране письмо в «Неважных»')
        ok(not errs, 'нет ошибок JS '+str(errs[:2]))
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'провалов {len(fails)}')
    if fails: raise SystemExit(1)
asyncio.run(main())

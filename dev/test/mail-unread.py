"""Почта: число непрочитанных стоит у «Непрочитанные», а не у «Входящие» (ПК и меню телефона), меняется при прочтении."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE=os.environ.get('BASE','http://localhost:8787')
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=js.encode(), method='POST')).read().decode())
PX='k'*24
def m(uid, frm, sub, text, d): return {'uid':uid,'date':d,'from':{'n':frm,'a':frm.split()[0].lower()+'@ex.ru'},'to':[{'n':'','a':'frudom.ru@mail.ru'}],'cc':[],'replyTo':'','subject':sub,'msgid':f'<x{uid}@ex.ru>','inReply':'','refs':'','text':text,'html':'','atts':[]}
MSG=[m(1,'Комбинат','Заявка на 14.11','Прошу поставить:\nПомидоры 10 кг\nОгурцы 5 кг','2026-11-12T06:15:00.000Z'),
     m(2,'Банк','Выписка','Ваша выписка за день','2026-11-12T07:15:00.000Z'),
     m(3,'Поставщик','Прайс на неделю','Новые цены','2026-11-12T08:15:00.000Z')]
ACC=[{'id':'a1','email':'frudom.ru@mail.ru','name':'','ih':'imap.mail.ru','ip':993,'sh':'smtp.mail.ru','sp':465,'user':'frudom.ru@mail.ru','pass':'app-pass-mailru'}]
async def login(b, who, pw, W=1300, H=900, mob=False):
    ctx=await b.new_context(viewport={'width':W,'height':H}, has_touch=mob, is_mobile=mob); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(BASE+'/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    return ctx, pg, errs
async def until(pg, js, n=60):
    for _ in range(n):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(250)
    return False
async def main():
    ev("__mail={boxes:{'frudom.ru@mail.ru':{pass:'app-pass-mailru',uidv:5,msgs:%s}},sent:[]}; __tb={proxy:{key:'%s'}}; const P=PropertiesService.getScriptProperties(); P.setProperty('TB_PROXY', JSON.stringify({url:'https://functions.yandexcloud.net/dtest', key:'%s'})); P.setProperty('MAIL_ACC', JSON.stringify(%s)); P.deleteProperty('MAIL_SYNC_AT'); P.deleteProperty('MAIL_FOLDERS'); write_('mail', []); write_('mailtags', []); 1" % (json.dumps(MSG,ensure_ascii=False), PX, PX, json.dumps(ACC)))
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx,pg,errs=await login(b,'Даниил','1111')
        await pg.evaluate("location.hash='#pochta'"); await pg.wait_for_timeout(800)
        await pg.click('#ml [data-ml="sync"]'); ok(await until(pg,"document.querySelectorAll('#ml-list .mlr').length>=3"), 'письма загрузились')
        em="(k)=>{const e=document.querySelector(`#ml [data-mlf=${k}] em`); return e?e.textContent:''}"
        ok(await pg.evaluate(em,'in')=='' and await pg.evaluate(em,'unread')=='3', 'у «Входящие» числа нет, у «Непрочитанные» — 3')
        await pg.click('#ml-list .mlr >> nth=0'); await pg.wait_for_timeout(800)
        ok(await pg.evaluate(em,'unread')=='2', 'открыли письмо — стало 2')
        await pg.click('#ml [data-mlf="unread"]'); await pg.wait_for_timeout(400)
        ok(await pg.locator('#ml-list .mlr').count()==2 and await pg.evaluate(em,'unread')=='2', 'в папке столько же писем')
        await pg.locator('#ml .mlbar').screenshot(path='/tmp/claude-0/mlun.png')
        ok(not errs, f'ошибок нет {errs}'); await ctx.close()
        ctx,pg,errs=await login(b,'Даниил','1111',390,844,True)
        await pg.evaluate("location.hash='#pochta'"); ok(await until(pg,"document.querySelectorAll('#ml-list .mlr').length>=3"), 'телефон: письма есть')
        await pg.click('#ml-ab .mlib >> nth=0'); await pg.wait_for_timeout(600)
        d=await pg.evaluate("['in','unread'].map(k=>{const e=document.querySelector(`#ml-dr [data-f=${k}] em`); return e?e.textContent:''})")
        ok(d==['','2'], f'телефон, меню папок: {d}'); ok(not errs, f'ошибок нет {errs}')
        await b.close()
    print('ИТОГ:', 'всё хорошо' if not fails else fails); raise SystemExit(bool(fails))
asyncio.run(main())

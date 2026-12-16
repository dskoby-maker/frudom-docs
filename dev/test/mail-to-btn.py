"""Почта: маленькая кнопка-карандаш рядом с адресом в шапке письма открывает «Новое письмо» с этим адресом в «Кому» (16.12.2026).
У своего ящика кнопки нет; у Гриши (только чтение) — нет совсем."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')).read().decode())
MSG={'uid':1,'date':'2026-12-16T08:35:00.000Z','from':{'n':'Коннова Ольга','a':'o.konnova@greatcircus.ru'},'to':[{'n':'','a':'frudom.ru@mail.ru'}],'cc':[{'n':'Ольга К','a':'o.kozhokina@greatcircus.ru'}],'replyTo':'','subject':'ЦИРК. ЗАКАЗ','msgid':'<1@t>','inReply':'','refs':'','text':'Текст','html':'','atts':[]}
async def login(pg, who, pw):
    await pg.goto('http://localhost:8787/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"mail\"]').click()"); await pg.wait_for_timeout(2500)
    await pg.click('#ml-list [data-mlid]'); await pg.wait_for_timeout(800)
async def main():
    ev("__mail={boxes:{'frudom.ru@mail.ru':{pass:'p1',uidv:5,msgs:[%s]}},sent:[]};"
       " PropertiesService.getScriptProperties().setProperty('MAIL_ACC', JSON.stringify([{id:'mA',email:'frudom.ru@mail.ru',name:'ФД',ih:'imap.mail.ru',ip:993,sh:'smtp.mail.ru',sp:465,user:'frudom.ru@mail.ru',pass:'p1',uidv:'',last:0}]));"
       " PropertiesService.getScriptProperties().deleteProperty('MAIL_SYNC_AT'); write_('mail', []); write_('mailtags', []); mailSync_(true); 1" % json.dumps(MSG,ensure_ascii=False))
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W,nm in ((1300,'ПК'),(390,'телефон')):
            pg=await b.new_page(viewport={'width':W,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await login(pg,'Даниил','1111')
            to=await pg.evaluate("[...document.querySelectorAll('.mlmeta .mlto')].map(x=>x.dataset.to)")
            ok(to==['o.konnova@greatcircus.ru','o.kozhokina@greatcircus.ru'], f'{nm}: кнопки у отправителя и у копии, у своего ящика нет: {to}')
            await pg.screenshot(path=f'/tmp/mlto-{W}.png', clip={'x':0,'y':0,'width':W,'height':420})
            await pg.click('.mlmeta .mlto[data-to="o.kozhokina@greatcircus.ru"]'); await pg.wait_for_timeout(700)
            ok(await pg.evaluate("document.querySelector('#mlc-to') && document.querySelector('#mlc-to').value")=='o.kozhokina@greatcircus.ru', f'{nm}: открылось новое письмо с адресом в «Кому»')
            ok(await pg.evaluate("!!document.querySelector('.mlcomp h3, .mlpt') && /Новое письмо/.test(document.body.innerText)"), f'{nm}: заголовок «Новое письмо»')
            ok(not errs, f'{nm}: нет ошибок JS '+str(errs[:2])); await pg.close()
        pg=await b.new_page(viewport={'width':1300,'height':860}); await login(pg,'Гриша','3333')
        ok(await pg.evaluate("document.querySelectorAll('.mlmeta .mlto').length")==0, 'Гриша (только чтение): кнопок нет')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'провалов {len(fails)}')
asyncio.run(main())

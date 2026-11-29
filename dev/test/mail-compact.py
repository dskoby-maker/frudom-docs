"""Почта: «Обработано» и «Похоже на заявку» — компактно (ПК и телефон): «Обработано» одной строкой со «Снять»,
плашка заявки невысокая, без прокрутки вбок, кнопки работают (отметка ставится и снимается, «Не заявка» убирает плашку)."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def ev(js): return json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:8787/eval', data=js.encode(), method='POST')).read().decode())
PX='k'*24
MSG=lambda uid,subj,frm,txt: {'uid':uid,'date':'2026-11-2%dT0%d:00:00.000Z'%(uid%9, uid%9),'from':{'n':frm,'a':frm.lower().replace(' ','')+'@test.ru'},'to':[{'n':'','a':'frudom.ru@mail.ru'}],'cc':[],'replyTo':'','subject':subj,'msgid':'<%d@t>'%uid,'inReply':'','refs':'','text':txt,'html':'','atts':[]}
BOX=[MSG(1,'Заказ на 27.11.2026 ОП Комбинат питания МГУ столовая','Галицкий','Заявка: помидоры 10 кг, огурцы 5 кг. С уважением, Галицкий'), MSG(2,'Акт сверки','Бухгалтерия','Пришлите акт')]
async def main():
    ev("__mail={boxes:{'frudom.ru@mail.ru':{pass:'p1',uidv:5,msgs:%s}},sent:[]}; PropertiesService.getScriptProperties().setProperty('TB_PROXY', JSON.stringify({url:'https://functions.yandexcloud.net/dtest', key:'%s'})); __tb={proxy:{key:'%s'}};"
       " PropertiesService.getScriptProperties().setProperty('MAIL_ACC', JSON.stringify([{id:'mA',email:'frudom.ru@mail.ru',name:'ФД',ih:'imap.mail.ru',ip:993,sh:'smtp.mail.ru',sp:465,user:'frudom.ru@mail.ru',pass:'p1',uidv:'',last:0}]));"
       " PropertiesService.getScriptProperties().deleteProperty('MAIL_SYNC_AT'); write_('mail', []); write_('mailtags', []); mailSync_(true); 1" % (json.dumps(BOX,ensure_ascii=False), PX, PX))
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W,H in [(1300,900),(390,844)]:
            ev("write_('mail', read_('mail').map(r=>Object.assign(r,{order:'',read:''}))); 1")
            pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('nav.tabs button[data-tab=\"mail\"]').click()")
            await pg.wait_for_timeout(2500)
            await pg.evaluate("(()=>{ const r=__mlOwn.rows().find(x=>/Заказ на/.test(x.subject)); document.querySelector(`[data-mlid=\"${r.id}\"]`).click(); })()")
            await pg.wait_for_timeout(1200)
            if await pg.locator('#ml-view [data-ml="isord"]').count(): await pg.click('#ml-view [data-ml="isord"]'); await pg.wait_for_timeout(600)
            box=await pg.evaluate("(()=>{ const e=document.querySelector('#ml-view .mlordbox'); return e?e.getBoundingClientRect().height:0; })()")
            ok(0<box<= (200 if W<900 else 150), f'{W}: плашка «Похоже на заявку» компактная ({round(box)} px)')
            await pg.click('#ml-view .mlmk.mkok'); await pg.wait_for_timeout(600)
            d=await pg.evaluate("(()=>{ const e=document.querySelector('#ml-view .mldone'), x=e&&e.querySelector('.mlx'); if(!e) return null; const r=e.getBoundingClientRect(), q=x.getBoundingClientRect(); return {h:r.height, one: Math.abs((q.top+q.bottom)/2-(r.top+r.bottom)/2)<4}; })()")
            ok(d and d['h']<=44 and d['one'], f'{W}: «Обработано» — одна строка со «Снять» ({d})')
            sw=await pg.evaluate("(()=>{ const v=document.querySelector('#ml-view'); return v.scrollWidth<=v.clientWidth+1; })()"); ok(sw, f'{W}: без прокрутки вбок')
            await pg.screenshot(path=f'/tmp/claude-0/mlc-{W}.png')
            await pg.click('#ml-view .mldone .mlx'); await pg.wait_for_timeout(500)
            ok(await pg.locator('#ml-view .mldone').count()==0 and await pg.locator('#ml-view .mlst').count()==1, f'{W}: «Снять» убирает отметку')
            await pg.click('#ml-view .mlordbox [data-ml="notord"]'); await pg.wait_for_timeout(500)
            ok(await pg.locator('#ml-view .mlordbox').count()==0, f'{W}: «Не заявка» убирает плашку')
            await pg.click('#ml-view [data-ml="isord"]') if await pg.locator('#ml-view [data-ml="isord"]').count() else None
            await pg.wait_for_timeout(400)
            ok(not errs, f'{W}: нет ошибок JS {errs[:2]}'); await pg.close()
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'провалов {len(fails)}')
asyncio.run(main())

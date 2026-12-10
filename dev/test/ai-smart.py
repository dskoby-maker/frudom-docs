"""Помощник «как Claude»: режим «Умный» (Opus + размышления, кэш инструкции) / «Быстрый», руководство по сайту (site_manual),
полное письмо и вложение (mail_read), поиск в интернете (pause_turn, служебные блоки не тянутся в следующий вопрос)."""
import asyncio, os, re, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
BASE='http://localhost:8787'
HTML=re.sub(r'\}\)\(\);\s*</script>', 'window.T={ev:s=>eval(s)};})();</script>', urllib.request.urlopen(BASE+'/page').read().decode(), count=1)
MAN=open(os.path.join(os.path.dirname(__file__),'../../AGENTS.md'),encoding='utf8').read()
def srv(js): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=js.encode(), method='POST')).read().decode()
def J(s):
    v=json.loads(s)
    return json.loads(v) if isinstance(v,str) else v
FAKE = r"""__chatLog=[]; __chat=function(bd){ const last=bd.messages[bd.messages.length-1];
  if(last.role==='user' && typeof last.content==='string' && last.content.indexOf('курс')>=0)
    return {content:[{type:'server_tool_use',id:'srv1',name:'web_search',input:{query:'курс'}},{type:'web_search_tool_result',tool_use_id:'srv1',content:[{type:'web_search_result',url:'https://x.ru',title:'x',encrypted_content:'zzz'}]}],stop_reason:'pause_turn'};
  if(last.role==='assistant') return {content:[{type:'text',text:'Курс 100 ₽',citations:[{type:'web_search_result_location',url:'https://x.ru',title:'x',encrypted_index:'q',cited_text:'100'}]}],stop_reason:'end_turn',usage:{input_tokens:1,output_tokens:1,server_tool_use:{web_search_requests:1}}};
  return {content:[{type:'text',text:'Готово.'}],stop_reason:'end_turn'}; }; 'ok'"""
async def main():
    srv("PropertiesService.getScriptProperties().setProperty('CLAUDE_KEY','sk-ant-test-key-000000000000'); 'ok'"); srv(FAKE)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in (1300, 390):
            pg=await b.new_page(viewport={'width':W,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.route(BASE+'/page', lambda r: r.fulfill(status=200, body=HTML, content_type='text/html; charset=utf-8'))
            await pg.add_init_script("window.__acManual="+json.dumps(MAN)+"; try{localStorage.removeItem('frudom-acmode')}catch(e){}")
            await pg.goto(BASE+'/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            ev=lambda s: pg.evaluate("s=>T.ev(s)", s)
            if W==1300:
                m=await ev("AC_RUN.site_manual({query:'умная проверка количества много'})")
                ok(m['found']>0 and any('Умная проверка' in x['text'] for x in m['parts']), f'руководство: умная проверка ({m["found"]} кусков, {[x["section"] for x in m["parts"]][:3]})')
                m2=await ev("AC_RUN.site_manual({query:'Астория предоплата самовывоз'})"); ok(any('АСТОРИЯ' in x['text'] or 'Астори' in x['text'] for x in m2['parts']), 'руководство: заказчик Астория')
                sz=sum(len(x['text']) for x in m['parts']); ok(sz<=16000, f'ответ руководства не огромный: {sz}')
                m3=await ev("AC_RUN.site_manual({query:'перевзвешивание отмена', more:1})"); ok('parts' in m3, 'руководство: «ещё»')
                r=await ev("""(async()=>{ ML.rows=[{id:'m1',subject:'Заявка на 10.12',from:'a@b.ru',fromName:'Цирк',atts:JSON.stringify([{n:'z.txt',m:'text/plain'}])}];
                  mlBodyGet=async()=>null; mlBodyFetch=async()=>({text:'Добрый день, заявка во вложении'}); mlAttLoad=async()=>new File(['Огурцы 5 кг'],'z.txt',{type:'text/plain'});
                  const a=await AC_RUN.mail_read({id:'m1'}), b2=await AC_RUN.mail_read({id:'m1', attachment:0}); return {a,b2}; })()""")
                ok('заявка во вложении' in r['a']['text'] and r['a']['attachments'][0]['name']=='z.txt', 'письмо целиком и список вложений')
                ok('Огурцы 5 кг' in r['b2'].get('attachment_text',''), f'вложение прочитано: {r["b2"]}')
                ok(len(await ev("JSON.stringify(AC_TOOLS)"))<24000, 'описание инструментов в пределах')
                ok('site_manual' in await ev("acSystem()") and 'web_search' in await ev("acSystem()"), 'инструкция про руководство и интернет')
            await pg.evaluate("document.querySelector('#fd-app nav.tabs [data-tab=\"ai\"]').click()"); await pg.wait_for_selector('#ac-pan:not([hidden])')
            ok((await pg.inner_text('#ac-pan [data-acmode] .on')).strip()=='Умный', f'{W}: по умолчанию «Умный»')
            srv("__chatLog=[]; 'ok'")
            await pg.fill('#ac-in', 'Какой курс доллара?'); await pg.keyboard.press('Enter')
            await pg.wait_for_function("document.querySelector('#ac-list').innerText.includes('Курс 100')", timeout=20000)
            log=J(srv("JSON.stringify(__chatLog)"))
            ok(len(log)==2 and log[1]['messages'][-1]['role']=='assistant', f'{W}: после pause_turn — продолжение ({len(log)} запросов)')
            q=log[0]; ok(q['model']=='claude-opus-5-5' and q.get('thinking',{}).get('budget_tokens',0)>=1024, f'{W}: Opus с размышлениями')
            ok(isinstance(q['system'],list) and q['system'][0].get('cache_control'), f'{W}: инструкция в кэше')
            ok(any(t.get('type','').startswith('web_search') for t in q['tools']), f'{W}: есть поиск в интернете')
            await pg.click('#ac-pan [data-acm="fast"]'); ok((await pg.inner_text('#ac-pan [data-acmode] .on')).strip()=='Быстрый', f'{W}: переключился на «Быстрый»')
            srv("__chatLog=[]; 'ok'")
            await pg.fill('#ac-in', 'Спасибо'); await pg.keyboard.press('Enter')
            await pg.wait_for_function("document.querySelector('#ac-list').innerText.includes('Готово.')", timeout=20000)
            q=J(srv("JSON.stringify(__chatLog)"))[0]
            ok(q['model']=='claude-sonnet-5-5' and 'thinking' not in q, f'{W}: «Быстрый» — Sonnet без размышлений')
            hist=json.dumps(q['messages'],ensure_ascii=False); ok('web_search_tool_result' not in hist and 'encrypted' not in hist, f'{W}: старые результаты поиска не тянутся')
            await pg.click('#ac-pan [data-acm="smart"]')
            ok(await pg.evaluate("document.documentElement.scrollWidth")<=W, f'{W}: без прокрутки вбок')
            ok(not errs, f'{W}: без ошибок {errs[:2]}'); await pg.close()
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
    if fails: raise SystemExit(1)
asyncio.run(main())

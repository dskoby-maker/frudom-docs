"""«Сначала Claude» (Code.gs ≥ 63): с ключом Claude чтение идёт в Claude (заявки — sonnet, категории — haiku), Gemini — запасной;
голосовые — сразу в Gemini; выключатель в «Данные» → «ИИ»; кончились деньги Claude — прочитает Gemini. Сервер с AI_FAKE, на чистом сервере."""
import asyncio, os, json, urllib.request
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
API='http://localhost:8787/exec'; PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
def call(**p):
    body=json.dumps(dict(key='1111',user='Даниил',**p)).encode()
    return json.loads(urllib.request.urlopen(urllib.request.Request(API,data=body,method='POST')).read())
def rd(**p): return call(action='aiRead',**p)
async def main():
    call(action='aiCfg',op='key',prov='gemini',gkey='AQ.Ab8RN6test-key_1234567890abcd')
    r=rd(kind='order',mime='image/png',data=PNG); ok(r.get('ok') and r.get('model')=='gemini-flash-latest', f'без ключа Claude — Gemini: {r.get("model")}')
    call(action='aiCfg',op='key',prov='claude',gkey='sk-ant-good-key-0000000000000')
    r=rd(kind='order',mime='image/png',data=PNG); ok(r.get('model')=='claude-sonnet-5-5', f'заявка-фото → Claude Sonnet: {r.get("model")}')
    r=rd(kind='order',mime='application/pdf',data=PNG); ok(r.get('model')=='claude-sonnet-5-5', f'PDF → Claude: {r.get("model")}')
    r=rd(kind='cat',text='Огурцы маринованные'); ok(r.get('model')=='claude-haiku-5-5', f'категории → Claude Haiku: {r.get("model")}')
    r=rd(kind='order',mime='audio/ogg',data=PNG); ok(r.get('model')=='gemini-flash-latest', f'голосовое → сразу Gemini: {r.get("model")}')
    r=rd(kind='order',mime='image/heic',data=PNG); ok(r.get('model')=='gemini-flash-latest', f'HEIC → сразу Gemini: {r.get("model")}')
    c=call(action='aiCfg',op='get')['cfg']; c['cf']=False; ok(call(action='aiCfg',op='set',cfg=c).get('ok'), 'выключили «Сначала Claude»')
    r=rd(kind='order',mime='image/png',data=PNG); ok(r.get('model')=='gemini-flash-latest', f'выключено → как в настройках (Gemini): {r.get("model")}')
    c['cf']=True; call(action='aiCfg',op='set',cfg=c)
    call(action='aiCfg',op='key',prov='claude',gkey='sk-ant-poor-key-00000000000')
    r=rd(kind='order',mime='image/png',data=PNG); ok(r.get('ok') and r.get('model')=='gemini-flash-latest', f'у Claude кончились деньги — прочитал Gemini: {r.get("model")}')
    call(action='aiCfg',op='key',prov='claude',gkey='sk-ant-good-key-0000000000000')
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for W in (1300,390):
            pg=await b.new_page(viewport={'width':W,'height':860}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('[data-tab=data]').click()"); await pg.wait_for_timeout(1500)
            st=(await pg.text_content('#ai-box .bk-st')).strip(); ok('сначала Claude' in st, f'{W}: плашка «сначала Claude»: {st[:90]}')
            ok(await pg.is_checked('#ai-cf'), f'{W}: выключатель включён')
            t=await pg.text_content('#ai-box .ai-cfl'); ok('claude-sonnet-5-5' in t and 'только Gemini' in t, f'{W}: видно, какой ИИ что читает')
            ok(await pg.evaluate('document.documentElement.scrollWidth')<=W, f'{W}: без прокрутки вбок')
            if W==1300:
                await pg.uncheck('#ai-cf'); await pg.click('#ai-save'); await pg.wait_for_timeout(1500)
                ok(call(action='aiCfg',op='get')['cfg']['cf']==False, 'выключатель сохраняется с сайта')
                await pg.check('#ai-cf'); await pg.click('#ai-save'); await pg.wait_for_timeout(1500)
                ok(call(action='aiCfg',op='get')['cfg']['cf']==True, 'и включается обратно')
            ok(not errs, f'{W}: без ошибок {errs}'); await pg.close()
        await b.close()
    print('ОШИБОК:',len(fails)); raise SystemExit(1 if fails else 0)
asyncio.run(main())

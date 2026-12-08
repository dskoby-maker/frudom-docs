"""Почта готова заранее (08.12.2026): после входа ящики проверяются в фоне, даже если «Почту» не открывали;
открыли «Почту» — письма сразу, без новой проверки. Гриша — без фоновой проверки. Запускать после mail.py на том же сервере (там подключены ящики)."""
import asyncio, os, json
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
async def run(b, who, pw):
    pg=await (await b.new_context(viewport={'width':1300,'height':900})).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); ops=[]
    def onreq(r):
        try:
            d=json.loads(r.post_data or '{}')
            if d.get('action')=='mail': ops.append(d.get('op'))
        except Exception: pass
    pg.on('request', onreq)
    await pg.goto('http://localhost:8787/page'); await pg.click(f'#fd-who [data-who="{who}"]'); await pg.fill('#fd-pass',pw); await pg.click('#fd-enter'); await pg.wait_for_timeout(7000)
    return pg, ops, errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        pg,ops,errs=await run(b,'Даниил','1111')
        ok('sync' in ops, f"Даниил: ящики проверены в фоне, «Почту» не открывал ({ops})")
        n=len(ops); await pg.evaluate("document.querySelector('nav.tabs button[data-tab=mail]').click()"); await pg.wait_for_timeout(1500)
        ok(await pg.evaluate("document.querySelectorAll('#ml-list .mlr').length")>0, "открыл «Почту» — письма сразу")
        ok('sync' not in ops[n:], f"при открытии «Почты» ящики заново не проверялись ({ops[n:]})")
        ok(not errs, f"без ошибок {errs[:2]}")
        pg2,ops2,errs2=await run(b,'Гриша','3333')
        ok('sync' not in ops2, f"Гриша: фоновой проверки нет ({ops2})")
        await b.close()
    print("ИТОГ:", "ошибок нет" if not fails else f"ошибок: {len(fails)}")
asyncio.run(main())

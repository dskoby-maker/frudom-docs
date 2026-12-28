"""PDF: загрузка личных шрифтов, сохранение в браузере и встраивание в скачанный PDF."""
import asyncio, os, http.server, threading
from pathlib import Path
from reportlab.pdfgen import canvas
from pypdf import PdfReader
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
LIB = Path(os.environ.get("LIB", "/tmp/pdft"))
OUT = Path(os.environ.get("SHOTS", "/tmp/pdft/out"))
OUT.mkdir(parents=True, exist_ok=True)
SRC = OUT / "font-upload.pdf"
c = canvas.Canvas(str(SRC), pagesize=(595, 842))
c.setFont("Helvetica", 16)
c.drawString(70, 650, "Font upload test")
c.save()

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a):
        pass

async def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_port}/pdf/tilda_editor.html"
    async def route(r):
        u = r.request.url
        nm = LIB / "node_modules"
        if "pdf.js/" in u:
            p = nm / "pdfjs-dist/build" / u.split("/")[-1]
        elif "fontkit" in u:
            p = LIB / "fontkit.mjs"
            if not p.exists():
                umd = nm / "@pdf-lib/fontkit/dist/fontkit.umd.min.js"
                if umd.exists():
                    body = "const module={exports:{}}; const exports=module.exports;\n" + umd.read_text(encoding="utf-8") + "\nexport default module.exports;"
                    return await r.fulfill(body=body, content_type="text/javascript", headers={"access-control-allow-origin": "*"})
                print("Fontkit files:", list((nm / "@pdf-lib/fontkit/dist").glob("*")), flush=True)
                return await r.continue_()
        elif "pdf-lib" in u:
            p = LIB / "pdf-lib.mjs"
            if not p.exists(): p = nm / "pdf-lib/dist/pdf-lib.esm.min.js"
        else:
            return await r.abort()
        if not p.exists(): return await r.continue_()
        await r.fulfill(path=str(p), content_type="text/javascript", headers={"access-control-allow-origin": "*"})
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        for width, height in ((1300, 900), (390, 844)):
            ctx = await browser.new_context(viewport={"width": width, "height": height}, accept_downloads=True, has_touch=width < 700)
            await ctx.route("https://cdn**/**", route)
            await ctx.route("https://dskoby-maker.github.io/**", lambda r: r.fulfill(path=str(ROOT / r.request.url.split("/frudom-docs/")[1]), headers={"access-control-allow-origin": "*"}))
            pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: print("BROWSER:", m.text, flush=True) if m.type == "error" else None)
            pg.on("requestfailed", lambda r: print("REQUEST FAILED:", r.url, r.failure, flush=True))
            async def open_line():
                await pg.goto(url)
                await pg.set_input_files("#pdfInput", str(SRC))
                await pg.wait_for_function("window.__pdfText?.lines().length > 0", timeout=25000)
                await pg.locator(".tline").first.click()
                await pg.locator("#txBar").wait_for(state="visible")
            await open_line()
            sel = pg.locator("[data-tb=font]")
            assert await sel.input_value() == "arimo"
            async with pg.expect_file_chooser() as fc:
                await sel.select_option("__upload")
            await (await fc.value).set_files(str(ROOT / "pdf/fonts/tinos-r.ttf"))
            await pg.wait_for_function("document.querySelector('[data-tb=font]').value.startsWith('u') || document.querySelector('.tb-src').textContent.includes('Не удалось')", timeout=25000)
            assert (await sel.input_value()).startswith("u"), await pg.locator("#status").text_content()
            key = await sel.input_value()
            assert await pg.locator("[data-tb=b]").is_disabled()
            assert await pg.locator("[data-tb=i]").is_disabled()
            assert await pg.locator(".tedit.on").evaluate("(e) => e.style.fontFamily.includes('fdtx-u')")
            assert await pg.locator("[data-tb=font] optgroup option").count() == 1
            await pg.locator(".tedit.on").fill("Проверка шрифта 123")
            await pg.screenshot(path=str(OUT / f"font-{width}.png"))
            assert await pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
            await pg.locator("[data-tb=ok]").click()
            async with pg.expect_download(timeout=30000) as dl:
                await pg.click("#download")
            dest = OUT / f"font-{width}.pdf"
            await (await dl.value).save_as(str(dest))
            assert "Проверка шрифта 123" in PdfReader(str(dest)).pages[0].extract_text()
            await open_line()
            await pg.wait_for_function("(key)=>[...document.querySelector('[data-tb=font]').options].some(o=>o.value===key)", arg=key)
            await sel.select_option(key)
            await pg.wait_for_function("(key)=>__pdfText.cur()?.ed.font === key+'-r'", arg=key)
            print(f"OK {width}: импорт, кириллица в PDF и сохранение после обновления", flush=True)
            # Импорт копии с другим именем после переключения на встроенный шрифт.
            await sel.select_option("arimo")
            await pg.wait_for_function("__pdfText.cur()?.ed.font === 'arimo-r'")
            async with pg.expect_file_chooser() as again:
                await sel.select_option("__upload")
            await (await again.value).set_files({"name":"duplicate.ttf","mimeType":"font/ttf","buffer":(ROOT / "pdf/fonts/tinos-r.ttf").read_bytes()})
            await pg.wait_for_timeout(600)
            print("Повтор:", await sel.input_value(), await pg.locator("#status").text_content(), await pg.locator(".tb-src").text_content(), flush=True)
            await pg.wait_for_function("(key)=>__pdfText.cur()?.ed.font === key+'-r'", arg=key, timeout=8000)
            async with pg.expect_file_chooser() as bad:
                await sel.select_option("__upload")
            await (await bad.value).set_files({"name":"bad.ttf","mimeType":"font/ttf","buffer":b"invalid"})
            await pg.wait_for_timeout(600)
            print("Неверный файл:", await pg.locator("#status").text_content(), await pg.locator(".tb-src").text_content(), flush=True)
            await pg.wait_for_function("document.getElementById('status').textContent.includes('Не удалось добавить шрифт') || document.querySelector('.tb-src').textContent.includes('Не удалось')", timeout=8000)
            assert await sel.input_value() == key
            assert await pg.locator("[data-tb=font] optgroup option").count() == 1
            assert not errs, errs
            print(f"OK {width}: импорт, кириллица в PDF, сохранение после обновления, проверка ошибок")
            await ctx.close()
        await browser.close()
    print("ПРОВАЛОВ: 0")

asyncio.run(main())

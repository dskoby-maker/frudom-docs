"""Отдельный счёт «По товарам»: сумма строки = сумме этих строк в накладных (каждая округлена отдельно),
а не кол-во × цена одним округлением. Случай цирка за ноябрь 2026: тыква 6,5 и 5,5 кг × 90,95 — в накладных 591,18 + 500,23 = 1 091,41,
одной строкой 12 × 90,95 = 1 091,40. Правка количества/цены руками — снова кол-во × цена."""
import asyncio, os, json, urllib.request, datetime
from playwright.async_api import async_playwright
fails=[]
def ok(c,m): print(('OK  ' if c else 'FAIL'),m); (None if c else fails.append(m))
def rows(sheet):
    d=json.load(urllib.request.urlopen('http://localhost:8787/dump')).get(sheet) or [[]]; h=d[0]; return [dict(zip(h,r)) for r in d[1:] if any(str(x) for x in r)]
TAB="(t=>{document.querySelector('nav.tabs button[data-tab=\"doc\"]').click(); document.querySelector('nav.tabs button[data-tab=\"'+t+'\"]').click()})"
t=datetime.date.today(); pm_end=t.replace(day=1)-datetime.timedelta(days=1); pm=pm_end.replace(day=1)
D1=(pm+datetime.timedelta(days=3)).isoformat(); D2=(pm+datetime.timedelta(days=9)).isoformat()
async def mkdoc(pg, jid, date, lines):
    ls=','.join(f"{{productId:'{a}',qty:'{q}',price:'{p}'}}" for a,q,p in lines)
    await pg.evaluate(f"(()=>{{const D=__fd.D(); Object.assign(D.draft,{{id:'{jid}', customerId:window.__cid, branchId:'', number:'', date:'{date}', lines:[{ls}]}}); }})()")
    await pg.evaluate(TAB+"('doc')"); await pg.wait_for_timeout(300); await pg.click('#d-save'); await pg.wait_for_timeout(1300)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctx=await b.new_context(viewport={'width':1300,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(()=>{const D=__fd.D(), c=D.customers.find(c=>c.id!=='private-buyer'); window.__cid=c.id;
          D.prices[c.id]=D.prices[c.id]||{}; [['k-ty','Тыква','90.95'],['k-ka','Кабачки','165.75']].forEach(([id,n,pr])=>{ D.products.push({id, name:n, code:'', unit:'кг', country:'', price:pr}); D.prices[c.id][id]=pr; }); })()""")
        await mkdoc(pg,'kp1',D1,[('k-ty','6.5','90.95'),('k-ka','7','165.75')])
        await mkdoc(pg,'kp2',D2,[('k-ty','5.5','90.95'),('k-ka','5.9','165.75')])
        js=[r for r in rows('Журнал') if r.get('ID') in ('kp1','kp2') or r.get('id') in ('kp1','kp2')]
        jsum=round(sum(float(str(r.get('Сумма') or r.get('sum') or 0).replace(',','.')) for r in js),2)
        await pg.evaluate(TAB+"('doc')"); await pg.click('#inv-all'); await pg.wait_for_timeout(500)
        await pg.click('#inv-new'); await pg.wait_for_timeout(400)
        await pg.select_option('#inv-dlg select[data-f="customerId"]', await pg.evaluate("window.__cid")); await pg.wait_for_timeout(250)
        await pg.click('#inv-dlg [data-rpg="invform"]'); await pg.wait_for_timeout(250); await pg.locator('.rgp .pvrpc').first.click(); await pg.wait_for_timeout(400)
        L=await pg.evaluate("__inv.st().lines.map(x=>[x.name,x.qty,x.price,x.fx||''])")
        ok(['Тыква','12','90.95','1091.41'] in L, f'тыква 12 кг — сумма из накладных 1 091,41: {L}')
        ok(['Кабачки','12.9','165.75',''] in L, f'кабачки 7 + 5,9 — копейки сходятся сами, своей суммы не нужно: {L}')
        tot=(await pg.text_content('#inv-tot')).replace(' ',' ')
        ok(fmt(1091.41+2138.18) in tot, f'итого = сумма накладных {fmt(1091.41+2138.18)}: {tot} (журнал: {jsum})')
        await pg.click('#inv-dlg [data-invsave="1"]'); await pg.wait_for_timeout(900)
        pv=(await pg.text_content('#pv-pages')).replace(' ',' ')
        ok('1 091,41' in pv and fmt(1091.41+2138.18) in pv, 'в печатном счёте тыква 1 091,41 и итог как у накладных')
        await pg.click('#pv-close'); await pg.wait_for_timeout(400)
        inv=[r for r in rows('Счета на оплату')]; s=inv[-1] if inv else {}
        ok(any(str(v).replace(',','.')=='3229.59' for v in s.values()), f'в таблице сумма счёта 3229.59')
        # правка руками — снова кол-во × цена
        await pg.evaluate("__inv.edit(__inv.rows().slice(-1)[0].id)"); await pg.wait_for_timeout(500)
        i=await pg.evaluate("__inv.st().lines.findIndex(x=>x.name==='Тыква')")
        q=pg.locator(f'#inv-dlg .invln[data-i="{i}"] [data-k="qty"]'); await q.fill('12'); await pg.wait_for_timeout(200)
        fx=await pg.evaluate(f"__inv.st().lines[{i}].fx")
        s2=(await pg.text_content(f'#inv-dlg .invln[data-i="{i}"] .invlsum')).replace(' ',' ')
        ok(fx is None and '1 091,40' in s2, f'после правки количества руками — 12 × 90,95 = 1 091,40: {s2}')
        ok(not errs, f'ошибок JS: {errs}')
        await b.close()
def fmt(x): return f"{x:,.2f}".replace(',',' ').replace('.',',')
asyncio.run(main()); print('ИТОГ:', 'всё ок' if not fails else f'{len(fails)} ошибок')

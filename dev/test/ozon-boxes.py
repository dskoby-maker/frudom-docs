"""Озон → «Поставки» → «Коробки и этикетки» (16.12.2026): вставить свою таблицу коробок, сайт сопоставляет товары,
исправляет состав заявки, ставит срок годности, создаёт коробки и подписывает этикетки товаром.
Тестовый Озон — __oz.apiFn (ответ по телу запроса). Чистый тестовый сервер. PH=1 — телефон.
Нужны: PDFJS_DIR (pdfjs-dist 3.11.174 build), PDFLIB (pdf-lib.min.js), FONTKIT (fontkit.umd.js), LBLPDF — PDF этикеток Озона на 29 коробок
с номерами 1022133138908000…936000 (файл в репозиторий не класть)."""
import asyncio, os, json, urllib.request, base64, re
from playwright.async_api import async_playwright
BASE=f"http://localhost:{os.environ.get('PORT','8787')}"; fails=[]
PJ=os.environ.get('PDFJS_DIR','/tmp/libs/pdfjs-dist-3.11.174/package/build'); PDFLIB=os.environ.get('PDFLIB','/tmp/libs/pdf-lib-1.17.1/package/dist/pdf-lib.min.js')
FK=os.environ.get('FONTKIT','/tmp/libs/pdf-lib-fontkit-1.1.1/package/dist/fontkit.umd.js'); LBL=os.environ.get('LBLPDF','')
FONT=os.path.join(os.path.dirname(__file__),'..','..','pdf','fonts','arimo-b.ttf')
def ok(c,m): print(('✓ ' if c else '✗ ')+m); (None if c else fails.append(m))
def ev(code): return urllib.request.urlopen(urllib.request.Request(BASE+'/eval', data=code.encode(), method='POST')).read().decode()
def evj(code): return json.loads(json.loads(ev("JSON.stringify("+code+")")))
TABLE="Наименование\tк-во коробок\tв коробке шт\tВсего шт\tцена\tСумма\nКомпот 1кг\t2\t8\t16\t120\t1920\nКурага 1кг\t9\t4\t36\t220\t7920\n\t2\t8\t16\t220\t3520\n\t1\t5\t5\t220\t1100\nОреховая смесь 800г\t1\t19\t19\t290\t5510\nОреховая смесь 900г\t4\t18\t72\t320\t23040\n\t1\t13\t13\t320\t4160\nФисташка 900\t1\t4\t4\t1220\t4880\nнут 900\t6\t9\t54\t100\t5400\n\t2\t8\t16\t100\t1600\n\t\t\t0\t\t0\n"
FN=r"""
(function(){ const S=globalThis.__ozbx={bundle:'b-0', calls:[], cg:[], ver:0};
  const P={c:{sku:'111',offer_id:'Компотная смесь 1 кг',name:'Компотная смесь высшего сорта 1 кг'}, k:{sku:'222',offer_id:'курага 1 кг',name:'Курага Натуральная 1кг Высший Сорт Без Косточки'},
    n8:{sku:'333',offer_id:'207001109',name:'Ореховая смесь с изюмом натуральная 800гр'}, n9:{sku:'444',offer_id:'ореховая смесь 900',name:'Ореховая смесь с изюмом натуральная 900гр'},
    f:{sku:'555',offer_id:'фисташки 900',name:'Фисташки жареные соленые США'}, t:{sku:'666',offer_id:'нут 900',name:'Нут сырой крупный для хумуса и проращивания, Индия, 900 г'}};
  S.items={'b-0':[[P.c,16],[P.k,57],[P.n8,1],[P.f,4],[P.t,70]]};
  const bySku=Object.fromEntries(Object.values(P).map(x=>[x.sku,x])), byArt=Object.fromEntries(Object.values(P).map(x=>[x.offer_id,x]));
  const it=L=>({items:L.map(([p,q])=>({sku:+p.sku, offer_id:p.offer_id, name:p.name, quantity:q})), total_count:L.length, has_next:false});
  globalThis.__oz.apiFn=(pth,b)=>{ S.calls.push(pth);
    if(pth==='/v3/supply-order/list') return {order_ids:[601], last_id:''};
    if(pth==='/v3/supply-order/get') return {orders:[{order_id:601, order_number:'2000078900878', created_date:new Date().toISOString(), state:'DATA_FILLING',
      timeslot:{timeslot:{from:new Date(Date.now()+864e5).toISOString(), to:new Date(Date.now()+864e5+36e5).toISOString()}}, dropoff_warehouse:{name:'МОСКВА_АППЗ_97'},
      supplies:[{supply_id:9101, bundle_id:S.bundle, state:'DATA_FILLING', storage_warehouse:{name:'Москва'}}]}]};
    if(pth==='/v1/supply-order/bundle'){ const id=(b.bundle_ids||[])[0]; if(S.items[id]) return it(S.items[id]); const c=S.cg.find(x=>x.bundle_id===id); return c?it([[bySku[c.sku],c.q]]):{items:[]}; }
    if(pth==='/v3/product/list') return {result:{items:Object.values(P).map((x,i)=>({product_id:700+i, offer_id:x.offer_id})), last_id:''}};
    if(pth==='/v3/product/info/list') return {items:Object.values(P).map((x,i)=>({id:700+i, offer_id:x.offer_id, name:x.name, sku:+x.sku}))};
    if(pth==='/v1/supply-order/content/update'){ S.upd=b; const nb='b-'+(++S.ver); S.items[nb]=(b.items||[]).map(x=>[bySku[String(x.sku)], x.quantity]); S.bundle=nb; return {operation_id:'op-upd'}; }
    if(pth==='/v1/supply-order/content/update/status') return {status:'SUCCESS'};
    if(pth==='/v1/cargoes/create'){ (S.creates=S.creates||[]).push(b); if(b.delete_current_version) S.cg=[]; S.pend=b.cargoes; return {operation_id:'op-cg'+S.creates.length}; }
    if(pth==='/v2/cargoes/create/info'){ const res=(S.pend||[]).map(c=>{ const id=1022133138908000+S.cg.length*1000; const z=c.value.items[0]; S.cg.push({cargo_id:id, bundle_id:'cb-'+id, sku:byArt[z.offer_id].sku, q:z.quantity, exp:z.expires_at}); return {key:c.key, value:{cargo_id:id}}; }); S.pend=[]; return {status:'SUCCESS', result:{cargoes:res}}; }
    if(pth==='/v1/cargoes/get') return {supply:[{supply_id:9101, cargoes:S.cg.map(c=>({cargo_id:c.cargo_id, bundle_id:c.bundle_id, type:'BOX'}))}]};
    if(pth==='/v1/cargoes-label/create') return {operation_id:'op-lbl'};
    if(pth==='/v1/cargoes-label/get') return {status:'SUCCESS', result:{file_guid:'abcdef-0123'}};
    return null; };
  return 1; })()
"""
async def main():
    ph=os.environ.get('PH')=='1'; vw=(390,844) if ph else (1300,900)
    oz={'keys':{'123456':'aaaa-bbbb-cccc-dddd-eeee-ffff'},'types':{'types':[]},'days':{},'api':{}, 'pdfPath':'/v1/cargoes-label/file/abcdef-0123'}
    if LBL: oz['pdfB64']=base64.b64encode(open(LBL,'rb').read()).decode()
    ev("__oz="+json.dumps(oz, ensure_ascii=False)+"; __ozCalls=[]; 1"); ev(FN)
    fkw=open(FK,encoding='utf-8').read()
    fkmod="const module={exports:{}}; const exports=module.exports; (function(){"+fkw+"}).call(globalThis); export default (module.exports.default||module.exports||globalThis.fontkit);"
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get("BROWSER_EXECUTABLE_PATH"))
        ctxb=await b.new_context(viewport={'width':vw[0],'height':vw[1]}, accept_downloads=True); pg=await ctxb.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/pdf.js/*/pdf.min.js', lambda r: r.fulfill(path=PJ+'/pdf.min.js', content_type='text/javascript'))
        await pg.route('**/pdf.js/*/pdf.worker.min.js', lambda r: r.fulfill(path=PJ+'/pdf.worker.min.js', content_type='text/javascript'))
        await pg.route('**/pdf-lib.min.js', lambda r: r.fulfill(path=PDFLIB, content_type='application/javascript'))
        await pg.route('**/fontkit@*/**', lambda r: r.fulfill(body=fkmod, content_type='text/javascript', headers={'Access-Control-Allow-Origin':'*'}))
        await pg.route('**/pdf/fonts/arimo-b.ttf', lambda r: r.fulfill(path=FONT, content_type='font/ttf', headers={'Access-Control-Allow-Origin':'*'}))
        await pg.goto(BASE+'/page'); await pg.evaluate("try{indexedDB.deleteDatabase('frudom-ozon'); Object.keys(localStorage).filter(k=>/frudom-oz|frudom-ozbx/.test(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}"); await pg.reload()
        await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelector('nav.tabs button[data-tab=ozon]').click()"); await pg.wait_for_timeout(800)
        await pg.click('#oz .ozmore>summary'); await pg.click('#oz [data-oz="keys"]'); await pg.wait_for_timeout(400)
        box=pg.locator('#fd-dcard [data-ozks]').first
        await box.locator('.ozkc').fill('123456'); await box.locator('.ozkk').fill('aaaa-bbbb-cccc-dddd-eeee-ffff'); await box.locator('[data-ozkey="save"]').click(); await pg.wait_for_timeout(2500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#oz [data-ozv2="sup"]'); await pg.wait_for_timeout(3000)
        card=pg.locator('#oz .ozsv[data-ozsupo="601"]'); ok(await card.count()==1, 'заявка в списке')
        await card.click(); await pg.wait_for_timeout(300)
        ok(await pg.locator('#oz [data-ozbx="601"]').count()==1, 'кнопка «Коробки и этикетки»')
        await pg.click('#oz [data-ozbx="601"]'); await pg.wait_for_timeout(800)
        ok(await pg.locator('#fd-dcard #ozb').count()==1, 'окно открылось')
        t=await pg.inner_text('#fd-dcard #ozb'); ok('в заявке 148 шт' in t, f'в заявке 148 шт')
        await pg.fill('#ozb-txt', TABLE); await pg.click('#fd-dcard [data-ozb="parse"]'); await pg.wait_for_timeout(1500)
        rows=await pg.evaluate("__ozb.st.rows.map(r=>[r.txt,r.n,r.q,r.sku])")
        ok(len(rows)==10, f'разобрано 10 строк {len(rows)}')
        exp={'Компот 1кг':'111','Курага 1кг':'222','Ореховая смесь 800г':'333','Ореховая смесь 900г':'444','Фисташка 900':'555','нут 900':'666'}
        ok(all(exp[r[0]]==r[3] for r in rows), f'товары подобраны сами (в т.ч. 900 г из магазина) {rows}')
        P=await pg.evaluate("(()=>{const P=__ozb.plan(); return {b:P.boxes,t:P.total,d:P.diff.map(e=>[e.sku,e.have,e.want])}})()")
        ok(P['b']==29 and P['t']==251, f'29 коробок, 251 шт {P}')
        ok(sorted(P['d'])==[['333',1,19],['444',0,85]], f'расхождения 800 г 1→19, 900 г 0→85 {P["d"]}')
        t=await pg.inner_text('#fd-dcard #ozb'); ok('добавится в заявку' in t, 'ореховая 900 г — «добавится в заявку»')
        await pg.click('#fd-dcard [data-ozb="fix"]'); await pg.wait_for_timeout(200)
        ok('Точно?' in await pg.inner_text('#fd-dcard [data-ozb="fix"]'), 'исправление — в два нажатия')
        await pg.click('#fd-dcard [data-ozb="fix"]'); await pg.wait_for_timeout(5000)
        upd=evj("__ozbx.upd")
        ok(upd and upd['order_id']==601 and upd['supply_id']==9101 and sorted([[x['sku'],x['quantity']] for x in upd['items']])==[[111,16],[222,57],[333,19],[444,85],[555,4],[666,70]], f'content/update — новый состав {upd}')
        t=await pg.inner_text('#fd-dcard #ozb'); ok('совпадают' in t and 'в заявке 251 шт' in t, 'после исправления заявка = раскладке, 251 шт')
        ex=await pg.eval_on_selector_all('#fd-dcard [data-ozbe]','L=>L.map(x=>x.value)')
        import datetime; y1=(datetime.date.today()+datetime.timedelta(days=365)).isoformat()
        ok(len(ex)==6 and all(v==y1 for v in ex), f'срок годности — год у 6 товаров {ex}')
        await pg.click('#fd-dcard [data-ozb="make"]'); await pg.wait_for_timeout(4000)
        cr=evj("__ozbx.creates||[]")
        ok(len(cr)==1 and len(cr[0]['cargoes'])==29 and cr[0]['delete_current_version']==True, f'cargoes/create: 29 коробок одним запросом')
        if cr:
            it=[c['value']['items'][0] for c in cr[0]['cargoes']]
            ok(all(i['expires_at']==y1+'T00:00:00Z' and i['quant']==1 for i in it), 'годен до и квант у каждой коробки')
            ok(sum(i['quantity'] for i in it)==251 and all(c['value']['type']=='BOX' for c in cr[0]['cargoes']), 'всего 251 шт, тип BOX')
        t=await pg.inner_text('#fd-dcard #ozb'); ok('В Озоне 29 коробок' in t and 'Всё разложено' in t, 'проверка коробок — всё сходится')
        if LBL:
            async with pg.expect_download(timeout=60000) as dl:
                await pg.click('#fd-dcard [data-ozb="lbl"]')
            d=await dl.value; path='/tmp/ozb-labels.pdf'; await d.save_as(path)
            out=await pg.evaluate("({n:__ozbLast.n, p:__ozbLast.pages})"); ok(out['n']==29 and out['p']==29, f'подписаны все 29 этикеток {out}')
            try:
                import fitz; doc=fitz.open(path); m={}
                for pgx in doc:
                    tx=pgx.get_text(); cid=re.search(r'1022133138(\d{3})000',tx).group(1); m[cid]=[l for l in tx.split('\n') if ' шт' in l]
                ok(m.get('908')==['Компотная смесь высшего сорта 1 кг — 8 шт'], f'первая коробка — компот 8 шт {m.get("908")}')
                ok(any('Ореховая смесь с изюмом' in l and '19 шт' in l for l in m.get('916',[])+m.get('920',[])+m.get('919',[])+m.get('921',[])+m.get('922',[])), 'ореховая смесь 800 г 19 шт есть')
                tot=sum(int(re.search(r'— (\d+) шт',l[0]).group(1)) for l in m.values() if l); ok(tot==251, f'по этикеткам 251 шт ({tot})')
                pgx=doc[0]; pgx.get_pixmap(dpi=110).save('/tmp/ozb-lbl1.png')
            except ImportError: pass
        if ph:
            sw=await pg.evaluate("[document.documentElement.scrollWidth, innerWidth]"); ok(sw[0]<=sw[1], f'без прокрутки вбок {sw}')
        if os.environ.get('SHOT'): await pg.screenshot(path=os.environ['SHOT']+('-ph' if ph else '')+'.png', full_page=False)
        ok(not errs, f'без ошибок страницы {errs[:3]}')
        await b.close()
    print('ИТОГ:', 'всё прошло' if not fails else f'ошибок {len(fails)}')
asyncio.run(main())

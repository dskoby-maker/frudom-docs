/* ===== Озон → «Поставки» → «+ Новая поставка» (16.12.2026, просьба Даниила — «создать заявку на поставку прямо с сайта»).
   Окно в 5 шагов: 1) что везём — вставка своей таблицы (товар · коробок · в коробке шт) или «Взять из таблицы «озон»»
   (таблица «Склад Мелитопольская», лист «озон», op rfz с tab/cols — Code.gs ≥ 85; блоки по дате/пустой строке, по умолчанию последний);
   товары — по всем товарам магазина (ozbGuess, выбор запоминается prefs.ozBxMap); 2) куда — прямая поставка (кластеры /v1/cluster/list,
   выбор помнится prefs.ozNsC) или кросс-докинг (пункт сдачи /v1/warehouse/fbo/list, prefs.ozNsDrop) → черновик /v1/draft/create → /v1/draft/create/info;
   3) склад — склады кластеров, что принимают все товары (сначала доступные, по total_rank); 4) дата и время — /v1/draft/timeslot/info (до 28 дней);
   5) «Создать заявку» (два нажатия) — /v1/draft/supply/create → /status → номер заявки; раскладка сразу уходит в «Коробки и этикетки»
   (черновик frudom-ozbx:<заявка>) и это окно открывается. Code.gs — только ozmApi (≥ 57); таблица «озон» — ≥ 85. Черновик окна — frudom-ozns. ===== */
const ONS={rows:[], txt:"", type:"DIRECT", cl:null, sel:null, drop:null, dq:"", dl:null, draft:null, info:null, wh:"", days:14, slots:null, slot:null, busy:"", err:"", ok:"", go:0, sh:null, shSel:null, created:null};
const ONS_LS="frudom-ozns";
const ONS_WR={WAREHOUSE_SCORING_INVALID_REASON_NOT_AVAILABLE_MATRIX:"склад не принимает эти товары", WAREHOUSE_SCORING_INVALID_REASON_UNSPECIFIED:"",
  WAREHOUSE_SCORING_INVALID_REASON_NO_CAPACITY:"нет места на складе", WAREHOUSE_SCORING_INVALID_REASON_SKU_RESTRICTED:"часть товаров сюда нельзя",
  ITEM_REJECTION_REASON_OUT_OF_ASSORTMENT:"товар не входит в ассортимент склада", ITEM_REJECTION_REASON_NOT_FOUND:"Озон не нашёл товар",
  ITEM_REJECTION_REASON_ARCHIVED:"товар в архиве", ITEM_REJECTION_REASON_NOT_FOR_FBO:"товар нельзя везти на склад Озона",
  CREATE_ORDER_ERROR_REASON_INVALID_STORAGE_WAREHOUSE:"этот склад сейчас не принимает поставку", CREATE_ORDER_ERROR_REASON_TIMESLOT_NOT_AVAILABLE:"это время уже заняли — выберите другое"};
const onsWr=x=>{ x=String(x||""); return x in ONS_WR?ONS_WR[x]:x.replace(/^[A-Z_]+_REASON_/,"").replace(/_/g," ").toLowerCase(); };
function onsSave(){ try{ localStorage.setItem(ONS_LS, JSON.stringify({rows:ONS.rows, txt:ONS.txt, type:ONS.type, days:ONS.days})); }catch(e){} }
function onsLoad(){ try{ const s=JSON.parse(localStorage.getItem(ONS_LS)||"null"); if(s){ ONS.rows=s.rows||[]; ONS.txt=s.txt||""; ONS.type=s.type||"DIRECT"; ONS.days=s.days||14; } }catch(e){}
  const p=getPrefs(); ONS.sel=p.ozNsC?p.ozNsC.slice():null; ONS.drop=p.ozNsDrop||null; }
/* все товары магазина (тот же кэш, что у «Коробок») */
function onsItems(){ const S=OZB.shop||(typeof OZW!=="undefined"&&OZW.L)||null; return (S||[]).filter(g=>g.sku&&!g.arch).map(g=>({sku:String(g.sku), art:g.art||"", name:g.name||g.art||""})); }
async function onsShop(){ if(OZB.shop) return; try{ const c=JSON.parse(localStorage.getItem("frudom-ozbx-shop")||"null"); if(c&&Date.now()-c.at<12*36e5){ OZB.shop=c.L; return; } }catch(e){}
  ONS.busy="Загружаю товары магазина…"; onsPaint();
  const ids=[]; let last=""; for(let i=0;i<20;i++){ const b=await ozmApi("/v3/product/list", {filter:{visibility:"ALL"}, last_id:last, limit:1000}); const R=b.result||b, L=R.items||[]; L.forEach(x=>ids.push(String(x.product_id))); if(L.length<1000||!R.last_id||R.last_id===last) break; last=R.last_id; }
  const out=[]; for(let i=0;i<ids.length;i+=100){ const b=await ozmApi("/v3/product/info/list", {product_id:ids.slice(i,i+100)}); (b.items||(b.result||{}).items||[]).forEach(x=>{ const src=x.sources||[]; out.push({sku:String(x.sku||x.fbo_sku||(src[0]&&src[0].sku)||""), art:String(x.offer_id||""), name:x.name||"", arch:!!(x.is_archived||x.is_autoarchived)}); }); }
  OZB.shop=out; try{ localStorage.setItem("frudom-ozbx-shop", JSON.stringify({at:Date.now(), L:out})); }catch(e){} ONS.busy=""; }
function onsGuessAll(){ const L=onsItems(); ONS.rows.forEach(r=>{ if(!r.sku) r.sku=ozbGuess(r.txt, L); }); }
function onsPlan(){ const want={}, bad=[], L=onsItems(), has=new Set(L.map(x=>x.sku)); let boxes=0;
  ONS.rows.forEach(r=>{ if(!(r.n>0&&r.q>0)) return; if(!r.sku||!has.has(r.sku)){ bad.push(r); return; } want[r.sku]=(want[r.sku]||0)+r.n*r.q; boxes+=r.n; });
  const items=Object.keys(want).map(sku=>{ const x=L.find(i=>i.sku===sku)||{}; return {sku, art:x.art||"", name:x.name||sku, q:want[sku]}; });
  return {items, bad, boxes, total:items.reduce((s,x)=>s+x.q,0)}; }
/* ---------- лист «озон» таблицы «Склад Мелитопольская»: блоки поставок ---------- */
function onsSheetGroups(rows){ const G=[]; let g=null, last="";
  const isDate=s=>/^\d{1,2}[./]\d{1,2}([./]\d{2,4})?$/.test(s);
  (rows||[]).forEach((r,i)=>{ const a=String(r[0]||"").trim(), nm=String(r[2]||"").trim(), n=ozbNum(r[3]), q=ozbNum(r[4]);
    if(i===0&&/дата/i.test(a)) return;
    const empty=!nm&&!(n>0)&&!(q>0);
    if(a&&!/^(всего|итог)/i.test(a)){ g={lab:isDate(a)?"Поставка "+a:a, rows:[], from:i+1}; G.push(g); last=""; }
    else if(empty){ if(g&&g.rows.length) g=null; last=""; return; }
    if(/^(всего|итог)/i.test(nm)) return;
    if(!(n>0&&q>0)||n!==Math.round(n)||q!==Math.round(q)){ if(nm) last=nm; return; }
    const name=nm||last; if(!name) return; last=name;
    if(!g){ g={lab:"", rows:[], from:i+1}; G.push(g); }
    g.rows.push({txt:name, n, q, line:i+1}); });
  return G.filter(x=>x.rows.length).map((x,i)=>{ const to=x.rows[x.rows.length-1].line; if(!x.lab) x.lab="Строки "+x.rows[0].line+"–"+to; x.boxes=x.rows.reduce((s,r)=>s+r.n,0); x.pcs=x.rows.reduce((s,r)=>s+r.n*r.q,0); return x; }); }
async function onsSheetLoad(){ ONS.err=""; ONS.busy="Читаю лист «озон» в таблице «Склад Мелитопольская»…"; onsPaint();
  try{ if(D.srvVer&&D.srvVer<85) throw new Error("нужен новый скрипт таблицы (Code.gs ≥ 85) — «Как обновить» в жёлтой плашке сверху. Пока можно вставить строки из листа вручную");
    const j=await api({action:"ozon", op:"rfz", tab:(getPrefs().ozNsTab||"озон"), cols:6});
    if(!j||j.ok===false) throw new Error(j&&j.error||"нет связи с таблицей");
    if(!(j.rows||[]).some(r=>r.length>=6)) throw new Error("скрипт таблицы старый — отдаёт не все столбцы. Обновите Code.gs (жёлтая плашка сверху) или вставьте строки из листа вручную");
    const G=onsSheetGroups(j.rows); if(!G.length) throw new Error("на листе «"+(j.tab||"озон")+"» не нашёл строк «товар · коробок · в коробке шт»");
    ONS.sh={name:j.name||"", tab:j.tab||"озон", G}; ONS.shSel=G.length-1;
  }catch(e){ ONS.err="Не получилось взять из таблицы: "+(e.message||e); }
  ONS.busy=""; onsPaint(); }
function onsSheetUse(){ const g=ONS.sh&&ONS.sh.G[ONS.shSel]; if(!g) return; ONS.rows=g.rows.map(r=>({txt:r.txt, n:r.n, q:r.q, sku:""})); ONS.txt="";
  ONS.sh=null; onsReset(); onsSave(); onsAfterRows(); }
async function onsAfterRows(){ try{ await onsShop(); }catch(e){ ONS.err="Не получилось загрузить товары магазина: "+(e.message||e); ONS.busy=""; } onsGuessAll(); onsSave(); onsPaint(); }
/* что-то поменяли в составе — черновик Озона больше не годится */
function onsReset(){ ONS.draft=null; ONS.info=null; ONS.wh=""; ONS.slots=null; ONS.slot=null; ONS.go=0; ONS.ok=""; }
/* ---------- кластеры и пункты сдачи ---------- */
async function onsClusters(){ if(ONS.cl) return; ONS.busy="Загружаю кластеры Озона…"; onsPaint();
  try{ const r=await ozmApi("/v1/cluster/list", {cluster_type:"CLUSTER_TYPE_OZON"}); ONS.cl=(r.clusters||[]).map(c=>({id:String(c.id), name:c.name||("Кластер "+c.id)})).sort((a,b)=>a.name.localeCompare(b.name,"ru"));
    if(!ONS.sel){ const m=ONS.cl.filter(c=>/москв/i.test(c.name)); ONS.sel=m.map(c=>c.id); }
    ONS.sel=ONS.sel.filter(id=>ONS.cl.some(c=>c.id===id));
  }catch(e){ ONS.err="Не получилось загрузить кластеры: "+(e.message||e); }
  ONS.busy=""; onsPaint(); }
async function onsDropFind(){ const q=ONS.dq.trim(); if(q.length<4){ ONS.err="Для поиска пункта сдачи напишите хотя бы 4 буквы названия"; onsPaint(); return; }
  ONS.busy="Ищу пункты сдачи «"+q+"»…"; ONS.err=""; onsPaint();
  try{ const r=await ozmApi("/v1/warehouse/fbo/list", {filter_by_supply_type:["CREATE_TYPE_CROSSDOCK"], search:q}); ONS.dl=(r.search||[]).map(w=>({id:String(w.warehouse_id), name:w.name||"", addr:w.address||""})); }
  catch(e){ ONS.err="Не получилось найти пункты: "+(e.message||e); }
  ONS.busy=""; onsPaint(); }
/* ---------- черновик → склады ---------- */
async function onsDraft(){ const P=onsPlan(); if(!P.items.length) return; ONS.err=""; onsReset();
  if(ONS.type==="DIRECT"&&!(ONS.sel||[]).length){ ONS.err="Отметьте хотя бы один кластер"; onsPaint(); return; }
  if(ONS.type==="CROSSDOCK"&&!ONS.drop){ ONS.err="Выберите пункт, куда сдадите товар"; onsPaint(); return; }
  ONS.busy="Озон подбирает склады для этих товаров…"; onsPaint();
  try{ const body={items:P.items.map(x=>({sku:+x.sku, quantity:x.q})), type:ONS.type==="DIRECT"?"CREATE_TYPE_DIRECT":"CREATE_TYPE_CROSSDOCK"};
    if(ONS.type==="DIRECT") body.cluster_ids=ONS.sel.slice(); else { body.drop_off_point_warehouse_id=+ONS.drop.id; body.cluster_ids=(ONS.sel||[]).slice(); if(!body.cluster_ids.length) delete body.cluster_ids; }
    const r=await ozmApi("/v1/draft/create", body), op=r.operation_id; if(!op) throw new Error("Озон не вернул номер черновика");
    let st=null; for(let i=0;i<40;i++){ await ozbSleep(i?2000:1200); st=await ozmApi("/v1/draft/create/info", {operation_id:op}); if(st.status&&st.status!=="CALCULATION_STATUS_IN_PROGRESS") break; }
    if(!st||st.status==="CALCULATION_STATUS_IN_PROGRESS") throw new Error("Озон долго считает — нажмите «Подобрать склады» ещё раз через минуту");
    const er=st.errors||[], iv=[].concat(...er.map(e=>e.items_validation||[]));
    if(st.status!=="CALCULATION_STATUS_SUCCESS"){
      const L=onsItems(), why=iv.map(v=>{ const x=L.find(i=>i.sku===String(v.sku)); return ((x&&ozbShort(x.name))||"SKU "+v.sku)+" — "+(v.reasons||[]).map(onsWr).join(", "); });
      throw new Error((st.status==="CALCULATION_STATUS_EXPIRED"?"черновик устарел":er.map(e=>e.error_message).filter(Boolean).join("; ")||"Озон не создал черновик")+(why.length?". "+why.join("; "):"")); }
    ONS.draft=st.draft_id; ONS.info=st; ONS.at=Date.now();
    const W=onsWhs(); const ok=W.filter(w=>w.ok); if(ok.length) ONS.wh=ok[0].id;
    if(iv.length) ONS.warn=iv.length;
    const p=getPrefs(); if(ONS.type==="DIRECT") p.ozNsC=ONS.sel.slice(); else p.ozNsDrop=ONS.drop; setPrefs(p,true);
    if(ONS.wh) await onsSlots(true);
  }catch(e){ ONS.err="Не получилось подобрать склады: "+(e.message||e); }
  ONS.busy=""; onsPaint(); }
function onsWhs(){ const out=[]; ((ONS.info&&ONS.info.clusters)||[]).forEach(c=>(c.warehouses||[]).forEach(w=>{ const sw=w.supply_warehouse||{}, s=w.status||{};
    out.push({id:String(sw.warehouse_id||""), name:sw.name||"Склад", addr:sw.address||"", cl:c.cluster_name||"", ok:s.is_available!==false&&!/NOT_AVAILABLE|UNAVAILABLE/.test(s.state||""), why:onsWr(s.invalid_reason), rank:+w.total_rank||0, days:w.travel_time_days}); }));
  return out.filter(w=>w.id).sort((a,b)=>(b.ok-a.ok)||(a.rank-b.rank)||a.name.localeCompare(b.name,"ru")); }
/* ---------- время отгрузки ---------- */
async function onsSlots(inner){ if(!ONS.draft||!ONS.wh) return; ONS.slots=null; ONS.slot=null; ONS.go=0; if(!inner){ ONS.busy="Смотрю свободное время на складе…"; ONS.err=""; onsPaint(); }
  try{ const now=new Date(), to=new Date(now.getTime()+Math.min(28, ONS.days||14)*864e5);
    const r=await ozmApi("/v1/draft/timeslot/info", {draft_id:+ONS.draft, warehouse_ids:[String(ONS.wh)], date_from:now.toISOString(), date_to:to.toISOString()});
    const days=[]; (r.drop_off_warehouse_timeslots||[]).forEach(w=>(w.days||[]).forEach(d=>{ const sl=(d.timeslots||[]).map(t=>({from:t.from_in_timezone, to:t.to_in_timezone})).filter(t=>t.from);
      if(sl.length) days.push({d:String(d.date_in_timezone||sl[0].from).slice(0,10), sl, tz:w.warehouse_timezone||""}); }));
    days.sort((a,b)=>a.d.localeCompare(b.d)); ONS.slots=days; ONS.day=days.length?days[0].d:"";
  }catch(e){ ONS.err="Не получилось узнать свободное время: "+(e.message||e); ONS.slots=[]; }
  if(!inner){ ONS.busy=""; onsPaint(); } }
const onsHm=s=>String(s||"").slice(11,16);
const onsDay=d=>{ const t=new Date(d+"T12:00:00Z"); return isNaN(t)?d:t.toLocaleDateString("ru-RU",{weekday:"short", day:"numeric", month:"short", timeZone:"UTC"}); };
/* ---------- создать заявку ---------- */
async function onsCreate(){ const P=onsPlan(), w=onsWhs().find(x=>x.id===ONS.wh); if(!ONS.draft||!w||!ONS.slot) return;
  ONS.busy="Создаю заявку в Озоне…"; ONS.err=""; ONS.ok=""; onsPaint();
  try{ const r=await ozmApi("/v1/draft/supply/create", {draft_id:+ONS.draft, warehouse_id:+w.id, timeslot:{from_in_timezone:ONS.slot.from, to_in_timezone:ONS.slot.to}},
        {w:"Новая поставка FBO: "+P.total+" шт, "+P.boxes+" кор., склад "+w.name+", "+onsDay(ONS.slot.from.slice(0,10))+" "+onsHm(ONS.slot.from)+"–"+onsHm(ONS.slot.to)});
    const op=r.operation_id; if(!op) throw new Error("Озон не вернул номер операции");
    let st=null; for(let i=0;i<40;i++){ await ozbSleep(i?2500:1500); st=await ozmApi("/v1/draft/supply/create/status", {operation_id:op}); if(st.status&&!/InProgress|Unknown/.test(st.status)) break; }
    if(!st||/InProgress|Unknown/.test(st.status||"")) throw new Error("Озон ещё создаёт заявку — через минуту нажмите «Обновить» в «Поставках»");
    const ids=((st.result||{}).order_ids||st.order_ids||[]).map(String);
    if(!/Success/.test(st.status)||!ids.length) throw new Error((st.error_messages||[]).map(onsWr).join("; ")||"Озон не создал заявку");
    const id=ids[0]; ONS.created=id;
    try{ localStorage.setItem(OZB_LS+id, JSON.stringify({rows:ONS.rows.map(r=>({txt:r.txt, n:r.n, q:r.q, sku:r.sku})), exp:{}, txt:""})); }catch(e){}
    ONS.rows=[]; ONS.txt=""; onsReset(); onsSave();
    ONS.busy="Заявка создана — загружаю её из Озона…"; onsPaint();
    await ozSupLoad(); const o=(OZS.orders||[]).find(x=>x.id===id);
    ONS.busy=""; if(o){ ozbOpen(id); OZB.ok="Заявка № "+o.num+" создана в Озоне. Раскладка уже здесь — проверьте срок годности и создайте коробки."; ozbPaint(); return; }
    ONS.ok="Заявка создана в Озоне (номер "+id+"). Она появится в «Поставках» через минуту — там нажмите «Коробки и этикетки».";
  }catch(e){ ONS.err="Заявка не создана: "+(e.message||e); }
  ONS.busy=""; onsPaint(); }
/* ---------- окно ---------- */
function onsOpen(){ onsLoad(); ONS.busy=""; ONS.err=""; ONS.ok=""; ONS.go=0; ONS.sh=null; ONS.created=null;
  if(ONS.draft&&ONS.at&&Date.now()-ONS.at>25*60e3) onsReset();
  CARD_RE=()=>onsOpen();
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Озон · FBO</div><h3>Новая заявка на поставку</h3></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="ons">${onsHtml()}</div>`, "zk");
  onsClusters(); if(ONS.rows.length) onsAfterRows(); }
function onsPaint(){ const b=document.querySelector("#fd-dcard #ons"); if(!b) return; const a=document.activeElement, k=a&&a.dataset&&a.dataset.onsk, pos=a&&a.selectionStart;
  b.innerHTML=onsHtml(); if(k){ const n=b.querySelector(`[data-onsk="${k}"]`); if(n){ n.focus(); try{ if(pos!=null) n.setSelectionRange(pos,pos); }catch(e){} } } }
function onsHtml(){ const P=onsPlan(), L=onsItems(), rows=ONS.rows.map((r,i)=>Object.assign({i},r)), W=onsWhs(), w=W.find(x=>x.id===ONS.wh);
  const msg=ONS.busy?`<div class="ozb-busy"><span class="spin"></span> ${esc(ONS.busy)}</div>`:ONS.err?`<div class="ozwarn">${esc(ONS.err)}</div>`:ONS.ok?`<div class="ozb-ok">${esc(ONS.ok)}</div>`:"";
  const sec=(n, t, sub, body, done, off)=>`<section class="ozb-s${done?" fin":""}${off?" off":""}"><div class="ozb-sh"><span class="ozb-n">${done?"✓":n}</span><div><b>${t}</b>${sub?`<small>${sub}</small>`:""}</div></div>${off?"":body}</section>`;
  const o1=r=>x=>`<option value="${esc(x.sku)}"${x.sku===r.sku?" selected":""}>${esc(x.name)}${x.art?" · "+esc(x.art):""}</option>`;
  /* 1 */
  const sh=ONS.sh?`<div class="ons-sh"><b>${esc(ONS.sh.name||"Таблица")} · лист «${esc(ONS.sh.tab)}»</b><small>Выберите блок — какую поставку оформить</small>
      <div class="ons-shl">${ONS.sh.G.map((g,i)=>`<label class="ons-g${i===ONS.shSel?" on":""}"><input type="radio" name="ons-g" data-onsg="${i}"${i===ONS.shSel?" checked":""}><span><b>${esc(g.lab)}</b><small>${g.rows.length} ${plural(g.rows.length,["строка","строки","строк"])} · ${g.boxes} кор. · ${g.pcs} шт · ${esc([...new Set(g.rows.map(r=>r.txt))].slice(0,4).join(", "))}${new Set(g.rows.map(r=>r.txt)).size>4?"…":""}</small></span></label>`).join("")}</div>
      <div class="ozb-pa"><button type="button" class="btn sm pri" data-ons="shuse">Взять этот блок</button><button type="button" class="btn sm ghost" data-ons="shx">Отмена</button></div></div>`:"";
  const s1=`${sh}<div class="ozb-paste"><textarea data-onsk="txt" id="ons-txt" rows="${ONS.rows.length?2:4}" placeholder="Скопируйте из Excel столбцы «Наименование · к-во коробок · в коробке шт» и вставьте сюда">${esc(ONS.txt)}</textarea>
      <div class="ozb-pa"><button type="button" class="btn sm pri" data-ons="parse">Разобрать</button><button type="button" class="btn sm" data-ons="sheet">Взять из таблицы «озон»</button><button type="button" class="btn sm ghost" data-ons="add">+ Строка</button>${ONS.rows.length?`<button type="button" class="btn sm ghost" data-ons="clr">Очистить</button>`:""}</div></div>
    ${rows.length?`<div class="ozb-rows"><div class="ozb-rh"><span>Ваша строка</span><span>Товар на Озоне</span><span>Коробок</span><span>Шт в коробке</span><span>Всего</span><span></span></div>
      ${rows.map(r=>`<div class="ozb-r${r.sku?"":" bad"}"><span class="ozb-t"><input data-onsk="t${r.i}" data-onst="${r.i}" value="${esc(r.txt)}" placeholder="название"></span>
        <span><select data-onsk="s${r.i}" data-onss="${r.i}"><option value="">${L.length?"— выберите товар —":"загружаю товары…"}</option>${L.map(o1(r)).join("")}</select></span>
        <span><input data-onsk="n${r.i}" data-onsn="${r.i}" inputmode="numeric" value="${r.n||""}"></span><span><input data-onsk="q${r.i}" data-onsq="${r.i}" inputmode="numeric" value="${r.q||""}"></span>
        <span class="ozb-tot">${r.n*r.q||0} шт</span><button type="button" class="ozb-x" data-onsdel="${r.i}" aria-label="Убрать строку">×</button></div>`).join("")}
      <div class="ozb-sum">${P.boxes} ${plural(P.boxes,["коробка","коробки","коробок"])} · ${P.total} шт · ${P.items.length} ${plural(P.items.length,["товар","товара","товаров"])}${P.bad.length?` · <em class="neg">не выбран товар: ${P.bad.length}</em>`:""}</div></div>`:""}`;
  const ok1=rows.length&&!P.bad.length&&P.items.length;
  /* 2 */
  const types=`<div class="ozseg ons-ty" role="group" aria-label="Тип поставки"><button type="button" class="${ONS.type==="DIRECT"?"on":""}" data-onsty="DIRECT">Прямая — везу на склад Озона</button><button type="button" class="${ONS.type==="CROSSDOCK"?"on":""}" data-onsty="CROSSDOCK">Кросс-докинг — сдаю в пункт</button></div>`;
  const cls=ONS.cl?`<div class="ons-cl">${ONS.cl.map(c=>`<button type="button" class="ons-c${(ONS.sel||[]).includes(c.id)?" on":""}" data-onsc="${esc(c.id)}" aria-pressed="${(ONS.sel||[]).includes(c.id)}">${esc(c.name)}</button>`).join("")}</div>`:`<p class="ozprn">Загружаю кластеры…</p>`;
  const drop=`<div class="ons-dr">${ONS.drop?`<div class="ons-dsel"><b>${esc(ONS.drop.name)}</b><small>${esc(ONS.drop.addr||"")}</small><button type="button" class="btn sm ghost" data-ons="dropx">Сменить</button></div>`
      :`<div class="ozb-pa"><input id="ons-dq" data-onsk="dq" value="${esc(ONS.dq)}" placeholder="Название пункта или сортировочного центра (от 4 букв)"><button type="button" class="btn sm" data-ons="dfind">Найти</button></div>
      ${ONS.dl?ONS.dl.length?`<div class="ons-dl">${ONS.dl.map((d,i)=>`<button type="button" class="ons-d" data-onsd="${i}"><b>${esc(d.name)}</b><small>${esc(d.addr)}</small></button>`).join("")}</div>`:`<p class="ozprn">Ничего не нашлось — попробуйте другое название.</p>`:""}`}</div>`;
  const s2=`${types}${ONS.type==="DIRECT"?`<small class="ozb-hint">Кластеры, куда можно везти (Озон предложит склады внутри них):</small>${cls}`:`<small class="ozb-hint">Где сдадите товар:</small>${drop}<small class="ozb-hint">Кластеры назначения (необязательно):</small>${cls}`}
    <div class="ozb-pa"><button type="button" class="btn sm${ONS.draft?"":" pri"}" data-ons="draft"${ok1&&!ONS.busy?"":" disabled"}>${ONS.draft?"Подобрать склады заново":"Подобрать склады"}</button>${ok1?"":`<span class="ozb-hint">сначала шаг 1</span>`}</div>`;
  /* 3 */
  const s3=!ONS.draft?"":W.length?`<div class="ons-wl">${W.map(x=>`<button type="button" class="ons-w${x.id===ONS.wh?" on":""}${x.ok?"":" no"}" data-onsw="${esc(x.id)}"${x.ok?"":" disabled"}><b>${esc(x.name)}</b><small>${esc(x.cl)}${x.addr?" · "+esc(x.addr):""}</small><span>${x.ok?(x.days!=null&&x.days!==""?"в пути ≈ "+x.days+" "+plural(+x.days,["день","дня","дней"]):"принимает"):esc(x.why||"не принимает")}</span></button>`).join("")}</div>`
      :`<p class="ozprn">Озон не нашёл складов, которые примут все эти товары. Отметьте другие кластеры и подберите заново.</p>`;
  /* 4 */
  const days=ONS.slots||[], dd=days.find(d=>d.d===ONS.day)||days[0];
  const s4=!ONS.wh?"":ONS.slots==null?`<p class="ozprn">Смотрю свободное время…</p>`:!days.length?`<p class="ozprn">На этом складе нет свободного времени на ${ONS.days} дней вперёд.</p><div class="ozb-pa">${ONS.days<28?`<button type="button" class="btn sm" data-ons="d28">Искать на 28 дней</button>`:""}<span class="ozb-hint">или выберите другой склад</span></div>`
    :`<div class="ons-days">${days.map(d=>`<button type="button" class="ons-day${dd&&d.d===dd.d?" on":""}" data-onsday="${esc(d.d)}"><b>${esc(onsDay(d.d))}</b><small>${d.sl.length} ${plural(d.sl.length,["окно","окна","окон"])}</small></button>`).join("")}</div>
      ${dd?`<div class="ons-sl">${dd.sl.map((t,i)=>`<button type="button" class="ons-t${ONS.slot&&ONS.slot.from===t.from?" on":""}" data-onst2="${i}">${esc(onsHm(t.from))}–${esc(onsHm(t.to))}</button>`).join("")}</div><small class="ozb-hint">Время местное, склада${dd.tz?" ("+esc(dd.tz)+")":""}.</small>`:""}`;
  /* 5 */
  const ready=ok1&&ONS.draft&&w&&ONS.slot;
  const s5=`${ready?`<div class="ons-fin"><div><small>Товаров</small><b>${P.items.length} · ${P.total} шт</b></div><div><small>Коробок</small><b>${P.boxes}</b></div><div><small>Склад</small><b>${esc(w.name)}</b></div><div><small>Привезти</small><b>${esc(onsDay(ONS.slot.from.slice(0,10)))}, ${esc(onsHm(ONS.slot.from))}–${esc(onsHm(ONS.slot.to))}</b></div></div>`:""}
    <div class="ozb-pa"><button type="button" class="btn sm${ready?" pri":""}" data-ons="go"${ready&&!ONS.busy?"":" disabled"}>${ONS.go?"Точно? Ещё раз — создать заявку в Озоне":"Создать заявку"}</button></div>
    <small class="ozb-hint">После создания сразу откроется «Коробки и этикетки» с этой раскладкой — останется создать коробки и скачать этикетки.</small>`;
  return `${msg}
    ${sec(1,"Что везём","Ваша таблица: товар, сколько коробок, по сколько штук",s1, ok1)}
    ${sec(2,"Куда","Прямая поставка или кросс-докинг",s2, !!ONS.draft)}
    ${sec(3,"Склад","Склады, которые принимают все эти товары",s3, !!w, !ONS.draft)}
    ${sec(4,"Дата и время","Свободные окна на складе",s4, !!ONS.slot, !ONS.wh)}
    ${sec(5,"Создать заявку","",s5, !!ONS.created, !ready)}`; }
/* ---------- нажатия ---------- */
document.addEventListener("click", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#fd-dcard #ons")) return;
  const del=t.closest("[data-onsdel]"); if(del){ ONS.rows.splice(+del.dataset.onsdel,1); onsReset(); onsSave(); onsPaint(); return; }
  const ty=t.closest("[data-onsty]"); if(ty){ ONS.type=ty.dataset.onsty; onsReset(); onsSave(); onsPaint(); return; }
  const c=t.closest("[data-onsc]"); if(c){ const id=c.dataset.onsc, S=ONS.sel=ONS.sel||[]; const k=S.indexOf(id); if(k<0) S.push(id); else S.splice(k,1); onsReset(); onsPaint(); return; }
  const d=t.closest("[data-onsd]"); if(d){ ONS.drop=ONS.dl[+d.dataset.onsd]; ONS.dl=null; onsReset(); onsPaint(); return; }
  const wh=t.closest("[data-onsw]"); if(wh){ if(ONS.wh===wh.dataset.onsw) return; ONS.wh=wh.dataset.onsw; onsSlots(); return; }
  const dy=t.closest("[data-onsday]"); if(dy){ ONS.day=dy.dataset.onsday; ONS.slot=null; ONS.go=0; onsPaint(); return; }
  const sl=t.closest("[data-onst2]"); if(sl){ const dd=(ONS.slots||[]).find(x=>x.d===ONS.day)||(ONS.slots||[])[0]; ONS.slot=dd&&dd.sl[+sl.dataset.onst2]||null; ONS.go=0; onsPaint(); return; }
  const g=t.closest("[data-onsg]"); if(g){ ONS.shSel=+g.dataset.onsg; onsPaint(); return; }
  const b=t.closest("[data-ons]"); if(!b) return; const a=b.dataset.ons;
  if(a==="parse"){ const R=ozbParse(ONS.txt); if(!R.length){ ONS.err="Не нашёл строк «товар · коробок · штук в коробке». Скопируйте из Excel три столбца."; onsPaint(); return; }
    ONS.rows=R.map(r=>({txt:r.txt, n:r.n, q:r.q, sku:""})); ONS.txt=""; ONS.err=""; onsReset(); onsSave(); onsAfterRows(); return; }
  if(a==="add"){ ONS.rows.push({txt:"", n:1, q:1, sku:""}); onsReset(); onsSave(); onsPaint(); onsShop().then(onsPaint).catch(()=>{}); return; }
  if(a==="clr"){ ONS.rows=[]; onsReset(); onsSave(); onsPaint(); return; }
  if(a==="sheet"){ onsSheetLoad(); return; }
  if(a==="shuse"){ onsSheetUse(); return; }
  if(a==="shx"){ ONS.sh=null; onsPaint(); return; }
  if(a==="dfind"){ onsDropFind(); return; }
  if(a==="dropx"){ ONS.drop=null; ONS.dl=null; onsReset(); onsPaint(); return; }
  if(a==="draft"){ onsDraft(); return; }
  if(a==="d28"){ ONS.days=28; onsSave(); onsSlots(); return; }
  if(a==="go"){ if(ONS.draft&&ONS.at&&Date.now()-ONS.at>25*60e3){ onsReset(); ONS.err="Черновик в Озоне устарел — нажмите «Подобрать склады» ещё раз."; onsPaint(); return; }
    if(!ONS.go){ ONS.go=1; onsPaint(); setTimeout(()=>{ if(ONS.go){ ONS.go=0; onsPaint(); } }, 6000); return; } ONS.go=0; onsCreate(); return; } });
document.addEventListener("change", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#fd-dcard #ons")) return;
  if(t.dataset.onss!=null){ const r=ONS.rows[+t.dataset.onss]; if(!r) return; r.sku=t.value; if(r.txt) ozbRemember(r.txt, r.sku); onsReset(); onsSave(); onsPaint(); return; }
  if(t.dataset.onst!=null){ const r=ONS.rows[+t.dataset.onst]; if(!r) return; r.txt=t.value; if(!r.sku) r.sku=ozbGuess(r.txt, onsItems()); onsReset(); onsSave(); onsPaint(); return; } });
document.addEventListener("input", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#fd-dcard #ons")) return;
  if(t.id==="ons-txt"){ ONS.txt=t.value; onsSave(); return; }
  if(t.id==="ons-dq"){ ONS.dq=t.value; return; }
  const k=t.dataset.onsn!=null?"n":t.dataset.onsq!=null?"q":""; if(!k) return; const r=ONS.rows[+(t.dataset.onsn!=null?t.dataset.onsn:t.dataset.onsq)]; if(!r) return;
  const v=ozbNum(t.value); r[k]=v>0?Math.round(v):0; onsReset(); onsSave(); clearTimeout(onsPaint.t); onsPaint.t=setTimeout(onsPaint, 600); });
document.addEventListener("keydown", e=>{ if(e.key==="Enter"&&e.target&&e.target.id==="ons-dq"){ e.preventDefault(); onsDropFind(); } });
document.addEventListener("paste", e=>{ const t=e.target; if(!t||t.id!=="ons-txt") return; setTimeout(()=>{ const b=document.querySelector('#fd-dcard [data-ons="parse"]'); if(b&&ozbParse(t.value).length) b.click(); }, 30); });
window.__ons={st:ONS, groups:onsSheetGroups, plan:onsPlan, open:onsOpen};

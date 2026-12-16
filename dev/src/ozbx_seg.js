/* ===== Озон → «Поставки» → «Коробки и этикетки» (16.12.2026, просьба Даниила — «чтобы раскладка по коробкам была автоматом»).
   Окно заявки FBO: вставить свою таблицу (товар · коробок · штук в коробке) → сайт сам сопоставляет строки с товарами заявки
   (основы слов + граммовка: «Ореховая смесь 800г» ≠ «…900гр»; выбор запоминается — prefs.ozBxMap {название: SKU}),
   сверяет с составом заявки и одной кнопкой исправляет количество (/v1/supply-order/content/update → …/status),
   ставит срок годности (по умолчанию год — prefs.ozExpD {артикул: дней}), создаёт коробки в Озоне (/v1/cargoes/create → /v2/cargoes/create/info,
   по 30 коробок за запрос — так требует Озон), проверяет, что лежит в коробках (/v1/cargoes/get + /v1/supply-order/bundle по каждой коробке),
   и делает этикетки с подписью товара под строкой ИП (/v1/cargoes-label/create → /get → /file/{guid}; подпись — pdf-lib + fontkit,
   место — по строке поставщика на этикетке через pdf.js). Code.gs не менялся — всё через ozmApi (Code.gs ≥ 57).
   Черновик раскладки — на устройстве (frudom-ozbx:<заявка>). ===== */
const OZB={o:null, rows:[], exp:{}, cg:null, busy:"", err:"", ok:"", fix:0, make:0, txt:"", shop:null, shopBusy:0};
const OZB_LS="frudom-ozbx:";
const OZB_ERR={SUPPLY_ITEM_NOT_FOUND:"товара нет в заявке", DUPLICATED_SUPPLY_ITEM:"товар повторяется в коробке", BEFORE_DEADLINE:"срок годности слишком короткий",
  QUANTITY_NOT_DIVISIBLE_BY_QUANT:"количество не делится на квант", SUPPLY_ITEM_WITH_QUANT_NOT_FOUND:"товар не найден по артикулу",
  INVALID_STATE:"заявку в этом статусе менять нельзя", VALIDATION_FAILED:"Озон не принял состав коробок", WAREHOUSE_LIMITS_EXCEED:"превышены лимиты склада",
  IS_FINALIZED:"заявка уже закрыта для правок", SKU_DISTRIBUTION_DISABLED:"раскладка по коробкам недоступна", SUPPLY_IS_NOT_EMPTY:"в заявке уже есть коробки",
  OPERATION_FAILED:"Озон не смог обработать запрос", SAME_SKU:"состав и так такой", SUPPLY_LOCKED:"Озон ещё обновляет состав — повторите через минуту",
  INBOUND_NO_CAPACITY:"на складе не хватает места", DEADLINE:"до отгрузки меньше часа — менять нельзя", HAS_UTD:"есть документы в ЭДО — аннулируйте их", UTD_IS_UPLOADED:"есть документы в ЭДО — аннулируйте их",
  INCORRECT_SUPPLY_STATE:"в этом статусе состав менять нельзя", SUPPLY_CONTENT_NOT_VALID:"склад не может принять часть товаров", EMPTY_CONTENT:"пустую поставку Озон не примет",
  SUPPLY_IS_EMPTY:"в заявке нет коробок", CARGOES_NOT_FOUND:"коробки не найдены"};
const ozbErr=L=>(L||[]).map(x=>OZB_ERR[x]||x).join(", ");
const ozbSleep=ms=>new Promise(r=>setTimeout(r,ms));
/* ---------- разбор своей таблицы ---------- */
const ozbNum=s=>{ const n=+String(s==null?"":s).replace(/\s/g,"").replace(",","."); return isFinite(n)?n:NaN; };
function ozbParse(txt){ const out=[]; let last="";
  String(txt||"").split(/\r?\n/).forEach(line=>{ if(!line.trim()) return;
    let c=line.split("\t"); if(c.length<3) c=line.split(/;|\s{2,}/);
    if(c.length<3){ const m=line.trim().match(/^(.*?)\s+(\d+)\s*[x×х*]?\s+(\d+)\b/i); if(m) c=[m[1],m[2],m[3]]; }
    const name=String(c[0]||"").trim(), n=ozbNum(c[1]), q=ozbNum(c[2]);
    if(/наимен|коробок|товар\s*$/i.test(line)&&!(n>0)) return;
    if(!(n>0)||!(q>0)||n!==Math.round(n)||q!==Math.round(q)) { if(name&&!/итог|всего/i.test(name)&&!(n>=0)) last=name; return; }
    const nm=name||last; if(!nm) return; last=nm; out.push({txt:nm, n, q}); });
  return out; }
/* ---------- сопоставление с товарами заявки ---------- */
function ozbNorm(s){ return String(s||"").toLowerCase().replace(/ё/g,"е"); }
function ozbNums(s){ const R=new Set(); String(ozbNorm(s)).replace(/(\d+(?:[.,]\d+)?)\s*(кг|г|гр|грамм|л|мл)?(?![а-я])/g, (m,n,u)=>{ const v=+n.replace(",",".");
    if(u==="кг"||u==="л") R.add(String(Math.round(v*1000))); else R.add(String(v)); return m; }); return R; }
function ozbStems(s){ return new Set(ozbNorm(s).replace(/[^а-яa-z ]+/g," ").split(/\s+/).filter(w=>w.length>=3&&!/^(гр|кг|шт|для|без|из)$/.test(w)).map(w=>w.slice(0,4))); }
function ozbItems(o){ o=o||OZB.o; const s=o&&o.sup&&o.sup[0]; return (s&&s.items)||[]; }
/* товары магазина, которых нет в заявке (если строку не нашли в заявке — ищем во всём магазине; товар добавится в заявку при исправлении) */
function ozbShopList(){ const S=OZB.shop||(typeof OZW!=="undefined"&&OZW.L)||null; if(!S) return []; const inS=new Set(ozbItems().map(x=>x.sku));
  return S.filter(g=>g.sku&&!g.arch&&!inS.has(String(g.sku))).map(g=>({sku:String(g.sku), art:g.art||"", name:g.name||g.art||"", q:0, extra:1})); }
function ozbAll(){ return ozbItems().concat(ozbShopList()); }
async function ozbShopLoad(){ if(OZB.shop||OZB.shopBusy) return; try{ const c=JSON.parse(localStorage.getItem("frudom-ozbx-shop")||"null"); if(c&&Date.now()-c.at<12*36e5){ OZB.shop=c.L; return; } }catch(e){}
  OZB.shopBusy=1; OZB.busy="Ищу товары во всём магазине…"; ozbPaint();
  try{ const ids=[]; let last=""; for(let i=0;i<20;i++){ const b=await ozmApi("/v3/product/list", {filter:{visibility:"ALL"}, last_id:last, limit:1000}); const R=b.result||b, L=R.items||[]; L.forEach(x=>ids.push(String(x.product_id))); if(L.length<1000||!R.last_id||R.last_id===last) break; last=R.last_id; }
    const out=[]; for(let i=0;i<ids.length;i+=100){ const b=await ozmApi("/v3/product/info/list", {product_id:ids.slice(i,i+100)}); (b.items||(b.result||{}).items||[]).forEach(x=>{ const src=x.sources||[]; out.push({sku:String(x.sku||x.fbo_sku||(src[0]&&src[0].sku)||""), art:String(x.offer_id||""), name:x.name||"", arch:!!(x.is_archived||x.is_autoarchived)}); }); }
    OZB.shop=out; try{ localStorage.setItem("frudom-ozbx-shop", JSON.stringify({at:Date.now(), L:out})); }catch(e){}
  }catch(e){ OZB.err="Не получилось загрузить товары магазина: "+(e.message||e); }
  OZB.shopBusy=0; OZB.busy=""; OZB.rows.forEach(r=>{ if(!r.sku) r.sku=ozbGuess(r.txt); }); ozbSave(); ozbPaint(); }
function ozbGuess(txt, items){ if(!items){ return ozbGuess(txt, ozbItems())||ozbGuess(txt, ozbShopList()); } const M=getPrefs().ozBxMap||{}, k=ozbNorm(txt).trim(); if(M[k]&&items.some(x=>x.sku===M[k])) return M[k];
  const st=ozbStems(txt), nu=ozbNums(txt); let best=null, bs=0, tie=false;
  items.forEach(x=>{ const t=x.name+" "+x.art, cs=ozbStems(t), cn=ozbNums(t); let h=0; st.forEach(w=>{ if(cs.has(w)) h++; }); if(!h) return;
    if(nu.size&&cn.size&&![...nu].every(n=>cn.has(n))) return;
    const sc=h/st.size+(nu.size&&cn.size?.5:0); if(sc>bs+1e-9){ best=x.sku; bs=sc; tie=false; } else if(Math.abs(sc-bs)<1e-9) tie=true; });
  return best&&!tie?best:""; }
function ozbRemember(txt, sku){ const p=getPrefs(), M=Object.assign({}, p.ozBxMap||{}), k=ozbNorm(txt).trim(); if(!k) return; if(sku) M[k]=sku; else delete M[k]; p.ozBxMap=M; setPrefs(p,true); }
/* ---------- срок годности ---------- */
function ozbAddDays(d){ const t=new Date(todayISO()+"T00:00:00Z"); t.setUTCDate(t.getUTCDate()+d); return t.toISOString().slice(0,10); }
function ozbExp(sku){ if(OZB.exp[sku]) return OZB.exp[sku]; const x=ozbAll().find(i=>i.sku===sku), d=+((getPrefs().ozExpD||{})[(x&&x.art)||sku])||365; return ozbAddDays(d); }
/* ---------- черновик ---------- */
function ozbSave(){ if(!OZB.o) return; try{ localStorage.setItem(OZB_LS+OZB.o.id, JSON.stringify({rows:OZB.rows, exp:OZB.exp, txt:OZB.txt})); }catch(e){} }
function ozbLoadDraft(id){ try{ const s=JSON.parse(localStorage.getItem(OZB_LS+id)||"null"); if(s){ OZB.rows=s.rows||[]; OZB.exp=s.exp||{}; OZB.txt=s.txt||""; return; } }catch(e){} OZB.rows=[]; OZB.exp={}; OZB.txt=""; }
/* ---------- расчёт ---------- */
function ozbPlan(){ const items=ozbItems(), want={}, bad=[], has=new Set(ozbAll().map(x=>x.sku)); let boxes=0;
  OZB.rows.forEach(r=>{ if(!(r.n>0&&r.q>0)) return; if(!r.sku||!has.has(r.sku)){ bad.push(r); return; } want[r.sku]=(want[r.sku]||0)+r.n*r.q; boxes+=r.n; });
  const L=items.map(x=>({sku:x.sku, art:x.art, name:x.name, have:x.q, want:want[x.sku]||0}));
  ozbShopList().forEach(x=>{ if(want[x.sku]) L.push({sku:x.sku, art:x.art, name:x.name, have:0, want:want[x.sku], extra:1}); });
  const diff=L.filter(e=>e.have!==e.want);
  return {L, diff, bad, boxes, total:Object.values(want).reduce((a,b)=>a+b,0), have:items.reduce((s,x)=>s+x.q,0)}; }
/* ---------- окно ---------- */
function ozbOpen(id){ const o=(OZS.orders||[]).find(x=>x.id===String(id)); if(!o) return;
  OZB.o=o; OZB.cg=null; OZB.busy=""; OZB.err=""; OZB.ok=""; OZB.fix=0; OZB.make=0; ozbLoadDraft(o.id);
  CARD_RE=()=>ozbOpen(id);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Озон · заявка № ${esc(o.num)}</div><h3>Коробки и этикетки</h3></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="ozb">${ozbHtml()}</div>`, "zk");
  if(o.sup.length===1&&!o.sup[0].items&&o.sup[0].bundle) ozbReload(); }
function ozbPaint(){ const b=document.querySelector("#fd-dcard #ozb"); if(!b) return; const a=document.activeElement, k=a&&a.dataset&&a.dataset.ozbk, pos=a&&a.selectionStart;
  b.innerHTML=ozbHtml(); if(k){ const n=b.querySelector(`[data-ozbk="${k}"]`); if(n){ n.focus(); try{ if(pos!=null) n.setSelectionRange(pos,pos); }catch(e){} } } }
const OZB_EDIT=["DATA_FILLING","READY_TO_SUPPLY"];
function ozbHtml(){ const o=OZB.o; if(!o) return "";
  if(o.sup.length!==1) return `<p class="ozprn">В этой заявке ${o.sup.length} поставки — раскладку по коробкам для неё сделайте в кабинете Озона.</p>`;
  const s=o.sup[0], items=ozbItems(), P=ozbPlan(), can=OZB_EDIT.includes(o.state)||OZB_EDIT.includes(s.state), slot=o.slot&&o.slot.from?ozsDt(o.slot.from, true):"";
  const shop=ozbShopList(), o1=x=>`<option value="${esc(x.sku)}"${x.sku===r0.sku?" selected":""}>${esc(x.name)}${x.art?" · "+esc(x.art):""}</option>`; let r0={};
  const opt=r=>{ r0=r; return `<select data-ozbk="s${r.i}" data-ozbs="${r.i}"><option value="">— выберите товар —</option><optgroup label="В заявке">${items.map(o1).join("")}</optgroup>${shop.length?`<optgroup label="Другие товары магазина — добавятся в заявку">${shop.map(o1).join("")}</optgroup>`:""}</select>`; };
  const rows=OZB.rows.map((r,i)=>Object.assign({i},r));
  const msg=OZB.busy?`<div class="ozb-busy"><span class="spin"></span> ${esc(OZB.busy)}</div>`:OZB.err?`<div class="ozwarn">${esc(OZB.err)}</div>`:OZB.ok?`<div class="ozb-ok">${esc(OZB.ok)}</div>`:"";
  const sec=(n, t, sub, body, done)=>`<section class="ozb-s${done?" fin":""}"><div class="ozb-sh"><span class="ozb-n">${done?"✓":n}</span><div><b>${t}</b>${sub?`<small>${sub}</small>`:""}</div></div>${body}</section>`;
  /* 1 — раскладка */
  const s1=`<div class="ozb-paste"><textarea data-ozbk="txt" id="ozb-txt" rows="${OZB.rows.length?2:5}" placeholder="Скопируйте из Excel столбцы «Наименование · к-во коробок · в коробке шт» и вставьте сюда">${esc(OZB.txt)}</textarea>
      <div class="ozb-pa"><button type="button" class="btn sm pri" data-ozb="parse">Разобрать таблицу</button><button type="button" class="btn sm ghost" data-ozb="add">+ Строка вручную</button>${OZB.rows.length?`<button type="button" class="btn sm ghost" data-ozb="clr">Очистить</button>`:""}</div></div>
    ${rows.length?`<div class="ozb-rows"><div class="ozb-rh"><span>Ваша строка</span><span>Товар заявки</span><span>Коробок</span><span>Шт в коробке</span><span>Всего</span><span></span></div>
      ${rows.map(r=>`<div class="ozb-r${r.sku?"":" bad"}"><span class="ozb-t"><input data-ozbk="t${r.i}" data-ozbt="${r.i}" value="${esc(r.txt)}" placeholder="название"></span><span>${opt(r)}</span>
        <span><input data-ozbk="n${r.i}" data-ozbn="${r.i}" inputmode="numeric" value="${r.n||""}"></span><span><input data-ozbk="q${r.i}" data-ozbq="${r.i}" inputmode="numeric" value="${r.q||""}"></span>
        <span class="ozb-tot">${r.n*r.q||0} шт</span><button type="button" class="ozb-x" data-ozbdel="${r.i}" aria-label="Убрать строку">×</button></div>`).join("")}
      ${P.bad.length&&!OZB.shop&&!OZB.shopBusy?`<div class="ozb-pa"><button type="button" class="btn sm ghost" data-ozb="shop">Искать во всех товарах магазина</button><span class="ozb-hint">если товара ещё нет в заявке</span></div>`:""}
      <div class="ozb-sum">${P.boxes} ${plural(P.boxes,["коробка","коробки","коробок"])} · ${P.total} шт${P.bad.length?` · <em class="neg">не выбран товар: ${P.bad.length}</em>`:""}${P.boxes>30?` · <em>Озон принимает по 30 коробок за раз — отправлю частями</em>`:""}</div></div>`:""}`;
  /* 2 — сверка с заявкой */
  const s2=!items.length?`<p class="ozprn">${s.bundle?"Загружаю состав заявки…":"Озон не отдал состав заявки."}</p>`
    :`<div class="ozsq ozb-q"><div class="ozsq-h"><span>Товар</span><span>В заявке</span><span>По раскладке</span><span></span></div>
      ${P.L.map(e=>`<div class="ozsq-r${e.have!==e.want?" neg":""}"><span><b>${esc(e.name)}</b><small>${esc(e.art)}${e.extra?" · добавится в заявку":""}</small></span><span>${e.have} шт</span><span>${rows.length?e.want+" шт":"—"}</span><span>${!rows.length?"":e.have===e.want?"✓":e.want?(e.want>e.have?"+":"−")+Math.abs(e.want-e.have):"уберётся"}</span></div>`).join("")}</div>
     ${rows.length&&P.diff.length&&!P.bad.length?`<div class="ozb-act"><p>В заявке не так, как в раскладке: ${P.diff.map(e=>esc(ozbShort(e.name))+" "+e.have+" → "+e.want).join("; ")}.</p>
        ${can?`<button type="button" class="btn sm pri" data-ozb="fix">${OZB.fix?"Точно? Ещё раз — исправить в Озоне":"Исправить заявку как в раскладке"}</button>`:`<small>В статусе «${esc(OZS_ST[o.state]||o.state)}» Озон менять состав не даёт.</small>`}</div>`
      :rows.length&&!P.diff.length&&!P.bad.length?`<p class="ozb-good">✓ Заявка и раскладка совпадают — ${P.have} шт.</p>`:""}`;
  /* 3 — срок годности */
  const used=[...new Set(OZB.rows.map(r=>r.sku).filter(Boolean))];
  const s3=used.length?`<div class="ozb-exp">${used.map(sku=>{ const x=ozbAll().find(i=>i.sku===sku)||{name:sku}; return `<label><span>${esc(x.name)}</span><input type="date" data-ozbk="e${esc(sku)}" data-ozbe="${esc(sku)}" value="${esc(ozbExp(sku))}"></label>`; }).join("")}</div>
      <div class="ozb-pa"><span class="ozb-hint">По умолчанию — год от сегодня. Поменяете — сайт запомнит срок для товара.</span><button type="button" class="btn sm ghost" data-ozb="y1">Всем — год</button></div>`:`<p class="ozprn">Появится после раскладки.</p>`;
  /* 4 — коробки в Озоне */
  const ready=rows.length&&!P.bad.length&&!P.diff.length, cg=OZB.cg;
  const s4=`${cg?ozbCgHtml(cg):""}
    <div class="ozb-pa">${can?`<button type="button" class="btn sm${ready&&!(cg&&cg.ok)?" pri":""}" data-ozb="make"${ready&&!OZB.busy?"":" disabled"}>${OZB.make?`Точно? Заменит ${cg&&cg.n?cg.n+" "+plural(cg.n,["коробку","коробки","коробок"])+" в Озоне":"коробки в Озоне"} — ещё раз`:`${cg&&cg.n?"Пересоздать":"Создать"} ${P.boxes||""} ${plural(P.boxes||0,["коробку","коробки","коробок"])} в Озоне`}</button>`:""}
      <button type="button" class="btn sm ghost" data-ozb="check"${OZB.busy?" disabled":""}>Проверить коробки в Озоне</button></div>
    ${ready||!rows.length?"":`<small class="ozb-hint">Сначала выберите товар у каждой строки и сделайте так, чтобы заявка совпала с раскладкой.</small>`}`;
  /* 5 — этикетки */
  const s5=`<div class="ozb-pa"><button type="button" class="btn sm${cg&&cg.n?" pri":""}" data-ozb="lbl"${OZB.busy?" disabled":""}>Скачать этикетки с названием товара</button></div>
    <small class="ozb-hint">Этикетки Озона, а под строкой ИП — какой товар и сколько штук лежит в этой коробке. Ничего другого на этикетке не меняется.</small>`;
  return `<div class="ozb-top"><span>${esc(OZS_ST[o.state]||o.state)}${slot?" · привезти "+esc(slot):""}</span><span>в заявке ${P.have} шт · ${items.length} ${plural(items.length,["товар","товара","товаров"])}</span></div>${msg}
    ${sec(1,"Раскладка по коробкам","Ваша таблица: товар, сколько коробок, по сколько штук",s1, rows.length&&!P.bad.length)}
    ${sec(2,"Сверка с заявкой","Сколько заявлено в Озоне и сколько по раскладке",s2, rows.length&&!P.bad.length&&!P.diff.length)}
    ${sec(3,"Срок годности","Озон спрашивает «Годен до» у каждого товара",s3, used.length>0)}
    ${sec(4,"Коробки в Озоне","Каждая коробка — один товар, как в раскладке",s4, cg&&cg.ok)}
    ${sec(5,"Этикетки","PDF для печати",s5, false)}`; }
function ozbCgHtml(cg){ if(!cg.n) return `<p class="ozprn">В Озоне у этой заявки пока нет коробок.</p>`;
  const P=ozbPlan(), rows=P.L.map(e=>({...e, box:cg.by[e.sku]||0})), mix=cg.mix;
  return `<div class="ozb-cg${cg.ok?" ok":""}"><b>${cg.ok?"✓ ":""}В Озоне ${cg.n} ${plural(cg.n,["коробка","коробки","коробок"])} · ${cg.tot} шт${mix?` · смешанных: ${mix}`:""}</b>
    <div class="ozb-cgl">${rows.map(e=>`<span class="${e.box===e.have?"ok":"neg"}">${esc(ozbShort(e.name))}: ${e.box} из ${e.have}${cg.boxes[e.sku]?` <small>(${esc(cg.boxes[e.sku])})</small>`:""}</span>`).join("")}</div>
    ${cg.ok?`<small>Всё разложено, в каждой коробке один товар — как в заявке.</small>`:`<small class="neg">Не совпадает с заявкой${mix?" или есть коробки с разными товарами":""}.</small>`}</div>`; }
/* ---------- обращения к Озону ---------- */
async function ozbReload(){ const o=OZB.o; OZB.busy="Загружаю заявку из Озона…"; ozbPaint();
  try{ const g=await ozmApi("/v3/supply-order/get", {order_ids:[o.id]}), x=(g.orders||[])[0];
    if(x){ o.state=x.state||o.state; o.stAt=x.state_updated_date||o.stAt; o.slot=(x.timeslot&&x.timeslot.timeslot)||o.slot;
      (x.supplies||[]).forEach(sp=>{ const s=o.sup.find(y=>y.id===String(sp.supply_id)); if(!s) return; const b=sp.bundle_id||""; if(b!==s.bundle){ s.bundle=b; s.items=null; } s.state=sp.state||s.state; }); }
    for(const s of o.sup){ if(s.items||!s.bundle) continue; const r=await ozmApi("/v1/supply-order/bundle", {bundle_ids:[s.bundle], limit:100, last_id:"", sort_field:"SKU", is_asc:true});
      s.items=(r.items||[]).map(z=>({sku:String(z.sku||""), art:z.offer_id||z.contractor_item_code||"", name:z.name||"", q:+z.quantity||0})); }
    ozSupSave(); OZB.rows.forEach(r=>{ if(!r.sku) r.sku=ozbGuess(r.txt); });
  }catch(e){ OZB.err="Не получилось загрузить заявку: "+(e.message||e); }
  OZB.busy=""; ozbPaint(); ozSupPaint(); }
async function ozbFix(){ const o=OZB.o, s=o.sup[0], P=ozbPlan(); const items=P.L.filter(e=>e.want>0).map(e=>({sku:+e.sku, quantity:e.want, quant:1}));
  OZB.busy="Меняю состав заявки в Озоне…"; OZB.err=""; OZB.ok=""; ozbPaint();
  try{ const r=await ozmApi("/v1/supply-order/content/update", {order_id:+o.id, supply_id:+s.id, items}, {w:"Состав заявки № "+o.num+": "+P.diff.map(e=>e.art+" "+e.have+" → "+e.want).join(", ")});
    if(r.errors&&r.errors.length) throw new Error(ozbErr(r.errors)); const op=r.operation_id; if(!op) throw new Error("Озон не вернул номер операции");
    let st=null; for(let i=0;i<30;i++){ await ozbSleep(i?2500:1500); st=await ozmApi("/v1/supply-order/content/update/status", {operation_id:op}); if(st.status&&st.status!=="IN_PROGRESS") break; }
    if(!st||st.status==="IN_PROGRESS") throw new Error("Озон ещё обрабатывает — нажмите «Проверить коробки» через минуту");
    if(st.status!=="SUCCESS") throw new Error(ozbErr(st.errors)||"Озон не принял новый состав");
    s.items=null; OZB.busy=""; await ozbReload(); OZB.ok="Состав заявки исправлен — "+P.total+" шт.";
  }catch(e){ OZB.err="Не получилось исправить заявку: "+(e.message||e); }
  OZB.busy=""; ozbPaint(); }
function ozbCargoesBody(){ const items=ozbAll(), C=[]; let k=0;
  OZB.rows.forEach(r=>{ const x=items.find(i=>i.sku===r.sku); if(!x||!(r.n>0&&r.q>0)) return; const exp=ozbExp(r.sku)+"T00:00:00Z";
    for(let j=0;j<r.n;j++){ k++; C.push({key:"fd-"+String(k).padStart(3,"0"), value:{type:"BOX", items:[{offer_id:x.art, quantity:r.q, quant:1, expires_at:exp}]}}); } });
  return C; }
async function ozbMake(){ const o=OZB.o, s=o.sup[0], C=ozbCargoesBody(); if(!C.length) return;
  OZB.err=""; OZB.ok=""; const made={};
  try{ for(let i=0;i<C.length;i+=30){ const part=C.slice(i,i+30); OZB.busy="Создаю коробки в Озоне "+(i+part.length)+" из "+C.length+"…"; ozbPaint();
      const r=await ozmApi("/v1/cargoes/create", {supply_id:+s.id, delete_current_version:i===0, cargoes:part}, {w:i?"":"Коробки заявки № "+o.num+": "+C.length+" шт., со сроком годности"});
      if(r.errors&&((r.errors.error_reasons||[]).length||(r.errors.items_validation||[]).length)) throw new Error(ozbErr(r.errors.error_reasons)+((r.errors.items_validation||[]).length?" · "+r.errors.items_validation.map(v=>(v.cargo_key||"")+": "+(OZB_ERR[v.type]||v.type)).join(", "):""));
      const op=r.operation_id; if(!op) throw new Error("Озон не вернул номер операции"); let st=null;
      for(let t=0;t<40;t++){ await ozbSleep(t?2500:1500); st=await ozmApi("/v2/cargoes/create/info", {operation_id:op}); if(st.status&&st.status!=="IN_PROGRESS"&&st.status!=="STATUS_UNSPECIFIED") break; }
      if(!st||st.status!=="SUCCESS"){ const er=st&&st.errors||{}; throw new Error((ozbErr(er.error_reasons)||"Озон не создал коробки")+((er.items_validation||[]).length?" · "+er.items_validation.map(v=>(v.item||"")+": "+(OZB_ERR[v.type]||v.type)).join(", "):"")); }
      ((st.result||{}).cargoes||[]).forEach(c=>{ const src=part.find(p=>p.key===c.key); if(src&&c.value&&c.value.cargo_id) made[String(c.value.cargo_id)]=src.value.items[0]; }); }
    OZB.make=0; OZB.busy=""; await ozbCheck(); if(!OZB.err) OZB.ok="Готово: "+C.length+" "+plural(C.length,["коробка создана","коробки созданы","коробок создано"])+" в Озоне. Скачайте этикетки.";
  }catch(e){ OZB.err="Коробки не созданы: "+(e.message||e)+(Object.keys(made).length?" (часть уже в Озоне — нажмите «Проверить коробки»)":""); }
  OZB.busy=""; ozbPaint(); }
/* что сейчас лежит в коробках заявки: id коробки → товары */
async function ozbCheck(){ const o=OZB.o, s=o.sup[0]; OZB.busy="Смотрю коробки в Озоне…"; ozbPaint();
  try{ const r=await ozmApi("/v1/cargoes/get", {supply_ids:[String(s.id)]}), sp=(r.supply||[]).find(x=>String(x.supply_id)===String(s.id))||(r.supply||[])[0]||{};
    const L=(sp.cargoes||[]).filter(c=>!c.tracking_info||c.tracking_info.status!=="DELETED"), cg={n:L.length, list:[], by:{}, boxes:{}, tot:0, mix:0, ok:false};
    if(L.length){ OZB.busy="Смотрю, что лежит в "+L.length+" "+plural(L.length,["коробке","коробках","коробках"])+"…"; ozbPaint();
      const R=await ozSupMany("/v1/supply-order/bundle", L.map(c=>({bundle_ids:[c.bundle_id], limit:100, last_id:"", sort_field:"SKU", is_asc:true})));
      const per={}; L.forEach((c,i)=>{ const it=((R[i]||{}).items||[]).map(z=>({sku:String(z.sku||""), art:z.offer_id||"", name:z.name||"", q:+z.quantity||0}));
        cg.list.push({id:String(c.cargo_id), items:it}); if(it.length>1) cg.mix++;
        it.forEach(z=>{ cg.by[z.sku]=(cg.by[z.sku]||0)+z.q; cg.tot+=z.q; (per[z.sku]=per[z.sku]||{})[z.q]=(per[z.sku][z.q]||0)+1; }); });
      Object.keys(per).forEach(k=>{ cg.boxes[k]=Object.keys(per[k]).sort((a,b)=>b-a).map(q=>per[k][q]+"×"+q).join(" + "); });
      cg.ok=!cg.mix&&ozbItems().every(x=>(cg.by[x.sku]||0)===x.q)&&!R.some(x=>!x); }
    OZB.cg=cg; try{ localStorage.setItem("frudom-ozbx-cg:"+s.id, JSON.stringify(cg.list)); }catch(e){}
  }catch(e){ OZB.err="Не получилось посмотреть коробки: "+(e.message||e); }
  OZB.busy=""; ozbPaint(); }
/* ---------- этикетки ---------- */
async function ozbPdfLibs(){ await loadScript(LIBCDN+"pdf-lib/1.17.1/pdf-lib.min.js", ()=>window.PDFLib);
  if(!window.__fdFontkit) window.__fdFontkit=(await import(window.FD_FONTKIT||"https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/+esm")).default;
  if(!window.__fdArimoB){ const r=await fetch(window.FD_FONTS_B||"https://dskoby-maker.github.io/frudom-docs/pdf/fonts/arimo-b.ttf"); if(!r.ok) throw new Error("не загрузился шрифт"); window.__fdArimoB=await r.arrayBuffer(); }
  return {PL:window.PDFLib, fk:window.__fdFontkit, font:window.__fdArimoB}; }
function ozbBoxTxt(items){ return (items||[]).map(z=>{ const x=ozbAll().find(i=>i.sku===z.sku), nm=ozbShort((x&&x.name)||z.name||z.art); return nm+" — "+z.q+" шт"; }).join("; "); }
function ozbShort(n){ n=String(n||"").replace(/\s+/g," ").trim(); if(n.length<=38) return n; const w=n.split(" "), g=(n.match(/\d+(?:[.,]\d+)?\s*(?:кг|гр|г|л|мл)(?![а-яё])/i)||[""])[0];
  let s=""; for(const x of w){ if((s+" "+x).trim().length>30) break; s=(s+" "+x).trim(); }
  s=s.replace(/[,;:(]+$/,"").replace(/\s+(и|для|с|со|в|во|на|из|без|по|к)$/i,"").replace(/[,;:(]+$/,"");
  return g&&!s.includes(g)?s+" "+g:s; }
async function ozbLabels(){ const o=OZB.o, s=o.sup[0]; OZB.err=""; OZB.ok="";
  try{ if(!OZB.cg||!OZB.cg.list) await ozbCheck(); const cg=OZB.cg; if(!cg||!cg.n) throw new Error("в Озоне у заявки нет коробок");
    OZB.busy="Озон готовит этикетки…"; ozbPaint();
    const c=await ozmApi("/v1/cargoes-label/create", {supply_id:+s.id}); if(c.errors&&(c.errors.error_reasons||[]).length) throw new Error(ozbErr(c.errors.error_reasons));
    const op=c.operation_id; if(!op) throw new Error("Озон не вернул номер операции"); let g=null;
    for(let i=0;i<30;i++){ await ozbSleep(i?2000:1200); g=await ozmApi("/v1/cargoes-label/get", {operation_id:op}); if(g.status&&g.status!=="IN_PROGRESS") break; }
    if(!g||g.status!=="SUCCESS") throw new Error(ozbErr(g&&g.errors&&g.errors.error_reasons)||"Озон не сделал этикетки");
    const R=g.result||{}; let bytes=null;
    if(R.file_guid){ const f=await ozmApi("/v1/cargoes-label/file/"+R.file_guid, null, {get:true}); if(f.pdf) bytes=Uint8Array.from(atob(f.pdf), ch=>ch.charCodeAt(0)); }
    if(!bytes&&R.file_url){ try{ const rr=await fetch(R.file_url); if(rr.ok) bytes=new Uint8Array(await rr.arrayBuffer()); }catch(e){} }
    if(!bytes){ if(R.file_url){ window.open(R.file_url, "_blank"); throw new Error("этикетки открыты без подписи — Озон не дал скачать файл"); } throw new Error("Озон не отдал файл этикеток"); }
    OZB.busy="Подписываю товар на этикетках…"; ozbPaint();
    const map={}; cg.list.forEach(b=>{ map[b.id]=ozbBoxTxt(b.items); });
    const out=await ozbStamp(bytes, map);
    const name="Этикетки "+o.num+" с товарами.pdf", blob=new Blob([out.pdf],{type:"application/pdf"}), a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    OZB.ok="Этикетки скачаны: "+out.n+" из "+out.pages+" подписаны товаром"+(out.n<out.pages?" (у остальных коробка не найдена — проверьте)":"")+".";
    window.__ozbLast=out;
  }catch(e){ OZB.err="Этикетки: "+(e.message||e); }
  OZB.busy=""; ozbPaint(); }
/* подпись: ищем на каждой странице номер коробки (16 цифр) и строку поставщика; новая строка — на межстрочье ниже неё, тем же направлением */
async function ozbStamp(bytes, map){ const P=await adPdfJs(), L=await ozbPdfLibs();
  const src=await P.getDocument({data:bytes.slice(0)}).promise, doc=await L.PL.PDFDocument.load(bytes); doc.registerFontkit(L.fk);
  const font=await doc.embedFont(L.font, {subset:true}), pages=doc.getPages(); let n=0;
  for(let i=0;i<src.numPages;i++){ const pg=await src.getPage(i+1), tc=await pg.getTextContent(), its=tc.items.filter(x=>x.str&&x.str.trim());
    const all=its.map(x=>x.str).join(" "), ids=(all.replace(/\s+/g,"").match(/\d{16}/g)||[]), id=ids.find(x=>map[x]); if(!id) continue;
    const sup=its.find(x=>/^(ИП|ООО|АО|ПАО|ЗАО)\s/.test(x.str.trim())); if(!sup) continue;
    const t=sup.transform, sz=Math.hypot(t[0],t[1]), ux=t[0]/sz, uy=t[1]/sz, ang=Math.atan2(uy,ux)*180/Math.PI, page=pages[i], W=page.getWidth(), H=page.getHeight();
    const gap=sz*1.12, x0=t[4]+uy*gap, y0=t[5]-ux*gap;
    const room=Math.min(ux>0.5?W-x0-4:ux<-0.5?x0-4:uy>0.5?H-y0-4:y0-4, Math.max(+sup.width||0, 200)+20); let fs=Math.min(sz*0.92, 12), txt=map[id];
    while(fs>5&&font.widthOfTextAtSize(txt, fs)>room) fs-=0.5;
    if(font.widthOfTextAtSize(txt, fs)>room){ while(txt.length>4&&font.widthOfTextAtSize(txt+"…", fs)>room) txt=txt.slice(0,-1); txt+="…"; }
    page.drawText(txt, {x:x0, y:y0, size:fs, font, color:L.PL.rgb(0,0,0), rotate:L.PL.degrees(ang)}); n++; }
  return {pdf:await doc.save(), n, pages:pages.length}; }
/* ---------- нажатия и ввод ---------- */
document.addEventListener("click", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#fd-dcard #ozb")) return;
  const d=t.closest("[data-ozbdel]"); if(d){ OZB.rows.splice(+d.dataset.ozbdel,1); ozbSave(); ozbPaint(); return; }
  const b=t.closest("[data-ozb]"); if(!b||b.disabled) return; const a=b.dataset.ozb;
  if(a==="parse"){ const tx=document.querySelector("#ozb-txt"); OZB.txt=tx?tx.value:OZB.txt; const R=ozbParse(OZB.txt); if(!R.length){ toast("warn","Не нашёл строк","Нужны столбцы: название, сколько коробок, по сколько штук"); return; }
    OZB.rows=R.map(r=>({txt:r.txt, n:r.n, q:r.q, sku:ozbGuess(r.txt)})); OZB.txt=""; OZB.fix=0; OZB.make=0; ozbSave(); ozbPaint(); if(OZB.rows.some(r=>!r.sku)) ozbShopLoad();
    const miss=OZB.rows.filter(r=>!r.sku).length; toast(miss?"warn":"ok", "Разобрано строк: "+OZB.rows.length, miss?"Выберите товар заявки у "+miss+" "+plural(miss,["строки","строк","строк"]):"Товары заявки подобраны сами"); return; }
  if(a==="add"){ OZB.rows.push({txt:"", n:1, q:1, sku:""}); ozbSave(); ozbPaint(); return; }
  if(a==="clr"){ OZB.rows=[]; OZB.fix=0; OZB.make=0; ozbSave(); ozbPaint(); return; }
  if(a==="y1"){ OZB.exp={}; const p=getPrefs(), E=Object.assign({}, p.ozExpD||{}); OZB.rows.forEach(r=>{ const x=ozbAll().find(i=>i.sku===r.sku); if(x) delete E[x.art||r.sku]; }); p.ozExpD=E; setPrefs(p,true); ozbSave(); ozbPaint(); return; }
  if(a==="fix"){ if(!OZB.fix){ OZB.fix=1; ozbPaint(); setTimeout(()=>{ if(OZB.fix){ OZB.fix=0; ozbPaint(); } }, 5000); return; } OZB.fix=0; ozbFix(); return; }
  if(a==="make"){ const ex=OZB.cg?OZB.cg.n:null; if(ex==null){ ozbCheck().then(()=>{ if(OZB.cg&&OZB.cg.n){ OZB.make=1; ozbPaint(); } else ozbMake(); }); return; }
    if(ex&&!OZB.make){ OZB.make=1; ozbPaint(); return; } OZB.make=0; ozbMake(); return; }
  if(a==="check"){ ozbCheck(); return; }
  if(a==="shop"){ ozbShopLoad(); return; }
  if(a==="lbl"){ ozbLabels(); return; } });
document.addEventListener("change", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#fd-dcard #ozb")) return;
  if(t.dataset.ozbs!=null){ const r=OZB.rows[+t.dataset.ozbs]; if(!r) return; r.sku=t.value; if(r.txt) ozbRemember(r.txt, r.sku); OZB.fix=0; OZB.make=0; ozbSave(); ozbPaint(); return; }
  if(t.dataset.ozbe!=null){ const sku=t.dataset.ozbe, v=t.value; if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return; OZB.exp[sku]=v;
    const x=ozbAll().find(i=>i.sku===sku), days=Math.round((Date.parse(v)-Date.parse(todayISO()))/864e5); if(days>0){ const p=getPrefs(); p.ozExpD=Object.assign({}, p.ozExpD||{}, {[(x&&x.art)||sku]:days}); setPrefs(p,true); }
    ozbSave(); ozbPaint(); return; }
  if(t.dataset.ozbt!=null){ const r=OZB.rows[+t.dataset.ozbt]; if(!r) return; r.txt=t.value; if(!r.sku) r.sku=ozbGuess(r.txt); ozbSave(); ozbPaint(); return; } });
document.addEventListener("input", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#fd-dcard #ozb")) return;
  if(t.id==="ozb-txt"){ OZB.txt=t.value; ozbSave(); return; }
  const k=t.dataset.ozbn!=null?"n":t.dataset.ozbq!=null?"q":""; if(!k) return; const r=OZB.rows[+(t.dataset.ozbn!=null?t.dataset.ozbn:t.dataset.ozbq)]; if(!r) return;
  const v=ozbNum(t.value); r[k]=v>0?Math.round(v):0; OZB.fix=0; OZB.make=0; ozbSave(); clearTimeout(ozbInput.t); ozbInput.t=setTimeout(ozbPaint, 600); });
function ozbInput(){}
/* вставка таблицы прямо в поле — сразу разбор */
document.addEventListener("paste", e=>{ const t=e.target; if(!t||t.id!=="ozb-txt") return; setTimeout(()=>{ const b=document.querySelector('#fd-dcard [data-ozb="parse"]'); if(b&&ozbParse(t.value).length) b.click(); }, 30); });
window.__ozb={parse:ozbParse, guess:ozbGuess, plan:ozbPlan, stamp:ozbStamp, st:OZB, open:ozbOpen};

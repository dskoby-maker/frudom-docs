/* ===== «Прибыль → Расходы»: вид «Список» — как старая таблица Даниила (23.12.2026) =====
   Три узких столбца «Дата | Наименование | Руб»: Расходы, Доходы, Личные. На ПК — рядом, на телефоне — вкладками (нажатие или свайп).
   Одна строка = один день + одна статья (расходы, личные) или один заказчик (доходы — прибыль с его накладных этого дня).
   Своих данных нет: записи `pother` и накладные из pvFinTot. Накладные без закупки в сумму не входят (прибыль неизвестна) —
   поэтому «Доход − Расход» = «Ожидаемая», «Остаток» = «Остаётся вам» из «Сводки».
   PV(): fv="sheet", rk — вкладка на телефоне, rs — порядок. RSL — раскрытые строки и состояние анимации (до перезагрузки). */
const RSL = {open:new Set(), sig:"", from:null, n:{exp:300, inc:300, per:300}, find:false, seg:null};
const RSL_K = [["exp","Расходы"],["inc","Доходы"],["per","Личные"]];
const RSL_V = [["sheet","Список"],["cal","Календарь"],["list","Сводка"]];
const rslBg = s => /банковск\S*\s+гарант|(^|[^а-яa-z])бг([^а-яa-z]|$)/.test(s);
/* статья записи: без номеров, знаков и окончаний — «Достависта мгу» = «Достависта МГУ 2», «Бенз» = «Бензин», все гарантии — одна */
function rslKey(x){ const n=norm(x.note); if(bgIs(x) || rslBg(n)) return "бг";
  const w=n.replace(/№\s*\S+/g," ").replace(/[^a-zа-я/]+/g," ").split(" ").filter(Boolean)
    .map(s=>/^(бенз|топлив)/.test(s)?"бенз":/^(зарпл|з\/п$|зп$)/.test(s)?"зп":s.length>4?s.replace(/[аеиоуыэюяйь]+$/,""):s);
  return [...new Set(w)].sort().join(" ") || n || "кат:"+(x.cat||""); }
const rslCus = j => { const c=(j.snap&&j.snap.c)||{}; return (c.priv?c.name:"") || cusNm(j.customerId) || c.name || "Заказчик"; };
function rslData(d1, d2){
  const T=pvFinTot(d1, d2), G={exp:new Map(), inc:new Map(), per:new Map()}, cn=new Map();
  const put=(k, date, key, name, it)=>{ const id=k+"|"+date+"|"+key; let g=G[k].get(id); if(!g){ g={id, k, date, name, L:[], s:0, miss:0, due:0}; G[k].set(id, g); } g.L.push(it); return g; };
  T.DL.forEach(d=>{ const nm=rslCus(d.j), key="з:"+(d.j.customerId||"")+":"+norm(nm), g=put("inc", d.date, key, nm, {d}); cn.set(d.date+"|"+norm(nm), key);
    if(d.miss) g.miss++; else { g.s+=d.p; if(d.st!=="paid") g.due++; } });
  T.L.forEach(x=>{ const k=pvKind(x), nm=(x.note||"").trim() || pvCatOf(x).n, key=(k==="inc" && cn.get(x.date+"|"+norm(nm))) || rslKey(x), g=put(k, x.date, key, nm, {x});
    g.s+=+x.sum||0; if(key==="бг") g.name=BG_NAME; else if(nm.length<g.name.length && !key.startsWith("з:")) g.name=nm; });
  const P=pvdProfit(T), out={T, P, tot:{exp:T.E, inc:r2(P.okP+T.I), per:T.P}, net:P.expect, rest:P.rest, due:P.okDue, paid:r2(P.okPaid+T.I)};
  RSL_K.forEach(([k])=>{ out[k]=[...G[k].values()].map(g=>{ g.s=r2(g.s); return g; }); }); return out; }
const RSL_CMP = {
  d:(a,b)=>a.date<b.date?-1:a.date>b.date?1:0, s:(a,b)=>a.s-b.s, n:(a,b)=>a.name.localeCompare(b.name,"ru") };
function rslSort(L){ const [k,dir]=(PV().rs||"d:1").split(":"), f=RSL_CMP[k]||RSL_CMP.d, m=+dir||1; return L.slice().sort((a,b)=>m*f(a,b) || RSL_CMP.d(a,b) || b.s-a.s); }
const rsl0 = v => (v<0?"−":"")+fm(Math.abs(v)).split(",")[0];   /* без копеек — для подписей */
const rslM = v => { const [a,b]=fm(Math.abs(v)).split(","); return `${v<0?"−":""}${a}<i>,${b}</i>`; };
function rslSub(g){ return g.L.map(it=>{
    if(it.d){ const d=it.d, j=d.j, pt=kLbl(j); return `<button type="button" class="rslr sub" data-pvdoc="${esc(j.id)}"><span class="rsld"><b class="rslo ${d.miss?"miss":d.st==="paid"?"ok":"due"}"></b></span><span class="rsln">№ ${esc(j.number)}${pt?" · "+esc(pt):""}</span><span class="rsls${d.miss?" miss":d.p<0?" neg":""}">${d.miss?"нет закупки":rslM(d.p)}</span></button>`; }
    const x=it.x, nm=(x.note||"").trim(), t=g.name===BG_NAME ? nm.replace(/^Банковские гарантии\s*/,"")||nm : nm; return `<button type="button" class="rslr sub" data-pvx="${esc(x.id)}"><span class="rsld"></span><span class="rsln">${esc(t||pvCatOf(x).n)}</span><span class="rsls">${rslM(+x.sum||0)}</span></button>`; }).join(""); }
function rslRow(g, o){ const one=g.L.length===1, it=g.L[0], op=!one && RSL.open.has(g.id), all=g.miss===g.L.length, doc=g.L.some(i=>i.d), t=todayISO();
  const attr = one ? (it.d ? `data-pvdoc="${esc(it.d.j.id)}"` : `data-pvx="${esc(it.x.id)}"`) : `data-rslg="${esc(g.id)}" aria-expanded="${op}"`;
  const dot = g.k==="inc" ? `<b class="rslo ${all?"miss":g.due?"due":"ok"}" title="${all?"нет закупочной цены":g.due?"ждём оплату":"деньги пришли"}"></b>` : "";
  const nw = one ? "" : doc ? g.L.length+" "+plural(g.L.length,["накладная","накладные","накладных"]) : g.L.length+" "+plural(g.L.length,["запись","записи","записей"]);
  return `<div class="rslg${o.nd?" nd":""}${op?" open":""}${o.i<34&&o.an?" in":""}"${o.i<34&&o.an?` style="--d:${o.i*11}ms"`:""}><button type="button" class="rslr" ${attr} title="${esc(fd(g.date)+" · "+g.name+(nw?" · "+nw:""))}"><span class="rsld${g.date===t?" td":""}">${o.dt}</span><span class="rsln">${dot}<span>${esc(g.name)}</span>${one?"":`<em>×${g.L.length}</em>`}</span><span class="rsls${all?" miss":g.s<0?" neg":""}">${all?"нет закупки":rslM(g.s)}${g.miss&&!all?`<u title="Не у всех накладных есть закупка">!</u>`:""}</span></button>${one?"":`<div class="rslx"${op?"":" inert"}><div>${op?rslSub(g):""}</div></div>`}</div>`; }
function rslPanel(k, lbl, X, FR, an){ const f=PV(), [sk,sd]=(f.rs||"d:1").split(":"), L=rslSort(X[k]), n=RSL.n[k], long=FR.d1.slice(0,7)!==FR.d2.slice(0,7), yy=FR.d1.slice(0,4)!==FR.d2.slice(0,4);
  const th=(s, t, c)=>`<button type="button" class="${c}${sk===s?" on":""}" data-rsls="${s}" title="Порядок: ${t.toLowerCase()}">${t}${sk===s&&f.rs&&f.rs!=="d:1"?`<i>${sd==="1"?"↑":"↓"}</i>`:""}</button>`;
  let last=""; const rows=L.slice(0,n).map((g,i)=>{ const nd=sk==="d" && g.date!==last, dt=sk!=="d"||nd ? (long ? fd(g.date).slice(0,5)+(yy?"."+g.date.slice(2,4):"") : +g.date.slice(8)) : ""; last=g.date; return rslRow(g, {nd:nd&&i>0, dt, i, an}); }).join("");
  return `<section class="rslp k-${k}${(f.rk||"exp")===k?" on":""}${long?" long":""}" data-rslp="${k}" aria-label="${lbl}"><header class="rslh"><b>${lbl}</b><strong>${rslM(X.tot[k])} ₽</strong></header>
    ${k==="inc" && X.T.DL.length ? `<p class="rsli"><span><b class="rslo ok"></b>пришло ${rsl0(X.paid)}</span><span><b class="rslo due"></b>ждём ${rsl0(X.due)}</span>${X.P.missN?`<button type="button" data-pvmiss title="В сумму не входят, пока не вписана закупка"><b class="rslo miss"></b>без закупки: ${X.P.missN} ›</button>`:""}</p>`:""}
    <div class="rslt">${th("d","Дата","rsld")}${th("n","Наименование","rsln")}${th("s","Руб","rsls")}</div>
    ${rows || `<p class="rsle">За этот период ничего нет</p>`}${L.length>n?`<button type="button" class="rslm" data-rsln="${k}">Показать ещё ${Math.min(300, L.length-n)} из ${L.length-n}</button>`:""}</section>`; }
/* переключатель вида — общий для всех трёх видов; белая подложка едет с прежнего места */
function rslSeg(cur){ const i=Math.max(0, RSL_V.findIndex(v=>v[0]===cur)), was=RSL.seg==null?i:RSL.seg; RSL.seg=i;
  if(was!==i) requestAnimationFrame(()=>requestAnimationFrame(()=>{ const e=document.querySelector("#pv-fin .pvfv>i"); if(e) e.style.setProperty("--x", RSL.seg*100+"%"); }));
  return `<div class="fdseg pvfv" role="group" aria-label="Вид"><i style="--x:${was*100}%"></i>${RSL_V.map(([v,l])=>`<button type="button" data-pvv="${v}" class="${v===cur?"on":""}" aria-pressed="${v===cur}">${l}</button>`).join("")}</div>`; }
function rslHtml(){ const f=PV(), FR=pvFinR(), X=rslData(FR.d1, FR.d2), k=f.rk=RSL_K.some(x=>x[0]===f.rk)?f.rk:"exp", sig=[FR.d1,FR.d2,f.rs||"d:1"].join("|"), an=RSL.sig!==sig; RSL.sig=sig;
  const find=RSL.find||!!PVFS.q, big=(v, l, d)=>`<button type="button" data-pvdk="${d}" title="Из чего сложилось"><small>${l}</small><b class="${v<0?"neg":"pos"}">${v>0?"+":""}${rslM(v)} ₽</b></button>`;
  return `<div class="pvhead rslhd"><h2>Расходы и доходы</h2>${rpgBar("pvfin")}</div>
    <div><div class="rslb">${rslSeg("sheet")}<div class="rsla"><button type="button" class="pvadd exp" data-pva="exp"><span>−</span>Расход</button><button type="button" class="pvadd inc" data-pva="inc"><span>+</span>Доход</button><button type="button" class="pvadd per" data-pva="per"><span>${pvIco("user")}</span>Личное</button><button type="button" class="rslf${find?" on":""}" data-rslf aria-expanded="${find}" aria-label="Поиск" title="Поиск">${pvIco("search")}</button></div></div>
    <div class="rslq${find?" open":""}"${find?"":" inert"}><div><label class="pvsearch pvfsq">${pvIco("search")}<input id="pv-fsq" type="search" placeholder="Найти: бензин, такси, аренда…" value="${esc(PVFS.q)}" autocomplete="off" aria-label="Поиск по расходам и доходам"><button type="button" class="pvfsx" data-pvfs="clear" aria-label="Очистить поиск"${PVFS.q?"":" hidden"}>×</button></label></div></div></div>
    <div id="pv-fsr"></div>
    <div id="pv-fmain" class="rsl" data-k="${k}">
      ${D.poSrv?"":`<p class="note">Пока скрипт таблицы старый, записи хранятся только на этом устройстве. <button type="button" class="btn sm" id="srvOldHow">Как обновить</button></p>`}
      <div class="rslsum">${big(X.net,"Доход − Расход","expect")}${big(X.rest,"Остаток после личных","rest")}</div>
      <div class="rslk" role="tablist" style="--i:${RSL_K.findIndex(x=>x[0]===k)}">${RSL_K.map(([v,l])=>`<button type="button" role="tab" class="k-${v}${v===k?" on":""}" data-rslk="${v}" aria-selected="${v===k}"><small>${l}</small><b>${rsl0(X.tot[v])}</b></button>`).join("")}<i aria-hidden="true"></i></div>
      <div class="rslw">${RSL_K.map(([v,l])=>rslPanel(v, l, X, FR, an)).join("")}</div>
      <p class="rslft"><button type="button" class="btn ghost sm" data-pva="hist">${pvIco("clock")}История</button><button type="button" class="btn ghost sm" data-pva="xls">${pvIco("doc")}Excel</button><button type="button" class="btn ghost sm" data-pva="cats">${pvIco("gear")}Категории</button></p>
    </div>`; }
/* вкладка на телефоне: без перерисовки — подложка едет, список приезжает с нужной стороны */
function rslTab(k){ const f=PV(), box=document.querySelector("#pv-fin .rsl"), ix=v=>RSL_K.findIndex(x=>x[0]===v); if(!box || !RSL_K.some(x=>x[0]===k) || f.rk===k) return; const dir=ix(k)>ix(f.rk||"exp")?1:-1; f.rk=k; saveLocal();
  box.dataset.k=k; const tb=box.querySelector(".rslk"); tb.style.setProperty("--i", ix(k));
  tb.querySelectorAll("[data-rslk]").forEach(b=>{ const on=b.dataset.rslk===k; b.classList.toggle("on",on); b.setAttribute("aria-selected",on); });
  /* список длиннее экрана — начинаем новую вкладку с начала, шапка остаётся на месте */
  const w=box.querySelector(".rslw"), top=tb.getBoundingClientRect().bottom, up=w.getBoundingClientRect().top-top;
  box.querySelectorAll("[data-rslp]").forEach(p=>{ p.classList.toggle("on", p.dataset.rslp===k); p.querySelectorAll(".rslg.in").forEach(g=>g.classList.remove("in")); });
  if(up<-4) window.scrollBy(0, up);
  const p=box.querySelector(".rslp.on"); if(p && p.animate && !matchMedia("(prefers-reduced-motion:reduce)").matches) p.animate([{opacity:0, transform:`translateX(${dir*36}px)`},{opacity:1, transform:"none"}], {duration:260, easing:"cubic-bezier(.22,.8,.3,1)"}); }
function rslToggle(b){ const id=b.dataset.rslg, w=b.parentElement, x=w.querySelector(".rslx"), on=!RSL.open.has(id), k=id.split("|")[0];
  if(on){ const FR=pvFinR(), g=rslData(FR.d1, FR.d2)[k].find(z=>z.id===id); if(!g) return; RSL.open.add(id); x.firstElementChild.innerHTML=rslSub(g); void x.offsetHeight; } else RSL.open.delete(id);
  w.classList.toggle("open", on); b.setAttribute("aria-expanded", on); x.inert=!on; }
function rslClick(e){ const t=e.target;
  const k=t.closest("[data-rslk]"); if(k){ rslTab(k.dataset.rslk); return true; }
  const g=t.closest("[data-rslg]"); if(g){ rslToggle(g); return true; }
  const s=t.closest("[data-rsls]"); if(s){ const f=PV(), [c,d]=(f.rs||"d:1").split(":"), v=s.dataset.rsls; f.rs = c===v ? v+":"+(-d) : v+":"+(v==="s"?-1:1); saveLocal(); pvFinDraw(); return true; }
  const n=t.closest("[data-rsln]"); if(n){ RSL.n[n.dataset.rsln]+=300; pvFinDraw(); return true; }
  const q=t.closest("[data-rslf]"); if(q){ RSL.find=!(RSL.find||PVFS.q); const w=document.querySelector("#pv-fin .rslq"), i=$("#pv-fsq"); if(!RSL.find && PVFS.q){ PVFS={q:"", sc:"all", m:"", c:""}; i.value=""; pvFsDraw(); }
    w.classList.toggle("open", RSL.find); w.inert=!RSL.find; q.classList.toggle("on", RSL.find); q.setAttribute("aria-expanded", RSL.find); if(RSL.find) i.focus({preventScroll:true}); return true; }
  return false; }
(()=>{ let s=null; const nar=()=>matchMedia("(max-width:900px)").matches;
  document.addEventListener("touchstart", e=>{ const p=e.touches[0]; s = e.touches.length===1 && nar() && e.target.closest && e.target.closest("#pv-fin .rslw") && p.clientX>24 && p.clientX<innerWidth-24 ? {x:p.clientX, y:p.clientY, t:Date.now()} : null; }, {passive:true});
  document.addEventListener("touchend", e=>{ if(!s) return; const p=e.changedTouches[0], dx=p.clientX-s.x, dy=p.clientY-s.y, dt=Date.now()-s.t; s=null; if(dt>600 || Math.abs(dx)<56 || Math.abs(dy)>Math.abs(dx)*.6) return;
    const i=RSL_K.findIndex(x=>x[0]===(PV().rk||"exp"))+(dx<0?1:-1); if(RSL_K[i]) rslTab(RSL_K[i][0]); }, {passive:true}); })();

/* ===== «Прибыль → Расходы»: вид «Список» — как старая таблица Даниила (23.12.2026) =====
   Три узких столбца «Дата | Наименование | Руб»: Расходы, Доходы, Личные. На ПК — рядом, на телефоне — вкладками (нажатие или свайп).
   Одна строка = один день + одна статья (расходы, личные) или один заказчик (доходы — прибыль с его накладных этого дня).
   Своих данных нет: записи `pother` и накладные из pvFinTot. Накладные без закупки в сумму не входят (прибыль неизвестна) —
   поэтому «Доход − Расход» = «Ожидаемая», «Остаток» = «Остаётся вам» из «Сводки».
   Виды: «Список» и «Календарь и сводка» (rslGo — плавный переход, шапка rslHead общая и не перерисовывается).
   PV(): fv="sheet", rk — вкладка на телефоне, rs — порядок, mg — одинаковые объединены, mrs — порядок в этом виде. RSL — раскрытые строки и состояние анимации (до перезагрузки). */
const RSL = {open:new Set(), sig:"", from:null, n:{exp:300, inc:300, per:300}, find:false, head:"", tk:0, swap:false};
const RSL_K = [["exp","Расходы"],["inc","Доходы"],["per","Личные"]];
const RSL_V = [["sheet","Список"],["cal","Календарь и сводка"]];
const rslBg = s => /банковск\S*\s+гарант|(^|[^а-яa-z])бг([^а-яa-z]|$)/.test(s);
/* статья записи: без номеров, знаков и окончаний — «Достависта мгу» = «Достависта МГУ 2», «Бенз» = «Бензин», все гарантии — одна */
function rslKey(x){ const n=norm(x.note); if(bgIs(x) || rslBg(n)) return "бг";
  const w=n.replace(/№\s*\S+/g," ").replace(/[^a-zа-я/]+/g," ").split(" ").filter(Boolean)
    .map(s=>/^(бенз|топлив)/.test(s)?"бенз":/^(зарпл|з\/п$|зп$)/.test(s)?"зп":s.length>4?s.replace(/[аеиоуыэюяйь]+$/,""):s);
  return [...new Set(w)].sort().join(" ") || n || "кат:"+(x.cat||""); }
/* «Объединить» (PV().mg): одинаковые позиции всего периода — одной строкой, без дат. Уточнение в скобках и «за декабрь» одинаковость не меняют:
   «Испания (в тч аренда)» = «Испания». Порядок в этом режиме свой (mrs), «По дате» в нём нет — вернули даты, вернулся и прежний порядок. */
const RSL_MON = /(^|\s)(за\s+|в\s+)?(январ[ьяе]|феврал[ьяе]|март[ае]?|апрел[ьяе]|ма[йяе]|июн[ьяе]|июл[ьяе]|август[ае]?|сентябр[ьяе]|октябр[ьяе]|ноябр[ьяе]|декабр[ьяе])(?![а-яё])(\s*\d{4}(\s*г(?![а-яё])\.?)?)?/gi;
const rslBase = s => { s=String(s||"").trim(); return s.replace(/\s*\([^)]*\)?/g," ").replace(RSL_MON," ").replace(/\s+/g," ").trim() || s; };
const rslRs = () => { const f=PV(), rs=f.rs||"d:1"; return !f.mg ? rs : f.mrs || (rs[0]==="d" ? "s:-1" : rs); };
const rslWhen = g => { const a=g.d0||g.date, b=g.date; return a===b ? fd(b) : fd(a).slice(0,a.slice(0,4)===b.slice(0,4)?5:10)+" – "+fd(b); };
const rslCus = j => { const c=(j.snap&&j.snap.c)||{}; return (c.priv?c.name:"") || cusNm(j.customerId) || c.name || "Заказчик"; };
const rslDt = it => it.d ? it.d.date : it.x.date;
function rslData(d1, d2){
  const mg=!!PV().mg, T=pvFinTot(d1, d2), G={exp:new Map(), inc:new Map(), per:new Map()}, cn=new Map();
  const put=(k, date, key, name, it)=>{ const id=k+"|"+(mg?"":date)+"|"+key; let g=G[k].get(id); if(!g){ g={id, k, date, d0:date, name, L:[], s:0, miss:0, due:0}; G[k].set(id, g); } g.L.push(it); if(date<g.d0) g.d0=date; if(date>g.date) g.date=date; if(it.x && RSL.ids && !RSL.ids.has(it.x.id)) g.nw=true; return g; };
  T.DL.forEach(d=>{ const nm=rslCus(d.j), key="з:"+(d.j.customerId||"")+":"+norm(nm), g=put("inc", d.date, key, nm, {d}); cn.set((mg?"":d.date)+"|"+norm(nm), key);
    if(d.miss) g.miss++; else { g.s+=d.p; if(d.st!=="paid") g.due++; } });
  T.L.forEach(x=>{ const k=pvKind(x), nm=(x.note||"").trim() || pvCatOf(x).n, key=(k==="inc" && cn.get((mg?"":x.date)+"|"+norm(nm))) || rslKey(mg?Object.assign({},x,{note:rslBase(x.note)}):x), g=put(k, x.date, key, nm, {x});
    g.s+=+x.sum||0; if(key==="бг") g.name=BG_NAME; else if(!key.startsWith("з:")){ const a=mg && norm(nm)!==norm(g.name) ? rslBase(nm) : nm, b=mg && a!==nm ? rslBase(g.name) : g.name; g.name=a.length<b.length?a:b; } });
  if(mg) RSL_K.forEach(([k])=>G[k].forEach(g=>{ if(g.L.length>1) g.L.sort((a,b)=>{ const x=rslDt(a), y=rslDt(b); return x<y?-1:x>y?1:0; }); }));
  const P=pvdProfit(T), out={T, P, tot:{exp:T.E, inc:r2(P.okP+T.I), per:T.P}, net:P.expect, rest:P.rest, due:P.okDue, paid:r2(P.okPaid+T.I)};
  out.ids=new Set(T.L.map(x=>x.id)); RSL_K.forEach(([k])=>{ out[k]=[...G[k].values()].map(g=>{ g.s=r2(g.s); return g; }); }); out.missN=P.missN; return wifApply(out); }   /* зачёркнутые строки не считаются — wif_seg.js */
const RSL_ADD = {exp:"расход", inc:"доход", per:"личную трату"};
/* порядок строк: ключ, подпись по возрастанию / по убыванию, пояснения, направление по умолчанию */
const RSL_S = [["d","По дате ↑","По дате ↓","сначала старые","сначала новые",1],["s","По сумме ↑","По сумме ↓","от меньшей к большей","от большей к меньшей",-1],["n","А–Я","Я–А","по алфавиту","по алфавиту наоборот",1]];
const RSL_CMP = {
  d:(a,b)=>a.date<b.date?-1:a.date>b.date?1:0, s:(a,b)=>a.s-b.s, n:(a,b)=>a.name.localeCompare(b.name,"ru") };
function rslSort(L){ const [k,dir]=rslRs().split(":"), f=RSL_CMP[k]||RSL_CMP.d, m=+dir||1; return L.slice().sort((a,b)=>m*f(a,b) || RSL_CMP.d(a,b) || b.s-a.s); }
const rsl0 = v => (v<0?"−":"")+fm(Math.abs(v)).split(",")[0];   /* без копеек — для подписей */
const rslM = v => { const [a,b]=fm(Math.abs(v)).split(","); return `${v<0?"−":""}${a}<i>,${b}</i>`; };
const rslShort = iso => RSL.long ? fd(iso).slice(0,5)+(RSL.yy?"."+iso.slice(2,4):"") : +iso.slice(8);
function rslSub(g){ const mg=!!PV().mg; let last=""; const dt=it=>{ if(!mg) return ""; const d=rslDt(it), t=d!==last?`<b class="rsldt">${rslShort(d)}</b>`:""; last=d; return t; };
  const wo=it=>{ const k=wifKey(it); return WIF.off.has(k)?" wo"+(WIF.neu&&WIF.neu.has(k)?" wn":""):""; }; return g.L.map(it=>{
    if(it.d){ const d=it.d, j=d.j, pt=kLbl(j), o=`<b class="rslo ${d.miss?"miss":d.st==="paid"?"ok":"due"}"></b>`; return `<button type="button" class="rslr sub${wo(it)}" data-pvdoc="${esc(j.id)}"><span class="rsld">${mg?dt(it):o}</span><span class="rsln">${mg?o+" ":""}№ ${esc(j.number)}${pt?" · "+esc(pt):""}</span><span class="rsls${d.miss?" miss":d.p<0?" neg":""}">${d.miss?"нет закупки":rslM(d.p)}</span></button>`; }
    const x=it.x, nm=(x.note||"").trim(), t=g.name===BG_NAME ? nm.replace(/^Банковские гарантии\s*/,"")||nm : nm; return `<button type="button" class="rslr sub${wo(it)}" data-pvx="${esc(x.id)}"><span class="rsld">${dt(it)}</span><span class="rsln">${esc(t||pvCatOf(x).n)}</span><span class="rsls">${rslM(+x.sum||0)}</span></button>`; }).join(""); }
function rslRow(g, o){ const one=g.L.length===1, it=g.L[0], op=!one && RSL.open.has(g.id), all=g.miss===g.L.length, doc=g.L.some(i=>i.d), t=todayISO(), wo=g.offN===g.L.length, wn=wo && WIF.neu && g.L.some(i=>WIF.neu.has(wifKey(i)));
  const attr = one ? (it.d ? `data-pvdoc="${esc(it.d.j.id)}"` : `data-pvx="${esc(it.x.id)}"`) : `data-rslg="${esc(g.id)}" aria-expanded="${op}"`;
  const dot = g.k==="inc" ? `<b class="rslo ${all?"miss":g.due?"due":"ok"}" title="${all?"нет закупочной цены":g.due?"ждём оплату":"деньги пришли"}"></b>` : "";
  const nw = one ? "" : doc ? g.L.length+" "+plural(g.L.length,["накладная","накладные","накладных"]) : g.L.length+" "+plural(g.L.length,["запись","записи","записей"]);
  return `<div class="rslg${o.nd?" nd":""}${op?" open":""}${o.i<34&&o.an?" in":""}${g.nw&&!o.an?" nw":""}${wo?" wo":g.offN?" wp":""}${wn?" wn":""}" data-g="${esc(g.id)}"${o.i<34&&o.an?` style="--d:${o.i*11}ms"`:""}>${o.dt!==""?`<button type="button" class="rsldb${g.date===t?" td":""}" data-rsladd="${g.k}|${g.date}" title="Добавить ${RSL_ADD[g.k]} на ${esc(pvDay(g.date))}" aria-label="Добавить ${RSL_ADD[g.k]} на ${esc(fd(g.date))}"><span>${o.dt}</span></button>`:""}<button type="button" class="rslr" ${attr} title="${esc(rslWhen(g)+" · "+g.name+(nw?" · "+nw:""))}"><span class="rsld"></span><span class="rsln">${dot}<span>${esc(g.name)}</span>${one?"":`<em>×${g.L.length}</em>`}${g.offN&&!wo?`<em class="wfn" title="Зачёркнуто внутри: ${g.offN}">−${g.offN}</em>`:""}</span><span class="rsls${all?" miss":(wo?g.s:g.v)<0?" neg":""}">${all?"нет закупки":rslM(wo?g.s:g.v)}${g.miss&&!all?`<u title="Не у всех накладных есть закупка">!</u>`:""}</span></button>${one?"":`<div class="rslx"${op?"":" inert"}><div>${op?rslSub(g):""}</div></div>`}</div>`; }
function rslPanel(k, lbl, X, FR, an){ const f=PV(), mg=!!f.mg, rs=rslRs(), [sk,sd]=rs.split(":"), L=rslSort(X[k]), n=RSL.n[k], long=FR.d1.slice(0,7)!==FR.d2.slice(0,7), yy=FR.d1.slice(0,4)!==FR.d2.slice(0,4);
  const th=(s, t, c)=>`<button type="button" class="${c}${sk===s?" on":""}" data-rsls="${s}" title="Порядок: ${t.toLowerCase()}">${t}${sk===s&&rs!=="d:1"?`<i>${sd==="1"?"↑":"↓"}</i>`:""}</button>`;
  RSL.long=long; RSL.yy=yy; let last=""; const rows=L.slice(0,n).map((g,i)=>{ const nd=sk==="d" && g.date!==last, dt=!mg && (sk!=="d"||nd) ? rslShort(g.date) : ""; last=g.date; return rslRow(g, {nd:nd&&i>0, dt, i, an}); }).join("");
  return `<section class="rslp k-${k}${(f.rk||"exp")===k?" on":""}${long?" long":""}${mg?" mg":""}" data-rslp="${k}" aria-label="${lbl}"><header class="rslh"><b>${lbl}</b><strong>${rslM(X.tot[k])} ₽</strong></header>
    ${k==="inc" && X.T.DL.length ? `<p class="rsli"><span><b class="rslo ok"></b>пришло ${rsl0(X.paid)}</span><span><b class="rslo due"></b>ждём ${rsl0(X.due)}</span>${X.missN?`<button type="button" data-pvmiss title="В сумму не входят, пока не вписана закупка"><b class="rslo miss"></b>без закупки: ${X.missN} ›</button>`:""}</p>`:""}
    <div class="rslt">${mg?`<span class="rsld"></span>`:th("d","Дата","rsld")}${th("n","Наименование","rsln")}${th("s","Руб","rsls")}</div>
    ${rows || `<p class="rsle">За этот период ничего нет</p>`}${L.length>n?`<button type="button" class="rslm" data-rsln="${k}">Показать ещё ${Math.min(300, L.length-n)} из ${L.length-n}</button>`:""}<button type="button" class="rslad" data-rsladd="${k}|"><i>+</i>Добавить ${RSL_ADD[k]}</button></section>`; }
const rslCols = (X, FR, an) => RSL_K.map(([v,l])=>rslPanel(v, l, X, FR, an)).join("");
function rslSortHtml(){ const mg=!!PV().mg, [k,d]=rslRs().split(":"), i=RSL_S.findIndex(s=>s[0]===k);
  return `<i style="--x:${Math.max(0,i)*100}%"></i>${RSL_S.map(s=>{ const on=s[0]===k, up=on?+d===1:s[5]===1, no=mg&&s[0]==="d"; return `<button type="button" data-rsls="${s[0]}" class="${on?"on":""}"${no?" disabled":""} aria-pressed="${on}" title="${no?"Одинаковые объединены — дат в списке нет":on?(up?s[3]:s[4])+" · нажмите ещё раз — наоборот":up?s[3]:s[4]}">${on?(up?s[1]:s[2]):s[1].replace(/ .$/,"")}</button>`; }).join("")}`; }
const rslSig = FR => [FR.d1,FR.d2,rslRs(),PV().mg?1:0].join("|");
function rslSortSync(box){ const so=box.querySelector(".rslso"), tmp=document.createElement("div"); tmp.innerHTML=rslSortHtml(); so.firstElementChild.style.cssText=tmp.firstElementChild.style.cssText; [...so.querySelectorAll("button")].forEach((b,i)=>{ const n=tmp.querySelectorAll("button")[i]; b.className=n.className; b.textContent=n.textContent; b.title=n.title; b.disabled=n.disabled; b.setAttribute("aria-pressed", n.getAttribute("aria-pressed")); }); }
/* новый порядок: строки плавно переезжают на свои места (только те, что рядом с экраном) */
function rslResort(rs){ const f=PV(), box=document.querySelector("#pv-fin .rsl"); if(f.mg) f.mrs=rs; else f.rs=rs; saveLocal(); if(!box){ pvFinDraw(); return; }
  const w=box.querySelector(".rslw"), was=new Map(); w.querySelectorAll(".rslg").forEach(e=>was.set(e.dataset.g, e.getBoundingClientRect().top));
  const FR=pvFinR(), X=rslData(FR.d1, FR.d2); RSL.sig=rslSig(FR); w.innerHTML=rslCols(X, FR, false); wifDeco(X);
  rslSortSync(box);
  if(matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const mv=[]; w.querySelectorAll(".rslg").forEach(e=>{ const r=e.getBoundingClientRect(); if(!r.height || r.bottom<-80 || r.top>innerHeight+80) return; const o=was.get(e.dataset.g), dy=o==null?24:Math.max(-180, Math.min(180, o-r.top)); if(dy) mv.push([e, dy, o==null || Math.abs(o-r.top)>180]); });
  mv.forEach(([e,dy,fade])=>e.animate([{transform:`translateY(${dy}px)`, opacity:fade?0:1},{transform:"none", opacity:1}], {duration:420, easing:"cubic-bezier(.22,.8,.3,1)"})); }
/* ---------- «Объединить» / «Вернуть даты» ---------- */
function rslMgBtn(){ const on=!!PV().mg; return `<button type="button" class="rslmg${on?" on":""}" data-rslmg aria-pressed="${on}" title="${rslMgTip(on)}"><svg class="pvi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="a" d="M4 5h4.5c3.5 0 3.5 7 7 7"/><path class="b" d="M4 19h4.5c3.5 0 3.5-7 7-7"/><path d="M4 12h16M17 9l3 3-3 3"/></svg><span class="rslml"><span>Объединить</span><span>Вернуть даты</span></span></button>`; }
const rslMgTip = on => on ? "Снова показать каждую дату отдельно" : "Одинаковые позиции — одной строкой, суммы сложить";
/* Старые строки съезжаются в одну: верхняя из одинаковых едет на новое место, остальные заезжают под неё, числа дат испаряются, сумма набегает.
   Обратно — строки разъезжаются из объединённой, даты проявляются. Двигаются только строки рядом с экраном; второе нажатие посреди движения — с того же места. */
function rslMerge(on){ const f=PV(), box=document.querySelector("#pv-fin .rsl"), w=box&&box.querySelector(".rslw"), X0=WIF.X; if(on && !f.mg){ const rs=f.rs||"d:1"; f.mrs=rs[0]==="d"?"s:-1":rs; } f.mg=on?1:0; saveLocal(); if(!w || !X0){ pvFinDraw(); return; }
  const vis=r=>r.height>0 && r.bottom>-60 && r.top<innerHeight+60, S0=new Map(), chips=[], H0={};
  /* как было: где стояла каждая позиция */
  RSL_K.forEach(([k])=>{ const p=w.querySelector(`[data-rslp="${k}"]`), pr=p.getBoundingClientRect(); H0[k]=pr.height; if(!pr.height) return; const B=new Map(X0[k].map(g=>[g.id,g]));
    p.querySelectorAll(".rslg").forEach((e,i)=>{ const g=B.get(e.dataset.g), row=e.querySelector(".rslr"), q=row.getBoundingClientRect(); if(!g) return; const o={g, row, top:q.top, h:q.height, v:vis(q), i}; g.L.forEach(it=>S0.set(wifKey(it), o));
      const c=e.querySelector(".rsldb span"); if(c && o.v){ const z=c.getBoundingClientRect(); chips.push({k, el:c, x:z.left, y:z.top, w:z.width, h:z.height}); } }); });
  const FR=pvFinR(), X=rslData(FR.d1, FR.d2); RSL.sig=rslSig(FR); w.innerHTML=rslCols(X, FR, false); wifDeco(X); rslSortSync(box);
  const b=box.querySelector("[data-rslmg]"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.title=rslMgTip(on);
  if(matchMedia("(prefers-reduced-motion:reduce)").matches || !w.animate) return;
  const T=720, EZ="cubic-bezier(.5,.05,.15,1)", nar=rslNar(), dx=(RSL.long?58:38)-6, disp=g=>g.offN===g.L.length?g.s:g.v, clamp=v=>Math.max(-innerHeight, Math.min(innerHeight, v)), chip=(el,q,pr)=>{ const c=document.createElement("i"); c.className="rslev"; c.textContent=el.textContent; c.style.cssText=`left:${q.x-pr.left}px;top:${q.y-pr.top}px;width:${q.w}px;height:${q.h}px`; return c; };
  RSL_K.forEach(([k])=>{ const p=w.querySelector(`[data-rslp="${k}"]`), pr=p.getBoundingClientRect(); if(!pr.height || !H0[k]) return; const B=new Map(X[k].map(g=>[g.id,g])), box0=p.clientTop, used=new Set(), rows=[...p.querySelectorAll(".rslg")].map(e=>({e, g:B.get(e.dataset.g), row:e.querySelector(".rslr"), q:e.querySelector(".rslr").getBoundingClientRect()})).filter(x=>x.g), ghosts=document.createDocumentFragment(), later=[];
    p.classList.add("rslfly");
    rows.forEach((n,i)=>{ const src=[...new Set(n.g.L.map(it=>S0.get(wifKey(it))).filter(Boolean))].sort((a,b)=>a.top-b.top), m=src.find(s=>s.v)||src[0], nv=vis(n.q); if(!m || !(nv || src.some(s=>s.v))) return;
      const first=!used.has(m); used.add(m);   /* первая строка из объединённой — она сама, остальные выезжают из-под неё */
      const dy=clamp(m.top-n.q.top), del=Math.min(90, i*3), nm=n.row.querySelector(".rsln");
      n.e.style.zIndex=first?3:2; if(dy || !first) n.e.animate(first ? [{transform:`translateY(${dy}px)`},{transform:"none"}] : [{transform:`translateY(${dy}px)`, opacity:0},{opacity:1, offset:.22},{transform:"none", opacity:1}], {duration:T, delay:del, easing:EZ, fill:"backwards"});
      if(nv) nm.animate([{transform:`translateX(${on?dx:-dx}px)`},{transform:"none"}], {duration:T*.8, delay:del, easing:EZ, fill:"backwards"});
      const a=first?disp(m.g):null, z=disp(n.g), all=n.g.miss===n.g.L.length; if(first && nv && !all && a!==z){ const u=n.g.miss?n.row.querySelector(".rsls u"):null, U=u?u.outerHTML:""; wifTween(n.row.querySelector(".rsls"), a, z, v=>rslM(v)+U, T+del); }
      if(on && src.length>1 && nv){ const em=n.row.querySelector(".rsln em"); if(em) em.animate([{transform:"scale(.2)", opacity:0},{transform:"scale(1.28)", opacity:1, offset:.6},{transform:"none", opacity:1}], {duration:360, delay:T*.62+del, easing:"cubic-bezier(.3,.7,.3,1)", fill:"backwards"});
        n.row.animate([{backgroundColor:"transparent"},{backgroundColor:"color-mix(in srgb,var(--t) 80%,transparent)", offset:.35},{backgroundColor:"transparent"}], {duration:700, delay:T*.66+del, easing:"ease-out"}); }
      /* остальные одинаковые заезжают под главную */
      if(on) src.forEach((s,j)=>{ if(s===m || !(s.v || nv) || j>40) return; const gh=document.createElement("div"); gh.className="rslgo"; gh.setAttribute("aria-hidden","true"); const c=s.row.cloneNode(true); c.removeAttribute("data-pvx"); c.removeAttribute("data-pvdoc"); c.removeAttribute("data-rslg"); c.tabIndex=-1; gh.appendChild(c); gh.style.top=n.q.top-pr.top-box0+"px"; ghosts.appendChild(gh);
        later.push(()=>{ gh.animate([{transform:`translateY(${clamp(s.top-n.q.top)}px)`, opacity:1},{opacity:1, offset:.78},{transform:"none", opacity:0}], {duration:T, delay:Math.min(90, s.i*3), easing:EZ, fill:"both"}); c.querySelector(".rsln").animate([{transform:`translateX(${dx}px)`},{transform:"none"}], {duration:T*.8, easing:EZ, fill:"backwards"}); }); }); });
    p.appendChild(ghosts); later.forEach(z=>z());
    /* шапка столбца и числа дат */
    const hn=p.querySelector(".rslt .rsln"); if(hn) hn.animate([{transform:`translateX(${on?dx:-dx}px)`},{transform:"none"}], {duration:T*.8, easing:EZ});
    if(on) chips.filter(c=>c.k===k).forEach((q,i)=>{ const c=chip(q.el, q, {left:pr.left+p.clientLeft, top:pr.top+box0}); p.appendChild(c); c.animate([{transform:"none", opacity:1, filter:"blur(0)"},{transform:`translate(${i%2?4:-3}px,-16px) scale(1.45)`, opacity:0, filter:"blur(7px)"}], {duration:520, delay:Math.min(260, i*12), easing:"cubic-bezier(.3,.1,.5,1)", fill:"both"}); });
    else{ const hd=p.querySelector(".rslt .rsld"); if(hd) hd.animate([{opacity:0},{opacity:1}], {duration:300, delay:T*.5, fill:"backwards"});
      let i=0; p.querySelectorAll(".rsldb span").forEach(c=>{ if(!vis(c.getBoundingClientRect())) return; c.animate([{transform:`translateY(-12px) scale(1.4)`, opacity:0, filter:"blur(7px)"},{transform:"none", opacity:1, filter:"blur(0)"}], {duration:460, delay:T*.42+Math.min(260, i++*12), easing:"cubic-bezier(.2,.7,.3,1)", fill:"backwards"}); }); }
    const h1=pr.height, ad=p.querySelector(".rslad"); if(ad && Math.abs(h1-H0[k])>2) ad.animate([{transform:`translateY(${H0[k]-h1}px)`},{transform:"none"}], {duration:T+60, easing:EZ});
    if(!nar || p.classList.contains("on")){ if(Math.abs(h1-H0[k])>2) p.animate([{height:H0[k]+"px"},{height:h1+"px"}], {duration:T+60, easing:EZ}); }
    setTimeout(()=>{ if(!p.isConnected) return; p.querySelectorAll(".rslgo,.rslev").forEach(z=>z.remove()); p.classList.remove("rslfly"); rows.forEach(n=>{ n.e.style.zIndex=""; }); }, T+420); }); }
/* ---------- общая шапка обоих видов: не перерисовывается при переключении, меняется только содержимое под ней ---------- */
const rslNar = () => matchMedia("(max-width:900px)").matches;
const rslAi = () => `<button type="button" class="pvadd ai" data-pvdai title="Claude разберёт реальные цифры периода: проблемы, аномалии и что сделать. Данные не меняет.">${pvIco("spark")}ИИ-анализ</button>`;
const rslTools = () => `<button type="button" class="btn ghost sm" data-pva="hist" title="Когда и что добавляли — все записи по порядку">${pvIco("clock")}История</button><button type="button" class="btn ghost sm" data-pva="xls" title="Скачать записи в Excel">${pvIco("doc")}Excel</button><button type="button" class="btn ghost sm" data-pva="cats">${pvIco("gear")}Категории</button>`;
function rslHead(){ const nar=rslNar();
  return `<div class="pvhead rslhd"><h2>Расходы и доходы</h2>${nar?"":`<span class="rsltl">${rslTools()}</span>`}${rpgBar("pvfin")}</div>
    <div><div class="rslb"><div class="fdseg pvfv" role="group" aria-label="Вид"><i></i>${RSL_V.map(([v,l])=>`<button type="button" data-pvv="${v}">${l}</button>`).join("")}</div><div class="rsla"><button type="button" class="pvadd exp" data-pva="exp"><span>−</span>Расход</button><button type="button" class="pvadd inc" data-pva="inc"><span>+</span>Доход</button><button type="button" class="pvadd per" data-pva="per"><span>${pvIco("user")}</span>Личное</button>${nar?"":rslAi()}<button type="button" class="rslf" data-rslf aria-label="Поиск" title="Поиск">${pvIco("search")}</button></div></div>
    <div class="rslq"><div><label class="pvsearch pvfsq">${pvIco("search")}<input id="pv-fsq" type="search" placeholder="Найти: бензин, такси, аренда…" autocomplete="off" aria-label="Поиск по расходам и доходам"><button type="button" class="pvfsx" data-pvfs="clear" aria-label="Очистить поиск" hidden>×</button></label></div></div></div>`; }
/* положение переключателя и поиска — поверх готовой шапки, поэтому подложка едет плавно */
function rslSync(view){ const h=document.querySelector("#pv-fin .rslfh"); if(!h) return; const sg=h.querySelector(".pvfv"), find=RSL.find||!!PVFS.q, i=h.querySelector("#pv-fsq"), q=h.querySelector(".rslq"), b=h.querySelector("[data-rslf]");
  sg.firstElementChild.style.setProperty("--x", RSL_V.findIndex(v=>v[0]===view)*100+"%"); sg.querySelectorAll("[data-pvv]").forEach(x=>{ const on=x.dataset.pvv===view; x.classList.toggle("on",on); x.setAttribute("aria-pressed",on); });
  if(i.value!==PVFS.q) i.value=PVFS.q; q.classList.toggle("open",find); q.inert=!find; b.classList.toggle("on",find); b.setAttribute("aria-expanded",find); }
function rslFrame(view, body){ const box=$("#pv-fin"), head=rslHead();
  if(RSL.head!==head || !box.querySelector(":scope>.rslfh")){ box.innerHTML=`<div class="rslfh">${head}</div><div id="pv-fsr"></div><div id="pv-fmain"></div>`; RSL.head=head; }
  const nm=document.createElement("div"); nm.id="pv-fmain"; if(view==="sheet"){ nm.className="rsl"; nm.dataset.k=PV().rk; } nm.innerHTML=body; box.querySelector("#pv-fmain").replaceWith(nm);
  rslSync(view); pvFsDraw(); wifDeco(); }
/* переключение вида: подложка едет сразу, потом рисуем новый вид, старый уходит в одну сторону, новый приезжает с другой, высота карточки меняется плавно */
function rslGo(v){ const f=PV(), was=f.fv==="sheet"?"sheet":"cal", t=todayISO(), tk=++RSL.tk; f.fv=v==="sheet"?"sheet":"cal"; f.fday="";
  if(f.fv==="cal" && !f.cr && f.m===t.slice(0,7)){ f.fday=t; pvFoOpen("list", true); } saveLocal(); rslSync(f.fv);
  if(was===f.fv || matchMedia("(prefers-reduced-motion:reduce)").matches){ pvFinDraw(); return; }
  requestAnimationFrame(()=>setTimeout(()=>{ if(tk!==RSL.tk) return; rslCalm(); const old=$("#pv-fmain"), oh=old?old.offsetHeight:0; RSL.swap=true; try{ pvFinDraw(); } finally{ RSL.swap=false; } if(old) rslSwap(old, oh, f.fv==="sheet"?-1:1); }, 0)); }
function rslCalm(){ (RSL.an||[]).forEach(a=>{ try{ a.cancel(); }catch(e){} }); RSL.an=[]; const box=$("#pv-fin"); if(!box) return; box.querySelectorAll(".rslgh").forEach(x=>x.remove()); box.classList.remove("rslsw"); const m=$("#pv-fmain"); if(m) m.style.overflow=""; }
function rslSwap(old, oh, dir){ const box=$("#pv-fin"), nm=$("#pv-fmain"); if(!box || !nm || nm.hidden || old===nm || !oh || !nm.animate) return;
  const nh=nm.offsetHeight, vr=Math.max(240, innerHeight-nm.getBoundingClientRect().top+80), a=Math.min(oh,vr), b=Math.min(nh,vr), gh=document.createElement("div"), ez="cubic-bezier(.22,.8,.3,1)";
  gh.className="rslgh"; gh.inert=true; gh.setAttribute("aria-hidden","true"); gh.style.cssText=`top:${nm.offsetTop}px;left:${nm.offsetLeft}px;width:${nm.offsetWidth}px;height:${a}px`;
  [old, ...old.querySelectorAll("[id]")].forEach(x=>{ if(!x.closest("svg")) x.removeAttribute("id"); }); gh.appendChild(old); box.appendChild(gh); box.classList.add("rslsw");
  const out=gh.animate([{opacity:1, transform:"none"},{opacity:0, transform:`translateX(${-dir*32}px)`}], {duration:200, easing:"ease-in", fill:"forwards"}); out.onfinish=()=>gh.remove();
  const inn=nm.animate([{opacity:0, transform:`translateX(${dir*32}px)`},{opacity:1, transform:"none"}], {duration:380, delay:90, easing:ez, fill:"backwards"});
  RSL.an=[out, inn]; if(Math.abs(a-b)>8){ nm.style.overflow="clip"; RSL.an.push(nm.animate([{height:a+"px"},{height:b+"px"}], {duration:470, easing:ez})); }
  inn.onfinish=()=>{ nm.style.overflow=""; box.classList.remove("rslsw"); }; }
matchMedia("(max-width:900px)").addEventListener("change", ()=>{ const b=$("#pv-fin"); if(b && b.offsetParent && b.querySelector(".rslfh")) pvFinDraw(); });
function rslHtml(){ const f=PV(), FR=pvFinR(), X=rslData(FR.d1, FR.d2), k=f.rk=RSL_K.some(x=>x[0]===f.rk)?f.rk:"exp", sig=rslSig(FR), an=RSL.sig!==sig && !RSL.swap; if(RSL.idsSig!==FR.d1+FR.d2){ RSL_K.forEach(([k])=>X[k].forEach(g=>{ g.nw=false; })); RSL.idsSig=FR.d1+FR.d2; } RSL.ids=X.ids; RSL.sig=sig; WIF.X=X;
  const big=(v, l, d)=>`<button type="button" data-pvdk="${d}" title="Из чего сложилось"><small>${l}</small><b class="${v<0?"neg":"pos"}">${v>0?"+":""}${rslM(v)} ₽</b></button>`;
  return `
      ${D.poSrv?"":`<p class="note">Пока скрипт таблицы старый, записи хранятся только на этом устройстве. <button type="button" class="btn sm" id="srvOldHow">Как обновить</button></p>`}
      <div class="rsltp"><div class="rslsum">${big(X.net,"Доход − Расход","expect")}${big(X.rest,"Остаток после личных","rest")}</div><div class="rslrt">${rslMgBtn()}<div class="fdseg rslso" role="group" aria-label="Порядок">${rslSortHtml()}</div></div></div>
      <div class="wifs${X.off.n?" open":""}"${X.off.n?"":" inert"}><div>${wifStrip(X)}</div></div>
      <div class="rslk" role="tablist" style="--i:${RSL_K.findIndex(x=>x[0]===k)}">${RSL_K.map(([v,l])=>`<button type="button" role="tab" class="k-${v}${v===k?" on":""}" data-rslk="${v}" aria-selected="${v===k}"><small>${l}</small><b>${rsl0(X.tot[v])}</b></button>`).join("")}<i aria-hidden="true"></i></div>
      <div class="rslw">${rslCols(X, FR, an)}</div>
      ${rslNar()?`<p class="rslft">${rslTools()}</p>`:""}`; }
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
  w.classList.toggle("open", on); b.setAttribute("aria-expanded", on); x.inert=!on; if(WIF.sel.size) wifDeco(); }
function rslClick(e){ const t=e.target; if(wifClick(e)) return true;
  const k=t.closest("[data-rslk]"); if(k){ rslTab(k.dataset.rslk); return true; }
  const g=t.closest("[data-rslg]"); if(g){ rslToggle(g); return true; }
  const s=t.closest("[data-rsls]"); if(s){ const [c,d]=rslRs().split(":"), v=s.dataset.rsls; rslResort(v+":"+(c===v ? -d : RSL_S.find(x=>x[0]===v)[5])); return true; }
  if(t.closest("[data-rslmg]")){ rslMerge(!PV().mg); return true; }
  const ad=t.closest("[data-rsladd]"); if(ad){ const [k,iso]=ad.dataset.rsladd.split("|"); pvItemOpen(null, k, iso||undefined); return true; }   /* дата в списке — новая запись этого вида на этот день */
  const n=t.closest("[data-rsln]"); if(n){ RSL.n[n.dataset.rsln]+=300; pvFinDraw(); return true; }
  const q=t.closest("[data-rslf]"); if(q){ RSL.find=!(RSL.find||PVFS.q); if(!RSL.find && PVFS.q) PVFS={q:"", sc:"all", m:"", c:""}; rslSync(PV().fv); pvFsDraw(); if(RSL.find) $("#pv-fsq").focus({preventScroll:true}); return true; }
  return false; }
(()=>{ let s=null; const nar=()=>matchMedia("(max-width:900px)").matches;
  document.addEventListener("touchstart", e=>{ const p=e.touches[0]; s = e.touches.length===1 && nar() && e.target.closest && e.target.closest("#pv-fin .rslw") && p.clientX>24 && p.clientX<innerWidth-24 ? {x:p.clientX, y:p.clientY, t:Date.now()} : null; }, {passive:true});
  document.addEventListener("touchend", e=>{ if(!s) return; const p=e.changedTouches[0], dx=p.clientX-s.x, dy=p.clientY-s.y, dt=Date.now()-s.t; s=null; if(dt>600 || Math.abs(dx)<56 || Math.abs(dy)>Math.abs(dx)*.6) return;
    const i=RSL_K.findIndex(x=>x[0]===(PV().rk||"exp"))+(dx<0?1:-1); if(RSL_K[i]) rslTab(RSL_K[i][0]); }, {passive:true}); })();

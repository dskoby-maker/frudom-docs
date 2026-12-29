/* ================= «Прибыль»: разделы «Обзор · По заказчикам · Расходы и доходы» ================= */
/* Быстрая закупка накладной «от кого — сумма»: lines._src=[{n,s}] в «Себестоимости накладных» (работает и со старым скриптом).
   Категории прочих расходов/доходов: список — в личных настройках (prefs.poCats), у записи — поля cat/catName (Code.gs ≥ 15). */
const PV = () => (D.pfv = D.pfv || {v:"ov", m:"", fcat:"", q:"", fk:"", fv:"list", fday:""});
/* линейные иконки вместо эмодзи (строгий вид); старые эмодзи в сохранённых категориях переводятся в иконки */
const PV_SVG = {
  workers:'<circle cx="9" cy="8" r="3"/><path d="M3 20c.8-3.4 3.2-5 6-5s5.2 1.6 6 5"/><path d="M16 5.5a3 3 0 0 1 0 5.6M18 15c1.7.6 2.7 2.2 3 5"/>',
  fuel:'<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10"/><path d="M14 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  car:'<path d="M4 16v-4l2-5h12l2 5v4zM6 16v3M18 16v3"/><path d="M8 13h.01M16 13h.01"/>',
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  phone:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  laptop:'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  megaphone:'<path d="M3 10v4l12 5V5zM15 9a3 3 0 0 1 0 6M6 15l1 4h3l-1-3.5"/>',
  alert:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
  truck:'<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  bank:'<path d="M3 9l9-5 9 5M5 10v7M10 10v7M14 10v7M19 10v7M3 20h18"/>',
  card:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>',
  user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
  box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  cart:'<path d="M3 4h2.5l2.2 11h10.6L20.5 7H7"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  coins:'<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M9 15v2c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.6-2.4-2.9-5.5-3"/>',
  back:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  apple:'<path d="M12 7c-2-1.5-7-1-7 5 0 4 3 8 5 8 1 0 1.5-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-6-5-6.5-7-5zM12 7c0-2 1-3.5 3-4"/>',
  leaf:'<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l8-8"/>',
  wrench:'<path d="M15 4a5 5 0 0 0-5.6 6.6L3 17l4 4 6.4-6.4A5 5 0 0 0 20 9l-3 3-3-3 3-3a5 5 0 0 0-2-2z"/>',
  food:'<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 21V3c-2 1-3 4-3 8h3"/>',
  send:'<path d="M3 11l18-7-7 18-3-8z"/><path d="M11 14l4-4"/>',
  gift:'<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8c-1-3-5-4-5-1.5S12 8 12 8s5 0 5-2.5S13 5 12 8z"/>',
  doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  bolt:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  drop:'<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  broom:'<path d="M14 4l6 6M17 7l-7 7M10 14l-6 2-1 5 5-1z"/>',
  health:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>',
  study:'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><path d="M7.5 8.5h.01"/>',
  chart:'<path d="M3 20h18M5 16l5-5 4 3 6-7"/>',
  deal:'<path d="M3 12l4-4 5 2 5-2 4 4-7 7z"/><path d="M9 13l2 2M12 12l2 2"/>',
  tools:'<path d="M4 20l7-7M14 4l6 6-3 3-6-6zM5 5l4 4"/>',
  basket:'<path d="M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9 14v3M15 14v3"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  question:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
  /* служебные */
  ov:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', cus:'<circle cx="9" cy="8" r="3"/><path d="M3 20c.8-3.4 3.2-5 6-5s5.2 1.6 6 5"/><path d="M16 5.5a3 3 0 0 1 0 5.6M18 15c1.7.6 2.7 2.2 3 5"/>',
  fin:'<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>', debt:'<path d="M8 7h11M8 12h11M8 17h11"/><path d="M4 7h.01M4 12h.01M4 17h.01"/>', search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', folder:'<path d="M3 6h6l2 2h10v11H3z"/>', check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'
};
const PV_EMO = {"👷":"workers","⛽":"fuel","🚗":"car","🏠":"home","🧾":"receipt","📱":"phone","💻":"laptop","📣":"megaphone","⚠️":"alert","⚠":"alert","🚚":"truck","🏦":"bank","💳":"card","👤":"user","📦":"box","🛒":"cart","💰":"coins","↩️":"back","↩":"back","🍎":"apple","🥕":"leaf","🔧":"wrench","🍽️":"food","🍽":"food","✈️":"send","✈":"send","🎁":"gift","📄":"doc","⚡":"bolt","💧":"drop","🧹":"broom","🏥":"health","🎓":"study","🏷️":"tag","🏷":"tag","📈":"chart","🤝":"deal","🛠️":"tools","🛠":"tools","🧺":"basket","📮":"mail","🎯":"target","❔":"question"};
const pvIk = i => PV_SVG[i] ? i : (PV_EMO[i] || "tag");
const pvIco = (i, cls) => `<svg class="pvi${cls?" "+cls:""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PV_SVG[pvIk(i)]}</svg>`;
const PV_ICONS = ["workers","fuel","car","home","receipt","phone","laptop","megaphone","alert","truck","bank","card","user","box","cart","coins","back","apple","leaf","wrench","food","send","gift","doc","bolt","drop","broom","health","study","tag","chart","deal","tools","basket","mail","target"];
const PV_HUES = [8, 28, 45, 95, 150, 175, 200, 225, 255, 285, 320, 340];
const PV_CATS_DEF = [
  {id:"c-zp", n:"Зарплата", i:"workers", h:225, k:"exp"}, {id:"c-fuel", n:"Бензин и машина", i:"fuel", h:28, k:"exp"},
  {id:"c-rent", n:"Аренда", i:"home", h:285, k:"exp"}, {id:"c-tax", n:"Налоги", i:"receipt", h:8, k:"exp"},
  {id:"c-tel", n:"Связь и интернет", i:"phone", h:200, k:"exp"}, {id:"c-soft", n:"Сервисы и подписки", i:"laptop", h:255, k:"exp"},
  {id:"c-ads", n:"Реклама", i:"megaphone", h:320, k:"exp"}, {id:"c-fine", n:"Штрафы", i:"alert", h:45, k:"exp"},
  {id:"c-dlv", n:"Доставка", i:"truck", h:175, k:"exp"}, {id:"c-bank", n:"Банк и кредит", i:"bank", h:340, k:"exp"},
  {id:"c-me", n:"Личные", i:"user", h:95, k:"exp"}, {id:"c-etc", n:"Прочее", i:"box", h:200, k:"both"},
  {id:"c-mp", n:"Маркетплейсы", i:"cart", h:150, k:"inc"}, {id:"c-inc", n:"Прочий доход", i:"coins", h:95, k:"inc"}, {id:"c-ret", n:"Возвраты", i:"back", h:175, k:"inc"}];
const PV_NOCAT = {id:"", n:"Без категории", i:"question", h:null, k:"both"};
const pvCats = () => { const p=getPrefs(); return Array.isArray(p.poCats) ? p.poCats : PV_CATS_DEF.map(c=>Object.assign({},c)); };
const pvCatsSave = list => { const p=getPrefs(); p.poCats=list; setPrefs(p, true); };
const pvCat = id => pvCats().find(c=>c.id===id) || PV_NOCAT;
const pvCatOk = () => (D.srvVer||0) >= 15;
const pvCol = (h, a) => h==null ? `rgba(101,112,106,${a})` : `hsla(${h},62%,${a>.5?42:55}%,${a})`;
const pvBubble = c => `<span class="pvb" style="--h:${c.h==null?"0":c.h};--s:${c.h==null?"0%":"62%"}">${pvIco(c.i)}</span>`;
const PV_MON = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const PV_MONG = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const PV_DOW = ["вс","пн","вт","ср","чт","пт","сб"];
const pvMon = m => PV_MON[+m.slice(5,7)-1]+" "+m.slice(0,4);
const pvMonth = () => { const f=PV(); if(!f.m) f.m=todayISO().slice(0,7); return f.m; };
function pvRange(){ const m=pvMonth(); if(m==="all") return ["0000","9999"]; const [y,mo]=m.split("-").map(Number); return [m+"-01", jIso(new Date(y,mo,0))]; }
const pvShift = (m, d) => { const [y,mo]=m.split("-").map(Number), x=new Date(y, mo-1+d, 1); return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0"); };
const pvDay = iso => { const x=new Date(iso+"T12:00:00"); return x.getDate()+" "+PV_MONG[x.getMonth()]+(iso.slice(0,4)!==todayISO().slice(0,4)?" "+iso.slice(0,4):"")+", "+PV_DOW[x.getDay()]; };
const pvMoney = (v, sign) => `${sign&&v>0?"+":v<0?"−":""}${fm(Math.abs(v))}`;
const pvSrc = j => { const L=dcLines(docCost(j.id)); return Array.isArray(L._src) && L._src.length ? L._src : null; };

/* ---------- каркас: переключатель и две новые карточки ---------- */
function pvInit(){
  const tab=$("#tab-profit"); if(!tab || $("#pv-seg")) return;
  tab.insertAdjacentHTML("afterbegin", `<div class="pvseg" id="pv-seg" role="tablist" aria-label="Раздел прибыли"><i></i>
    <button type="button" role="tab" data-pv="ov">${pvIco("ov")}<span>Обзор</span></button>
    <button type="button" role="tab" data-pv="cus">${pvIco("cus")}<span class="pvl">По заказчикам</span><span class="pvs">Заказчики</span></button>
    <button type="button" role="tab" data-pv="fin">${pvIco("fin")}<span class="pvl">Расходы и доходы</span><span class="pvs">Расходы</span></button>
    <button type="button" role="tab" data-pv="bank">${pvIco("bank")}<span class="pvl">Поступления</span><span class="pvs">Банк</span><em id="pv-bkn" hidden></em></button>
    <button type="button" role="tab" data-pv="debt">${pvIco("debt")}<span class="pvl">Долги</span><span class="pvs">Долги</span><em id="pv-dbn" hidden></em></button>
    <button type="button" role="tab" data-pv="money">${pvIco("wallet")}<span class="pvl">Деньги</span><span class="pvs">Деньги</span></button></div>`);
  tab.insertAdjacentHTML("beforeend", `<div class="card pfv-cus" id="pv-cus"></div><div class="card pfv-fin" id="pv-fin"></div><div class="card pfv-bank" id="pv-bank"></div><div class="card pfv-debt" id="pv-debt"></div><div class="card pfv-money" id="pv-money"></div>`);
  $("#pv-money").addEventListener("click", mnClick); $("#pv-money").addEventListener("keydown", mnKey);
  $("#pv-seg").addEventListener("click", e=>{ const b=e.target.closest("[data-pv]"); if(!b) return; PV().v=b.dataset.pv; saveLocal(); pvDraw(); window.scrollTo({top:0, behavior:"smooth"}); });
  $("#pv-cus").addEventListener("click", pvCusClick);
  $("#pv-cus").addEventListener("change", e=>{ if(e.target.id==="pv-ms"){ PV().ms=e.target.value; PVMG.n=50; saveLocal(); pvCusDraw(true); } });
  $("#pv-cus").addEventListener("keydown", e=>{ if((e.key==="Enter"||e.key===" ") && e.target.matches && e.target.matches(".pvmr")){ e.preventDefault(); e.target.click(); } }); $("#pv-cus").addEventListener("input", e=>{ if(e.target.id==="pv-q"){ PV().q=e.target.value; pvCusDraw(true); } });
  $("#pv-fin").addEventListener("click", pvFinClick);
  $("#pv-fin").addEventListener("keydown", e=>pvdKey(e)); $("#pv-fin").addEventListener("focusout", e=>pvdBlur(e));
  $("#pv-fin").addEventListener("change", e=>{ if(e.target.matches("select[data-pvdti]")) pvdEdSave(e.target); });
  $("#pv-fin").addEventListener("pointermove", e=>{ if(e.target.closest(".pvdsvgw")) pvdTipMove(e); }); $("#pv-fin").addEventListener("pointerdown", e=>{ if(e.target.closest(".pvdsvgw")) pvdTipMove(e); });
  $("#pv-fin").addEventListener("pointerout", e=>{ if(e.target.closest(".pvdsvgw") && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(".pvdsvgw"))) pvdTipOut(e); });
  $("#pv-fin").addEventListener("input", e=>{ if(e.target.id!=="pv-fsq") return; PVFS.q=e.target.value; PVFS.m=""; PVFS.c=""; clearTimeout(PVFS.t); PVFS.t=setTimeout(pvFsDraw, 120); });
  $("#pv-fin").addEventListener("keydown", e=>{ if((e.key==="Enter"||e.key===" ") && e.target.matches && e.target.matches(".pvfr[data-pvflow]")){ e.preventDefault(); pvFlowCard(e.target.dataset.pvflow); return; } });
  $("#pv-fin").addEventListener("keydown", e=>{ if(e.target.id==="pv-fsq" && e.key==="Escape" && PVFS.q){ e.preventDefault(); e.stopPropagation(); PVFS={q:"", sc:"all", m:"", c:""}; e.target.value=""; pvFsDraw(); } });
  $("#pv-bank").addEventListener("click", pvBankClick);
  const debt=$("#pv-debt");
  debt.addEventListener("click", dbClick);
  debt.addEventListener("click", mbClick); debt.addEventListener("input", mbInput); debt.addEventListener("keydown", mbKey); debt.addEventListener("focusout", mbBlur); debt.addEventListener("click", crClick); debt.addEventListener("keydown", crKey);
  debt.addEventListener("input", dbInput);
  debt.addEventListener("focusin", e=>{ if(e.target.id==="db-name"){ dbSugOpen(); if(matchMedia("(max-width:720px)").matches) setTimeout(()=>e.target.scrollIntoView({behavior:"smooth", block:"start"}), 250); } });
  debt.addEventListener("focusout", e=>{ if(e.target.id==="db-name") setTimeout(dbSugClose, 120); });
  debt.addEventListener("mousedown", e=>{ if(e.target.closest(".dbsug")) e.preventDefault(); });
  debt.addEventListener("keydown", e=>{ if(e.target.id==="db-name" && dbSugKey(e)) return; if(typeof taxKey==="function" && taxKey(e)) return; if(dbClKey(e)) return; if(e.key==="Enter" && e.target.matches(".dbkpi [data-dbf]")){ e.preventDefault(); e.target.click(); return; } if(e.key==="Enter" && e.target.closest(".dbadd")){ e.preventDefault(); dbAdd(); return; } if(e.key==="Enter" && e.target.id==="db-pay" && dbOpen){ e.preventDefault(); dbPay(dbOpen, false); } });
}
function pvDraw(){
  pvInit(); const f=PV(), tab=$("#tab-profit"); if(!tab) return; tab.dataset.v=f.v;
  const bs=[...$("#pv-seg").querySelectorAll("button")], i=Math.max(0, bs.findIndex(b=>b.dataset.pv===f.v));
  bs.forEach((b,k)=>{ b.classList.toggle("on", k===i); b.setAttribute("aria-selected", k===i); });
  $("#pv-seg").style.setProperty("--i", i);
  if(typeof bnBadge==="function") bnBadge();
  pvDbBadge();
  if(f.v==="cus") pvCusDraw(); else if(f.v==="fin") pvFinDraw(); else if(f.v==="bank") pvBankDraw(); else if(f.v==="debt") dbDraw(); else if(f.v==="money"){ MNU.anim=true; mnDraw(); }
}
const pvMonBar = () => { const m=pvMonth(), all=m==="all";
  return `<div class="pvmon"><button type="button" class="pvarr" data-pvm="-1" aria-label="Прошлый месяц" ${all?"disabled":""}>‹</button>
    <b>${all?"Все месяцы":pvMon(m)}</b><button type="button" class="pvarr" data-pvm="1" aria-label="Следующий месяц" ${all?"disabled":""}>›</button>
    <button type="button" class="pvall ${all?"on":""}" data-pvm="all">${all?"По месяцам":"Все месяцы"}</button></div>`; };
function pvMonClick(b){ const f=PV(), k=b.dataset.pvm; if(k==="all") f.m = f.m==="all" ? todayISO().slice(0,7) : "all"; else f.m=pvShift(pvMonth(), +k); saveLocal(); pvDraw(); }

/* ---------- По заказчикам ---------- */
function pvCusData(d1, d2){
  const G=new Map(), ever={};
  D.journal.forEach(j=>{ if(!j.snap || isArch(j)) return; const k=j.customerId||"-", e=ever[k]=ever[k]||{n:0,last:""}; e.n++; if(j.date>e.last) e.last=j.date;
    if(!PVNM[k] && j.snap.c && j.snap.c.name) PVNM[k]=cusShort(j.snap.c.name);
    if(j.date<d1 || j.date>d2) return; const x=docProfit(j);
    if(!G.has(k)) G.set(k, {cid:k, docs:[], rev:0, rs:0, cost:0, exp:0, profit:0, miss:0, last:""}); const g=G.get(k);
    g.docs.push(x); g.rev+=x.rev; g.rs+=x.rev-x.tax; g.cost+=x.cost; g.exp+=x.exp; g.profit+=x.profit; if(x.miss) g.miss++; if(j.date>g.last) g.last=j.date; });
  /* все остальные заказчики тоже видны — ниже, «без накладных за этот период»: новый заказчик или документ появляются сами, ничего настраивать не нужно */
  (D.customers||[]).forEach(c=>{ if(!c.id || c._del || G.has(c.id)) return; const e=ever[c.id]; if(isPriv(c.id) && !e) return;
    G.set(c.id, {cid:c.id, docs:[], rev:0, rs:0, cost:0, exp:0, profit:0, miss:0, last:"", idle:1, fresh:e?0:1, lastAll:e?e.last:"", nAll:e?e.n:0}); });
  Object.keys(ever).forEach(k=>{ if(!G.has(k)) G.set(k, {cid:k, docs:[], rev:0, rs:0, cost:0, exp:0, profit:0, miss:0, last:"", idle:1, lastAll:ever[k].last, nAll:ever[k].n}); });
  return [...G.values()].map(g=>{ ["rev","rs","cost","exp","profit"].forEach(k=>g[k]=r2(g[k])); return g; })
    .sort((a,b)=>((a.idle?1:0)-(b.idle?1:0)) || (b.rev-a.rev) || String(b.lastAll||"").localeCompare(String(a.lastAll||"")) || pvCusName(a.cid).localeCompare(pvCusName(b.cid),"ru"));
}
/* название заказчика, которого уже нет в справочнике, — из самой накладной */
const PVNM={};
const pvCusName = cid => cid==="-" ? "Без заказчика" : (cusNm(cid) || PVNM[cid] || "Заказчик");
const pvAva = cid => { const h=dtHue(cid), n=pvCusName(cid).replace(/[«»"']/g,"").replace(/^(ФГБУ|ФГБНУ|ГБПОУ|ГАПОУ|ГУП|АО|ООО|ИП|ФГУП|МБОУ|ГБУ)\s+/i,"").trim();
  return `<span class="pvava" style="--h:${h==null?200:h}">${esc((n[0]||"?").toUpperCase())}</span>`; };
function pvCusDraw(keepInput){
  const box=$("#pv-cus"), f=PV(), R=pvCusR(), d1=R.a, d2=R.b, all=pvCusData(d1,d2), q=(f.q||"").trim().toLowerCase();
  const mg=f.cv==="docs";
  const L=q ? all.filter(g=>pvCusName(g.cid).toLowerCase().includes(q)) : all;
  const T=all.reduce((a,g)=>({rev:a.rev+g.rev, rs:a.rs+g.rs, cost:a.cost+g.cost+g.exp, profit:a.profit+g.profit, n:a.n+g.docs.length, miss:a.miss+g.miss}),{rev:0,rs:0,cost:0,profit:0,n:0,miss:0});
  /* не оплачено: накладные месяца с неоплаченным остатком — те же, что в окне «Ждём оплату» */
  const U=all.reduce((a,g)=>{ g.docs.forEach(x=>{ const p=payOf(x.j); if(p.st!=="paid" && p.left>0.004){ a.n++; a.s=r2(a.s+p.left); } }); return a; },{n:0,s:0});
  const act=L.filter(g=>!g.idle), idl=L.filter(g=>g.idle), mon=R.cr?"":pvMonth(), mName=!mon||mon==="all"?"":["январе","феврале","марте","апреле","мае","июне","июле","августе","сентябре","октябре","ноябре","декабре"][+mon.slice(5,7)-1]||"";
  const idleT = g => `<button type="button" class="pvcus idle" data-pvc="${esc(g.cid)}"><div class="pvch">${pvAva(g.cid)}<div class="pvcn"><b>${esc(pvCusName(g.cid))}</b><small>${g.nAll?`последняя накладная ${fd(g.lastAll)} · всего ${g.nAll}`:"накладных пока нет"}</small></div><span class="pvgo" aria-hidden="true">›</span></div></button>`;
  const idleH = idl.length ? `<div class="pvidle-h"><span>${mon==="all"?"Без накладных":"Без накладных"+(mName?" в "+mName:" за этот период")}</span><i>${idl.length}</i></div>` : "";
  const tiles = (act.length || idl.length) ? act.map((g,i)=>{ const mg=g.rev>0?Math.max(0,Math.min(100,g.profit/g.rev*100)):0;
    return `<button type="button" class="pvcus" data-pvc="${esc(g.cid)}" style="--d:${Math.min(i,12)*30}ms">
      <div class="pvch">${pvAva(g.cid)}<div class="pvcn"><b>${esc(pvCusName(g.cid))}</b><small>${g.fresh?"накладных пока нет":`${g.docs.length} ${plural(g.docs.length,["накладная","накладные","накладных"])} · последняя ${fdS(g.last)}`}</small></div>${g.miss?`<span class="pvwarn" title="Нет закупки у ${g.miss} ${plural(g.miss,["накладной","накладных","накладных"])}"><i></i>${g.miss}</span>`:""}<span class="pvgo" aria-hidden="true">›</span></div>
      <div class="pvcp"><small>Прибыль</small><b class="${g.profit<0?"neg":""}">${fm(g.profit)} ₽</b><span>${pct(g.profit,g.rev)}</span></div>
      <div class="pvbar"><i style="width:${mg}%"></i></div>
      <dl class="pvcs"><div><dt>Сумма</dt><dd>${fm(g.rev)}</dd></div><div><dt>На р/с</dt><dd>${fm(g.rs)}</dd></div><div><dt>Закупка</dt><dd>${fm(r2(g.cost+g.exp))}</dd></div></dl>
      </button>`; }).join("")
      + (!act.length ? `<div class="pvempty sm">${pvIco("folder","big")}<b>${all.some(g=>!g.idle)?"Никого не нашлось":"За этот период накладных нет"}</b></div>` : "")
      + idleH + idl.map(idleT).join("")
    : `<div class="pvempty">${pvIco("folder","big")}<b>${all.length?"Никого не нашлось":"За этот период накладных нет"}</b><small>${all.length?"Попробуйте другое название.":"Выберите другой период сверху."}</small></div>`;
  const head = `<div class="pvhead"><div><h2>По заказчикам</h2><small class="muted">Нажмите на заказчика — накладные, «на р/с», закупка и прибыль, как в вашей таблице</small></div>${pvCusBar()}</div>
    <div class="pvkpi"><div><small>Сумма накладных</small><b>${fm(r2(T.rev))}</b><span>${T.n} ${plural(T.n,["накладная","накладные","накладных"])}</span></div>
      <div><small>На р/с (после налога)</small><b>${fm(r2(T.rs))}</b></div><div><small>Закупка</small><b>${fm(r2(T.cost))}</b>${T.miss?`<button type="button" class="pvmiss" data-pvmiss title="Открыть эти накладные во вкладке «Закупка» и заполнить">без закупки: ${T.miss} ›</button>`:""}</div>
      <div class="pos"><small>Прибыль</small><b class="${T.profit<0?"neg":""}">${fm(r2(T.profit))}</b><button type="button" class="pvmgo" data-pvmode="docs" title="Все накладные по % маржи — найти завышенную или заниженную закупку">маржа ${pct(T.profit,T.rev)} ›</button>${U.n?`<button type="button" class="pvmiss pvunp" data-pvunp title="Не оплачено ${fm(U.s)} ₽ — открыть эти накладные">не оплачено: ${U.n} ›</button>`:""}</div></div>
    <div class="pvtools"><div class="pvsearch">${pvIco("search")}<input id="pv-q" placeholder="${mg?"Найти заказчика или № накладной":"Найти заказчика"}" value="${esc(f.q||"")}" autocomplete="off"></div>
      <div class="pvmode" role="tablist" aria-label="Как показать"><button type="button" role="tab" data-pvmode="cus" aria-selected="${!mg}" class="${mg?"":"on"}">Заказчики</button><button type="button" role="tab" data-pvmode="docs" aria-selected="${mg}" class="${mg?"on":""}"><span class="pvl">Накладные по марже</span><span class="pvs">По марже</span></button></div></div>`;
  if(keepInput && $("#pv-q")){ if(mg){ const w=$("#pv-mg"); if(w){ w.innerHTML=pvMgHtml(all, q); return; } } else { const g=box.querySelector(".pvgrid"); if(g){ g.innerHTML=tiles; return; } } }
  box.innerHTML = head + (mg ? `<div id="pv-mg">${pvMgHtml(all, q)}</div>` : `<div class="pvgrid">${tiles}</div>`);
}
function pvCusClick(e){
  if(pvRpClick(e)) return;
  if(e.target.closest("[data-pvmiss]")){ const R=pvCusR(); tabBackFrom("Прибыль", ()=>zkpGoMiss(R.a, R.b, R.all?"за всё время":"за "+(R.cr?R.lab:R.lab.toLowerCase()))); return; }
  if(e.target.closest("[data-pvunp]")){ const R=pvCusR(); pfDetail("due", "", [R.a, R.b, R.all?"Все месяцы":R.lab]); return; }
  if(pvMgClick(e)) return;
  const t=e.target.closest("[data-pvc]"); if(t) pvLedger(t.dataset.pvc);
}

/* ---------- «Накладные по марже»: все накладные периода по % маржи — найти завышенную или заниженную закупку ---------- */
const PVMG_LO=10, PVMG_HI=60, PVMG_DEV=15;
const PVMG_SORT=[["hi","Маржа: от большей к меньшей"],["lo","Маржа: от меньшей к большей"],["dev","Сильнее отличается от обычной"],["rev","Сумма: от большей"],["date","Дата: новые сверху"]];
const PVMG_F=[["ok","С закупкой"],["odd","Необычные"],["miss","Без закупки"],["all","Все"]];
let PVMG={n:50};
const pvMgM = x => x.rev>0 ? x.profit/x.rev*100 : null;
const pvMed = A => { const s=[...A].sort((a,b)=>a-b), h=s.length>>1; return !s.length?null:s.length%2?s[h]:(s[h-1]+s[h])/2; };
const pvPp = v => (Math.round(v*10)/10).toString().replace(".",",");
/* обычная маржа заказчика — середина по его накладным с закупкой за период; меньше 3 таких — за всё время */
function pvMgTyp(cid, inPer){ const A=inPer.map(pvMgM).filter(v=>v!=null);
  if(A.length>=3) return {m:pvMed(A), n:A.length, all:0};
  const B=D.journal.filter(j=>j.snap && !isArch(j) && (j.customerId||"-")===cid).map(docProfit).filter(x=>!x.miss).map(pvMgM).filter(v=>v!=null);
  return B.length>=3 ? {m:pvMed(B), n:B.length, all:1} : null; }
function pvMgData(all){ const L=[];
  all.forEach(g=>{ if(g.idle || !g.docs.length) return; const t=pvMgTyp(g.cid, g.docs.filter(x=>!x.miss));
    g.docs.forEach(x=>{ const m=pvMgM(x), d=(t && m!=null && !x.miss) ? m-t.m : null;
      const why = x.miss||m==null ? "" : m<0 ? "neg" : m<PVMG_LO ? "lo" : m>PVMG_HI ? "hi" : (d!=null && Math.abs(d)>=PVMG_DEV) ? (d>0?"up":"down") : "";
      L.push({x, cid:g.cid, m, t, d, why}); }); });
  return L; }
const PVMG_WHY={neg:"в минус", lo:"очень низкая", hi:"очень высокая", up:"выше обычной", down:"ниже обычной"};
function pvMgHtml(all, q){
  const f=PV(), s=PVMG_SORT.some(x=>x[0]===f.ms)?f.ms:"hi", fl=PVMG_F.some(x=>x[0]===f.mf)?f.mf:"ok";
  const A=pvMgData(all).filter(o=>!q || pvCusName(o.cid).toLowerCase().includes(q) || String(o.x.j.number||"").toLowerCase().includes(q));
  const C={ok:A.filter(o=>!o.x.miss).length, odd:A.filter(o=>o.why).length, miss:A.filter(o=>o.x.miss).length, all:A.length};
  const L=A.filter(o=>fl==="ok"?!o.x.miss : fl==="odd"?!!o.why : fl==="miss"?o.x.miss : true);
  const dt=(a,b)=>a.x.j.date<b.x.j.date?1:a.x.j.date>b.x.j.date?-1:-jNumSort(a.x.j,b.x.j);
  const nv=v=>v==null?-1e9:v, S={hi:(a,b)=>nv(b.m)-nv(a.m), lo:(a,b)=>(a.m==null?1e9:a.m)-(b.m==null?1e9:b.m), dev:(a,b)=>Math.abs(b.d||0)-Math.abs(a.d||0), rev:(a,b)=>b.x.rev-a.x.rev, date:dt};
  L.sort((a,b)=>S[s](a,b) || dt(a,b));
  const V=L.slice(0, PVMG.n), more=L.length-V.length;
  const tools=`<div class="pvmgt"><div class="pvmgf" role="tablist">${PVMG_F.map(([k,n])=>`<button type="button" role="tab" data-pvmf="${k}" aria-selected="${fl===k}" class="${fl===k?"on":""}${k==="odd"&&C.odd?" odd":""}">${n}<i>${C[k]}</i></button>`).join("")}</div>
    <label class="pvmgs"><span>Порядок</span><select id="pv-ms" aria-label="Порядок">${PVMG_SORT.map(([k,n])=>`<option value="${k}" ${k===s?"selected":""}>${n}</option>`).join("")}</select></label></div>
    <p class="pvmgn">Маржа = прибыль ÷ сумма накладной. Цветом — то, что стоит проверить: <b class="neg">в минус</b>, <b class="lo">ниже ${PVMG_LO}%</b>, <b class="hi">выше ${PVMG_HI}%</b>, <b class="odd">не как обычно</b> — на ${PVMG_DEV}+ пунктов от обычной маржи этого заказчика. Нажмите на накладную — откроется она, «Закупка» — сразу закупка.</p>`;
  if(!L.length) return tools+`<div class="pvempty">${pvIco("folder","big")}<b>${A.length?"Здесь пусто":"За этот период накладных нет"}</b><small>${fl==="odd"&&A.length?"Необычной маржи нет — всё похоже на обычное.":fl==="miss"&&A.length?"У всех накладных есть закупка.":"Выберите другой период сверху."}</small></div>`;
  const row=(o,i)=>{ const x=o.x, j=x.j, m=o.m, cls=x.miss?"nz":o.why==="up"||o.why==="down"?"odd":o.why;
    const note = x.miss ? `<em class="pvmy miss">без закупки — маржа завышена</em>`
      : `${o.why?`<em class="pvmy ${cls}">${PVMG_WHY[o.why]}</em>`:""}${o.t?`<small title="Середина по ${o.t.n} накладным заказчика с закупкой${o.t.all?" за всё время":" за этот период"}">обычно ${pvPp(o.t.m)}%${o.d!=null?` · <b class="${o.d<0?"dn":"up"}">${o.d>0?"+":"−"}${pvPp(Math.abs(o.d))}</b>`:""}</small>`:""}`;
    return `<div class="pvmr ${cls||""}" role="button" tabindex="0" data-pvmd="${esc(j.id)}" style="--d:${Math.min(i,14)*18}ms">
      <span class="pvmp"><b>${m==null?"—":pvPp(m)+"%"}</b><i style="width:${m==null?0:Math.max(2,Math.min(100,m))}%"></i></span>
      <span class="pvmw"><b>№ ${esc(j.number)} · ${fdS(j.date)}</b><small>${esc(pvCusName(o.cid))}</small></span>
      <span class="pvmvs"><span class="pvmv"><small>Сумма</small>${fm(x.rev)}</span><span class="pvmv"><small>Закупка</small>${x.miss?`<i class="pvmq">нет</i>`:fm(r2(x.cost+(x.exp||0)))}</span><span class="pvmv pf ${x.profit<0?"neg":""}"><small>Прибыль</small>${fm(x.profit)}</span></span>
      <span class="pvmn">${note}</span>
      <button type="button" class="pvmz" data-pvmz="${esc(j.id)}" title="Открыть закупку этой накладной">Закупка ›</button></div>`; };
  return tools+`<div class="pvmgh"><span>Маржа</span><span>Накладная</span><span class="num">Сумма</span><span class="num">Закупка</span><span class="num">Прибыль</span><span></span><span></span></div>
    <div class="pvml">${V.map(row).join("")}</div>${more?`<div class="pvmm"><button type="button" class="btn" data-pvmmore="50">Показать ещё ${Math.min(50,more)}</button><button type="button" class="btn ghost" data-pvmmore="all">Все (${L.length})</button></div>`:""}`;
}
function pvMgClick(e){ const f=PV();
  const md=e.target.closest("[data-pvmode]"); if(md){ const v=md.dataset.pvmode==="docs"?"docs":"cus"; if(f.cv!==v){ f.cv=v; PVMG.n=50; saveLocal(); pvCusDraw(); } if(v==="docs") requestAnimationFrame(()=>{ const w=$("#pv-cus .pvtools"); if(w && w.getBoundingClientRect().top<0) w.scrollIntoView({behavior:"smooth", block:"start"}); }); return true; }
  const mf=e.target.closest("[data-pvmf]"); if(mf){ f.mf=mf.dataset.pvmf; PVMG.n=50; saveLocal(); pvCusDraw(true); return true; }
  const mm=e.target.closest("[data-pvmmore]"); if(mm){ PVMG.n = mm.dataset.pvmmore==="all" ? 1e9 : PVMG.n+50; pvCusDraw(true); return true; }
  const z=e.target.closest("[data-pvmz]"); if(z){ const j=D.journal.find(x=>x.id===z.dataset.pvmz); if(j) zkPageOpen(j); return true; }
  const r=e.target.closest("[data-pvmd]"); if(r){ const j=D.journal.find(x=>x.id===r.dataset.pvmd); if(j) docCard(j, false); return true; }
  return false; }

/* ---------- период «По заказчикам»: месяц (как раньше) или любые даты из календаря ---------- */
const PV_MS=["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"];
const pvIsoD = s => { const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); };
const pvAddD = (s, n) => { const d=pvIsoD(s); d.setDate(d.getDate()+n); return jIso(d); };
const pvMEnd = ym => { const [y,m]=ym.split("-").map(Number); return jIso(new Date(y,m,0)); };
const pvWhole = (a, b) => a.slice(8)==="01" && b===pvMEnd(b.slice(0,7));   /* с 1-го по последний день месяцев */
function pvRLab(a, b){ const Y=todayISO().slice(0,4), p=s=>({d:+s.slice(8), m:PV_MS[+s.slice(5,7)-1], y:s.slice(0,4)});
  const A=p(a), B=p(b), yr=y=>y===Y?"":" "+y;
  if(pvWhole(a,b)){ if(a.slice(0,4)===b.slice(0,4) && a.slice(5,7)==="01" && b.slice(5,7)==="12") return a.slice(0,4)+" год";
    const ma=PV_MON[+a.slice(5,7)-1], mb=PV_MON[+b.slice(5,7)-1]; if(a.slice(0,7)===b.slice(0,7)) return ma+" "+a.slice(0,4); return a.slice(0,4)===b.slice(0,4) ? ma+" – "+mb+" "+a.slice(0,4) : ma+" "+a.slice(0,4)+" – "+mb+" "+b.slice(0,4); }
  if(a===b) return A.d+" "+A.m+yr(A.y);
  if(a.slice(0,7)===b.slice(0,7)) return A.d+"–"+B.d+" "+A.m+yr(A.y);
  if(A.y===B.y) return A.d+" "+A.m+" – "+B.d+" "+B.m+yr(A.y);
  return A.d+" "+A.m+" "+A.y+" – "+B.d+" "+B.m+" "+B.y; }
function pvCusR(){ const f=PV(), c=f.cr;
  if(c && c.a && c.b) return {a:c.a, b:c.b, cr:1, lab:pvRLab(c.a,c.b)};
  const m=pvMonth(), [a,b]=pvRange(); return {a, b, m, all:m==="all", lab:m==="all"?"Всё время":pvMon(m)}; }
/* выбранный период: целый один месяц — обычный месяц (его же видят «Расходы и доходы»), иначе — свои даты */
function pvSetR(a, b){ const f=PV(); if(a>b) [a,b]=[b,a];
  if(a==="all"){ f.cr=null; f.m="all"; } else if(pvWhole(a,b) && a.slice(0,7)===b.slice(0,7)){ f.cr=null; f.m=a.slice(0,7); } else f.cr={a,b};
  saveLocal(); }
function pvCusShift(k){ const R=pvCusR(); if(R.all) return;
  if(!R.cr){ PV().m=pvShift(R.m, k); saveLocal(); return; }
  let a=R.a, b=R.b;
  if(pvWhole(a,b)){ const n=(+b.slice(0,4)-+a.slice(0,4))*12 + (+b.slice(5,7)-+a.slice(5,7)) + 1, ma=pvShift(a.slice(0,7), k*n), mb=pvShift(b.slice(0,7), k*n); a=ma+"-01"; b=pvMEnd(mb); }
  else { const n=Math.round((pvIsoD(b)-pvIsoD(a))/864e5)+1; a=pvAddD(a, k*n); b=pvAddD(b, k*n); }
  pvSetR(a, b); }
const PVRP={open:false, ym:"", pick:"", hov:"", dir:0};
const pvRpN = () => matchMedia("(max-width:600px)").matches ? 1 : 2;
function pvRpPresets(){ const t=todayISO(), y=t.slice(0,4), m=+t.slice(5,7), q=Math.floor((m-1)/3)*3+1, h=m<=6?1:7, pm=pvShift(t.slice(0,7),-1), z=n=>String(n).padStart(2,"0");
  return [["Текущий месяц", t.slice(0,7)+"-01", pvMEnd(t.slice(0,7))], ["Предыдущий месяц", pm+"-01", pvMEnd(pm)], ["Квартал", y+"-"+z(q)+"-01", pvMEnd(y+"-"+z(q+2))],
    ["Полугодие", y+"-"+z(h)+"-01", pvMEnd(y+"-"+z(h+5))], ["Год", y+"-01-01", y+"-12-31"], ["Всё время", "all", "all"]]; }
function pvCusBar(){ const R=pvCusR();
  return `<div class="pvrpw${PVRP.open?" op":""}"><div class="pvmon"><button type="button" class="pvarr" data-pvrp="-1" aria-label="Предыдущий период" ${R.all?"disabled":""}>‹</button>
    <button type="button" class="pvrpb" data-pvrp="open" aria-haspopup="dialog" aria-expanded="${PVRP.open}"><span class="pvrpk">Период:</span> <b>${esc(R.lab)}</b><i aria-hidden="true"></i></button>
    <button type="button" class="pvarr" data-pvrp="1" aria-label="Следующий период" ${R.all?"disabled":""}>›</button></div>
    <div class="pvrp${PVRP.open?" on":""}" role="dialog" aria-label="Выбор периода">${PVRP.open?pvRpHtml():""}</div></div>`; }
function pvRpHtml(){ const R=pvCusR(), n=pvRpN(), t=todayISO();
  const pre=pvRpPresets().map(([l,a,b])=>`<button type="button" class="pvrpc${(a==="all"?R.all:(!R.all && R.a===a && R.b===b))?" on":""}" data-pvrpp="${a}|${b}">${l}</button>`).join("");
  const has=new Set(D.journal.filter(j=>j.snap && !isArch(j)).map(j=>j.date));
  const mon=ym=>{ const [y,m]=ym.split("-").map(Number), f=(new Date(y,m-1,1).getDay()+6)%7, last=+pvMEnd(ym).slice(8);
    let c=""; for(let i=0;i<f;i++) c+=`<span></span>`;
    for(let d=1; d<=last; d++){ const iso=ym+"-"+String(d).padStart(2,"0"), wd=(f+d-1)%7;
      c+=`<button type="button" class="pvrd${wd>4?" we":""}${iso===t?" td":""}${has.has(iso)?" hd":""}" data-pvd="${iso}" aria-label="${fd(iso)}">${d}${has.has(iso)?'<i class="pvdot"></i>':""}</button>`; }
    return `<div class="pvrm"><div class="pvrmh"><b>${PV_MON[m-1]}</b> <span>${y}</span></div><div class="pvrw">${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(x=>`<span>${x}</span>`).join("")}</div><div class="pvrg">${c}</div></div>`; };
  const ms=[]; for(let i=0;i<n;i++) ms.push(pvShift(PVRP.ym, i));
  return `<div class="pvrpp">${pre}</div>
    <div class="pvrpc2"><button type="button" class="pvarr pvrpn l" data-pvrpm="-1" aria-label="Раньше">‹</button><button type="button" class="pvarr pvrpn r" data-pvrpm="1" aria-label="Позже">›</button>
      <div class="pvrms${PVRP.dir?(PVRP.dir<0?" sl-l":" sl-r"):""}" style="--n:${n}">${ms.map(mon).join("")}</div></div>
    <div class="pvrpf"><span class="muted" id="pvrp-h">${PVRP.pick?"Теперь нажмите последний день":"Нажмите первый и последний день — или один день дважды"}</span><span class="pvrpl" id="pvrp-l">${R.all?"Всё время":esc(R.lab)}</span></div>`; }
/* подсветка выбранного (и того, что будет выбрано при наведении) — без перерисовки календаря */
function pvRpMark(){ const box=document.querySelector("#pv-cus .pvrp"); if(!box) return; const R=pvCusR();
  let a=R.all?"":R.a, b=R.all?"":R.b; if(PVRP.pick){ a=PVRP.pick; b=PVRP.hov||PVRP.pick; if(a>b) [a,b]=[b,a]; }
  box.querySelectorAll("[data-pvd]").forEach(el=>{ const d=el.dataset.pvd, st=a&&d===a, en=b&&d===b, inn=a&&d>a&&d<b;
    el.classList.toggle("st", !!st); el.classList.toggle("en", !!en); el.classList.toggle("in", !!inn); el.classList.toggle("one", !!(st&&en)); el.classList.toggle("pk", !!(PVRP.pick && d===PVRP.pick)); });
  const h=$("#pvrp-h"); if(h) h.textContent=PVRP.pick?"Теперь нажмите последний день":"Нажмите первый и последний день — или один день дважды";
  const l=$("#pvrp-l"); if(l) l.textContent=PVRP.pick?pvRLab(a,b):(R.all?"Всё время":R.lab); }
function pvRpBody(){ const box=document.querySelector("#pv-cus .pvrp"); if(!box) return; box.innerHTML=pvRpHtml(); pvRpMark(); PVRP.dir=0; }
function pvRpOpen(){ const R=pvCusR(), n=pvRpN(); PVRP.pick=""; PVRP.hov=""; PVRP.dir=0;
  PVRP.ym = R.all ? pvShift(todayISO().slice(0,7), 1-n) : (n>1 && R.b.slice(0,7)!==R.a.slice(0,7) ? pvShift(R.b.slice(0,7), -1) : (n>1 ? pvShift(R.a.slice(0,7), R.a.slice(0,7)===todayISO().slice(0,7)?-1:0) : R.a.slice(0,7)));
  PVRP.open=true; const w=document.querySelector("#pv-cus .pvrpw"), box=w&&w.querySelector(".pvrp"); if(!box){ pvCusDraw(); return; }
  box.innerHTML=pvRpHtml(); pvRpMark(); w.classList.add("op"); w.querySelector(".pvrpb").setAttribute("aria-expanded","true");
  requestAnimationFrame(()=>box.classList.add("on")); }
function pvRpClose(then){ if(!PVRP.open){ if(then) then(); return; } PVRP.open=false; PVRP.pick=""; const w=document.querySelector("#pv-cus .pvrpw"), box=w&&w.querySelector(".pvrp");
  if(!box){ if(then) then(); return; } box.classList.remove("on"); w.classList.remove("op"); w.querySelector(".pvrpb").setAttribute("aria-expanded","false");
  const fast=matchMedia("(prefers-reduced-motion:reduce)").matches; setTimeout(()=>{ if(!PVRP.open) box.innerHTML=""; if(then) then(); }, fast?0:170); }
function pvRpApply(a, b){ pvSetR(a, b); pvRpClose(()=>pvDraw()); }
function pvRpClick(e){
  const p=e.target.closest("[data-pvrpp]"); if(p){ const [a,b]=p.dataset.pvrpp.split("|"); pvRpApply(a, b); return true; }
  const d=e.target.closest("[data-pvd]"); if(d){ const v=d.dataset.pvd; if(!PVRP.pick){ PVRP.pick=v; PVRP.hov=v; pvRpMark(); } else pvRpApply(PVRP.pick, v); return true; }
  const m=e.target.closest("[data-pvrpm]"); if(m){ PVRP.ym=pvShift(PVRP.ym, +m.dataset.pvrpm); PVRP.dir=+m.dataset.pvrpm; pvRpBody(); return true; }
  const b=e.target.closest("[data-pvrp]"); if(b){ const k=b.dataset.pvrp; if(k==="open"){ PVRP.open?pvRpClose():pvRpOpen(); } else { pvCusShift(+k); PVRP.open=false; pvDraw(); } return true; }
  if(e.target.closest(".pvrp")) return true;
  return false; }
document.addEventListener("pointerover", e=>{ if(!PVRP.open || !PVRP.pick) return; const d=e.target.closest && e.target.closest("#pv-cus [data-pvd]"); if(d && d.dataset.pvd!==PVRP.hov){ PVRP.hov=d.dataset.pvd; pvRpMark(); } });

/* ---------- общий выбор периода календарём (RPG, 16.11.2026) — тот же вид, что «Период» в «По заказчикам» ----------
   rpgReg(ключ, {get:()=>({a,b}|{a:"all"}), set:(a,b)=>…, presets?:()=>[[подпись,a,b]], dots?:()=>Set дат, arrows?:false, allLab?})
   rpgBar(ключ, {k:"Период:"}) — кнопка «‹ Период: … ⌄ ›»; окно — поверх всего (внутри открытого окна, если кнопка в нём) */
const RPG={reg:{}, k:"", el:null, btn:null, ym:"", pick:"", hov:"", dir:0};
const rpgReg = (k, o) => { RPG.reg[k]=o; };
function rpgR(k){ const o=RPG.reg[k], r=(o&&o.get())||{}, all=!r.a||r.a==="all"||!r.b;
  let lab=r.lab; if(!all && !lab){ const p=(o.presets?o.presets():pvRpPresets()).find(x=>x[1]===r.a && x[2]===r.b); lab=p?p[0]:pvRLab(r.a,r.b); }
  return {a:all?"":r.a, b:all?"":r.b, all, lab: all?(o.allLab||"Всё время"):lab}; }
function rpgPresets(k){ const o=RPG.reg[k]; return o.presets ? o.presets() : pvRpPresets(); }
/* частые варианты для окон и вкладок: «7 дней / 30 дней / 3 месяца» — до сегодня */
const rpgLast = (n, lab) => { const t=todayISO(); return [lab, pvAddD(t, -(n-1)), t]; };
function rpgBar(k, opt){ opt=opt||{}; const R=rpgR(k), o=RPG.reg[k], arr=o.arrows!==false, op=RPG.k===k&&RPG.el;
  return `<span class="rpgw${op?" op":""}">${arr?`<button type="button" class="pvarr" data-rpgs="${k}|-1" aria-label="Предыдущий период"${R.all?" disabled":""}>‹</button>`:""}<button type="button" class="pvrpb rpgb" data-rpg="${k}" aria-haspopup="dialog" aria-expanded="${!!op}"><span class="pvrpk">${esc(opt.k==null?"Период:":opt.k)}</span> <b>${esc(R.lab)}</b><i aria-hidden="true"></i></button>${arr?`<button type="button" class="pvarr" data-rpgs="${k}|1" aria-label="Следующий период"${R.all?" disabled":""}>›</button>`:""}</span>`; }
function rpgShift(k, dir){ const R=rpgR(k); if(R.all) return; let a=R.a, b=R.b;
  if(pvWhole(a,b)){ const n=(+b.slice(0,4)-+a.slice(0,4))*12 + (+b.slice(5,7)-+a.slice(5,7)) + 1; a=pvShift(a.slice(0,7), dir*n)+"-01"; b=pvMEnd(pvShift(b.slice(0,7), dir*n)); }
  else { const n=Math.round((pvIsoD(b)-pvIsoD(a))/864e5)+1; a=pvAddD(a, dir*n); b=pvAddD(b, dir*n); }
  RPG.reg[k].set(a, b); }
function rpgHtml(){ const k=RPG.k, o=RPG.reg[k], R=rpgR(k), n=pvRpN(), t=todayISO(), has=o.dots?o.dots():new Set();
  const pre=rpgPresets(k).map(([l,a,b])=>`<button type="button" class="pvrpc${(a==="all"?R.all:(!R.all && R.a===a && R.b===b))?" on":""}" data-rgp="${a}|${b}">${esc(l)}</button>`).join("");
  const mon=ym=>{ const [y,m]=ym.split("-").map(Number), f=(new Date(y,m-1,1).getDay()+6)%7, last=+pvMEnd(ym).slice(8);
    let c=""; for(let i=0;i<f;i++) c+=`<span></span>`;
    for(let d=1; d<=last; d++){ const iso=ym+"-"+String(d).padStart(2,"0"), wd=(f+d-1)%7, h=has.has(iso);
      c+=`<button type="button" class="pvrd${wd>4?" we":""}${iso===t?" td":""}${h?" hd":""}" data-rgd="${iso}" aria-label="${fd(iso)}">${d}${h?'<i class="pvdot"></i>':""}</button>`; }
    return `<div class="pvrm"><div class="pvrmh"><b>${PV_MON[m-1]}</b> <span>${y}</span></div><div class="pvrw">${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(x=>`<span>${x}</span>`).join("")}</div><div class="pvrg">${c}</div></div>`; };
  const ms=[]; for(let i=0;i<n;i++) ms.push(pvShift(RPG.ym, i));
  return `<div class="pvrpp">${pre}</div>
    <div class="pvrpc2"><button type="button" class="pvarr pvrpn l" data-rgm="-1" aria-label="Раньше">‹</button><button type="button" class="pvarr pvrpn r" data-rgm="1" aria-label="Позже">›</button>
      <div class="pvrms${RPG.dir?(RPG.dir<0?" sl-l":" sl-r"):""}" style="--n:${n}">${ms.map(mon).join("")}</div></div>
    <div class="pvrpf"><span class="muted rgh">${RPG.pick?"Теперь нажмите последний день":"Нажмите первый и последний день — или один день дважды"}</span><span class="pvrpl rgl">${esc(R.lab)}</span></div>`; }
function rpgMark(){ const box=RPG.el; if(!box) return; const R=rpgR(RPG.k);
  let a=R.all?"":R.a, b=R.all?"":R.b; if(RPG.pick){ a=RPG.pick; b=RPG.hov||RPG.pick; if(a>b) [a,b]=[b,a]; }
  box.querySelectorAll("[data-rgd]").forEach(el=>{ const d=el.dataset.rgd, st=a&&d===a, en=b&&d===b, inn=a&&b&&d>a&&d<b;
    el.classList.toggle("st", !!st); el.classList.toggle("en", !!en); el.classList.toggle("in", !!inn); el.classList.toggle("one", !!(st&&en)); el.classList.toggle("pk", !!(RPG.pick && d===RPG.pick)); });
  const h=box.querySelector(".rgh"); if(h) h.textContent=RPG.pick?"Теперь нажмите последний день":"Нажмите первый и последний день — или один день дважды";
  const l=box.querySelector(".rgl"); if(l) l.textContent=RPG.pick?pvRLab(a,b):R.lab; }
function rpgBody(){ if(!RPG.el) return; RPG.el.innerHTML=rpgHtml(); rpgMark(); RPG.dir=0; rpgPlace(); }
const rpgPhone = () => matchMedia("(max-width:600px)").matches;
function rpgPlace(){ const el=RPG.el, b=RPG.btn; if(!el || !b) return; if(rpgPhone()){ el.style.left=el.style.top=""; return; }
  if(!b.isConnected){ rpgClose(); return; }
  const r=(b.closest(".rpgw")||b).getBoundingClientRect(), W=innerWidth, H=innerHeight, w=el.offsetWidth, h=el.offsetHeight, pad=10;   /* ровно под всем полем периода, а не под кнопкой внутри (16.11.2026) */
  const lft=r.left+w<=W-pad; let left=lft ? r.left : Math.min(Math.max(pad, r.right-w), W-w-pad), top=r.bottom+6; if(top+h>H-pad && r.top-6-h>=pad) top=r.top-6-h; else if(top+h>H-pad) top=Math.max(pad, H-pad-h);
  el.style.left=Math.round(left)+"px"; el.style.top=Math.round(top)+"px"; el.style.transformOrigin=(top<r.top?"bottom":"top")+(lft?" left":" right"); }
function rpgOpen(b){ const k=b.dataset.rpg; if(!RPG.reg[k]) return; if(RPG.el && RPG.k===k){ rpgClose(); return; } rpgClose(null, true);
  const R=rpgR(k), n=pvRpN(), t=todayISO().slice(0,7); RPG.k=k; RPG.btn=b; RPG.pick=""; RPG.hov=""; RPG.dir=0;
  RPG.ym = R.all ? pvShift(t, 1-n) : (n>1 && R.b.slice(0,7)!==R.a.slice(0,7) ? pvShift(R.b.slice(0,7), -1) : (n>1 ? pvShift(R.a.slice(0,7), R.a.slice(0,7)===t?-1:0) : R.a.slice(0,7)));
  /* поверх всего, и над открытым окном: «верхний слой» браузера (popover); старый браузер — внутри окна, где кнопка */
  const top=typeof HTMLElement.prototype.showPopover==="function", host=b.closest("dialog")||document.getElementById("fd-app")||document.body, el=document.createElement("div");
  el.className="pvrp rgp"; el.setAttribute("role","dialog"); el.setAttribute("aria-label","Выбор периода"); if(top) el.setAttribute("popover","manual"); host.appendChild(el); RPG.el=el;
  if(top) try{ el.showPopover(); }catch(e){}
  el.innerHTML=rpgHtml(); rpgMark(); rpgPlace();
  b.setAttribute("aria-expanded","true"); const w=b.closest(".rpgw"); if(w) w.classList.add("op");
  requestAnimationFrame(()=>{ if(RPG.el===el) el.classList.add("on"); }); }
function rpgClose(then, now){ const el=RPG.el, b=RPG.btn; RPG.el=null; RPG.pick=""; if(b){ b.setAttribute("aria-expanded","false"); const w=b.closest(".rpgw"); if(w) w.classList.remove("op"); }
  if(!el){ if(then) then(); return; } el.classList.remove("on");
  const fast=now||matchMedia("(prefers-reduced-motion:reduce)").matches; setTimeout(()=>{ try{ if(el.matches(":popover-open")) el.hidePopover(); }catch(e){} el.remove(); if(then) then(); }, fast?0:170); }
function rpgApply(a, b){ const k=RPG.k, o=RPG.reg[k]; if(a!=="all" && a>b) [a,b]=[b,a]; rpgClose(()=>o.set(a, b)); }
document.addEventListener("click", e=>{ const t=e.target; if(!t.closest) return;
  const s=t.closest("[data-rpgs]"); if(s){ e.preventDefault(); e.stopPropagation(); const [k,d]=s.dataset.rpgs.split("|"); rpgClose(null, true); if(RPG.reg[k]) rpgShift(k, +d); return; }
  const b=t.closest("[data-rpg]"); if(b){ e.preventDefault(); e.stopPropagation(); rpgOpen(b); return; }
  if(!RPG.el || !RPG.el.contains(t)) return; e.stopPropagation();
  const p=t.closest("[data-rgp]"); if(p){ const [a,bb]=p.dataset.rgp.split("|"); rpgApply(a, bb); return; }
  const d=t.closest("[data-rgd]"); if(d){ const v=d.dataset.rgd; if(!RPG.pick){ RPG.pick=v; RPG.hov=v; rpgMark(); } else rpgApply(RPG.pick, v); return; }
  const m=t.closest("[data-rgm]"); if(m){ RPG.ym=pvShift(RPG.ym, +m.dataset.rgm); RPG.dir=+m.dataset.rgm; rpgBody(); } }, true);
document.addEventListener("pointerover", e=>{ if(!RPG.el || !RPG.pick) return; const d=e.target.closest && e.target.closest(".rgp [data-rgd]"); if(d && d.dataset.rgd!==RPG.hov){ RPG.hov=d.dataset.rgd; rpgMark(); } });
document.addEventListener("pointerdown", e=>{ if(!RPG.el) return; const t=e.target; if(RPG.el.contains(t) || (t.closest && t.closest("[data-rpg]"))) return; rpgClose(); }, true);
addEventListener("keydown", e=>{ if(e.key==="Escape" && RPG.el){ e.preventDefault(); e.stopImmediatePropagation(); const b=RPG.btn; rpgClose(); if(b && b.isConnected) try{ b.focus({preventScroll:true}); }catch(_){} } }, true);
addEventListener("scroll", e=>{ if(RPG.el && !(e.target && e.target.nodeType===1 && RPG.el.contains(e.target))) rpgPlace(); }, true);
addEventListener("resize", ()=>{ if(RPG.el) rpgBody(); });
/* период в старом поле-ключе: свои даты хранятся строкой «r:гггг-мм-дд:гггг-мм-дд» */
const rpgEnc = (a, b) => a==="all" ? "" : "r:"+a+":"+b;
const rpgDec = v => { const m=/^r:(\d{4}-\d\d-\d\d):(\d{4}-\d\d-\d\d)$/.exec(v||""); return m ? {a:m[1], b:m[2]} : null; };
/* перерисовать кнопку периода на месте (после выбора) */
function rpgSync(k){ document.querySelectorAll(`[data-rpg="${k}"]`).forEach(b=>{ const w=b.closest(".rpgw"), kk=b.querySelector(".pvrpk"); if(w) w.outerHTML=rpgBar(k, {k:kk?kk.textContent:undefined}); }); }
/* старый выбор «Период» (<select> + «Свой период…» с двумя датами) → общий календарь. Сам <select> остаётся спрятанным (его значения — подсказки-кнопки),
   o = {sel:"#jr-per", dates:["#jr-fromw","#jr-tow"], f:()=>состояние {per,from,to}, range:f=>[a,b], apply:(per,from,to)=>…, dots?} */
function rpgSelect(k, o){ const sel=document.querySelector(o.sel); if(!sel) return;
  if(!RPG.reg[k]){ const keyR=key=>{ const r=o.range({per:key}); return (!r || r[0]<"1000" || r[1]>"9000") ? ["all","all"] : r; };
    const pres=()=>[...sel.options].filter(x=>x.value!=="custom").map(x=>{ const r=keyR(x.value); return [x.textContent.replace(/…$/,""), r[0], r[1], x.value]; });
    rpgReg(k, { presets:()=>pres().map(x=>x.slice(0,3)), dots:o.dots,
      get:()=>{ const f=o.f(); if(f.per==="custom") return (f.from&&f.to) ? {a:f.from, b:f.to} : {a:"all"}; const r=keyR(f.per||"all"); return r[0]==="all" ? {a:"all"} : {a:r[0], b:r[1], lab:(pres().find(x=>x[3]===f.per)||[])[0]}; },
      set:(a,b)=>{ const x=pres().find(x=>x[1]===a && x[2]===b); if(x) o.apply(x[3]); else o.apply("custom", a, b); } }); }
  const lab=sel.closest("label")||sel; let slot=lab.previousElementSibling;
  if(!slot || !slot.classList.contains("rpgf")){ slot=document.createElement("div"); slot.className="f rpgf"; slot.innerHTML=`<span class="rpgfl">Период</span><span class="rpgslot"></span>`; lab.parentNode.insertBefore(slot, lab); }
  lab.hidden=true; (o.dates||[]).forEach(s=>{ const e=document.querySelector(s); if(e) e.hidden=true; });
  slot.querySelector(".rpgslot").innerHTML=rpgBar(k, {k:""}); }
window.__rpg = { R:k=>rpgR(k), open:()=>RPG.el?RPG.k:"", set:(k,a,b)=>RPG.reg[k].set(a,b) };
document.addEventListener("pointerdown", e=>{ if(PVRP.open && !(e.target.closest && e.target.closest("#pv-cus .pvrpw"))) pvRpClose(); });
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && PVRP.open){ e.stopPropagation(); if(PVRP.pick){ PVRP.pick=""; PVRP.hov=""; pvRpMark(); } else { pvRpClose(); const b=document.querySelector("#pv-cus .pvrpb"); if(b) b.focus(); } } }, true);

/* окно заказчика — «таблица цирка» по месяцам */
let PVL={cid:"", open:new Set(), ed:"", per:"all", a:"0000", b:"9999", f:"", bd:false, cst:false};
function pvLedger(cid, keep){
  const R=pvCusR(), c=cus(cid), docs=D.journal.filter(j=>j.snap && !isArch(j) && (j.customerId||"-")===cid);
  /* раскрыты месяцы выбранного периода, где у заказчика есть накладные; нет таких — последний месяц */
  const om=R.all?[]:[...new Set(docs.filter(j=>j.date>=R.a && j.date<=R.b).map(j=>j.date.slice(0,7)))];
  if(keep && PVL.cid===cid) PVL.ed=""; else PVL={cid, open:new Set(om), ed:"", per:"all", a:"0000", b:"9999", f:"", bd:false, cst:false};
  if(!docs.length){ openCard(`<div class="dc-head"><div><div class="dc-kicker">Заказчик · прибыль</div><h3>${esc(pvCusName(cid))}</h3>${c.inn?`<div class="dc-sub">ИНН ${esc(c.inn)}</div>`:""}</div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><p class="muted">Накладных пока нет. Когда появится первая, здесь будут сумма, закупка и прибыль.</p>`, true, ()=>{}); return; }
  if(!PVL.open.size){ const lm=docs.map(j=>j.date.slice(0,7)).sort().pop(); PVL.open=new Set([lm]); }
  CARD_RE=()=>pvLedger(cid, true);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Заказчик · прибыль</div><h3>${esc(pvCusName(cid))}</h3>${c.inn?`<div class="dc-sub">ИНН ${esc(c.inn)}</div>`:""}</div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="pvl"></div>
    <datalist id="pv-srcn"></datalist>`, true, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("xwide","pvl-d"); d.addEventListener("click", pvLedgerClick); d.addEventListener("input", pvLedgerInput); d.addEventListener("change", pvLedgerChange); d.addEventListener("keydown", e=>{ if((e.key==="Enter"||e.key===" ") && e.target.classList && e.target.classList.contains("pvrl")){ e.preventDefault(); e.target.click(); return; } if(e.key==="Enter" && e.target.closest(".pvsrc")){ e.preventDefault(); const b=d.querySelector("[data-pvs='save']"); if(b) b.click(); } });
  pvLedgerDraw();
}
function pvSrcNames(){ const s=new Set(["Саид","Склад"]); pfArr("doccosts").forEach(dc=>{ const L=dcLines(dc); (Array.isArray(L._src)?L._src:[]).forEach(x=>x.n&&s.add(x.n)); }); return [...s]; }
function pvLedgerDraw(){
  const box=$("#pvl"); if(!box) return; const cid=PVL.cid;
  const every=D.journal.filter(j=>j.snap && !isArch(j) && (j.customerId||"-")===cid);
  const docs=every.filter(j=>j.date>=PVL.a && j.date<=PVL.b).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:-jNumSort(a,b)).map(docProfit);
  const sum=(L,f)=>r2(L.reduce((a,x)=>a+f(x),0)), nk=n=>n+" "+plural(n,["накладная","накладные","накладных"]);
  const all={rev:sum(docs,x=>x.rev), rs:sum(docs,x=>x.rev-x.tax), tax:sum(docs,x=>x.tax), cost:sum(docs,x=>x.cost+(x.exp||0)), profit:sum(docs,x=>x.profit)};
  const P=docs.map(x=>({x, p:payOf(x.j)})), due=r2(P.reduce((a,o)=>a+o.p.left,0)), nDue=P.filter(o=>o.p.left>0.005).length, PD=P.filter(o=>o.p.st==="paid"&&o.p.d), avg=PD.length?Math.round(PD.reduce((a,o)=>a+pvPayDays(o.x.j,o.p),0)/PD.length):null;
  const old=P.filter(o=>o.p.left>0.005 && o.x.j.date<=todayISO() && daysSince(o.x.j.date)>30).length;
  const nMiss=docs.filter(x=>x.miss).length, nLoss=docs.filter(x=>!x.miss && x.profit<0).length;
  /* «на р/с»: уже пришло — оплаченная часть каждой накладной за вычетом её налога */
  const got=r2(P.reduce((a,o)=>a+(o.x.rev>0?(o.p.tot-o.p.left)*(o.x.rev-o.x.tax)/o.x.rev:0),0)), wait=r2(all.rs-got);
  if(PVL.f && !PVL_F[PVL.f]) PVL.f="";
  const L=PVL.f ? docs.filter(PVL_F[PVL.f].ok) : docs;
  const M=new Map(); L.forEach(x=>{ const k=x.j.date.slice(0,7); if(!M.has(k)) M.set(k,[]); M.get(k).push(x); });
  if(PVL.auto){ PVL.auto=0; M.forEach((v,k)=>PVL.open.add(k)); }
  const lab=pvLgLab(), tiles=`<div class="pvkpi sm pvlk">
      <button type="button" class="pvt" data-pvlt="all" title="${PVL.f?"Показать все накладные":"Развернуть или свернуть все месяцы"}"><small>Сумма · ${esc(lab.toLowerCase())}</small><b>${fm(all.rev)}</b><span>${nk(docs.length)}${docs.length?" · средняя "+fm(r2(all.rev/docs.length)):""}</span><em>${PVL.f?"показать все ›":"развернуть все ›"}</em></button>
      <button type="button" class="pvt ${PVL.bd?"on":""}" data-pvlt="rs" aria-expanded="${PVL.bd}" title="Из чего складывается и сколько уже пришло"><small>На р/с</small><b>${fm(all.rs)}</b><span>пришло ${fm(got)}</span><em>${PVL.bd?"скрыть ›":"подробнее ›"}</em></button>
      ${nMiss?`<button type="button" class="pvt ${PVL.f==="miss"?"on":""}" data-pvlt="miss" title="Показать накладные без закупки"><small>Закупка</small><b>${fm(all.cost)}</b><span class="warn">без закупки: ${nMiss}</span><em>показать ›</em></button>`:`<div><small>Закупка</small><b>${fm(all.cost)}</b><span>${all.cost>0?"наценка "+pct(all.rev-all.cost,all.cost):"&nbsp;"}</span></div>`}
      <div class="pos pvt2"><small>Прибыль</small><b class="${all.profit<0?"neg":""}">${fm(all.profit)}</b><button type="button" class="pvtl" data-pvlt="mg" title="Все накладные этого заказчика по % маржи — найти ошибку в закупке">маржа ${pct(all.profit,all.rev)} · по марже ›</button>${nLoss?`<button type="button" class="pvtl neg ${PVL.f==="loss"?"on":""}" data-pvlt="loss">в минус: ${nLoss} ›</button>`:""}</div>
      <button type="button" class="pvt ${due>0.005?"due":""} ${PVL.f==="due"?"on":""}" data-pvlt="due" ${nDue?"":"disabled"} title="Показать только не оплаченные"><small>Ждём оплату</small><b>${fm(due)}</b><span>${nDue?nk(nDue):"всё оплачено"}${avg!=null?" · платят в среднем за "+dnum(avg):""}</span>${nDue?`<em>${old?`<i class="pvold">дольше 30 дней: ${old}</i> · `:""}показать ›</em>`:""}</button></div>
    ${PVL.bd?`<div class="pvlbd"><span>Сумма <b>${fm(all.rev)}</b></span><span>− налог <b>${fm(all.tax)}</b></span><span>= на р/с <b>${fm(all.rs)}</b></span><span class="ok">уже пришло <b>${fm(got)}</b></span><span>ещё придёт <b>${fm(wait)}</b></span></div>`:""}
    ${PVL.f?`<div class="pvlf"><span>Показаны: <b>${PVL_F[PVL.f].n}</b> · ${nk(L.length)}${PVL.f==="due"?" на "+fm(due)+" ₽":""}</span><button type="button" class="btn ghost sm" data-pvlt="clear">Показать все ×</button></div>`:""}`;
  $("#pv-srcn").innerHTML=pvSrcNames().map(n=>`<option value="${esc(n)}">`).join("");
  if(!docs.length || !L.length){ box.innerHTML = pvLgPer() + tiles + `<div class="pvempty">${pvIco("folder","big")}<b>${docs.length?"Таких накладных нет":"За этот период накладных нет"}</b><small>${docs.length?"Нажмите «Показать все».":"Выберите другой период выше. Всего у заказчика "+nk(every.length)+"."}</small></div>`; return; }
  box.innerHTML = pvLgPer() + tiles + `
    <div class="pvlh"><span>Дата</span><span>№</span><span class="num">Сумма</span><span class="num">На р/с</span><span>Закупка</span><span>Оплата</span><span class="num">Прибыль</span></div>`
    + [...M.entries()].map(([m,L])=>{ pvCum(L); const op=PVL.open.has(m), p=sum(L,x=>x.profit), miss=L.filter(x=>x.miss).length, pd=L.filter(x=>payOf(x.j).st==="paid").length;
      return `<section class="pvm ${op?"op":""}"><button type="button" class="pvmh" data-pvo="${m}" aria-expanded="${op}"><b>${pvMon(m)}</b><span>${L.length} ${plural(L.length,["накл.","накл.","накл."])} · ${fm(sum(L,x=>x.rev))} ₽</span>${miss?`<em class="pvwarn"><i></i>без закупки ${miss}</em>`:""}<em class="pvpm ${pd===L.length?"all":""}">${pvIco("check")}оплачено ${pd}/${L.length}</em><strong class="${p<0?"neg":""}">${pvMoney(p)} ₽</strong><i></i></button>
        <div class="pvmb"><div>${L.map(pvLedgerRow).join("")}</div></div></section>`; }).join("");
}
/* окно заказчика: период (чипы + свои даты) и фильтр списка из плиток */
const PVL_F={due:{n:"не оплаченные", ok:x=>payOf(x.j).left>0.005}, miss:{n:"без закупки", ok:x=>x.miss}, loss:{n:"в минус", ok:x=>!x.miss && x.profit<0}};
function pvLgPresets(){ const t=todayISO(), y=t.slice(0,4), m=t.slice(0,7), pm=pvShift(m,-1), q=Math.floor((+t.slice(5,7)-1)/3)*3+1, R=pvCusR(), end=k=>jIso(new Date(+k.slice(0,4), +k.slice(5,7), 0));
  const L=[{k:"all", n:"Всё время", a:"0000", b:"9999"}];
  if(!R.all) L.push({k:"list", n:R.lab, a:R.a, b:R.b, t:"Как в списке заказчиков"});
  L.push({k:"m0", n:"Этот месяц", a:m+"-01", b:end(m)}, {k:"m1", n:"Прошлый месяц", a:pm+"-01", b:end(pm)}, {k:"q", n:"Квартал", a:y+"-"+String(q).padStart(2,"0")+"-01", b:t}, {k:"y", n:"Год", a:y+"-01-01", b:t});
  const seen=new Set(); return L.filter(x=>{ const key=x.a+"|"+x.b; if(seen.has(key)) return false; seen.add(key); return true; }); }
function pvLgLab(){ if(PVL.per==="c") return pvRLab(PVL.a, PVL.b); const p=pvLgPresets().find(x=>x.k===PVL.per); return p?p.n:"Всё время"; }
/* период окна заказчика — общий календарь (rpgBar); варианты — прежние чипы */
function pvLgPer(){ if(!RPG.reg.pvl) rpgReg("pvl", { presets:()=>pvLgPresets().map(p=>[p.n, p.k==="all"?"all":p.a, p.k==="all"?"all":p.b]),
    get:()=>PVL.per==="all" ? {a:"all"} : {a:PVL.a, b:PVL.b, lab:pvLgLab()},
    set:(a,b)=>{ const p=pvLgPresets().find(x=>(a==="all"?x.k==="all":(x.a===a&&x.b===b))); if(p){ pvLgSet(p.k); return; } PVL.per="c"; PVL.a=a; PVL.b=b; PVL.cst=false; PVL.open=new Set(); PVL.auto=1; pvLedgerDraw(); },
    dots:()=>new Set(D.journal.filter(j=>j.customerId===PVL.cid && j.snap && !isArch(j)).map(j=>j.date)) });
  return `<div class="pvlper pvlrp">${rpgBar("pvl")}</div>`; }
function pvLgPerOld(){ const P=pvLgPresets(), c=PVL.per==="c"||PVL.cst;
  return `<div class="pvlper" role="group" aria-label="Период">${P.map(p=>`<button type="button" class="${PVL.per===p.k?"on":""}" data-pvlp="${p.k}" ${p.t?`title="${esc(p.t)}"`:""}>${esc(p.n)}</button>`).join("")}<button type="button" class="${PVL.per==="c"?"on":""}" data-pvlp="c">Свои даты</button>
    ${c?`<span class="pvlc"><input type="date" id="pvl-a" value="${PVL.a>"0000"?PVL.a:""}" aria-label="С"><i>—</i><input type="date" id="pvl-b" value="${PVL.b<"9999"?PVL.b:""}" aria-label="По"></span>`:""}</div>`; }
function pvLgSet(k){ if(k==="c"){ PVL.cst=true; if(PVL.per==="all"){ const t=todayISO(); PVL.per="c"; PVL.a=t.slice(0,7)+"-01"; PVL.b=t; PVL.auto=1; } pvLedgerDraw(); const i=$("#pvl-a"); if(i) i.focus(); return; }
  const p=pvLgPresets().find(x=>x.k===k); if(!p) return; PVL.per=k; PVL.a=p.a; PVL.b=p.b; PVL.cst=false; PVL.open=new Set(); PVL.auto=k!=="all"; pvLedgerDraw();
  if(k==="all"){ const lm=D.journal.filter(j=>j.snap && !isArch(j) && (j.customerId||"-")===PVL.cid).map(j=>j.date.slice(0,7)).sort().pop(); if(lm){ PVL.open.add(lm); pvLedgerDraw(); } } }
function pvLgDates(src){ let a=($("#pvl-a")||{}).value||"", b=($("#pvl-b")||{}).value||""; if(!a && !b) return; if(!a) a=b; if(!b) b=a; if(a>b){ if(src==="pvl-b") a=b; else b=a; } PVL.per="c"; PVL.a=a; PVL.b=b; PVL.open=new Set(); PVL.auto=1; pvLedgerDraw(); }
function pvLgTile(k){
  if(k==="all"){ if(PVL.f){ PVL.f=""; pvLedgerDraw(); return; } const ms=[...document.querySelectorAll("#pvl [data-pvo]")].map(b=>b.dataset.pvo), allOpen=ms.every(m=>PVL.open.has(m)); ms.forEach(m=>allOpen?PVL.open.delete(m):PVL.open.add(m)); pvLedgerDraw(); return; }
  if(k==="rs"){ PVL.bd=!PVL.bd; pvLedgerDraw(); return; }
  if(k==="clear"){ PVL.f=""; pvLedgerDraw(); return; }
  if(k==="mg"){ const f=PV(); f.v="cus"; f.cv="docs"; f.mf="all"; f.ms="lo"; f.q=pvCusName(PVL.cid); pvSetR(PVL.per==="all"?"all":PVL.a, PVL.per==="all"?"all":PVL.b); PVMG.n=50; saveLocal();
    const d=$("#fd-dcard"); if(d){ d.classList.add("out"); setTimeout(()=>{ try{ d.close(); }catch(x){} d.remove(); }, 200); } if(curTab!=="profit") showTab("profit"); pvDraw(); setTimeout(()=>{ const w=$("#pv-cus .pvtools"); if(w) w.scrollIntoView({behavior:"smooth", block:"start"}); }, 250); return; }
  if(PVL_F[k]){ PVL.f = PVL.f===k ? "" : k; PVL.auto=!!PVL.f; pvLedgerDraw(); const l=$("#pvl .pvlh"); if(l && PVL.f) l.scrollIntoView({behavior:"smooth", block:"nearest"}); } }

/* прибыль нарастающим итогом с 1-го числа месяца: по порядку накладных (дата, потом номер); у последней накладной дня — итог дня */
function pvCum(L){ let c=0, prev=""; [...L].reverse().forEach(x=>{ c=r2(c+x.profit); x._cum=c; x._de=0; });
  L.forEach(x=>{ if(x.j.date!==prev){ x._de=1; prev=x.j.date; } });
  L.forEach(x=>{ const d=fd(x.j.date); x._ct=x._de?`Прибыль с 1-го числа по ${d} включительно — итог на конец дня`:`Прибыль с 1-го числа по эту накладную (${d})`; }); }
/* оплата накладной: одно нажатие — «оплачена сегодня» (дата нажатия запоминается), ещё одно — снять отметку */
const pvDiff = (a, b) => Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
const pvPayDays = (j, p) => Math.max(0, pvDiff(j.date, p.d));
/* когда пришла оплата относительно накладной: «в день накладной» / «за 5 дней» / «предоплата за 4 дня до накладной» */
const pvPayTxt = (j, p) => { const d=pvDiff(j.date, p.d); return d>0 ? "за "+dnum(d) : d<0 ? "предоплата за "+dnum(-d) : "в день накладной"; };
function pvPayBtn(j){ const p=payOf(j);
  if(p.st==="paid"){ const d=pvPayDays(j,p); return `<button type="button" class="pvpay paid" data-pvpay="${j.id}" title="Оплачена ${fd(p.d)} — ${esc(pvPayTxt(j,p))}. Нажмите, чтобы снять отметку"><span>${pvIco("check")}Оплачена</span><small>${fdS(p.d)} · ${pvPayTxt(j,p)}</small></button>`; }
  const age=j.date>todayISO()?0:daysSince(j.date), cls=ageCls(age);
  return `<button type="button" class="pvpay ${p.st} ${cls}" data-pvpay="${j.id}" title="Нажмите, когда пришла оплата — сайт запомнит сегодняшнюю дату"><span><i></i>${p.st==="part"?"Частично":"Не оплачена"}</span><small>${p.st==="part"?"осталось "+fm(p.left):ageTxt(j.date)}</small></button>`; }
function pvLedgerRow(x){ const j=x.j, src=pvSrc(j), ed=PVL.ed===j.id, rs=r2(x.rev-x.tax);
  const chips = (src ? src.map(s=>`<span class="pvchip">${esc(s.n||"—")} <b>${fm(+s.s||0)}</b></span>`).join("")
    : x.miss ? `<span class="pvchip miss">+ вписать закупку</span>` : `<span class="pvchip prod" title="Закупка посчитана по товарам">по товарам <b>${fm(x.cost)}</b></span>`)+(x.exp?`<span class="pvchip" title="Прочие расходы: доставка, грузчики, телега">расходы <b>${fm(x.exp)}</b></span>`:"");
  return `<div class="pvr ${ed?"ed":""}" data-pvr="${j.id}"><div class="pvrl" role="button" tabindex="0" data-pve="${j.id}" aria-expanded="${ed}">
      <span class="pvd">${fd(j.date).slice(0,5)}</span><span class="pvn">№ ${esc(j.number)}</span><span class="num">${fm(x.rev)}</span><span class="num muted">${fm(rs)}</span><span class="pvsrcs">${chips}</span>${pvPayBtn(j)}<span class="num pvp ${x.profit<0?"neg":""}"><span>${fm(x.profit)}</span>${x._cum!=null?`<small class="pvcum${x._de?" de":""}${x._cum<0?" neg":""}" title="${esc(x._ct)}">с 1.${x.j.date.slice(5,7)} · ${fm(x._cum)}</small>`:""}</span></div>
    <div class="pvrx"><div>${ed?pvEditor(x):""}</div></div></div>`; }
function pvEditor(x){ const j=x.j, src=pvSrc(j)||[], rows=src.length?src:[{n:"",s:""}];
  return `<div class="pvedit"><div class="pvet"><b>Закупка по накладной № ${esc(j.number)}</b><span class="muted">от кого купили — и на какую сумму</span></div>
    <div class="pvsrc" id="pvsrc">${rows.map(pvSrcRow).join("")}</div>
    <div class="pvquick">${pvSrcNames().slice(0,8).map(n=>`<button type="button" class="pvq" data-pvs="add" data-n="${esc(n)}">+ ${esc(n)}</button>`).join("")}<button type="button" class="pvq ghost" data-pvs="add" data-n="">+ Другой</button></div>
    <div class="pvcalc" id="pvcalc"></div>
    <div class="pvea"><button type="button" class="btn pri" data-pvs="save">Сохранить</button><button type="button" class="btn ghost" data-pvs="cancel">Отмена</button>
      ${src.length?`<button type="button" class="btn ghost danger" data-pvs="clear">Убрать</button>`:""}<span style="flex:1"></span><button type="button" class="btn sm" data-pvs="prod" title="Закупка по каждому товару — как раньше">Подробно по товарам ›</button></div>
    ${src.length?"":x.miss?"":`<p class="muted pvhint">Сейчас закупка ${fm(x.cost)} ₽ посчитана по товарам. Если впишете суммы здесь — они заменят расчёт по товарам.</p>`}</div>`; }
const pvSrcRow = s => `<div class="pvsr"><input class="pvsn" list="pv-srcn" placeholder="От кого (Саид, Склад…)" value="${esc(s.n||"")}"><input class="pvss" inputmode="decimal" placeholder="0,00" value="${s.s!==""&&s.s!=null?esc(String(s.s).replace(".",",")):""}"><span>₽</span><button type="button" class="pvsx" data-pvs="del" aria-label="Убрать строку">×</button></div>`;
function pvEdRows(){ return [...document.querySelectorAll("#pvsrc .pvsr")].map(r=>({n:r.querySelector(".pvsn").value.trim(), s:num(r.querySelector(".pvss").value)})); }
function pvCalc(){ const el=$("#pvcalc"); if(!el) return; const j=D.journal.find(x=>x.id===PVL.ed); if(!j) return; const x=docProfit(j);
  const c=r2(pvEdRows().reduce((a,r)=>a+(+r.s||0),0)), p=r2(x.rev-x.tax-c-x.exp);
  el.innerHTML=`<div><small>Сумма</small><b>${fm(x.rev)}</b></div><div><small>На р/с</small><b>${fm(r2(x.rev-x.tax))}</b></div><div><small>Закупка${x.exp?" с расходами":""}</small><b>${fm(r2(c+x.exp))}</b>${x.exp?`<span>+ расходы ${fm(x.exp)}</span>`:""}</div><div class="pos"><small>Прибыль</small><b class="${p<0?"neg":""}">${fm(p)}</b><span>${pct(p,x.rev)}</span></div>`; }
function pvLedgerInput(e){ if(e.target.closest("#pvsrc")) pvCalc(); }
function pvLedgerChange(e){ if(e.target.id==="pvl-a" || e.target.id==="pvl-b") pvLgDates(e.target.id); }
function pvLedgerClick(e){
  const lp=e.target.closest("[data-pvlp]"); if(lp){ pvLgSet(lp.dataset.pvlp); return; }
  const lt=e.target.closest("[data-pvlt]"); if(lt){ pvLgTile(lt.dataset.pvlt); return; }
  const pb=e.target.closest("[data-pvpay]"); if(pb){ e.stopPropagation(); const j=D.journal.find(x=>x.id===pb.dataset.pvpay); if(!j) return; const p=payOf(j);
    if(p.st==="paid"){ setPay(j, 0); toast("info","Отметка об оплате снята","№ "+j.number+" снова ждёт оплату."); }
    else { setPay(j, p.tot, todayISO()); const d=Math.max(0,pvDiff(j.date,todayISO())); toast("ok","Оплачена","№ "+j.number+" · "+fm(p.tot)+" ₽ · "+(d?"через "+dnum(d)+" после накладной":"в день накладной")); }
    saveLocal(); const st=document.querySelector("#fd-dcard")?.scrollTop; pvLedgerDraw(); const dd=$("#fd-dcard"); if(dd&&st!=null) dd.scrollTop=st;
    const nb=document.querySelector(`[data-pvpay="${j.id}"]`); if(nb){ nb.classList.add("pop"); }
    if(curTab==="profit") drawProfit(); return; }
  const o=e.target.closest("[data-pvo]"); if(o){ const m=o.dataset.pvo; PVL.open.has(m)?PVL.open.delete(m):PVL.open.add(m); o.closest(".pvm").classList.toggle("op"); o.setAttribute("aria-expanded", PVL.open.has(m)); return; }
  const r=e.target.closest("[data-pve]"); if(r){ const id=r.dataset.pve; PVL.ed = PVL.ed===id ? "" : id; pvLedgerDraw(); if(PVL.ed){ pvCalc(); const row=document.querySelector(`[data-pvr="${id}"]`); setTimeout(()=>{ row&&row.scrollIntoView({block:"nearest", behavior:"smooth"}); const i=row&&row.querySelector(".pvss"); if(i && !i.value) row.querySelector(".pvsn").value ? i.focus() : row.querySelector(".pvsn").focus(); }, 60); } return; }
  const b=e.target.closest("[data-pvs]"); if(!b) return; const a=b.dataset.pvs, j=D.journal.find(x=>x.id===PVL.ed); if(!j) return;
  if(a==="add"){ const box=$("#pvsrc"), emp=[...box.querySelectorAll(".pvsr")].find(r=>!r.querySelector(".pvsn").value.trim() && !r.querySelector(".pvss").value.trim());
    if(emp){ emp.querySelector(".pvsn").value=b.dataset.n; } else box.insertAdjacentHTML("beforeend", pvSrcRow({n:b.dataset.n, s:""}));
    const row=emp||box.lastElementChild; row.classList.add("fresh"); (b.dataset.n ? row.querySelector(".pvss") : row.querySelector(".pvsn")).focus(); return; }
  if(a==="del"){ const row=b.closest(".pvsr"); if($("#pvsrc").children.length>1) row.remove(); else { row.querySelector(".pvsn").value=""; row.querySelector(".pvss").value=""; } pvCalc(); return; }
  if(a==="cancel"){ PVL.ed=""; pvLedgerDraw(); return; }
  if(a==="prod"){ const d=$("#fd-dcard"); if(d){ navStash(d); d._bye=1; d.classList.add("out"); setTimeout(()=>{ try{ d.close(); }catch(x){} d.remove(); NAV.pend&&(NAV.pend.at=Date.now()); zkPageOpen(j); }, 200); } return; }
  const dc=dcUpsert(j), L=dcLines(dc);
  if(a==="clear"){ delete L._src; delete L._oneAdd; dc.lines=JSON.stringify(L); dirty("doccosts", dc.id); logEv("Прибыль","Убрана быстрая закупка: накладная № "+j.number+" от "+fd(j.date)+" — "+jWho(j).main); saveLocal(); PVL.ed=""; pvLedgerDraw(); drawProfit(); toast("ok","Закупка убрана","Снова считается по товарам."); return; }
  if(a==="save"){ const rows=pvEdRows().filter(r=>r.n || r.s!=="");
    const bad=rows.find(r=>r.s==="" || isNaN(+r.s) || +r.s<0); if(bad){ toast("err","Проверьте сумму", (bad.n||"Строка")+": впишите сумму закупки."); return; }
    const noName=rows.find(r=>!r.n); if(noName){ toast("err","От кого закупка?","Впишите, например, «Саид» или «Склад»."); return; }
    if(!rows.length){ delete L._src; } else L._src=rows.map(r=>({n:r.n, s:String(r2(+r.s))})); delete L._oneAdd;   /* «от кого — сумма» — вся закупка накладной */
    dc.lines=JSON.stringify(L); dirty("doccosts", dc.id);
    logEv("Прибыль","Закупка по накладной № "+j.number+" от "+fd(j.date)+" — "+jWho(j).main+": "+(rows.length?rows.map(r=>r.n+" "+fm(+r.s)).join(", "):"убрана"));
    saveLocal(); PVL.ed=""; pvLedgerDraw(); drawProfit(); const x=docProfit(j); toast("ok","Закупка сохранена","№ "+j.number+": закупка "+fm(x.cost)+" ₽, прибыль "+fm(x.profit)+" ₽");
    const row=document.querySelector(`[data-pvr="${j.id}"]`); if(row) row.classList.add("saved"); }
}

/* ---------- Расходы и доходы ---------- */
/* «Расходы и доходы»: записи `pother` трёх видов — Расход, Доход (бизнес, с категориями) и Личное (без категории, kind = PO_PER).
   Личные в прибыль бизнеса не входят (poFor их не берёт). Итог месяца (pvFinTot): прибыль с накладных + доходы − расходы = «бизнес заработал»,
   − личные = «остаётся вам». Вид «Список | Календарь и сводка» (PV().fv: sheet / cal), фильтр по виду и дню, сравнение с прошлым месяцем, лимит личных (prefs.perLim), выгрузка в Excel. */
const pvKind = x => x.kind===PO_INC ? "inc" : x.kind===PO_PER ? "per" : "exp";
const PV_KN = {exp:"Расходы", inc:"Доходы", per:"Личные"};
const PV_PERC = {id:"__per", n:"Личное", i:"user", h:285, k:"per"};
const pvCatOf = x => pvKind(x)==="per" ? PV_PERC : pvCat(x.cat);
function pvFinTot(d1, d2){
  const docs=D.journal.filter(j=>j.snap && !isArch(j) && j.date>=d1 && j.date<=d2).map(docProfit);
  const dp=r2(docs.reduce((a,x)=>a+x.rev-x.cost-x.tax-x.exp,0)), miss=docs.filter(x=>x.miss).length;
  const L=pfArr("pother").filter(x=>x.date>=d1 && x.date<=d2), s=k=>r2(L.filter(x=>pvKind(x)===k).reduce((a,x)=>a+(+x.sum||0),0));
  const E=s("exp"), I=s("inc"), P=s("per"), B=r2(dp+I-E);
  const DL=docs.map(x=>{ const pr=r2(x.rev-x.cost-x.tax-x.exp), pay=payOf(x.j), fr=pay.tot>0?Math.min(1, pay.s/pay.tot):0, pd=r2(pr*fr);
    return {j:x.j, date:x.j.date, p:pr, paid:pd, due:r2(pr-pd), pay, st:pay.st, miss:x.miss}; });
  const dpPaid=r2(DL.reduce((a,x)=>a+x.paid,0));
  return {docs:docs.length, dp, dpPaid, dpDue:r2(dp-dpPaid), miss, E, I, P, B, R:r2(B-P), L, DL}; }
/* строка накладной в ленте: прибыль, оплачена (зелёная) или ждём оплату (светло-зелёная) */
function pvDocRow(x){ const j=x.j, c=cus(j.customerId), st=x.st, nm=(c.name?cusShort(c.name):"Заказчик");
  const sub = st==="paid" ? "оплачена"+(x.pay.d?" "+fdS(x.pay.d):"") : st==="part" ? "оплачено "+fm(x.pay.s)+" из "+fm(x.pay.tot) : "ждём оплату · "+ageTxt(j.date);
  return `<button type="button" class="pvit k-doc ${st==="paid"?"paid":"due"}" data-pvdoc="${esc(j.id)}"><span class="pvb pvdb ${st==="paid"?"paid":"due"}">${pvIco("box")}</span><span class="pvitn"><b>${esc(nm)} · № ${esc(j.number)}</b><small><span class="pvst ${st==="paid"?"paid":"due"}">${esc(sub)}</span> · продажа ${fm(x.pay.tot)}${x.miss?` · <em class="warn">без закупки</em>`:""}</small></span><span class="pvits ${st==="paid"?"pos":"due"}">${pvMoney(x.p,true)} ₽</span></button>`; }
const pvCmp = (now, was, good) => { if(!was || Math.abs(was)<0.5) return ""; const d=(now-was)/Math.abs(was)*100; if(Math.abs(d)<0.5) return `<span class="pvcmp">как в прошлом месяце</span>`;
  const up=d>0, ok=good==="up"?up:!up; return `<span class="pvcmp ${ok?"good":"bad"}">${up?"▲":"▼"} ${Math.abs(d).toFixed(0)}% к прошлому месяцу</span>`; };
/* «По категориям» и «Записи» в «Расходы и доходы» — свёрнуты по умолчанию (18.11.2026, просьба Даниила), у каждого свой порядок.
   Открытость и порядок — в PV(): fo.cats / fo.list, cs, ls (хранятся на устройстве). */
const PVCS=[["s","Больше сумма"],["u","Меньше сумма"],["n","Чаще"],["a","А–Я"]];
const PVLS=[["d","Новые"],["o","Старые"],["s","Больше сумма"],["u","Меньше сумма"]];
function pvFold(k, title, sum, sk, cur, opts, body){ const f=PV(), op=!!(f.fo||{})[k];
  return `<section class="pvfold${op?" open":""}" data-pvfo="${k}"><div class="pvfoh"><button type="button" class="pvfot" data-pvfold="${k}" aria-expanded="${op}"><span class="pvfott"><b>${title}</b><small>${sum}</small></span><i class="pvfoc" aria-hidden="true">⌄</i></button>
    <div class="pvfos" role="group" aria-label="Порядок"${op?"":" hidden"}>${opts.map(([v,l])=>`<button type="button" data-pvsort="${sk}:${v}" class="${cur===v?"on":""}" aria-pressed="${cur===v}">${l}</button>`).join("")}</div></div>
    <div class="pvfob"${op?"":" inert"}><div>${body}</div></div></section>`; }
function pvItRow(x, dt){ const k=pvKind(x), c=pvCatOf(x), s=+x.sum||0;
  return `<button type="button" class="pvit k-${k}" data-pvx="${esc(x.id)}">${pvBubble(c)}<span class="pvitn"><b>${esc(x.note||c.n)}</b><small>${dt?esc(fd(x.date).slice(0,5))+" · ":""}${k==="per"?`<span class="pvtag">личное</span>`:esc(c.n)}${x.supplierId?" · "+esc(supShort(sup(x.supplierId).name||"")):""}${x.by?" · "+esc(x.by):""}</small></span><span class="pvits ${k==="inc"?"pos":k==="per"?"per":"neg"}">${pvMoney(k==="inc"?s:-s,true)} ₽</span></button>`; }
const pvFoOpen = (k, on) => { const f=PV(); f.fo=f.fo||{}; f.fo[k]=on; saveLocal(); };
/* период «Расходы и доходы» — тот же, что в «По заказчикам» (PV().m или свои даты PV().cr), выбор календарём (18.11.2026) */
function pvFinR(){ const R=pvCusR(); return {R, d1:R.all?"0000":R.a, d2:R.all?"9999":R.b, mon:R.all?"all":R.cr?"":R.m}; }
let PVF_TODAY=false;   /* после обновления страницы «Расходы и доходы» — на сегодняшнем дне (04.12.2026) */
function pvFinDraw(){
  if(!PVF_TODAY && $("#pv-fin")){ PVF_TODAY=true; const p=PV(), t=todayISO(); if(p.m!==t.slice(0,7) || p.cr || p.fday!==t){ p.cr=null; p.m=t.slice(0,7); p.fday=t; if(p.fv==="cal") try{ pvFoOpen("list", true); }catch(e){} saveLocal(); } }
  const box=$("#pv-fin"), f=PV(), FR=pvFinR(), d1=FR.d1, d2=FR.d2, mon=FR.mon, cats=pvCats(); f.fk=f.fk||""; if(f.fv!=="sheet") f.fv="cal";   /* «Календарь» и «Сводка» — один вид (23.12.2026) */
  if(f.fday && (f.fday<d1 || f.fday>d2)) f.fday="";
  if(f.fv==="sheet"){ rslFrame("sheet", rslHtml()); return; }   /* вид «Список» — rsl_seg.js (23.12.2026) */
  const cal = !!mon && mon!=="all", T=pvFinTot(d1,d2), all=T.L;
  const W = mon && mon!=="all" ? (()=>{ const pm=pvShift(mon,-1), [a,b]=[pm+"-01", jIso(new Date(+pm.slice(0,4), +pm.slice(5,7), 0))]; return pvFinTot(a,b); })() : null;
  f.cs=f.cs||"s"; f.ls=f.ls||"d";
  const cSort=(a,b)=> f.cs==="n" ? b.n-a.n || b.s-a.s : f.cs==="a" ? String(a.c.n).localeCompare(String(b.c.n),"ru") : f.cs==="u" ? a.s-b.s : b.s-a.s;
  const by=(list)=>{ const m=new Map(); list.forEach(x=>{ const c=pvCat(x.cat); const k=c.id; if(!m.has(k)) m.set(k,{c, s:0, n:0}); const g=m.get(k); g.s+=(+x.sum||0); g.n++; }); return [...m.values()].sort(cSort); };
  const byNote=(list)=>{ const m=new Map(); list.forEach(x=>{ const k=(x.note||"Без описания").trim(), kk=k.toLowerCase(); if(!m.has(kk)) m.set(kk,{c:Object.assign({},PV_PERC,{id:kk,n:k}), s:0, n:0}); const g=m.get(kk); g.s+=(+x.sum||0); g.n++; }); return [...m.values()].sort((a,b)=>b.s-a.s).slice(0,8).sort(cSort); };
  const bars=(list, tot, kind)=> list.length ? list.map((g,i)=>`<button type="button" class="pvcb ${f.fcat===kind+":"+g.c.id?"on":""}" data-pvf="${kind}:${esc(g.c.id)}" style="--d:${i*40}ms">${pvBubble(g.c)}<span class="pvcbn"><b>${esc(g.c.n)}</b><small>${g.n} ${plural(g.n,["запись","записи","записей"])}</small></span><span class="pvcbs"><b>${fm(r2(g.s))}</b><small>${pct(g.s,tot)}</small></span><i class="pvcbb"><i style="width:${tot?Math.max(2,g.s/tot*100):0}%;background:${pvCol(g.c.h,.75)}"></i></i></button>`).join("") : `<p class="muted pvnone">Пока ничего</p>`;
  const inF = x => { const k=pvKind(x); if(f.fk && k!==f.fk) return false; if(cal && f.fday && x.date!==f.fday) return false;
    if(f.fcat){ const [fk,id]=f.fcat.split(":"); if(fk!==k) return false; if(k==="per") return (x.note||"Без описания").trim().toLowerCase()===id; return pvCat(x.cat).id===id; } return true; };
  const L=all.filter(inF).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const showDocs = !f.fcat && (!f.fk || f.fk==="inc"), DLs = showDocs ? T.DL.filter(x=>!(cal && f.fday) || x.date===f.fday) : [];
  const days=new Map(), dd=new Map(); L.forEach(x=>{ if(!days.has(x.date)) days.set(x.date,[]); days.get(x.date).push(x); });
  DLs.forEach(x=>{ if(!days.has(x.date)) days.set(x.date,[]); if(!dd.has(x.date)) dd.set(x.date,[]); dd.get(x.date).push(x); });
  const dayKeys=[...days.keys()].sort((a,b)=>a<b?1:a>b?-1:0);
  const fc = f.fcat ? (f.fcat.startsWith("per:") ? Object.assign({},PV_PERC,{n:(all.find(x=>pvKind(x)==="per" && (x.note||"Без описания").trim().toLowerCase()===f.fcat.slice(4))||{}).note||"Личное"}) : pvCat(f.fcat.split(":")[1])) : null;
  const nd = !mon ? Math.max(0, Math.round((pvIsoD(d2<todayISO()?d2:todayISO())-pvIsoD(d1))/864e5)+1) : mon==="all" ? 0 : mon===todayISO().slice(0,7) ? +todayISO().slice(8,10) : mon<todayISO().slice(0,7) ? new Date(+mon.slice(0,4), +mon.slice(5,7), 0).getDate() : 0;
  const lim=+(getPrefs().perLim||0), limP = lim>0 ? Math.min(100, T.P/lim*100) : 0;
  const nDocs=T.DL.filter(x=>!cal || !f.fday || x.date===f.fday).length, cnt=k=>all.filter(x=>pvKind(x)===k && (!cal || !f.fday || x.date===f.fday)).length + (k==="inc"?nDocs:0);
  const row=(lbl, v, sub, cls, w, fk)=>`<div class="pvfr ${cls||""}${fk?" go":""}"${fk?` data-pvflow="${fk}" role="button" tabindex="0" title="Подробнее: ${esc(lbl)}"`:""}><span class="pvfl">${lbl}${sub?`<small>${sub}</small>`:""}</span><b>${pvMoney(v,true)}${fk?`<i class="pvfgo" aria-hidden="true">›</i>`:""}</b><i class="pvfb"><i style="--w:${w}%"></i></i></div>`;
  const mx=Math.max(1, Math.abs(T.dp), T.I, T.E, T.P, Math.abs(T.B));
  /* дашборд (15.12.2026, pfd_seg.js): три прибыли, график, «Требует внимания», бюджет, деньги на 30 дней, день рядом с календарём, таблица */
  const PR=pvdPrev(d1, d2, mon), WW=W || (PR ? pvFinTot(PR[0], PR[1]) : null), P=pvdProfit(T), WP=WW ? pvdProfit(WW) : null, C=pvdCash();
  f.fo=f.fo||{}; if(f.fo.calc===undefined) f.fo.calc=true; f.lt=f.lt==="tbl"?"tbl":"feed";
  const ltSeg=`<div class="fdseg pvdlts" role="group" aria-label="Вид записей"><i style="--x:${f.lt==="tbl"?"100%":"0%"}"></i><button type="button" data-pvdlt="feed" class="${f.lt!=="tbl"?"on":""}" aria-pressed="${f.lt!=="tbl"}">${pvIco("list")}Лента</button><button type="button" data-pvdlt="tbl" class="${f.lt==="tbl"?"on":""}" aria-pressed="${f.lt==="tbl"}">${pvIco("table")}Таблица</button></div>`;
  rslFrame("cal", `${rslNar()?`<div class="pvacts rslmt">${rslAi()}${rslTools()}</div>`:""}
    ${D.poSrv?"":`<p class="note">Пока скрипт таблицы старый, записи хранятся только на этом устройстве. <button type="button" class="btn sm" id="srvOldHow">Как обновить</button></p>`}
    ${pvCatOk()?"":`<p class="note">Категории начнут сохраняться после обновления скрипта таблицы (Code.gs, версия 15). <button type="button" class="btn sm" id="srvOldHow">Как обновить</button></p>`}
    ${pvdKpi(T, P, WW, WP)}
    <div class="pvdg2 top">${pvdChart(d1, d2, mon)}${pvdAttn(T, P, C)}</div>
    ${cal ? `<div class="pvdcw">${pvFinCal(all.filter(x=>!f.fk || pvKind(x)===f.fk), mon, !f.fk || f.fk==="inc" ? T.DL : [])}${pvdDayPanel(T)}</div>` : `<p class="muted bncalno">Календарь по дням виден, когда выбран один месяц. <button type="button" class="pvlink" data-pvcm>Показать этот месяц</button></p>`}
    <div class="pvdg2">${pvdBudget(mon)}${pvdCashHtml(C)}</div>
    ${pvFold("calc", "Как посчитано", `бизнес заработал <b class="${T.B<0?"neg":"pos"}">${pvMoney(T.B,true)}</b> · остаётся вам <b class="${T.R<0?"neg":""}">${pvMoney(T.R,true)}</b>`, "", "", [], `<div class="pvsum2">
      <div class="pvflow">
        ${row("Прибыль с накладных", T.dp, T.docs+" "+plural(T.docs,["накладная","накладные","накладных"])+" · после закупки и налога"+(T.miss?` · <button type="button" class="pvmiss" data-pvmiss title="Открыть эти накладные во вкладке «Закупка» и заполнить">без закупки: ${T.miss} ›</button>`:"")+(T.docs?`<span class="pvpd"><span class="paid"><i></i>оплачено ${fm(T.dpPaid)}</span><span class="due"><i></i>ждём оплату ${fm(T.dpDue)}</span></span>`:""), T.dp<0?"neg":"pos", Math.abs(T.dp)/mx*100, "doc")}
        ${row("Прочие доходы", T.I, "", "pos", T.I/mx*100, "inc")}
        ${row("Расходы", -T.E, "", "neg", T.E/mx*100, "exp")}
        <div class="pvfr tot"><span class="pvfl">Бизнес заработал${W?pvCmp(T.B,W.B,"up"):""}</span><b class="${T.B<0?"neg":""}">${pvMoney(T.B,true)}</b></div>
        ${row("Личные расходы", -T.P, "", "per", T.P/mx*100, "per")}
        ${T.miss?`<p class="pvdcalcn">В «Бизнес заработал» у ${T.miss} ${plural(T.miss,["накладной","накладных","накладных"])} без закупки не вписанные цены считаются как 0 — поэтому здесь больше, чем «Ожидаемая» и «Предварительная» вверху.</p>`:""}
      </div>
      <div class="pvres ${T.R<0?"neg":""}"><small>Остаётся вам</small><b>${pvMoney(T.R,true)} <em>₽</em></b><span>бизнес заработал ${fm(T.B)} − личные ${fm(T.P)}</span>${W?pvCmp(T.R,W.R,"up"):""}
        ${nd?`<div class="pvavg"><div><small>В среднем за день</small></div><div><span>бизнес</span><b class="${T.B<0?"neg":""}">${pvMoney(r2(T.B/nd),true)}</b></div><div><span>личные</span><b class="per">${fm(r2(T.P/nd))}</b></div>${W&&W.P>0?`<div><span>личные в прошлом месяце</span><b>${fm(W.P)}</b></div>`:""}</div>`:""}
        <div class="pvlim ${lim&&T.P>lim?"over":""}">${lim?`<div class="pvlimt"><span>Личные: <b>${fm(T.P)}</b> из ${fm(lim)} ₽</span><button type="button" class="pvlink" data-pva="lim">изменить</button></div><i class="pvlimb"><i style="--w:${limP}%"></i></i><small>${T.P>lim?"лимит превышен на "+fm(r2(T.P-lim))+" ₽":"можно ещё "+fm(r2(lim-T.P))+" ₽"}</small>`:`<button type="button" class="pvlink" data-pva="lim">+ Задать лимит личных трат на месяц</button>`}</div></div>
    </div>`)}
    ${pvFold("cats", "По категориям", `<span class="neg">расходы ${fm(r2(T.E))}</span> · <span class="pos">доходы ${fm(r2(T.I))}</span> · <span class="per">личные ${fm(r2(T.P))}</span>`, "cs", f.cs, PVCS,
      `<div class="pvcats three"><div><h3>Расходы по категориям</h3>${bars(by(all.filter(x=>pvKind(x)==="exp")),T.E,"exp")}</div><div><h3>Доходы по категориям</h3>${bars(by(all.filter(x=>pvKind(x)==="inc")),T.I,"inc")}</div><div><h3>Личные — на что</h3>${bars(byNote(all.filter(x=>pvKind(x)==="per")),T.P,"per")}</div></div>`)}
    ${pvFold("list", "Записи", `${L.length+DLs.length} ${plural(L.length+DLs.length,["запись","записи","записей"])}`, "ls", f.ls, PVLS, `
    <div class="pvdlbar"><div class="pfchips pvfk">${[["","Все",all.filter(x=>!cal || !f.fday || x.date===f.fday).length+nDocs],["exp","Расходы",cnt("exp")],["inc","Доходы",cnt("inc")],["per","Личные",cnt("per")]].map(([k,l,n])=>`<button type="button" data-pvfk="${k}" class="${f.fk===k?"on":""} k-${k||"all"}" aria-pressed="${f.fk===k}">${l}<i>${n}</i></button>`).join("")}</div>${ltSeg}</div>
    ${cal && f.fday?`<div class="pvfilt">Показан день: <b>${esc(pvDay(f.fday))}</b><button type="button" class="btn ghost sm" data-pvall>Весь месяц ×</button></div>`:""}
    ${fc?`<div class="pvfilt">Показано: ${pvBubble(fc)} <b>${esc(fc.n)}</b><button type="button" class="btn ghost sm" data-pvf="">Показать всё ×</button></div>`:""}
    ${f.lt==="tbl" ? pvdTable(L, DLs) : `<div class="pvlist">${days.size && (f.ls==="s"||f.ls==="u") ? (()=>{ const R=[...L.map(x=>({x, v:Math.abs(+x.sum||0)})), ...DLs.map(x=>({d:x, v:Math.abs(x.p)}))].sort((a,b)=>f.ls==="u"?a.v-b.v:b.v-a.v);
        return `<div class="pvday">${R.map(r=>r.d?pvDocRow(r.d):pvItRow(r.x, true)).join("")}</div>`; })() : days.size ? (f.ls==="o"?dayKeys.reverse():dayKeys).map((d,di)=>{ const xs=days.get(d), ds=dd.get(d)||[], t=r2(xs.reduce((a,x)=>a+(pvKind(x)==="inc"?1:-1)*(+x.sum||0),0)+ds.reduce((a,x)=>a+x.p,0));
      return `<div class="pvday" style="--d:${Math.min(di,10)*35}ms"><div class="pvdh"><b>${pvDay(d)}</b><span class="${t<0?"neg":ds.some(x=>x.st!=="paid")?"due":"pos"}">${pvMoney(t,true)} ₽</span></div>${ds.map(pvDocRow).join("")}${xs.map(x=>pvItRow(x)).join("")}</div>`; }).join("")
      : `<div class="pvempty">${pvIco("receipt","big")}<b>${all.length?"Здесь записей нет":"За этот месяц записей нет"}</b><small>${all.length?"Выберите другой фильтр или день.":"Нажмите «− Расход», «+ Доход» или «Личное», чтобы добавить."}</small></div>`}</div>`}`)}`);
}
/* ---------- поиск по расходам и доходам: «бензин» — когда и сколько. Ищет в «на что», категории, виде (расход/доход/личное), сумме и авторе.
   Слова — по началу и без окончаний («бензина» найдёт «Бензин АИ-95»), ё = е. По умолчанию — за всё время, можно сузить до выбранного месяца. ---------- */
let PVFS={q:"", sc:"all", m:"", c:""};
const pvFsN = v => String(v||"").toLowerCase().replace(/ё/g,"е");
const pvFsStem = t => /^\d/.test(t) ? t : t.length>=7 ? t.slice(0,-2) : t.length>=5 ? t.slice(0,-1) : t;
const pvFsToks = q => pvFsN(q).split(/[\s,.;:!?«»"()]+/).filter(Boolean).map(pvFsStem);
function pvFsHay(x){ const k=pvKind(x), c=pvCatOf(x); return pvFsN([x.note||"", k==="per"?"личное личные":c.n, k==="inc"?"доход доходы":k==="per"?"":"расход расходы", x.by||"", String(Math.round(+x.sum||0)), String(+x.sum||0).replace(".",",")].join(" ")); }
function pvFsHit(hay, T){ const W=hay.split(/[\s\-–—,.;:()«»"\/]+/).filter(Boolean); return T.every(t=>W.some(w=>w.startsWith(t)) || (t.length>=3 && hay.includes(t))); }
function pvFsFind(q, sc){ const T=pvFsToks(q); if(!T.length) return []; const FR=pvFinR(), [d1,d2]=sc==="mon"&&!FR.R.all?[FR.d1,FR.d2]:["0000","9999"];
  return pfArr("pother").filter(x=>x.date>=d1 && x.date<=d2 && pvFsHit(pvFsHay(x), T)).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0); }
function pvFsMark(text, q){ let h=esc(text); const T=pvFsToks(q).filter(t=>t.length>=2); if(!T.length) return h;
  const re=new RegExp("("+T.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/е/g,"[её]")).join("|")+")","gi"); return h.replace(re,"<mark>$1</mark>"); }
function pvFsDraw(){ const out=$("#pv-fsr"), main=$("#pv-fmain"); if(!out||!main) return; const q=PVFS.q.trim(), x=$("#pv-fin [data-pvfs=clear]"); if(x) x.hidden=!PVFS.q;
  if(!q){ out.innerHTML=""; main.hidden=false; return; } main.hidden=true;
  const FR=pvFinR(), mon=FR.mon, canMon=!FR.R.all; if(!canMon) PVFS.sc="all";
  const all=pvFsFind(q, PVFS.sc), allT=PVFS.sc==="mon"?pvFsFind(q,"all"):all;
  /* по месяцам и категориям — из всех найденных; ниже список с учётом выбранного месяца/категории */
  const bm=new Map(), bc=new Map(); all.forEach(x=>{ const m=x.date.slice(0,7), k=pvKind(x), c=pvCatOf(x), ck=k+":"+(k==="per"?"__per":c.id), v=(k==="inc"?1:-1)*(+x.sum||0);
    if(!bm.has(m)) bm.set(m,{m, s:0, out:0, inc:0, n:0}); const g=bm.get(m); g.s+=v; g.n++; if(k!=="inc") g.out+=+x.sum||0; else g.inc+=+x.sum||0;
    if(!bc.has(ck)) bc.set(ck,{k:ck, c, kind:k, s:0, n:0}); const h=bc.get(ck); h.s+=+x.sum||0; h.n++; });
  if(PVFS.m && !bm.has(PVFS.m)) PVFS.m=""; if(PVFS.c && !bc.has(PVFS.c)) PVFS.c="";
  const L=all.filter(x=>(!PVFS.m || x.date.slice(0,7)===PVFS.m) && (!PVFS.c || (pvKind(x)+":"+(pvKind(x)==="per"?"__per":pvCatOf(x).id))===PVFS.c));
  const sOut=r2(L.filter(x=>pvKind(x)!=="inc").reduce((a,x)=>a+(+x.sum||0),0)), sExp=r2(L.filter(x=>pvKind(x)==="exp").reduce((a,x)=>a+(+x.sum||0),0)), sPer=r2(sOut-sExp), sIn=r2(L.filter(x=>pvKind(x)==="inc").reduce((a,x)=>a+(+x.sum||0),0));
  const nOut=L.filter(x=>pvKind(x)!=="inc").length, last=L[0], first=L[L.length-1];
  const scope=canMon?`<div class="fdseg pvfssc" role="group" aria-label="Где искать"><i style="--x:${PVFS.sc==="mon"?"100%":"0%"}"></i><button type="button" data-pvfs="sc:all" class="${PVFS.sc==="all"?"on":""}" aria-pressed="${PVFS.sc==="all"}">За всё время</button><button type="button" data-pvfs="sc:mon" class="${PVFS.sc==="mon"?"on":""}" aria-pressed="${PVFS.sc==="mon"}">${esc(pvMon(mon))}</button></div>`:"";
  if(!all.length){ out.innerHTML=`<div class="pvfs"><div class="pvfsh"><div><h3>«${esc(q)}»</h3><small class="muted">ничего не нашлось${PVFS.sc==="mon"?" в "+esc(pvMon(mon).toLowerCase()):""}</small></div>${scope}</div>
    <div class="pvempty">${pvIco("search","big")}<b>Ничего не нашлось</b><small>${PVFS.sc==="mon"&&allT.length?`За всё время — ${allT.length} ${plural(allT.length,["запись","записи","записей"])}. <button type="button" class="pvlink" data-pvfs="sc:all">Показать</button>`:"Попробуйте короче: «бенз» вместо «бензин на трассе», или название категории."}</small></div></div>`; return; }
  const anyOut=[...bm.values()].some(g=>g.out>0), mv=g=>anyOut?g.out:g.inc, mx=Math.max(1,...[...bm.values()].map(mv)), months=[...bm.values()].sort((a,b)=>a.m<b.m?1:-1);
  const days=new Map(); L.forEach(x=>{ if(!days.has(x.date)) days.set(x.date,[]); days.get(x.date).push(x); });
  const tile=(lbl,v,sub,cls,attr)=>`<${attr?"button type=\"button\" "+attr:"div"} class="pvfst ${cls||""}"><small>${lbl}</small><b>${v}</b>${sub?`<span>${sub}</span>`:""}</${attr?"button":"div"}>`;
  out.innerHTML=`<div class="pvfs">
    <div class="pvfsh"><div><h3>«${esc(q)}»</h3><small class="muted">${L.length} ${plural(L.length,["запись","записи","записей"])}${first?` · ${first===last?fd(last.date):fd(first.date)+" — "+fd(last.date)}`:""}${PVFS.m||PVFS.c?` · <button type="button" class="pvlink" data-pvfs="reset">все найденные (${all.length})</button>`:""}</small></div>${scope}</div>
    <div class="pvfsts">
      ${nOut?tile("Потрачено", `−${fm(sOut)} ₽`, sExp&&sPer?`расходы ${fm(sExp)} · личные ${fm(sPer)}`:nOut+" "+plural(nOut,["раз","раза","раз"]), "neg"):""}
      ${sIn?tile("Получено", `+${fm(sIn)} ₽`, L.length-nOut+" "+plural(L.length-nOut,["раз","раза","раз"]), "pos"):""}
      ${nOut>1?tile("В среднем за раз", `${fm(r2(sOut/nOut))} ₽`, months.length>1&&!PVFS.m?`≈ ${fm(r2(sOut/months.length))} ₽ в месяц`:""):""}
      ${last?tile("Последний раз", fd(last.date), `${pvMoney(pvKind(last)==="inc"?+last.sum:-last.sum,true)} ₽ · ${esc(last.note||pvCatOf(last).n)} ›`, "lnk", `data-pvx="${esc(last.id)}"`):""}
    </div>
    ${months.length>1?`<div class="pvfsm"><h4>По месяцам <small class="muted">нажмите — останется только этот месяц</small></h4>${months.map((g,i)=>`<button type="button" class="pvfsmr${PVFS.m===g.m?" on":""}" data-pvfs="m:${g.m}" aria-pressed="${PVFS.m===g.m}" style="--d:${Math.min(i,10)*30}ms"><span>${esc(pvMon(g.m))}</span><small>${g.n} ${plural(g.n,["запись","записи","записей"])}</small><i class="pvfsbar"><i class="${anyOut?"neg":"pos"}" style="--w:${mv(g)>0?Math.max(3,mv(g)/mx*100):0}%"></i></i><b class="${anyOut?"neg":"pos"}">${anyOut?(g.out?"−"+fm(r2(g.out)):"—"):"+"+fm(r2(g.inc))}${anyOut&&g.inc?`<em>+${fm(r2(g.inc))}</em>`:""}</b></button>`).join("")}</div>`:""}
    ${bc.size>1?`<div class="pvfsc">${[...bc.values()].sort((a,b)=>b.s-a.s).map(g=>`<button type="button" class="pvfscb${PVFS.c===g.k?" on":""}" data-pvfs="c:${esc(g.k)}" aria-pressed="${PVFS.c===g.k}">${pvBubble(g.c)}<span>${esc(g.c.n)}</span><b>${fm(r2(g.s))}</b><small>${g.n}</small></button>`).join("")}</div>`:""}
    <div class="pvlist">${[...days.keys()].map((d,di)=>{ const xs=days.get(d), t=r2(xs.reduce((a,x)=>a+(pvKind(x)==="inc"?1:-1)*(+x.sum||0),0));
      return `<div class="pvday" style="--d:${Math.min(di,10)*30}ms"><div class="pvdh"><b>${pvDay(d)}</b><span class="${t<0?"neg":"pos"}">${pvMoney(t,true)} ₽</span></div>${xs.map(x=>{ const k=pvKind(x), c=pvCatOf(x), sm=+x.sum||0;
        return `<button type="button" class="pvit k-${k}" data-pvx="${esc(x.id)}">${pvBubble(c)}<span class="pvitn"><b>${pvFsMark(x.note||c.n, q)}</b><small>${k==="per"?`<span class="pvtag">личное</span>`:pvFsMark(c.n, q)}${x.by?" · "+esc(x.by):""}</small></span><span class="pvits ${k==="inc"?"pos":k==="per"?"per":"neg"}">${pvMoney(k==="inc"?sm:-sm,true)} ₽</span></button>`; }).join("")}</div>`; }).join("")}</div>
    <div class="pvfsf"><button type="button" class="btn ghost sm" data-pvfs="xls">${pvIco("doc")}Найденное в Excel</button></div></div>`; }
async function pvFsXls(){ const q=PVFS.q.trim(); const L=pvFsFind(q, PVFS.sc).filter(x=>(!PVFS.m || x.date.slice(0,7)===PVFS.m) && (!PVFS.c || (pvKind(x)+":"+(pvKind(x)==="per"?"__per":pvCatOf(x).id))===PVFS.c)).reverse(); if(!L.length) return;
  try{ const X=await loadXLSX(), tot=r2(L.reduce((a,x)=>a+(pvKind(x)==="inc"?1:-1)*(+x.sum||0),0));
    const aoa=[["Поиск «"+q+"» — расходы и доходы"],[],["Дата","Вид","Категория","На что / откуда","Сумма, ₽","Кто добавил"], ...L.map(x=>{ const k=pvKind(x); return [fd(x.date), k==="inc"?"Доход":k==="per"?"Личное":"Расход", k==="per"?"":pvCat(x.cat).n, x.note||"", (k==="inc"?1:-1)*(+x.sum||0), x.by||""]; }), [], ["","","","Итого","",""].map((v,i)=>i===4?tot:v)];
    const ws=X.utils.aoa_to_sheet(aoa); ws["!cols"]=[{wch:11},{wch:9},{wch:18},{wch:40},{wch:13},{wch:12}]; const wb=X.utils.book_new(); X.utils.book_append_sheet(wb,ws,"Найдено");
    X.writeFile(wb,"Поиск «"+q.replace(/[\\/:*?"<>|]/g,"")+"».xlsx"); toast("ok","Excel скачан", L.length+" "+plural(L.length,["запись","записи","записей"])+".");
  }catch(e){ toast("err","Не получилось выгрузить", e.message); } }
function pvFinCal(list, ym, dl){
  const f=PV(), y=+ym.slice(0,4), m=+ym.slice(5,7), days=new Date(y,m,0).getDate(), first=(new Date(y,m-1,1).getDay()+6)%7, t=todayISO(), by={}, bd={}, cells=[];
  list.forEach(x=>{ (by[x.date]=by[x.date]||[]).push(x); }); (dl||[]).forEach(x=>{ (bd[x.date]=bd[x.date]||[]).push(x); });
  for(let i=0;i<first;i++) cells.push(`<span class="zkc-e" aria-hidden="true"></span>`);
  for(let d=1; d<=days; d++){ const iso=ym+"-"+String(d).padStart(2,"0"), I=by[iso]||[], wd=(first+d-1)%7;
    const G=bd[iso]||[];
    if(!I.length && !G.length){ cells.push(`<button type="button" class="zkc-d empty pvcd${iso===f.fday?" sel":""}${iso===t?" today":""}${wd>4?" we":""}" data-pvday="${iso}" data-pvnew="1" title="Добавить запись на ${fd(iso)}"><i>${d}</i><span class="pvcplus">+</span></button>`); continue; }
    const net=r2(I.reduce((a,x)=>a+(pvKind(x)==="inc"?1:-1)*(+x.sum||0),0)+G.reduce((a,x)=>a+x.p,0)), due=G.some(x=>x.st!=="paid"), n=I.length+G.length;
    const dcls = G.length ? (due ? " ddue" : " dok") : "";
    const dots=G.map(x=>`<b class="k-${x.st==="paid"?"inc":"due"}"></b>`).concat(I.map(x=>`<b class="k-${pvKind(x)}"></b>`)), dt=dots.slice(0,8).join("")+(dots.length>8?`<em>+${dots.length-8}</em>`:"");
    cells.push(`<button type="button" class="zkc-d pvcd has${dcls}${iso===f.fday?" sel":""}${iso===t?" today":""}${wd>4?" we":""}" data-pvday="${iso}" aria-pressed="${iso===f.fday}" title="${esc(fd(iso)+": "+(G.length?G.length+" "+plural(G.length,["накладная","накладные","накладных"])+(due?" (ждём оплату)":" (оплачено)")+", ":"")+(I.length?I.length+" "+plural(I.length,["запись","записи","записей"])+", ":"")+"итого "+pvMoney(net,true)+" ₽")}"><i>${d}</i><span class="zkc-s pvcs ${net<0?"neg":due?"due":"pos"}"><span class="pvcl">${pvMoney(Math.round(net),true).replace(/,00$/,"")}</span><span class="pvcsh">${(net<0?"−":"+")+(Math.abs(net)>=1000?String(+(Math.abs(net)/1000).toFixed(Math.abs(net)<10000?1:0)).replace(".",",")+"к":Math.round(Math.abs(net)))}</span></span><span class="zkc-n">${G.length?G.length+" нак.":""}${G.length&&I.length?" · ":""}${I.length?I.length+" зап.":""}</span><span class="zkc-dots">${dt}</span></button>`); }
  return `<div class="bncal pvcal"><div class="zkc-h"><span class="zkc-leg"><span><b class="k-inc"></b>доход получен</span><span><b class="k-due"></b>ждём оплату</span><span><b class="k-exp"></b>расход</span><span><b class="k-per"></b>личное</span></span></div>
    <div class="zkc-w">${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(x=>`<span>${x}</span>`).join("")}</div><div class="zkc-g">${cells.join("")}</div>
    ${f.fday?`<p class="zkc-f">Показаны записи за <b>${fd(f.fday)}</b> · <button type="button" class="btn ghost sm" data-pvday="${f.fday}">Весь месяц</button> <button type="button" class="btn ghost sm" data-pvday="${f.fday}" data-pvnew="1">+ Запись на этот день</button></p>`:`<p class="zkc-f muted">Доход — прибыль с накладных по дню поставки: зелёный — деньги пришли, светло-зелёный — товар отвезли, ждём оплату. Нажмите на день — ниже останутся его записи; пустой день — сразу новая запись.</p>`}</div>`;
}
async function pvFinXls(){
  try{ const X=await loadXLSX(), FR=pvFinR(), d1=FR.d1, d2=FR.d2, m=FR.mon, L=pfArr("pother").filter(x=>x.date>=d1 && x.date<=d2).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
    if(!L.length){ toast("info","Нечего выгружать","За этот период записей нет."); return; }
    const T=pvFinTot(d1,d2), aoa=[["Расходы и доходы — "+(m==="all"?"все месяцы":FR.R.lab)],[],["Дата","Вид","Категория","На что / откуда","ИП","Сумма, ₽","Кто добавил"],
      ...L.map(x=>{ const k=pvKind(x); return [fd(x.date), k==="inc"?"Доход":k==="per"?"Личное":"Расход", k==="per"?"":pvCat(x.cat).n, x.note||"", x.supplierId?(sup(x.supplierId).name||""):"Общие", (k==="inc"?1:-1)*(+x.sum||0), x.by||""]; }),
      [],["","","","Прибыль с накладных","",T.dp],["","","","Прочие доходы","",T.I],["","","","Расходы","",-T.E],["","","","Бизнес заработал","",T.B],["","","","Личные","",-T.P],["","","","Остаётся","",T.R]];
    const ws=X.utils.aoa_to_sheet(aoa); ws["!cols"]=[{wch:11},{wch:9},{wch:18},{wch:40},{wch:30},{wch:13},{wch:12}];
    const wb=X.utils.book_new(); X.utils.book_append_sheet(wb,ws,"Записи"); X.writeFile(wb,"Расходы и доходы — "+(m==="all"?"все месяцы":pvMon(m))+".xlsx");
    toast("ok","Excel скачан", L.length+" "+plural(L.length,["запись","записи","записей"])+" — ищите в «Загрузках».");
  }catch(e){ toast("err","Не получилось выгрузить", e.message); } }
function pvLimOpen(){ const lim=+(getPrefs().perLim||0);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Личные траты</div><h3>Лимит на месяц</h3><div class="dc-sub">Сколько вы готовы тратить на себя за месяц. Сайт покажет, сколько ещё можно, и подсветит, если вышли за лимит.</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvform"><label class="pvsum"><span>Лимит</span><input id="pvl-sum" inputmode="decimal" placeholder="0" value="${lim?esc(pvGrp(String(lim))):""}" autocomplete="off"><em>₽</em></label>
    <div class="pvea"><button type="button" class="btn pri" data-pvl="save">Сохранить</button><button type="button" class="btn ghost" data-dc="close">Отмена</button><span style="flex:1"></span>${lim?`<button type="button" class="btn ghost danger" data-pvl="off">Убрать лимит</button>`:""}</div></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvi-d");
  const go=off=>{ const v=off?0:+num($("#pvl-sum").value)||0; const p=getPrefs(); if(v>0) p.perLim=r2(v); else delete p.perLim; setPrefs(p,true); pvCloseCard(); pvFinDraw(); toast("ok", v>0?"Лимит сохранён":"Лимит убран", v>0?fm(v)+" ₽ в месяц":""); };
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-pvl]"); if(b) go(b.dataset.pvl==="off"); });
  d.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.id==="pvl-sum"){ e.preventDefault(); go(false); } });
  setTimeout(()=>{ const s=$("#pvl-sum"); if(s){ s.focus(); s.select(); } }, 60); }
function pvFinClick(e){
  if(typeof rslClick==="function" && rslClick(e)) return;
  if(typeof pvdClick==="function" && pvdClick(e)) return;
  const fs=e.target.closest("[data-pvfs]"); if(fs){ const a=fs.dataset.pvfs;
    if(a==="clear"){ PVFS={q:"", sc:"all", m:"", c:""}; const i=$("#pv-fsq"); if(i){ i.value=""; i.focus(); } pvFsDraw(); return; }
    if(a==="xls"){ pvFsXls(); return; } if(a==="reset"){ PVFS.m=""; PVFS.c=""; pvFsDraw(); return; }
    if(a.startsWith("sc:")){ PVFS.sc=a.slice(3); PVFS.m=""; PVFS.c=""; } else if(a.startsWith("m:")){ PVFS.m = PVFS.m===a.slice(2) ? "" : a.slice(2); } else if(a.startsWith("c:")){ PVFS.c = PVFS.c===a.slice(2) ? "" : a.slice(2); }
    pvFsDraw(); return; }
  const fo=e.target.closest("[data-pvfold]"); if(fo){ const k=fo.dataset.pvfold, sec=fo.closest(".pvfold"), on=!sec.classList.contains("open"); pvFoOpen(k, on);
    sec.classList.toggle("open", on); fo.setAttribute("aria-expanded", on); sec.querySelector(".pvfob").inert=!on; sec.querySelector(".pvfos").hidden=!on; return; }
  const so=e.target.closest("[data-pvsort]"); if(so){ const [k,v]=so.dataset.pvsort.split(":"); PV()[k]=v; saveLocal(); pvFinDraw(); return; }
  const m=e.target.closest("[data-pvm]"); if(m){ pvMonClick(m); return; }
  const v=e.target.closest("[data-pvv]"); if(v){ rslGo(v.dataset.pvv); return; }
  if(e.target.closest("[data-pvall]")){ PV().fday=""; saveLocal(); pvFinDraw(); return; }
  if(e.target.closest("[data-pvcm]")){ const f=PV(), t=todayISO(); f.cr=null; f.m=t.slice(0,7); f.fday=t; saveLocal(); pvFinDraw(); return; }
  const dy=e.target.closest("[data-pvday]"); if(dy){ const f=PV(), iso=dy.dataset.pvday; if(dy.dataset.pvnew){ pvItemOpen(null, f.fk||"exp", iso); return; } f.fday = f.fday===iso ? "" : iso; if(f.fday) pvFoOpen("list", true); saveLocal(); pvFinDraw(); return; }
  const fk=e.target.closest("[data-pvfk]"); if(fk){ const f=PV(); f.fk=fk.dataset.pvfk; if(f.fcat && f.fk && !f.fcat.startsWith(f.fk+":")) f.fcat=""; saveLocal(); pvFinDraw(); return; }
  const f=e.target.closest("[data-pvf]"); if(f){ const k=f.dataset.pvf; PV().fcat = PV().fcat===k ? "" : k; if(PV().fcat){ pvFoOpen("list", true); setTimeout(()=>{ const l=$('#pv-fin [data-pvfo="list"]'); if(l) l.scrollIntoView({behavior:"smooth", block:"start"}); }, 60); } saveLocal(); pvFinDraw(); return; }
  const a=e.target.closest("[data-pva]"); if(a){ const k=a.dataset.pva; if(k==="cats") pvCatsOpen(); else if(k==="hist") pvHistOpen(); else if(k==="xls") pvFinXls(); else if(k==="lim") pvLimOpen(); else { const f=PV(); pvItemOpen(null, k, f.fv==="cal" && f.fday ? f.fday : undefined); } return; }   /* выбран день в календаре — новая запись сразу на этот день (04.12.2026) */
  if(e.target.closest("[data-pvmiss]")){ const FR=pvFinR(); tabBackFrom("Прибыль", ()=>zkpGoMiss(FR.d1, FR.d2, FR.R.all?"за всё время":"за "+FR.R.lab.toLowerCase())); return; }
  const fw=e.target.closest("[data-pvflow]"); if(fw){ pvFlowCard(fw.dataset.pvflow); return; }
  const dj=e.target.closest("[data-pvdoc]"); if(dj){ const j=D.journal.find(y=>y.id===dj.dataset.pvdoc); if(j) docCard(j, false); return; }
  const x=e.target.closest("[data-pvx]"); if(x){ const it=pfArr("pother").find(y=>y.id===x.dataset.pvx); if(it) pvItemOpen(it); }
}
let PVI=null;
function pvItemOpen(it, kind, date, copy){
  const k = it ? pvKind(it) : (kind==="inc"||kind==="per" ? kind : "exp"); PVI={id:it&&!copy?it.id:"", k, inc:k==="inc", cat:it&&k!=="per"?(it.cat||""):"", rows:[]};
  const FR=pvFinR(), t0=todayISO(), dDef = date || (FR.R.all || (t0>=FR.d1 && t0<=FR.d2) ? t0 : FR.d1), ed=it&&!copy;
  const notes=[...new Set(pfArr("pother").map(x=>x.note).filter(Boolean))].slice(-80).reverse();
  openCard(`<div class="dc-head"><div><div class="dc-kicker">${ed?"Изменить запись":copy?"Повтор записи":"Новая запись"}</div><h3 id="pvi-t">${PV_KT[k]}</h3></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvform k-${k}" id="pvi-f">
      <div class="pvkind three" id="pvi-kind" style="--i:${["exp","inc","per"].indexOf(k)}"><i></i><button type="button" data-pvk="exp" class="${k==="exp"?"on":""}">− Расход</button><button type="button" data-pvk="inc" class="${k==="inc"?"on":""}">+ Доход</button><button type="button" data-pvk="per" class="${k==="per"?"on":""}">Личное</button></div>
      <p class="pvperh">Личные траты не уменьшают прибыль бизнеса — они вычитаются отдельно, в «Остаётся вам».</p>
      <label class="pvsum"><span>Сумма</span><input id="pvi-sum" inputmode="decimal" placeholder="0" value="${it?esc(pvGrp(String(it.sum))):""}" autocomplete="off"><em>₽</em></label>
      <div class="pvcatl"><span>Категория</span>${pvCatOk()?"":`<small class="muted">сохранится после обновления скрипта таблицы</small>`}<div class="pvcg" id="pvi-cats"></div><div class="pvrec" id="pvi-rec" aria-live="polite"><div class="pvrec-in" id="pvi-recin"></div></div></div>
      <div class="grid pvdn"><label class="f"><span class="pvdl">Дата<button type="button" class="pvtd${(ed?it.date:dDef)===todayISO()?" on":""}" data-pvtoday title="Поставить сегодняшнюю дату">Сегодня</button></span><input type="date" id="pvi-date" value="${ed?esc(it.date):dDef}"></label>
        <label class="f wide"><span id="pvi-nl">${k==="inc"?"Откуда":"На что"}</span><span class="pvnw"><input id="pvi-note" maxlength="200" placeholder="${PV_PH[k]}" value="${it?esc(it.note||""):""}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="pvi-last"><div class="pvlast" id="pvi-last" role="listbox" hidden></div></span><datalist id="pvi-notes">${notes.map(n=>`<option value="${esc(n)}">`).join("")}</datalist></label></div>
      <div class="dupw" id="pvi-dup" aria-live="polite" aria-hidden="true"><div></div></div>
      <p class="pvhint" id="pvi-hint" hidden></p>
      ${ed?"":`<div class="pvxs-w" id="pvi-rows"></div><div class="pvxadd"><button type="button" class="pvmore" data-pvi="row"><span>+</span>Ещё строка</button><span class="pvxtot" id="pvi-tot"></span></div>`}
      <div class="pvea"><button type="button" class="btn pri" data-pvi="save">${ed?"Сохранить":"Добавить"}</button><button type="button" class="btn ghost" data-dc="close">Отмена</button><span style="flex:1"></span>${ed?`<button type="button" class="btn ghost" data-pvi="copy" title="Новая такая же запись с сегодняшней датой">Повторить</button><button type="button" class="btn ghost danger" data-pvi="del">Удалить</button>`:""}</div>
    </div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvi-d"); pvItemCats();
  d.addEventListener("click", pvItemClick); d.addEventListener("keydown", e=>{ if(e.key!=="Enter") return; const r=e.target.closest(".pvxr");
    if(r && !(e.ctrlKey||e.metaKey)){ e.preventDefault(); if(e.target.classList.contains("pvxs") && r===d.querySelector(".pvxr:last-child")) pvRowAdd(); else { const f=[...d.querySelectorAll(".pvxr input")], i=f.indexOf(e.target); if(f[i+1]) f[i+1].focus(); } return; }
    if(r || /pvi-(sum|note)/.test(e.target.id)){ e.preventDefault(); if(!e.repeat) pvItemSave(); } });
  d.addEventListener("focusin", e=>{ if(e.target.id==="pvi-note") pvLastShow(); });
  d.addEventListener("pointerdown", e=>{ if(e.target.id==="pvi-note") setTimeout(pvLastShow, 0); else if(e.target.closest("#pvi-last")) e.preventDefault(); else pvLastHide(); });
  d.addEventListener("focusout", e=>{ if(e.target.id==="pvi-note") setTimeout(()=>{ if(!d.querySelector("#pvi-last:hover") && document.activeElement?.id!=="pvi-note") pvLastHide(); }, 150); });
  d.addEventListener("keydown", e=>{ if(e.target.id!=="pvi-note") return; const box=$("#pvi-last"); if(box && box.hidden && e.key==="ArrowDown" && !e.altKey){ e.preventDefault(); e.stopPropagation(); pvLastShow(); return; } if(!box || box.hidden) return; const B=[...box.querySelectorAll("[data-pvlast]")]; if(!B.length) return;
    if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); pvLastHide(); return; }
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){ e.preventDefault(); e.stopPropagation(); const i=B.findIndex(b=>b.classList.contains("on")); B.forEach(b=>b.classList.remove("on")); const j=e.key==="ArrowDown" ? (i+1)%B.length : (i<=0?B.length-1:i-1); B[j].classList.add("on"); return; }
    if(e.key==="Enter"){ const on=box.querySelector(".on"); if(on){ e.preventDefault(); e.stopImmediatePropagation(); pvLastPick(on.dataset.pvlast); } } }, true);
  d.addEventListener("input", e=>{ if(e.target.id==="pvi-note"){ pvItemNote(); pvLastShow(); }
    if(e.target.classList.contains("pvxn")){ const r=e.target.closest(".pvxr"), sel=r.querySelector(".pvxc"), n=e.target.value.trim().toLowerCase(); if(sel && n){   /* как в прошлый раз с тем же текстом */
      const last=pfArr("pother").filter(x=>(x.note||"").trim().toLowerCase()===n && pvKind(x)===PVI.k && x.cat).sort((a,b)=>a.date<b.date?1:-1)[0];
      if(last && [...sel.options].some(o=>o.value===last.cat)){ sel.value=last.cat; const x=PVI.rows.find(y=>y.id===r.dataset.r); if(x) x.cat=last.cat; } } } if(e.target.closest(".pvxr")||e.target.id==="pvi-sum") pvRowsTot(); });
  /* «Сегодня» у даты (03.12.2026, просьба Даниила) */
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-pvtoday]"); if(!b) return; e.preventDefault(); const i=$("#pvi-date"); if(!i) return;
    i.value=todayISO(); i.dispatchEvent(new Event("input",{bubbles:true})); i.dispatchEvent(new Event("change",{bubbles:true})); b.classList.add("on","pop"); setTimeout(()=>b.classList.remove("pop"),300); });
  d.addEventListener("change", e=>{ if(e.target.id==="pvi-date"){ const b=d.querySelector("[data-pvtoday]"); if(b) b.classList.toggle("on", e.target.value===todayISO()); } });
  d.addEventListener("change", e=>{ const r=e.target.closest(".pvxr"), x=r&&PVI.rows.find(y=>y.id===r.dataset.r);
    if(x && e.target.classList.contains("pvxc")) x.cat=e.target.value;
    if(x && e.target.classList.contains("pvxd")){ x.date=e.target.value; x.dm=true; }
    if(e.target.id==="pvi-date"){ d.querySelectorAll("#pvi-rows .pvxr").forEach(el=>{ const y=PVI.rows.find(z=>z.id===el.dataset.r); if(y && !y.dm){ y.date=e.target.value; el.querySelector(".pvxd").value=e.target.value; } }); } });
  dupBind(d);
  setTimeout(()=>{ const s=$("#pvi-sum"); if(s){ s.focus(); s.select(); } }, 60);
}
const PV_KT = {exp:"Расход", inc:"Доход", per:"Личный расход"};
/* сумма с пробелами по тысячам прямо при вводе: 2900 → 2 900, курсор остаётся на месте */
const pvGrp = v => { v=String(v==null?"":v).replace(/[^\d.,]/g,"").replace(".",","); const i=v.indexOf(","), a=(i<0?v:v.slice(0,i)).replace(/,/g,""), b=i<0?"":","+v.slice(i+1).replace(/,/g,"").slice(0,2);
  return a.replace(/^0+(?=\d)/,"").replace(/\B(?=(\d{3})+(?!\d))/g," ")+b; };
function pvGrpIn(el){ const v=el.value, pos=el.selectionStart==null?v.length:el.selectionStart, k=v.slice(0,pos).replace(/[^\d,.]/g,"").length, nv=pvGrp(v); if(nv===v) return;
  el.value=nv; let n=0, p=0; while(p<nv.length && n<k){ if(/[\d,]/.test(nv[p])) n++; p++; } try{ el.setSelectionRange(p,p); }catch(e){} }
/* разряды в #pvi-sum, #pvl-sum, .pvxs теперь ставит общий moneyGrp (fmt_seg.js, MONEY_SEL) */
const PV_PH = {exp:"например, бензин Гриша", inc:"например, проценты по вкладу", per:"например, продукты домой"};
/* выбрали запись, которая уже была, — подставим категорию и подскажем прошлую сумму */
function pvItemNote(){ const n=($("#pvi-note").value||"").trim().toLowerCase(), h=$("#pvi-hint"); if(!h) return;
  const last=n ? pfArr("pother").filter(x=>(x.note||"").trim().toLowerCase()===n && pvKind(x)===PVI.k && x.id!==PVI.id).sort((a,b)=>a.date<b.date?1:-1)[0] : null;
  if(PVI.k==="exp" && !PVI.cat && bgManRx.test(n)){ const b=bgCat(); if(b){ PVI.cat=b.id; pvItemCats(); } }
  if(!last){ h.hidden=true; return; }
  if(PVI.k!=="per" && !PVI.cat && last.cat && pvCatOk()){ PVI.cat=last.cat; pvItemCats(); }
  const s=$("#pvi-sum"); h.hidden=false; h.innerHTML=`В прошлый раз ${fd(last.date)} — <b>${fm(+last.sum||0)} ₽</b>${!(+num(s.value)>0)?` <button type="button" class="pvlink" data-pvi="last" data-v="${esc(String(last.sum))}">подставить</button>`:""}`; }
/* «Ещё строка»: несколько записей одним разом — дата, ИП и вид общие, у строки своя категория, «на что» и сумма */
function pvRowOpts(sel){ if(PVI.k==="per") return ""; const L=pvCats().filter(c=>c.k===PVI.k||c.k==="both");
  return `<option value="">Без категории</option>`+L.map(c=>`<option value="${esc(c.id)}"${c.id===sel?" selected":""}>${esc(c.n)}</option>`).join(""); }
function pvRowHtml(r){ return `<div class="pvxr" data-r="${r.id}">${PVI.k==="per"?"":`<select class="pvxc" aria-label="Категория" ${pvCatOk()?"":"disabled"}>${pvRowOpts(r.cat)}</select>`}<input class="pvxn" list="pvi-notes" maxlength="200" placeholder="${PVI.k==="inc"?"Откуда":"На что"}" aria-label="${PVI.k==="inc"?"Откуда":"На что"}"><input type="date" class="pvxd" aria-label="Дата" value="${esc(r.date||($("#pvi-date")||{}).value||todayISO())}"><label class="pvxsum"><input class="pvxs" inputmode="decimal" placeholder="0" aria-label="Сумма"><em>₽</em></label><button type="button" class="pvxdel" data-pvi="rdel" aria-label="Убрать строку">×</button></div>`; }
function pvRowAdd(){ const box=$("#pvi-rows"); if(!box) return; const last=PVI.rows[PVI.rows.length-1], lastEl=box.querySelector(".pvxr:last-child .pvxd"), r={id:"r"+uid().slice(0,6), cat:last?last.cat:PVI.cat, date:(lastEl&&lastEl.value)||($("#pvi-date")||{}).value||todayISO(), dm:last?last.dm:false};
  PVI.rows.push(r); box.insertAdjacentHTML("beforeend", pvRowHtml(r)); const el=box.lastElementChild; el.querySelector(".pvxn").focus(); pvRowsTot(); }
function pvRowsRedraw(){ const box=$("#pvi-rows"); if(!box) return; const vals=[...box.querySelectorAll(".pvxr")].map(r=>({n:r.querySelector(".pvxn").value, s:r.querySelector(".pvxs").value})); PVI.rows.forEach((x,i)=>{ const el=box.querySelectorAll(".pvxr .pvxd")[i]; if(el) x.date=el.value; });
  box.innerHTML=PVI.rows.map(pvRowHtml).join(""); [...box.querySelectorAll(".pvxr")].forEach((r,i)=>{ if(vals[i]){ r.querySelector(".pvxn").value=vals[i].n; r.querySelector(".pvxs").value=vals[i].s; } }); pvRowsTot(); }
function pvRowsGet(){ return [...document.querySelectorAll("#pvi-rows .pvxr")].map(r=>{ const x=PVI.rows.find(y=>y.id===r.dataset.r)||{}; const c=r.querySelector(".pvxc");
  return {el:r, date:r.querySelector(".pvxd").value||($("#pvi-date")||{}).value||todayISO(), cat:PVI.k==="per"?"":(c?c.value:x.cat||""), note:r.querySelector(".pvxn").value.trim(), v:+num(r.querySelector(".pvxs").value)||0}; }).filter(x=>x.v>0 || x.note); }
function pvRowsTot(){ const t=$("#pvi-tot"), b=document.querySelector('#fd-dcard [data-pvi="save"]'); if(!t || PVI.id) return; const R=pvRowsGet(), main=+num(($("#pvi-sum")||{}).value)||0, n=R.length+(main>0?1:0), s=r2(main+R.reduce((a,x)=>a+x.v,0));
  t.innerHTML = R.length ? `Итого <b>${fm(s)} ₽</b> · ${n} ${plural(n,["запись","записи","записей"])}` : ""; if(b) b.textContent = R.length ? "Добавить ("+n+")" : "Добавить"; }
function pvItemKind(k){ PVI.k=k; PVI.inc=k==="inc"; const s=$("#pvi-kind"); s.style.setProperty("--i", ["exp","inc","per"].indexOf(k)); s.querySelectorAll("button").forEach(b=>b.classList.toggle("on", b.dataset.pvk===k));
  $("#pvi-f").className="pvform k-"+k; $("#pvi-t").textContent=PV_KT[k]; $("#pvi-nl").textContent=k==="inc"?"Откуда":"На что"; $("#pvi-note").placeholder=PV_PH[k]; if(k==="per") PVI.cat=""; PVI.rows.forEach(r=>{ const L=pvCats().filter(c=>c.k===k||c.k==="both"); if(k==="per"||!L.some(c=>c.id===r.cat)) r.cat=""; }); pvRowsRedraw(); pvItemCats(); pvItemNote(); }
function pvItemCats(){ const box=$("#pvi-cats"); if(!box) return; if(PVI.k==="per"){ box.innerHTML=""; return; } const k=PVI.inc?"inc":"exp", L=pvCats().filter(c=>c.k===k||c.k==="both");
  if(PVI.cat && !L.some(c=>c.id===PVI.cat)) PVI.cat="";
  box.innerHTML=L.map(c=>`<button type="button" class="pvcc ${PVI.cat===c.id?"on":""}" data-pvcat="${esc(c.id)}" style="--h:${c.h==null?0:c.h}" ${pvCatOk()?"":"disabled"}><span>${pvIco(c.i)}</span>${esc(c.n)}</button>`).join("") + `<button type="button" class="pvcc add" data-pvi="cats" title="Добавить или изменить категории">＋</button>`; pvItemRec(); }
/* выбрали категорию — под ней 3 последние записи этой категории и «Показать все N» (нажатие — подставить «на что» и сумму) */
const PVREC_N = 3;
function pvRecList(){ if(!PVI.cat || PVI.k==="per") return []; return pfArr("pother").filter(x=>x.cat===PVI.cat && pvKind(x)===PVI.k && x.id!==PVI.id)
  .sort((a,b)=> a.date<b.date?1 : a.date>b.date?-1 : String(b.at||"").localeCompare(String(a.at||""))); }
function pvRecRow(x, i){ return `<button type="button" class="pvyr" data-pvrec="${esc(x.id)}" style="--d:${Math.min(i,12)*35}ms" title="Подставить «${esc(x.note||"")}» и ${esc(fm(+x.sum||0))} ₽"><span class="pvyd">${esc(fd(x.date))}</span><span class="pvyn">${esc(x.note||pvCat(x.cat).n)}${x.by?`<small>${esc(x.by)}</small>`:""}</span><b class="pvys">${fm(+x.sum||0)} ₽</b></button>`; }
function pvItemRec(anim){ const w=$("#pvi-rec"), box=$("#pvi-recin"); if(!w||!box) return;
  const L=pvRecList(), key=PVI.cat+"|"+PVI.k;
  if(!PVI.cat || PVI.k==="per"){ w.classList.remove("open"); PVI.recK=""; PVI.ra=false; return; }
  if(PVI.recK!==key){ PVI.ra=false; PVI.recK=key; anim=true; }
  const c=pvCat(PVI.cat), tot=r2(L.reduce((a,x)=>a+(+x.sum||0),0)), m=todayISO().slice(0,7), tm=r2(L.filter(x=>String(x.date).startsWith(m)).reduce((a,x)=>a+(+x.sum||0),0));
  const head=`<button type="button" class="pvyh" data-pvi="recfold" aria-expanded="${PVI.rf?"true":"false"}" aria-controls="pvi-recb"><span>Последние · <b>${esc(c.n)}</b></span>${L.length?`<small>${L.length} ${plural(L.length,["запись","записи","записей"])} на ${fm(tot)} ₽${tm?` · в этом месяце ${fm(tm)} ₽`:""}</small>`:""}<i class="pvyar" aria-hidden="true">⌄</i></button>`;
  let body;   /* свёрнуто по умолчанию (PVI.rf), раскрывается нажатием на шапку */
  if(!L.length){ body=`<p class="pvy0">По этой категории ещё нет записей — эта будет первой.</p>`; }
  else { const more=L.length-PVREC_N;
    body=`<div class="pvyl">${L.slice(0,PVREC_N).map(pvRecRow).join("")}</div>`
      +(more>0?`<div class="pvyall${PVI.ra?" open":""}" id="pvi-recall"><div class="pvyall-in"><div class="pvyl">${PVI.ra?L.slice(PVREC_N).map((x,i)=>pvRecRow(x,i)).join(""):""}</div></div></div>
        <button type="button" class="pvymore" data-pvi="recall" aria-expanded="${PVI.ra?"true":"false"}"><span>${PVI.ra?"Свернуть":"Показать все "+L.length}</span><i aria-hidden="true">⌄</i></button>`:"")
      +`<p class="pvytip">Нажмите на запись — подставлю «${PVI.inc?"откуда":"на что"}» и сумму.</p>`; }
  box.innerHTML=head+`<div class="pvyb${PVI.rf?" open":""}" id="pvi-recb"><div class="pvyb-in">${body}</div></div>`;
  box.classList.toggle("anim", !!anim); if(anim){ void box.offsetWidth; }
  requestAnimationFrame(()=>{ if(PVI.cat && PVI.k!=="per") w.classList.add("open"); }); }
function pvRecFold(b){ PVI.rf=!PVI.rf; const w=$("#pvi-recb"); if(w) w.classList.toggle("open", PVI.rf); b.setAttribute("aria-expanded", PVI.rf?"true":"false");
  const box=$("#pvi-recin"); if(box && PVI.rf){ box.classList.remove("anim"); void box.offsetWidth; box.classList.add("anim"); } }
function pvRecAll(b){ const L=pvRecList(), wrap=$("#pvi-recall"); if(!wrap) return; PVI.ra=!PVI.ra;
  const list=wrap.querySelector(".pvyl"); if(PVI.ra) list.innerHTML=L.slice(PVREC_N).map((x,i)=>pvRecRow(x,i)).join("");
  wrap.classList.toggle("open", PVI.ra); b.setAttribute("aria-expanded", PVI.ra?"true":"false"); b.querySelector("span").textContent=PVI.ra?"Свернуть":"Показать все "+L.length;
  if(!PVI.ra) setTimeout(()=>{ if(!PVI.ra) list.innerHTML=""; }, 320); }
function pvRecPick(id, el){ const x=pfArr("pother").find(y=>y.id===id); if(!x) return; const n=$("#pvi-note"), s=$("#pvi-sum");
  if(n){ n.value=x.note||""; } if(s){ s.value=pvGrp(String(x.sum)); s.dispatchEvent(new Event("input",{bubbles:true})); }
  [n,s].forEach(f=>{ if(!f) return; f.classList.remove("pvflash"); void f.offsetWidth; f.classList.add("pvflash"); });
  el.classList.remove("pick"); void el.offsetWidth; el.classList.add("pick"); pvItemNote(); pvRowsTot(); if(s){ s.focus(); s.select(); } }
/* «На что» — выпадающий список подсказок (10.12.2026, просьба Даниила): нажали на поле — последние разные записи этого вида
   (выбранной категории — сверху), пишете — подходящие из всех прошлых; нажатие подставляет только текст. Список поверх формы — ничего не сдвигает. */
const PVLN = 7;
function pvLastList(q){ const seen=new Set(), qq=String(q||"").trim().toLowerCase().replace(/ё/g,"е");
  const L=pfArr("pother").filter(x=>pvKind(x)===PVI.k && x.id!==PVI.id && !bgIs(x) && !bfIs(x) && (x.note||"").trim())
    .sort((a,b)=> a.date<b.date?1 : a.date>b.date?-1 : String(b.at||"").localeCompare(String(a.at||"")))
    .filter(x=>{ const k=x.note.trim().toLowerCase(); if(seen.has(k)) return false; seen.add(k); return true; });
  if(!qq){ return (PVI.cat ? [...L.filter(x=>x.cat===PVI.cat), ...L.filter(x=>x.cat!==PVI.cat)] : L).slice(0,PVLN); }
  const n=x=>x.note.trim().toLowerCase().replace(/ё/g,"е"), st=[], wd=[], ct=[];
  L.forEach(x=>{ const v=n(x); if(v===qq) return; if(v.startsWith(qq)) st.push(x); else if(v.split(/[\s,.«»"()\-]+/).some(w=>w.startsWith(qq))) wd.push(x); else if(v.includes(qq)) ct.push(x); });
  return [...st, ...wd, ...ct].slice(0,PVLN); }
function pvLastMark(t, q){ const qq=String(q||"").trim(); if(!qq) return esc(t); const i=t.toLowerCase().replace(/ё/g,"е").indexOf(qq.toLowerCase().replace(/ё/g,"е"));
  return i<0 ? esc(t) : esc(t.slice(0,i))+"<b>"+esc(t.slice(i,i+qq.length))+"</b>"+esc(t.slice(i+qq.length)); }
function pvLastShow(){ const n=$("#pvi-note"), box=$("#pvi-last"); if(!n||!box) return;
  const q=n.value||"", L=pvLastList(q); if(!L.length){ pvLastHide(); return; }
  box.innerHTML=(q.trim()?"":`<div class="pvlh">Недавние</div>`)+L.map((x,i)=>`<button type="button" class="pvlr" role="option" tabindex="-1" data-pvlast="${esc(x.id)}" style="--d:${i*22}ms"><span class="pvln">${pvLastMark(x.note.trim(), q)}</span>${x.cat&&PVI.k!=="per"?`<small>${esc(pvCat(x.cat).n)}</small>`:""}</button>`).join("");
  clearTimeout(box._t); box.classList.remove("out"); n.setAttribute("aria-expanded","true");
  const was=box.hidden; box.hidden=false; pvLastPlace(n, box);
  if(was){ box.classList.remove("in"); void box.offsetWidth; box.classList.add("in"); }
  try{ if(typeof dlClose==="function") dlClose(); }catch(e){} }
/* внизу окна мало места — список открывается вверх; высота — по свободному месту (окно не надо прокручивать) */
function pvLastPlace(n, box){ let sc=n.parentElement; while(sc && sc!==document.body){ const o=getComputedStyle(sc).overflowY; if(o==="auto"||o==="scroll") break; sc=sc.parentElement; }
  const r=n.getBoundingClientRect(), c=sc && sc!==document.body ? sc.getBoundingClientRect() : {top:0, bottom:innerHeight};
  const vb=Math.min(c.bottom, innerHeight - ((window.visualViewport&&innerHeight-visualViewport.height)||0)), below=vb-r.bottom-14, above=r.top-Math.max(c.top,0)-14;
  box.style.maxHeight="none"; const need=Math.min(box.scrollHeight, 296), up=below<need && above>below;
  box.classList.toggle("up", up); box.style.maxHeight=Math.max(120, Math.min(296, up?above:below))+"px"; }
function pvLastHide(){ const b=$("#pvi-last"), n=$("#pvi-note"); if(n) n.setAttribute("aria-expanded","false"); if(!b || b.hidden || b.classList.contains("out")) return;
  b.classList.add("out"); clearTimeout(b._t); b._t=setTimeout(()=>{ b.hidden=true; b.classList.remove("out","in"); }, 140); }
function pvLastPick(id){ const x=pfArr("pother").find(y=>y.id===id); if(!x) return; const n=$("#pvi-note"), s=$("#pvi-sum"); pvLastHide();
  if(n){ n.value=(x.note||"").trim(); n.classList.remove("pvflash"); void n.offsetWidth; n.classList.add("pvflash"); }
  pvItemNote(); pvRowsTot(); if(s && !(+num(s.value)>0)){ s.focus(); } else if(n){ n.focus(); try{ n.setSelectionRange(n.value.length,n.value.length); }catch(e){} } }
function pvItemClick(e){
  const pl=e.target.closest("[data-pvlast]"); if(pl){ pvLastPick(pl.dataset.pvlast); return; }
  const k=e.target.closest("[data-pvk]"); if(k){ pvItemKind(k.dataset.pvk); return; }
  const c=e.target.closest("[data-pvcat]"); if(c){ PVI.cat = PVI.cat===c.dataset.pvcat ? "" : c.dataset.pvcat; $("#pvi-cats").querySelectorAll("[data-pvcat]").forEach(b=>b.classList.toggle("on", b.dataset.pvcat===PVI.cat)); pvItemRec(); return; }
  const rr=e.target.closest("[data-pvrec]"); if(rr){ pvRecPick(rr.dataset.pvrec, rr); return; }
  const b=e.target.closest("[data-pvi]"); if(!b) return;
  if(b.dataset.pvi==="save") pvItemSave();
  if(b.dataset.pvi==="cats"){ pvCatsOpen(); }
  if(b.dataset.pvi==="row"){ pvRowAdd(); return; }
  if(b.dataset.pvi==="recfold"){ pvRecFold(b); return; }
  if(b.dataset.pvi==="recall"){ pvRecAll(b); return; }
  if(b.dataset.pvi==="rdel"){ const r=b.closest(".pvxr"); PVI.rows=PVI.rows.filter(x=>x.id!==r.dataset.r); r.classList.add("out"); setTimeout(()=>{ r.remove(); pvRowsTot(); }, 180); return; }
  if(b.dataset.pvi==="last"){ $("#pvi-sum").value=pvGrp(String(b.dataset.v)); pvItemNote(); $("#pvi-sum").focus(); }
  if(b.dataset.pvi==="copy"){ const it=pfArr("pother").find(y=>y.id===PVI.id); pvCloseCard(); if(it) setTimeout(()=>pvItemOpen(it, null, todayISO(), true), 220); }
  if(b.dataset.pvi==="del"){ if(!armed(b,"Точно удалить?")) return; const x=pfArr("pother").find(y=>y.id===PVI.id); D.pother=pfArr("pother").filter(y=>y.id!==PVI.id); dirty("pother", PVI.id, true); bgForget(PVI.id);
    if(x) logEv("Прибыль","Удалён "+({inc:"прочий доход",exp:"прочий расход",per:"личный расход"})[pvKind(x)]+": "+(x.note||"")+" — "+fm(+x.sum||0)+" ₽"); saveLocal(); pvCloseCard(); drawProfit(); toast("ok","Запись удалена","Вернуть — кнопка «Отменить» внизу."); }
}
function pvItemSave(){
  const v=+num($("#pvi-sum").value), note=$("#pvi-note").value.trim(), date=$("#pvi-date").value||todayISO(), k=PVI.k, per=k==="per", c=per?PV_PERC:pvCat(PVI.cat), R=PVI.id?[]:pvRowsGet();
  if(!(v>0)){ toast("err","Впишите сумму",""); $("#pvi-sum").focus(); return; }
  if(!note && (per || !PVI.cat)){ toast("err", k==="inc"?"Откуда доход?":"На что расход?", per?"Впишите пару слов — например, «продукты» или «отпуск».":"Выберите категорию или впишите пару слов."); $("#pvi-note").focus(); return; }
  for(const r of R){ if(!(r.v>0)){ toast("err","Впишите сумму в строке «"+r.note+"»",""); r.el.querySelector(".pvxs").focus(); return; }
    if(!r.note && !r.cat){ toast("err", k==="inc"?"Откуда доход?":"На что расход?", "Строка на "+fm(r.v)+" ₽: выберите категорию или впишите пару слов."); r.el.querySelector(".pvxn").focus(); return; } }
  if(!dupPass()) return;   /* то же самое за этот день уже записано — переспросить */
  const old=PVI.id ? pfArr("pother").find(y=>y.id===PVI.id) : null, sup=per||!old?"":(old.supplierId||""),   /* ИП не выбирается: у старых записей остаётся как было */ kindV=k==="inc"?PO_INC:per?PO_PER:PO_EXP, made=[];
  const put=(x, sum, nt, cat, dt)=>{ const cc=per?PV_PERC:pvCat(cat), date=dt; Object.assign(x, {date, kind:kindV, sum:String(r2(sum)), note:nt||cc.n, supplierId:sup}); { const nw=new Date().toISOString(); if(x===old){ x.upd=nw; x.updBy=curUser(); } else if(!x.at) x.at=nw; }
    if(pvCatOk()){ x.cat=per?"":cat; x.catName=per||!cat?"":cc.n; } if(!pfArr("pother").includes(x)) pfArr("pother").push(x); dirty("pother", x.id); made.push(x);
    logEv("Прибыль",(old?"Изменён ":"")+({inc:"прочий доход",exp:"прочий расход",per:"личный расход"})[k].replace(/^./,s=>old?s:s.toUpperCase())+": "+x.note+(!per&&cat?" ["+cc.n+"]":"")+" — "+fm(sum)+" ₽ от "+fd(date)); };
  put(old || {id:uid(), by:curUser()}, v, note, PVI.cat, date);
  R.forEach(r=>put({id:uid(), by:curUser()}, r.v, r.note, r.cat, r.date));
  saveLocal(); pvCloseCard();
  { const FR=pvFinR(); if(!FR.R.all && (date<FR.d1 || date>FR.d2)){ PV().cr=null; PV().m=date.slice(0,7); saveLocal(); } }
  const tot=r2(made.reduce((a,x)=>a+ +x.sum,0));
  drawProfit(); toast("ok", old?"Сохранено":made.length>1?"Добавлено записей: "+made.length:k==="inc"?"Доход добавлен":per?"Личный расход добавлен":"Расход добавлен", made.length>1?"Всего "+fm(tot)+" ₽":(!per&&PVI.cat?c.n+" · ":"")+fm(v)+" ₽");
  if(!old) made.forEach(bgDupWarn);
  setTimeout(()=>{ made.forEach((x,i)=>{ const r=document.querySelector(`#pv-fin [data-pvx="${x.id}"]`); if(r){ r.classList.add("fresh"); if(!i) r.scrollIntoView({block:"nearest", behavior:"smooth"}); } }); }, 30);
}
function pvCloseCard(){ const d=$("#fd-dcard"); if(!d) return; d.classList.add("out"); setTimeout(()=>{ try{ d.close(); }catch(x){} d.remove(); }, 200); }

/* ---------- категории ---------- */
let PVC=null;
function pvCatsOpen(){
  const back = PVI && $("#fd-dcard.pvi-d") ? {it:PVI.id?pfArr("pother").find(y=>y.id===PVI.id):null, inc:PVI.inc, v:$("#pvi-sum").value, n:$("#pvi-note").value, d:$("#pvi-date").value, cat:PVI.cat} : null;
  PVC={list:pvCats().map(c=>Object.assign({},c)), pick:"", back};
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Настройка</div><h3>Категории расходов и доходов</h3><div class="dc-sub">Иконка, название, цвет и где показывать. Изменения сохраняются сразу.</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div id="pvcl"></div><div class="pvea"><button type="button" class="btn" data-pvcm="new">+ Новая категория</button><span style="flex:1"></span>${back?`<button type="button" class="btn pri" data-pvcm="back">Готово ›</button>`:`<button type="button" class="btn pri" data-dc="close">Готово</button>`}</div>`, true, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvc-d"); d.addEventListener("click", pvCatsClick); d.addEventListener("change", pvCatsChange);
  d.addEventListener("input", e=>{ const r=e.target.closest("[data-pvcr]"); if(r && e.target.classList.contains("pvcname")){ const c=PVC.list.find(x=>x.id===r.dataset.pvcr); if(c){ c.n=e.target.value; } } });
  d.addEventListener("focusout", e=>{ if(e.target.classList && e.target.classList.contains("pvcname")) pvCatsCommit(true); });
  pvCatsDraw();
}
function pvCatsDraw(){ const box=$("#pvcl"); if(!box) return; const used=id=>pfArr("pother").filter(x=>x.cat===id).length;
  box.innerHTML=`<div class="pvcl">${PVC.list.map((c,i)=>`<div class="pvcr" data-pvcr="${esc(c.id)}">
    <button type="button" class="pvcico" data-pvcm="ico" style="--h:${c.h==null?0:c.h}" aria-label="Сменить иконку">${pvIco(c.i)}</button>
    <input class="pvcname" value="${esc(c.n)}" maxlength="40" aria-label="Название">
    <select class="pvck" aria-label="Где показывать"><option value="exp" ${c.k==="exp"?"selected":""}>Расход</option><option value="inc" ${c.k==="inc"?"selected":""}>Доход</option><option value="both" ${c.k==="both"?"selected":""}>Оба</option></select>
    <span class="pvcu muted">${used(c.id)||""}</span>
    <span class="pvcmv"><button type="button" data-pvcm="up" ${i?"":"disabled"} aria-label="Выше">↑</button><button type="button" data-pvcm="down" ${i<PVC.list.length-1?"":"disabled"} aria-label="Ниже">↓</button></span>
    <button type="button" class="pvcdel" data-pvcm="del" aria-label="Удалить">${pvIco("trash")}</button>
    ${PVC.pick===c.id?`<div class="pvpick"><div class="pvpi">${PV_ICONS.map(ic=>`<button type="button" data-pvcm="seti" data-v="${ic}" class="${ic===pvIk(c.i)?"on":""}" aria-label="Иконка">${pvIco(ic)}</button>`).join("")}</div><div class="pvph">${PV_HUES.map(h=>`<button type="button" data-pvcm="seth" data-v="${h}" style="--h:${h}" class="${h===c.h?"on":""}" aria-label="Цвет"></button>`).join("")}</div></div>`:""}
  </div>`).join("")}</div>`; }
function pvCatsCommit(quiet){ const L=PVC.list.map(c=>Object.assign({},c,{n:(c.n||"").trim()||"Без названия"})); pvCatsSave(L);
  /* переименование — обновим подпись категории у записей (для таблицы) */
  if(pvCatOk()) pfArr("pother").forEach(x=>{ if(!x.cat) return; const c=L.find(y=>y.id===x.cat); if(c && x.catName!==c.n){ x.catName=c.n; dirty("pother", x.id); } });
  saveLocal(); if(!quiet) pvCatsDraw(); }
/* «Фудсити» — плата за въезд на Фудсити — отдельная категория (23.12.2026, просьба Даниила): раньше эти записи лежали в «Доставке».
   Один раз (prefs.fudCat) сайт под Даниилом заводит категорию и переносит в неё расходы «Фудсити» из «Доставки». Суммы, даты и остальные записи не меняются.
   Сохраняется список перенесённых записей (fudCat.ids) — по нему можно вернуть как было. */
const FUD_CAT={id:"c-fud", n:"Фудсити", i:"car", h:150, k:"exp"}, FUD_RX=/фуд\s*-?\s*сити/i;
function fudCat(n){
  if(curUser()!=="Даниил" || !me().admin || !pfLoaded || !D.poSrv || !pvCatOk()) return 0;
  if(!lastPullAt){ if((n||0)<20) setTimeout(()=>{ try{ fudCat((n||0)+1); }catch(e){} }, 3000); return 0; }   /* сначала — настройки из таблицы, чтобы не затереть их старыми */
  const p=getPrefs(); if(p.fudCat) return 0;
  const L=pvCats(), from=L.find(c=>c.id==="c-dlv"); let c=L.find(x=>x.id===FUD_CAT.id);
  if(!c){ c=Object.assign({},FUD_CAT); const i=L.findIndex(x=>x.id==="c-dlv"); L.splice(i<0?L.length:i+1, 0, c); }
  const R=pfArr("pother").filter(x=>x.kind===PO_EXP && x.cat==="c-dlv" && FUD_RX.test(x.note||"")), ids=R.map(x=>x.id);
  p.poCats=L; p.fudCat={at:new Date().toISOString(), ids}; setPrefs(p, true);
  if(!ids.length) return 0;
  fudMove(ids, c.id, c.n); const sum=r2(R.reduce((a,x)=>a+(+x.sum||0),0)), w=ids.length+" "+plural(ids.length,["запись","записи","записей"]), fn=from?from.n:"Доставка";
  logEv("Прибыль","Новая категория «"+c.n+"»: перенесено из «"+fn+"» — "+w+" на "+fm(sum)+" ₽");
  toast("ok","Новая категория «"+c.n+"»","Перенёс из «"+fn+"»: "+w+" на "+fm(sum)+" ₽",{ms:15000, action:{label:"Отменить", fn:()=>{ fudMove(ids, "c-dlv", fn, c.id); logEv("Прибыль","Отменено: "+w+" «Фудсити» снова в категории «"+fn+"»"); toast("ok","Вернул в «"+fn+"»",w); }}});
  return ids.length; }
function fudMove(ids, cat, name, only){ const S=new Set(ids), M=pfArr("pother").filter(x=>S.has(x.id) && (!only || x.cat===only)); M.forEach(x=>{ x.cat=cat; x.catName=name; });
  UNDO.paused++; try{ dirtyMany("pother", M.map(x=>x.id)); } finally{ UNDO.paused--; unResync(); }
  saveLocal(); if(curTab==="profit" && !$("#fd-dcard")) drawProfit(); }
function pvCatsChange(e){ const r=e.target.closest("[data-pvcr]"); if(!r) return; const c=PVC.list.find(x=>x.id===r.dataset.pvcr); if(!c) return;
  if(e.target.classList.contains("pvck")){ c.k=e.target.value; pvCatsCommit(); } }
function pvCatsClick(e){ const b=e.target.closest("[data-pvcm]"); if(!b) return; const a=b.dataset.pvcm, r=b.closest("[data-pvcr]"), id=r&&r.dataset.pvcr, i=PVC.list.findIndex(x=>x.id===id), c=PVC.list[i];
  if(a==="new"){ const n={id:"c-"+uid().slice(-8), n:"Новая категория", i:"tag", h:PV_HUES[PVC.list.length%PV_HUES.length], k:"exp"}; PVC.list.push(n); PVC.pick=n.id; pvCatsCommit(); const inp=document.querySelector(`[data-pvcr="${n.id}"] .pvcname`); if(inp){ inp.closest(".pvcr").classList.add("fresh"); inp.focus(); inp.select(); } return; }
  if(a==="back"){ const bk=PVC.back; pvCloseCard(); setTimeout(()=>{ pvItemOpen(bk.it, bk.inc?"inc":"exp"); pvItemKind(bk.inc?"inc":"exp"); PVI.cat=bk.cat; $("#pvi-sum").value=bk.v; $("#pvi-note").value=bk.n; $("#pvi-date").value=bk.d; pvItemCats(); }, 220); return; }
  if(!c) return;
  if(a==="ico"){ PVC.pick = PVC.pick===id ? "" : id; pvCatsDraw(); return; }
  if(a==="seti"){ c.i=b.dataset.v; pvCatsCommit(); return; }
  if(a==="seth"){ c.h=+b.dataset.v; pvCatsCommit(); return; }
  if(a==="up"||a==="down"){ const j=i+(a==="up"?-1:1); [PVC.list[i],PVC.list[j]]=[PVC.list[j],PVC.list[i]]; pvCatsCommit(); return; }
  if(a==="del"){ const n=pfArr("pother").filter(x=>x.cat===id).length; if(!armed(b, n?"Удалить? "+n+" зап. станут «без категории»":"Удалить?")) return; PVC.list.splice(i,1); pvCatsCommit(); }
}
/* ---------- «Прибыль → Обзор» и «Кто сколько должен»: плитки открывают подробности ----------
   pfDetail(k): due — ждём оплату за период, debt — все долги, old30 — долги старше 30 дней, paid — оплачено за накладные периода,
   perpaid — деньги, пришедшие в периоде (по дате оплаты), rev/cost/tax/gross/net — по заказчикам (tax — по ИП), exp/inc/own — записи.
   Строка накладной → docCard (в шапке «‹ Назад» вернёт сюда), заказчик → pvLedger, «Оплачено» — сразу отмечает. */
const PFD={k:"", sc:"", age:"", sort:"sum", open:new Set(), rng:null};
const pfdPer = () => { const s=$("#pf-per"); return s && s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : ""; };
/* PFD.rng = [от, до, подпись] — окно открыто из «По заказчикам» (месяц оттуда, фильтры «Обзора» не действуют) */
function pfdDocs(all){ const R=PFD.rng, f=R?{}:PF(), [d1,d2]=R?R:pfRange(f);
  return D.journal.filter(j=>j.snap && !isArch(j) && (all || (R ? j.date>=d1 && j.date<=d2 : pfInPer(j,d1,d2,f))) && (!f.sup||j.supplierId===f.sup) && (!f.cus||j.customerId===f.cus)); }
const PFD_T={due:["Ждём оплату","неоплаченные накладные за выбранный период"], debt:["Кто сколько должен","все неоплаченные накладные"], old30:["Долги старше 30 дней","накладные, по которым ждём деньги больше месяца"],
  paid:["Оплачено","оплаты по накладным выбранного периода"], perpaid:["Пришло денег","оплаты, отмеченные в выбранном периоде"], rev:["Выручка","по заказчикам"], cost:["Закупка","по заказчикам"], tax:["Налог","по ИП"],
  gross:["Валовая прибыль","после закупки и налога, по заказчикам"], net:["Чистая прибыль","по заказчикам, плюс общие расходы и доходы"], exp:["Прочие расходы","по накладным и общие"], miss:["Без закупки","накладные, где закупка вписана не у всех товаров — их прибыль завышена"], inc:["Прочие доходы","записи за период"], own:["Личные траты","за период"]};
function pfDetail(k, sc, rng){ if(!PFD_T[k]) return; sc=sc||""; rng=rng||null; PFD.rng=rng; if(PFD.k!==k||PFD.sc!==sc){ PFD.k=k; PFD.sc=sc; PFD.age=k==="old30"?"30":""; PFD.sort="sum"; PFD.open=new Set(); }
  CARD_RE=()=>pfDetail(k, sc, rng);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Прибыль${["debt","old30","perpaid"].includes(k)&&k!=="perpaid"?"":" · "+esc(rng?rng[2]:pfdPer())}</div><h3>${PFD_T[k][0]}${k==="miss"&&PFD_SC[sc]?" · "+PFD_SC[sc]:""}</h3><div class="dc-sub">${PFD_T[k][1]}</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="pfd"></div><p class="muted pfd-hint">Плитки со стрелкой › и строки накладных нажимаются — можно идти глубже, вплоть до правки накладной. «‹ Назад» в шапке вернёт сюда шаг за шагом.</p>`, true, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pfd-d"); d.addEventListener("click", pfdClick); pfdDraw(); }
const PFD_SC={due:"ждём оплату", debt:"в долгах", old30:"долги старше 30 дней", period:""};
const pfdAgeOk = (age, b) => !b || (b==="10" ? age<=10 : b==="30" ? age>30 : b==="60" ? age>60 : b==="11" ? age>10&&age<=30 : true);
/* прибыль, которая сидит в неоплаченном остатке: прибыль накладной × доля неоплаченного */
function pfdDue(j){ const p=payOf(j); let pr=null; try{ pr=docProfit(j); }catch(e){} const sh=p.tot>0?p.left/p.tot:0; return {pp:pr?r2(pr.profit*sh):0, miss:!!(pr&&pr.miss)}; }
function pfdDebt(k){ const L=pfdDocs(k!=="due").map(j=>Object.assign({j, p:payOf(j), age:daysSince(j.date)}, pfdDue(j))).filter(x=>x.p.st!=="paid" && x.p.left>0.004 && (k!=="old30" || x.age>30));
  const bk=[["","Все"],["10","до 10 дней"],["11","11–30 дней"],["30","больше 30"],["60","больше 60"]].map(([b,t])=>{ const S=L.filter(x=>pfdAgeOk(x.age,b)); return {b,t,n:S.length,s:r2(S.reduce((a,x)=>a+x.p.left,0))}; }).filter(x=>!x.b||x.n);
  const V=L.filter(x=>pfdAgeOk(x.age,PFD.age)), G=new Map(); V.forEach(x=>{ const c=x.j.customerId||"-"; if(!G.has(c)) G.set(c,{cid:c, L:[], s:0, old:0, pp:0}); const g=G.get(c); g.L.push(x); g.s=r2(g.s+x.p.left); g.pp=r2(g.pp+x.pp); g.old=Math.max(g.old,x.age); });
  const gs=[...G.values()].sort((a,b)=>PFD.sort==="age"?b.old-a.old||b.s-a.s:b.s-a.s), tot=r2(V.reduce((a,x)=>a+x.p.left,0)), pp=r2(V.reduce((a,x)=>a+x.pp,0)), ppMiss=V.filter(x=>x.miss).length, mx=Math.max(1,...gs.map(g=>g.s));
  const row=x=>{ const w=jWho(x.j); return `<div class="pfd-r" data-pfdoc="${esc(x.j.id)}" role="button" tabindex="0"><span class="pfd-n"><b>№ ${esc(x.j.number)} · ${fd(x.j.date)}</b><small>${esc(w.pt||supShort(sup(x.j.supplierId).name||""))} · прибыль <span class="${x.pp<0?"neg":"pos"}">${fm(x.pp)}</span>${x.miss?` <em class="warn">без закупки</em>`:""}</small></span><span class="pfage ${ageCls(x.age)}">${ageTxt(x.j.date)}</span><span class="pfd-s"><b>${fm(x.p.left)}</b>${x.p.st==="part"?`<small>из ${fm(x.p.tot)}</small>`:""}</span><button type="button" class="btn sm pfd-pay" data-pfpay="${esc(x.j.id)}">Оплачено</button><i class="pfd-go2" aria-hidden="true">›</i></div>`; };
  const T=(cls, nav, small, big, sub, title)=>`<div class="${cls}${nav?" go":""}"${nav?` ${nav} role="button" tabindex="0" title="${esc(title||"Подробнее")}"`:""}>${nav?`<i class="pkgo" aria-hidden="true">›</i>`:""}<small>${small}</small><b>${big}</b>${sub?`<span>${sub}</span>`:""}</div>`;
  const o30=L.filter(x=>x.age>30), o30s=r2(o30.reduce((a,x)=>a+x.p.left,0)), avg=L.length?Math.round(L.reduce((s,x)=>s+x.age*x.p.left,0)/Math.max(1,L.reduce((s,x)=>s+x.p.left,0))):0, msc=k==="due"?"due":(k==="old30"||PFD.age==="30")?"old30":"debt";
  return `<div class="pfd-sum">${T(tot>0?"warn":"ok", PFD.age?'data-pfage=""':"", PFD.age?"В выбранном":"Всего", fm(tot)+" ₽", V.length+" "+plural(V.length,["накладная","накладные","накладных"])+" · "+gs.length+" "+plural(gs.length,["заказчик","заказчика","заказчиков"])+(PFD.age?" · показать все":""), "Показать все долги")}${V.length?T(pp<0?"bad":"ok", "", "Ваша прибыль в этих деньгах", fm(pp)+" ₽", "после закупки, налога и расходов · "+pct(pp,tot)+" от долга"):""}${ppMiss?T("warn", `data-pfnav="miss|${msc}"`, "Без закупки", ppMiss+" "+plural(ppMiss,["накладная","накладные","накладных"]), "прибыль по ним завышена · посмотреть и заполнить", "Показать и заполнить закупку"):""}${k!=="old30"&&o30s>0&&PFD.age!=="30"?T("bad", 'data-pfnav="old30"', "Из них дольше 30 дней", fm(o30s)+" ₽", o30.length+" "+plural(o30.length,["накладная","накладные","накладных"])+" · кто именно", "Кто должен больше 30 дней"):""}${L.length?T("", PFD.sort!=="age"?'data-pfsort="age"':"", "Средний возраст долга", dnum(avg), PFD.sort!=="age"?"с учётом суммы · сначала самые старые":"с учётом суммы", "Показать сначала самые старые долги"):""}</div>
    ${L.length?`<div class="pfd-bar"><div class="pfchips">${bk.map(x=>`<button type="button" data-pfage="${x.b}" class="${PFD.age===x.b?"on":""}">${x.t}<i>${x.n}</i></button>`).join("")}</div><div class="fdseg pfd-sort" role="group" aria-label="Порядок"><i style="--x:${PFD.sort==="age"?"100%":"0%"}"></i><button type="button" data-pfsort="sum" class="${PFD.sort==="sum"?"on":""}">По сумме</button><button type="button" data-pfsort="age" class="${PFD.sort==="age"?"on":""}">По давности</button></div></div>`:""}
    ${gs.length?gs.map(g=>{ const op=PFD.open.has(g.cid)||gs.length<=2; return `<section class="pfd-g${op?" open":""}"><button type="button" class="pfd-gh" data-pfg="${esc(g.cid)}" aria-expanded="${op}">${pvAva(g.cid)}<span class="pfd-gn"><b>${esc(pvCusName(g.cid))}</b><small>${g.L.length} ${plural(g.L.length,["накладная","накладные","накладных"])} · прибыль <span class="${g.pp<0?"neg":"pos"}">${fm(g.pp)}</span> · самая старая <span class="pfage ${ageCls(g.old)}">${g.old?dnum(g.old):"сегодня"}</span></small><i class="pfd-gb"><i style="--w:${(g.s/mx*100).toFixed(1)}%"></i></i></span><span class="pfd-gs">${fm(g.s)} ₽</span><i class="pfd-ga" aria-hidden="true">›</i></button>
      <div class="pfd-gl">${g.L.sort((a,b)=>a.j.date.localeCompare(b.j.date)||jNumSort(a.j,b.j)).map(row).join("")}<div class="pfd-ga2"><button type="button" class="btn ghost sm" data-pfled="${esc(g.cid)}">Все накладные заказчика ›</button><button type="button" class="btn sm" data-pfall="${esc(g.cid)}">Всё оплачено (${fm(g.s)})</button></div></div></section>`; }).join("")
      : `<div class="pvempty">${pvIco("check","big")}<b>${L.length?"В этом фильтре долгов нет":"Никто ничего не должен"}</b><small>${L.length?"Выберите «Все».":"Все накладные оплачены."}</small></div>`}`; }
function pfdPaid(k){ const f=PF(), [d1,d2]=pfRange(f), L=pfdDocs(k==="perpaid").map(j=>({j, p:payOf(j)})).filter(x=>x.p.s>0 && (k!=="perpaid" || (x.p.d>=d1 && x.p.d<=d2)));
  const days=x=>x.p.d?Math.max(0,Math.round((new Date(x.p.d+"T12:00:00")-new Date(x.j.date+"T12:00:00"))/864e5)):null, tot=r2(L.reduce((a,x)=>a+x.p.s,0)), D2=L.map(days).filter(x=>x!=null), avg=D2.length?Math.round(D2.reduce((a,b)=>a+b,0)/D2.length):0;
  const G=new Map(); L.forEach(x=>{ const key=k==="perpaid"?(x.p.d||"—"):(x.j.customerId||"-"); if(!G.has(key)) G.set(key,{key, L:[], s:0}); const g=G.get(key); g.L.push(x); g.s=r2(g.s+x.p.s); });
  const gs=[...G.values()].sort((a,b)=>k==="perpaid"?(b.key>a.key?1:-1):b.s-a.s);
  const row=x=>{ const dd=days(x); return `<div class="pfd-r" data-pfdoc="${esc(x.j.id)}" role="button" tabindex="0"><span class="pfd-n"><b>${k==="perpaid"?esc(cusShort(jWho(x.j).main))+" · ":""}№ ${esc(x.j.number)} от ${fdS(x.j.date)}</b><small>${x.p.d?"оплачена "+fd(x.p.d):"дата оплаты не указана"}${dd!=null?" · за "+dnum(dd):""}</small></span><span class="pfd-s pos"><b>${fm(x.p.s)}</b>${x.p.st==="part"?`<small>из ${fm(x.p.tot)}</small>`:""}</span><i class="pfd-go2" aria-hidden="true">›</i></div>`; };
  return `<div class="pfd-sum"><div class="ok"><small>${k==="perpaid"?"Пришло":"Оплачено"}</small><b>${fm(tot)} ₽</b><span>${L.length} ${plural(L.length,["накладная","накладные","накладных"])}</span></div>${D2.length?`<div><small>Платят в среднем</small><b>за ${dnum(avg)}</b><span>от накладной до оплаты</span></div>`:""}</div>
    ${gs.length?gs.map(g=>{ const op=PFD.open.has(g.key)||gs.length<=3, cus_=k!=="perpaid"; return `<section class="pfd-g${op?" open":""}"><button type="button" class="pfd-gh" data-pfg="${esc(g.key)}" aria-expanded="${op}">${cus_?pvAva(g.key):`<span class="pfd-day">${g.key==="—"?"—":fd(g.key).slice(0,5)}</span>`}<span class="pfd-gn"><b>${cus_?esc(pvCusName(g.key)):g.key==="—"?"Без даты":esc(pvDay(g.key))}</b><small>${g.L.length} ${plural(g.L.length,["накладная","накладные","накладных"])}</small></span><span class="pfd-gs pos">${fm(g.s)} ₽</span><i class="pfd-ga" aria-hidden="true">›</i></button><div class="pfd-gl">${g.L.map(row).join("")}</div></section>`; }).join("")
      : `<div class="pvempty">${pvIco("coins","big")}<b>Оплат нет</b><small>За этот период оплаты не отмечены.</small></div>`}`; }
function pfdBy(k){ const f=PF(), X=pfdDocs(false).map(j=>{ const x=docProfit(j); x.pay=payOf(j); return x; }), byS=k==="tax", G=new Map();
  X.forEach(x=>{ const key=byS?(x.j.supplierId||"-"):(x.j.customerId||"-"); if(!G.has(key)) G.set(key,{key, L:[], rev:0, cost:0, tax:0, exp:0, p:0, miss:0}); const g=G.get(key); g.L.push(x); g.rev+=x.rev; g.cost+=x.cost; g.tax+=x.tax; g.exp+=x.exp; g.p+=x.profit; if(x.miss) g.miss++; });
  const val=g=>k==="rev"?g.rev:k==="cost"?g.cost+g.exp:k==="tax"?g.tax:k==="gross"?g.rev-g.cost-g.tax:g.p, gs=[...G.values()].sort((a,b)=>val(b)-val(a)), T=gs.reduce((a,g)=>a+val(g),0), R=gs.reduce((a,g)=>a+g.rev,0), mx=Math.max(1,...gs.map(g=>Math.abs(val(g))));
  const OT=k==="net"?poFor(f,...pfRange(f)):[], oe=r2(OT.filter(x=>x.kind!==PO_INC).reduce((a,x)=>a+(+x.sum||0),0)), oi=r2(OT.filter(x=>x.kind===PO_INC).reduce((a,x)=>a+(+x.sum||0),0)), miss=X.filter(x=>x.miss).length;
  const sub=g=>byS?`ставка ${String(taxOf(g.key)).replace(".",",")}% · выручка ${fm(r2(g.rev))}`:k==="rev"?`${g.L.length} ${plural(g.L.length,["накладная","накладные","накладных"])} · ${pct(g.rev,R)} выручки`:k==="cost"?`${pct(g.cost+g.exp,g.rev)} от выручки${g.exp?" · расходы "+fm(r2(g.exp)):""}`:`маржа ${pct(val(g),g.rev)} · выручка ${fm(r2(g.rev))}`;
  const row=x=>{ const v=k==="rev"?x.rev:k==="cost"?x.cost+x.exp:k==="tax"?x.tax:k==="gross"?x.rev-x.cost-x.tax:x.profit; return `<div class="pfd-r" data-pfdoc="${esc(x.j.id)}" role="button" tabindex="0"><span class="pfd-n"><b>№ ${esc(x.j.number)} · ${fd(x.j.date)}</b><small>${esc(byS?cusShort(jWho(x.j).main):(jWho(x.j).pt||""))}${k!=="rev"&&k!=="tax"?(byS||jWho(x.j).pt?" · ":"")+"выручка "+fm(x.rev):""}${x.miss?` · <em class="warn">без закупки</em>`:""}</small></span><span class="pfd-s ${v<0?"neg":""}"><b>${fm(r2(v))}</b></span><i class="pfd-go2" aria-hidden="true">›</i></div>`; };
  return `<div class="pfd-sum"><div class="${k==="cost"||k==="tax"?"":"ok"}"><small>${PFD_T[k][0]}${k==="net"?" по накладным":""}</small><b class="${T<0?"neg":""}">${fm(r2(T))} ₽</b><span>${X.length} ${plural(X.length,["накладная","накладные","накладных"])}${k!=="rev"&&R?" · "+pct(T,R)+" выручки":""}</span></div>${k==="net"&&(oe||oi)?`<div class="go" role="button" tabindex="0" data-pfnav="exp" title="Расходы и доходы"><i class="pkgo" aria-hidden="true">›</i><small>Общие расходы и доходы</small><b class="${oi-oe<0?"neg":""}">${fm(r2(oi-oe))} ₽</b><span>расходы ${fm(oe)} · доходы ${fm(oi)}</span></div><div class="ok"><small>Итого чистая прибыль</small><b class="${T-oe+oi<0?"neg":""}">${fm(r2(T-oe+oi))} ₽</b></div>`:""}${miss&&k!=="tax"?`<div class="warn pfd-miss go" role="button" tabindex="0" data-pfnav="miss|period" title="Показать и заполнить закупку"><i class="pkgo" aria-hidden="true">›</i><small>Без закупки</small><b>${miss} ${plural(miss,["накладная","накладные","накладных"])}</b><span>прибыль по ним завышена · посмотреть и заполнить</span></div>`:""}</div>
    ${gs.length?gs.map(g=>{ const op=PFD.open.has(g.key)||gs.length<=2, v=r2(val(g)); return `<section class="pfd-g${op?" open":""}"><button type="button" class="pfd-gh" data-pfg="${esc(g.key)}" aria-expanded="${op}">${byS?`${pvBubble({h:210,i:"bank"})}`:pvAva(g.key)}<span class="pfd-gn"><b>${esc(byS?(sup(g.key).name||"Без ИП"):pvCusName(g.key))}</b><small>${sub(g)}${g.miss?` · <em class="warn">без закупки ${g.miss}</em>`:""}</small><i class="pfd-gb ${v<0?"neg":""}"><i style="--w:${(Math.abs(v)/mx*100).toFixed(1)}%"></i></i></span><span class="pfd-gs ${v<0?"neg":""}">${fm(v)} ₽</span><i class="pfd-ga" aria-hidden="true">›</i></button>
      <div class="pfd-gl">${g.L.sort((a,b)=>b.j.date.localeCompare(a.j.date)).map(row).join("")}${byS?"":`<div class="pfd-ga2"><button type="button" class="btn ghost sm" data-pfled="${esc(g.key)}">Все накладные заказчика ›</button></div>`}</div></section>`; }).join("")
      : `<div class="pvempty">${pvIco("receipt","big")}<b>Накладных нет</b><small>За этот период накладных нет.</small></div>`}`; }
function pfdRec(k){ const f=PF(), [d1,d2]=pfRange(f), all=pfArr("pother").filter(x=>x.date>=d1 && x.date<=d2 && (k==="own" ? x.kind===PO_PER : (k==="inc" ? x.kind===PO_INC : x.kind!==PO_INC && x.kind!==PO_PER)) && (k==="own" || ((!f.sup||x.supplierId===f.sup) && !f.cus)));
  const docExp=k==="exp"?pfdDocs(false).map(j=>({j, e:+(docCost(j.id)||{}).expense||0})).filter(x=>x.e>0):[], G=new Map();
  all.forEach(x=>{ const c=k==="own"?Object.assign({},PV_PERC,{id:(x.note||"").trim().toLowerCase(), n:(x.note||"Без описания").trim()}):pvCatOf(x); if(!G.has(c.id)) G.set(c.id,{c, L:[], s:0}); const g=G.get(c.id); g.L.push(x); g.s=r2(g.s+(+x.sum||0)); });
  const gs=[...G.values()].sort((a,b)=>b.s-a.s), ts=r2(all.reduce((a,x)=>a+(+x.sum||0),0)), te=r2(docExp.reduce((a,x)=>a+x.e,0));
  const row=x=>`<div class="pfd-r" data-pvx="${esc(x.id)}" role="button" tabindex="0"><span class="pfd-n"><b>${esc(x.note||pvCatOf(x).n)}</b><small>${pvDay(x.date)}${x.by?" · "+esc(x.by):""}</small></span><span class="pfd-s ${k==="inc"?"pos":"neg"}"><b>${fm(+x.sum||0)}</b></span></div>`;
  return `<div class="pfd-sum"><div class="${k==="inc"?"ok":""}"><small>${k==="exp"?"Общие расходы":PFD_T[k][0]}</small><b>${fm(ts)} ₽</b><span>${all.length} ${plural(all.length,["запись","записи","записей"])}</span></div>${k==="exp"?`<div><small>Расходы в накладных</small><b>${fm(te)} ₽</b><span>${docExp.length} ${plural(docExp.length,["накладная","накладные","накладных"])}</span></div>`:""}<div class="pfd-go" role="button" tabindex="0" data-pfgo><small>Добавить или изменить</small><b>Расходы и доходы ›</b></div></div>
    ${gs.map(g=>{ const op=PFD.open.has(g.c.id)||gs.length<=3; return `<section class="pfd-g${op?" open":""}"><button type="button" class="pfd-gh" data-pfg="${esc(g.c.id)}" aria-expanded="${op}">${pvBubble(g.c)}<span class="pfd-gn"><b>${esc(g.c.n)}</b><small>${g.L.length} ${plural(g.L.length,["запись","записи","записей"])} · ${pct(g.s,ts)}</small></span><span class="pfd-gs">${fm(g.s)} ₽</span><i class="pfd-ga" aria-hidden="true">›</i></button><div class="pfd-gl">${g.L.sort((a,b)=>b.date.localeCompare(a.date)).map(row).join("")}</div></section>`; }).join("")}
    ${docExp.length?`<section class="pfd-g${PFD.open.has("_doc")?" open":""}"><button type="button" class="pfd-gh" data-pfg="_doc" aria-expanded="${PFD.open.has("_doc")}">${pvBubble({h:35,i:"truck"})}<span class="pfd-gn"><b>В накладных</b><small>телега, машина, грузчики — вписаны в закупку накладной</small></span><span class="pfd-gs">${fm(te)} ₽</span><i class="pfd-ga" aria-hidden="true">›</i></button><div class="pfd-gl">${docExp.sort((a,b)=>b.e-a.e).map(x=>`<div class="pfd-r" data-pfdoc="${esc(x.j.id)}" role="button" tabindex="0"><span class="pfd-n"><b>${esc(cusShort(jWho(x.j).main))} · № ${esc(x.j.number)}</b><small>${fd(x.j.date)}</small></span><span class="pfd-s neg"><b>${fm(x.e)}</b></span><i class="pfd-go2" aria-hidden="true">›</i></div>`).join("")}</div></section>`:""}
    ${!gs.length&&!docExp.length?`<div class="pvempty">${pvIco("receipt","big")}<b>Записей нет</b><small>За этот период ничего не записано.</small></div>`:""}`; }
/* «Без закупки»: накладные, где закупка вписана не у всех товаров (docProfit().miss). sc — откуда пришли: period (накладные периода), due / debt / old30 (неоплаченные) */
function pfdMiss(sc){ const debt=sc!=="period"&&sc!=="", L=pfdDocs(sc==="debt"||sc==="old30").map(j=>{ let x=null; try{ x=docProfit(j); }catch(e){} return x; }).filter(x=>x && x.miss)
    .map(x=>Object.assign(x,{p:payOf(x.j), age:daysSince(x.j.date)})).filter(x=>!debt || (x.p.st!=="paid" && x.p.left>0.004 && (sc!=="old30" || x.age>30)));
  const G=new Map(); L.forEach(x=>{ const c=x.j.customerId||"-"; if(!G.has(c)) G.set(c,{cid:c, L:[], s:0}); const g=G.get(c); g.L.push(x); g.s=r2(g.s+x.rev); });
  const gs=[...G.values()].sort((a,b)=>b.L.length-a.L.length||b.s-a.s), rev=r2(L.reduce((a,x)=>a+x.rev,0)), cost=r2(L.reduce((a,x)=>a+x.cost,0)), dts=L.map(x=>x.j.date).sort();
  const nl=x=>x.lines.filter(r=>r.l.qty>0 && r.c==null).length;
  const row=x=>{ const w=jWho(x.j), n=nl(x); return `<div class="pfd-r" data-pfdoc="${esc(x.j.id)}" role="button" tabindex="0"><span class="pfd-n"><b>№ ${esc(x.j.number)} · ${fd(x.j.date)}</b><small>${esc(w.pt||supShort(sup(x.j.supplierId).name||""))} · <em class="warn">нет цены у ${n} ${plural(n,["товара","товаров","товаров"])} из ${x.lines.filter(r=>r.l.qty>0).length}</em></small></span><span class="pfd-s"><b>${fm(x.rev)}</b></span><button type="button" class="btn sm pri pfd-pay" data-pfzk="${esc(x.j.id)}">Заполнить</button><i class="pfd-go2" aria-hidden="true">›</i></div>`; };
  return `<div class="pfd-sum"><div class="warn"><small>Накладных без закупки</small><b>${L.length}</b><span>на ${fm(rev)} ₽ выручки${cost?" · вписано "+fm(cost):""}</span></div>${L.length?`<div class="go" role="button" tabindex="0" data-pfzkp title="Заполнить по списку во вкладке «Закупка»"><i class="pkgo" aria-hidden="true">›</i><small>Много накладных?</small><b>Заполнить списком</b><span>во вкладке «Закупка» — одна за другой, сообщением Саида</span></div>`:""}</div>
    ${gs.length?gs.map(g=>{ const op=PFD.open.has(g.cid)||gs.length<=2; return `<section class="pfd-g${op?" open":""}"><button type="button" class="pfd-gh" data-pfg="${esc(g.cid)}" aria-expanded="${op}">${pvAva(g.cid)}<span class="pfd-gn"><b>${esc(pvCusName(g.cid))}</b><small>${g.L.length} ${plural(g.L.length,["накладная","накладные","накладных"])} без закупки</small></span><span class="pfd-gs">${fm(g.s)} ₽</span><i class="pfd-ga" aria-hidden="true">›</i></button><div class="pfd-gl">${g.L.sort((a,b)=>b.j.date.localeCompare(a.j.date)).map(row).join("")}</div></section>`; }).join("")
      : `<div class="pvempty">${pvIco("check","big")}<b>Закупка везде заполнена</b><small>Прибыль по этим накладным считается точно.</small></div>`}`; }
function pfdDraw(){ const box=$("#pfd"); if(!box) return; const k=PFD.k;
  box.innerHTML = k==="miss" ? pfdMiss(PFD.sc) : ["due","debt","old30"].includes(k) ? pfdDebt(k) : ["paid","perpaid"].includes(k) ? pfdPaid(k) : ["exp","inc","own"].includes(k) ? pfdRec(k) : pfdBy(k); }
function pfdClick(e){ const t=e.target.closest("[data-pfnav],[data-pfzk],[data-pfzkp],[data-pfpay],[data-pfall],[data-pfled],[data-pfg],[data-pfage],[data-pfsort],[data-pfdoc],[data-pvx],[data-pfmiss],[data-pfgo]"); if(!t) return;
  if(t.dataset.pfnav){ const [k,sc]=t.dataset.pfnav.split("|"); pfDetail(k, sc, PFD.rng); return; }
  if(t.dataset.pfzk){ const j=pfDoc(t.dataset.pfzk); if(!j) return; zkPageOpen(j); return; }
  if(t.dataset.pfzkp!=null){ const L=[...document.querySelectorAll("#pfd [data-pfdoc]")].map(r=>pfDoc(r.dataset.pfdoc)).filter(Boolean).map(j=>j.date).sort(); if(!L.length) return; pvCloseCard(); tabBackFrom("Прибыль", ()=>zkpGoMiss(L[0], L[L.length-1], L[0]===L[L.length-1]?"за "+fd(L[0]):"с "+fd(L[0])+" по "+fd(L[L.length-1]))); return; }
  if(t.dataset.pfpay){ const j=pfDoc(t.dataset.pfpay); if(!j) return; const p=payOf(j); setPay(j,p.tot,todayISO()); saveLocal(); const r=t.closest(".pfd-r"); if(r) r.classList.add("justpaid"); toast("ok","Оплачено","Накладная № "+j.number+" · "+fm(p.left)+" ₽ — "+jWho(j).main); setTimeout(()=>{ pfdDraw(); if(curTab==="profit") drawProfit(); },260); return; }
  if(t.dataset.pfall){ payAll(t.dataset.pfall, todayISO()); pfdDraw(); return; }
  if(t.dataset.pfled){ pvLedger(t.dataset.pfled); return; }
  if(t.dataset.pfg!=null){ const g=t.dataset.pfg, s=t.closest(".pfd-g"), op=!s.classList.contains("open"); s.classList.toggle("open",op); t.setAttribute("aria-expanded",op); if(op) PFD.open.add(g); else PFD.open.delete(g); return; }
  if(t.dataset.pfage!=null){ PFD.age=t.dataset.pfage; pfdDraw(); return; }
  if(t.dataset.pfsort){ PFD.sort=t.dataset.pfsort; pfdDraw(); return; }
  if(t.dataset.pfdoc){ if(e.target.closest("button")) return; const j=pfDoc(t.dataset.pfdoc); if(j) docCard(j,false); return; }
  if(t.dataset.pvx){ const x=pfArr("pother").find(y=>y.id===t.dataset.pvx); if(x){ pvCloseCard(); setTimeout(()=>pvItemOpen(x),220); } return; }
  if(t.dataset.pfmiss!=null){ const [a,b]=pfRange(PF()); pvCloseCard(); tabBackFrom("Прибыль", ()=>zkpGoMiss(a==="0000"?"2000-01-01":a, b==="9999"?todayISO():b, pfdPer()?"«"+pfdPer().toLowerCase()+"»":"за период")); return; }
  if(t.dataset.pfgo!=null){ pvCloseCard(); const b=document.querySelector('#pv-seg [data-pv="fin"]'); if(b) b.click(); return; } }
document.addEventListener("keydown", e=>{ if((e.key==="Enter"||e.key===" ") && e.target.closest && e.target.closest("#pfd [role=button], #pf-cards .pk[data-pfd], #pf-paysum [data-pfd]") && !e.target.matches("button")){ e.preventDefault(); e.target.click(); } });
document.addEventListener("click", e=>{ const t=e.target.closest && e.target.closest("#pf-cards .pk[data-pfd], #pf-paysum [data-pfd]"); if(t) pfDetail(t.dataset.pfd); });

/* ---------- Долги: кому я должен и кто должен мне. Накладные и их оплаты не трогает. ---------- */
const DB_IN="Мне должны", DB_OUT="Я должен";
let DBUI={side:DB_IN, q:"", flt:"open", name:"", sum:"", date:"", due:"", note:"", pay:"", payDate:"", payNote:"", cl:null, clNote:"", en:null, enV:""};
let dbOpen="";
/* «Я должен Тане» — сумма из таблицы «Склад Мелитопольская», вкладка «ДАНЯ» (17.12.2026, просьба Даниила).
   Берётся число из закреплённой верхней строки (F1, формула Даниила =SUM(C…:C) — плюс: я должен Тане, минус: Таня мне; 29.12.2026 Даниил перенёс итог наверх);
   нет его там — по-старому, число под надписью «Всего:».
   Сервер — тот же ozon op:"rfz" (Code.gs ≥ 85, cols:6), Code.gs не менялся. Карточка только для чтения: правится в таблице. */
const DBT_ID="tanya-sheet", DBT_LS="frudom-dbtanya", DBT_URL="https://docs.google.com/spreadsheets/d/1zIpjnYnpmJoGqmQLwTan7fpGcoqD-xCT1tRlj91sGkU/edit?gid=785201978#gid=785201978";
const DBT={at:0, v:null, rows:[], last:"", name:"", err:"", busy:false};
try{ const o=JSON.parse(localStorage.getItem(DBT_LS)||"null"); if(o && typeof o.v==="number") Object.assign(DBT, {at:o.at||0, v:o.v, rows:o.rows||[], last:o.last||"", name:o.name||""}); }catch(e){}
function dbtNum(t){ t=String(t==null?"":t).replace(/[\s\u00a0\u202f₽р]/gi,"").replace(/[−–]/g,"-").replace(",","."); return /^-?\d+(\.\d+)?$/.test(t)?+t:NaN; }
function dbtIso(t){ const m=String(t||"").match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m?m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0"):""; }
/* разбор вкладки: итог в верхней строке правее записей (столбцы A–D пустые), иначе под последним «Всего:»; последние записи с датами */
function dbtParse(R){ let v=NaN; const h=R[0]||[];
  if(!h.slice(0,4).some(x=>String(x||"").trim())) for(let c=4;c<h.length && isNaN(v);c++) v=dbtNum(h[c]);
  for(let i=R.length-1;i>=0 && isNaN(v);i--){ const r=R[i]||[];
    for(let c=0;c<r.length;c++){ if(/^\s*всего\s*:?\s*$/i.test(r[c]||"")){
      const nx=(R[i+1]||[])[c], rt=r[c+1]; v=dbtNum(nx); if(isNaN(v)) v=dbtNum(rt); if(!isNaN(v)) break; } } }
  let d="", last="", rows=[];
  R.forEach(r=>{ r=r||[]; const di=dbtIso(r[0]); if(di){ d=di; last=di; } const s=dbtNum(r[2]);
    if(String(r[1]||"").trim() && !isNaN(s) && !/долг\s+даня/i.test(r[1])) rows.push({d, n:String(r[1]).trim(), s, w:String(r[3]||"").trim()}); });
  return {v, last, rows:rows.slice(-10).reverse()}; }
async function dbtLoad(force){ if(DBT.busy) return; if(!force && DBT.at && Date.now()-DBT.at<5*60e3) return;
  if(!online()){ DBT.err="нет интернета"; dbtPaint(); return; }
  DBT.busy=true; DBT.err=""; dbtPaint();
  try{ const j=await api({action:"ozon", op:"rfz", tab:"ДАНЯ", cols:12});
    if(!j||j.ok===false){ const e=j&&j.error||"нет ответа"; DBT.err=/неизвестное действие/.test(e)?"Нужно обновить Code.gs (версия 85 или новее)":e; }
    else { const P=dbtParse(j.rows||[]);
      if(isNaN(P.v)) DBT.err="В таблице «"+(j.name||"Склад Мелитопольская")+"», вкладка «ДАНЯ», не нашёл итог: он должен стоять в самой верхней строке (F1)";
      else { Object.assign(DBT, {v:r2(P.v), rows:P.rows, last:P.last, name:j.name||"", at:Date.now()});
        try{ localStorage.setItem(DBT_LS, JSON.stringify({v:DBT.v, rows:DBT.rows, last:DBT.last, name:DBT.name, at:DBT.at})); }catch(e){} } } }
  catch(e){ DBT.err=String(e&&e.message||e); }
  DBT.busy=false; dbtPaint(); }
/* как обычный долг — чтобы плитки, фильтры и поиск считали его вместе с остальными */
function dbtItem(){ if(DBT.v==null) return null; const v=DBT.v;
  return {id:DBT_ID, sheet:1, side:v<0?DB_IN:DB_OUT, name:"Таня", sum:String(Math.abs(v)), paid:"0", date:DBT.last||todayISO(), due:"", note:"из таблицы «Склад Мелитопольская» · вкладка «ДАНЯ»", closed:Math.abs(v)<0.005?"1":"", pays:"[]"}; }
function dbAll(){ const t=dbtItem(); return t?[t].concat(pfArr("debts")):pfArr("debts"); }
/* вид долга: «Поставщики» / «Личное» (17.12.2026, просьба Даниила). Хранится в личных настройках (prefs.dbCat {ID долга: sup|me}) —
   долги видит только Даниил, поэтому Code.gs не менялся. Долг без своей отметки берёт вид других долгов этого же человека. */
const DB_CATS={sup:"Поставщики", work:"Работа", me:"Личное"}, DB_CAT1={sup:"поставщик", work:"работа", me:"личное", tax:"налог"}, DB_CATF={sup:"Поставщик", work:"Работа", me:"Личное"};   /* «Работа» — 29.12.2026, просьба Даниила; в «Деньгах» считается бизнесом */
const dbAcX=()=>Math.max(0,Object.keys(DB_CATS).indexOf(DBUI.ac))*100+"%";
function dbAcPaint(){ const g=$("#db-ac"); if(!g) return; g.style.setProperty("--x", dbAcX()); g.querySelectorAll("[data-dbac]").forEach(y=>{ const on=y.dataset.dbac===DBUI.ac; y.classList.toggle("on", on); y.setAttribute("aria-pressed", on); }); }
function dbCatMap(){ const m=getPrefs().dbCat; return m&&typeof m==="object"?m:{}; }
function dbCatOf(x, m){ m=m||dbCatMap(); if(!x) return ""; if(typeof isTax==="function" && isTax(x)) return "tax"; if(DB_CATS[m[x.id]]) return m[x.id]; const n=norm(x.name||""); if(!n) return "";
  for(const y of dbAll()) if(y.id!==x.id && DB_CATS[m[y.id]] && norm(y.name||"")===n) return m[y.id]; return ""; }
function dbCatByName(name){ const n=norm(name||""), m=dbCatMap(); if(!n) return ""; for(const y of dbAll()) if(DB_CATS[m[y.id]] && norm(y.name||"")===n) return m[y.id]; return ""; }
function dbCatSet(id, c){ const p=getPrefs(), m=Object.assign({}, dbCatMap()); if(DB_CATS[c]) m[id]=c; else delete m[id]; p.dbCat=m; setPrefs(p,true); }
function dbCatOk(x, m){ const c=DBUI.cat||""; if(!c) return true; const v=dbCatOf(x, m); return c==="none"?!v:v===c; }
function dbCatBar(){ const m=dbCatMap(), all=dbAll().filter(x=>dbLeft(x)>0.004), n={sup:0, work:0, me:0, tax:0, none:0}; all.forEach(x=>{ n[dbCatOf(x,m)||"none"]++; });
  if(DBUI.cat==="none" && !n.none) DBUI.cat="";
  const b=(k, t, c)=>`<button type="button" data-dbc="${k}" class="${(DBUI.cat||"")===k?"on":""}" aria-pressed="${(DBUI.cat||"")===k}">${t}${c!=null?` <em>${c}</em>`:""}</button>`;
  return `<div class="pfchips dbcats" role="group" aria-label="Какие долги: поставщики, работа или личные">${b("","Все", all.length)}${Object.keys(DB_CATS).map(k=>b(k, DB_CATS[k], n[k])).join("")}${n.tax||DBUI.cat==="tax"?b("tax","Налоги", n.tax):""}${n.none?b("none","Без вида", n.none):""}</div>`; }
function dbCatRow(x){ if(typeof isTax==="function" && isTax(x)) return ""; const v=dbCatOf(x), own=DB_CATS[dbCatMap()[x.id]];
  return `<div class="dbcr"><span class="muted">Вид долга${v&&!own?" (как у других долгов «"+esc(x.name||"")+"»)":""}:</span>${Object.keys(DB_CATS).map(k=>`<button type="button" class="chip${v===k?" on":""}" aria-pressed="${v===k}" data-dbcat="${esc(x.id)}|${k}">${DB_CATS[k]}</button>`).join("")}</div>`; }
function dbtWhen(){ if(!DBT.at) return ""; const d=new Date(DBT.at), t=todayISO(), di=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  return (di===t?"сегодня":fd(di))+" в "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"); }
function dbtBody(){ const v=DBT.v||0;
  const head=`<div class="dbpz dbt"><div class="dbpzh"><b>${v<0?"Таня должна вам":"Вы должны Тане"} ${fm(Math.abs(v))} ₽</b><span class="muted">${DBT.busy?"обновляю…":"обновлено "+esc(dbtWhen())}</span></div>
      <p class="muted dbtn">Сумма берётся из таблицы «Склад Мелитопольская», вкладка «ДАНЯ» — итог в верхней строке (F1). Плюс — вы должны Тане, минус — она вам. Записи и погашения ведите в таблице, здесь сумма обновится сама.</p>
      ${DBT.err?`<div class="dbph2 bad">${esc(DBT.err)}</div>`:""}
      <div class="dbpb"><button type="button" class="btn pri" data-dbtre ${DBT.busy?"disabled":""}>Обновить из таблицы</button><a class="btn" href="${DBT_URL}" target="_blank" rel="noopener">Открыть таблицу ↗</a></div></div>`;
  const L=DBT.rows||[];
  const hist=`<div class="dbhs"><div class="dbhsh"><b>Последние записи в таблице</b>${L.length?`<span class="muted">${L.length}</span>`:""}</div>${L.length?`<div class="dbhist">${L.map(r=>`<div><span>${r.d?fd(r.d)+" · ":""}${esc(r.n)}${r.w?` · <span class="muted">${esc(r.w)}</span>`:""}</span><b>${r.s<0?"−":""}${fm(Math.abs(r.s))} ₽</b></div>`).join("")}</div>`:`<div class="muted dbnone">Записей пока не видно</div>`}</div>`;
  return head+dbCatRow(dbtItem()||{id:DBT_ID, name:"Таня"})+hist; }
/* после загрузки — обновить плитки, счётчик и список на месте */
function dbtPaint(){ pvDbBadge();
  const box=$("#pv-debt"); if(!box || PV().dv==="board" || PV().dv==="credit" || PV().dv==="fix" || PV().dv==="find") return;
  const k=box.querySelector(".dbkpi"); if(k) k.outerHTML=dbKpiHtml().replace('class="pvkpi dbkpi"','class="pvkpi dbkpi calm"');
  const c=box.querySelector('.dbc[data-id="'+DBT_ID+'"]'), x=dbtItem();
  if(c && x){ c.classList.add("calm"); c.querySelector(".pdh").innerHTML=dbHead(x); c.classList.remove("in","out"); c.classList.add(x.side===DB_OUT?"out":"in"); if(c.classList.contains("open")) c.querySelector(".pdbi").innerHTML=dbtBody(); }
  else if(x && !c && dbShow().some(y=>y.id===DBT_ID)) dbPaintList(); }
function dbPays(x){ try{ const a=JSON.parse(x&&x.pays||"[]"); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function dbLeft(x){ if(!x || String(x.closed)==="1") return 0; return r2(Math.max(0,(+x.sum||0)-(+x.paid||0))); }
function dbLate(x){ return dbLeft(x)>0.004 && !!(x.due && x.due<todayISO()); }
function dbTouch(x){ const p=r2(dbPays(x).reduce((a,y)=>a+(+y.sum||0),0)); x.paid=String(p); x.pays=JSON.stringify(dbPays(x)); if((+x.sum||0)>0 && p>=(+x.sum||0)-0.004) x.closed="1"; return x; }
function dbPut(x, msg, soft){ if(!pfArr("debts").some(y=>y.id===x.id)) pfArr("debts").push(x); dirty("debts", x.id); if(msg) logEv("Прибыль", msg); saveLocal(); if(curTab!=="profit") return; if(soft && dbSoft(x.id)) return; drawProfit(); }
function dbNames(){ const s=new Set(); (D.customers||[]).forEach(c=>{ if(c.name) s.add(c.name); }); (D.suppliers||[]).forEach(c=>{ if(c.name) s.add(c.name); }); pfArr("debts").forEach(x=>{ if(x.name) s.add(x.name); }); return [...s].sort((a,b)=>a.localeCompare(b,"ru")); }
/* подсказки «Кто»: своё окошко вместо стандартного списка телефона — коротко, по группам, только подходящие */
let DBSG={i:-1, L:[]};
function dbSugList(q){ const n=norm(q||""), seen=new Set(), out=[];
  const add=(v, g, sub)=>{ v=String(v||"").trim(); const k=norm(v); if(!v || seen.has(k)) return; if(n && !k.includes(n) && !norm(sub||"").includes(n)) return; seen.add(k); out.push({v, g, sub:sub&&sub!==v?sub:""}); };
  const past={}; pfArr("debts").forEach(x=>{ if(x.name) past[x.name]=(past[x.name]||"")<(x.date||"")?(x.date||""):past[x.name]; });
  Object.keys(past).sort((a,b)=>String(past[b]).localeCompare(String(past[a]))).forEach(v=>add(v, "Раньше в долгах"));
  (D.customers||[]).filter(c=>c.id && !c._del && !isPriv(c.id) && !c.priv).forEach(c=>add(cusNm(c.id)||c.name, "Заказчики", c.name));
  (D.suppliers||[]).forEach(s=>add(s.name, "Поставщики"));
  return out.slice(0, n?10:8); }
function dbSugOpen(){ const box=$("#db-sug"), el=$("#db-name"); if(!box||!el) return; const q=el.value.trim(), L=dbSugList(q);
  const exact=L.length===1 && norm(L[0].v)===norm(q); DBSG={i:-1, L};
  if(!L.length || exact){ dbSugClose(); return; }
  let g=""; box.innerHTML=L.map((x,i)=>{ const h=x.g!==g?`<div class="dbsg-h">${esc(x.g)}</div>`:""; g=x.g;
    return h+`<button type="button" role="option" class="dbsg" data-dbsug="${esc(x.v)}" data-i="${i}"><b>${esc(x.v)}</b>${x.sub?`<small>${esc(x.sub)}</small>`:""}</button>`; }).join("");
  box.hidden=false; el.setAttribute("aria-expanded","true"); }
function dbSugClose(){ const box=$("#db-sug"), el=$("#db-name"); if(box){ box.hidden=true; box.innerHTML=""; } if(el) el.setAttribute("aria-expanded","false"); DBSG.i=-1; }
function dbSugKey(e){ const box=$("#db-sug"); if(!box || box.hidden) return false; const B=[...box.querySelectorAll(".dbsg")];
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){ e.preventDefault(); DBSG.i=(DBSG.i+(e.key==="ArrowDown"?1:-1)+B.length)%B.length; B.forEach((b,i)=>b.classList.toggle("on", i===DBSG.i)); B[DBSG.i].scrollIntoView({block:"nearest"}); return true; }
  if(e.key==="Enter" && DBSG.i>=0){ e.preventDefault(); B[DBSG.i].click(); return true; }
  if(e.key==="Escape"){ e.preventDefault(); dbSugClose(); return true; }
  return false; }
function dbShow(){ const q=norm(DBUI.q||""), cm=dbCatMap(); return dbAll().filter(x=>{
  if(DBUI.flt==="open" && dbLeft(x)<=0.004) return false;
  if(DBUI.flt==="in" && (x.side===DB_OUT || dbLeft(x)<=0.004)) return false;
  if(DBUI.flt==="out" && (x.side!==DB_OUT || dbLeft(x)<=0.004)) return false;
  if(DBUI.flt==="late" && !dbLate(x)) return false;
  if(!dbCatOk(x, cm)) return false;
  return !q || norm((x.name||"")+" "+(x.note||"")+" "+dbPays(x).map(p=>p.note||"").join(" ")).includes(q);
}).sort((a,b)=>(b.sheet?1:0)-(a.sheet?1:0)||(b.date||"").localeCompare(a.date||"")||String(b.id).localeCompare(String(a.id))); }
function dbAdd(){
  const name=(DBUI.name||"").trim(), v=+num(DBUI.sum||"");
  if(!name){ toast("err","Напишите, кто", DBUI.side===DB_IN?"Кто вам должен.":"Кому должны вы."); const el=$("#db-name"); if(el) el.focus(); return; }
  if(!(v>0)){ toast("err","Напишите сумму",""); const el=$("#db-sum"); if(el) el.focus(); return; }
  const x={id:uid(), date:DBUI.date||todayISO(), side:DBUI.side===DB_OUT?DB_OUT:DB_IN, name, sum:String(r2(v)), paid:"0", due:DBUI.due||"", note:(DBUI.note||"").trim(), closed:"", pays:"[]", by:curUser()||""};
  DBUI.name=""; DBUI.sum=""; DBUI.note=""; DBUI.due=""; DBUI.addOpen=false; dbOpen=x.id;
  if(DB_CATS[DBUI.ac]){ const p=getPrefs(), m=Object.assign({}, dbCatMap()); m[x.id]=DBUI.ac; p.dbCat=m; p.dbCatLast=DBUI.ac; setPrefs(p,true); }
  dbPut(x, x.side+": "+name+" — "+fm(v)+" ₽");
  toast("ok","Долг записан", name+" · "+fm(v)+" ₽");
}
function dbPay(id, all){
  const x=pfArr("debts").find(y=>y.id===id); if(!x) return;
  const left=dbLeft(x), v=all?left:+num(DBUI.pay||"");
  if(!(left>0.004)){ toast("info","Долг уже закрыт", x.name); return; }
  if(!(v>0)){ toast("err","Напишите сумму","Сколько уже вернули."); return; }
  if(v>left+0.004){ toast("err","Сумма больше остатка","Осталось "+fm(left)+" ₽."); return; }
  const cm=((all && DBUI.cl && DBUI.cl.id===id ? DBUI.clNote : DBUI.payNote)||"").trim(), pays=dbPays(x).filter(p=>!p.cl); pays.push({id:uid(), date:DBUI.payDate||todayISO(), sum:String(r2(Math.min(v,left))), note:cm});
  x.pays=JSON.stringify(pays); x.closed=""; dbTouch(x); DBUI.pay=""; DBUI.payNote=""; DBUI.payDate=todayISO(); DBUI.cl=null; DBUI.clNote="";
  dbPut(x, "Погашение «"+x.name+"»: "+fm(Math.min(v,left))+" ₽"+(String(x.closed)==="1"?" — долг закрыт":"")+(cm?" · "+cm:""), true);
  const cz=String(x.closed)==="1"; toast("ok", cz?"Долг закрыт":"Погашение записано", x.name+(cz?(cm?" · "+cm:""):" · осталось "+fm(dbLeft(x))+" ₽"));
}
function dbUndo(id, pid){
  const x=pfArr("debts").find(y=>y.id===id); if(!x) return;
  const pays=dbPays(x); if(!pays.length) return; const k=pid?pays.findIndex(p=>p.id===pid):pays.length-1; if(k<0) return; const last=pays.splice(k,1)[0];
  x.pays=JSON.stringify(pays.filter(p=>!p.cl)); x.closed=""; dbTouch(x);
  dbPut(x, last.cl?"Долг «"+x.name+"» снова открыт":"Отменено погашение «"+x.name+"»: "+fm(+last.sum||0)+" ₽", true);
  toast("info",last.cl?"Долг снова открыт":"Погашение убрано", x.name);
}
function dbForgive(id){
  const x=pfArr("debts").find(y=>y.id===id); if(!x) return;
  const left=dbLeft(x); if(!(left>0.004)) return;
  const cm=(DBUI.clNote||"").trim(); x.pays=JSON.stringify(dbPays(x).filter(p=>!p.cl).concat({id:uid(), date:DBUI.payDate||todayISO(), sum:"0", note:cm, cl:1})); x.closed="1"; DBUI.cl=null; DBUI.clNote=""; DBUI.payNote=""; DBUI.payDate=todayISO();
  dbPut(x, "Долг «"+x.name+"» закрыт без оплаты, остаток "+fm(left)+" ₽"+(cm?" · "+cm:""), true);
  toast("ok","Долг закрыт", "Остаток "+fm(left)+" ₽ больше не ждём.");
}
function dbReopen(id){
  const x=pfArr("debts").find(y=>y.id===id); if(!x) return;
  x.pays=JSON.stringify(dbPays(x).filter(p=>!p.cl)); x.closed=""; dbTouch(x);
  dbPut(x, "Долг «"+x.name+"» снова открыт", true);
}
function dbEdit(id){
  const box=document.querySelector('.dbc[data-id="'+id+'"]'); const x=pfArr("debts").find(y=>y.id===id); if(!box||!x) return;
  const name=box.querySelector(".db-name").value.trim(), sum=+num(box.querySelector(".db-sum").value);
  if(!name){ toast("err","Напишите, кто",""); return; }
  if(!(sum>0)){ toast("err","Напишите сумму",""); return; }
  if(sum<(+x.paid||0)-0.004){ toast("err","Сумма меньше уже погашенного", "Уже возвращено "+fm(+x.paid)+" ₽."); return; }
  const sum0=+x.sum||0; x.name=name; x.sum=String(r2(sum)); x.due=box.querySelector(".db-due").value||""; x.note=box.querySelector(".db-note").value.trim();
  if(typeof isTax==="function" && isTax(x) && Math.abs(sum-sum0)>=0.01 && taxEstOf(x)) x.note=taxNoteFix(taxYm(x));   /* сумму налога поправили руками — больше не пересчитывать */
  x.side=box.querySelector(".db-side").value===DB_OUT?DB_OUT:DB_IN; const wasF=String(x.closed)==="1" && (+x.paid||0)<(+x.sum||0)-0.004; x.closed=wasF?"1":""; dbTouch(x);
  dbPut(x, "Изменён долг «"+name+"»: "+x.side+" "+fm(+x.sum)+" ₽", true);
  toast("ok","Долг изменён", name);
}
function dbDel(id){
  const x=pfArr("debts").find(y=>y.id===id); if(!x) return;
  D.debts=pfArr("debts").filter(y=>y.id!==id); if(dbOpen===id) dbOpen=""; if(typeof taxForget==="function") taxForget(id); if(dbCatMap()[id]) dbCatSet(id, "");
  dirty("debts", id, true); logEv("Прибыль","Удалён долг «"+x.name+"»: "+x.side+" "+fm(+x.sum||0)+" ₽"); saveLocal(); if(curTab==="profit" && !dbSoft(id)) drawProfit();
}
function dbHead(x){
  const left=dbLeft(x), inn=x.side!==DB_OUT, late=dbLate(x), paid=+x.paid||0, sum=+x.sum||0, done=left<=0.004, forg=done && paid<sum-0.004;
  const w=sum>0?Math.min(100, paid/sum*100):(done?100:0), part=!done && paid>0.004;
  const letter=esc((x.name||"?").trim().slice(0,1).toUpperCase());
  return `<span class="dbwho"><span class="dbava" aria-hidden="true">${letter}</span><span class="pdn"><b>${esc(x.name||"Без имени")}</b><small class="dbmeta"><span class="dbk ${inn?"":"out"}">${esc(x.side||DB_IN)}</span>${(c=>c?`<span class="dbk c-${c}">${DB_CAT1[c]}</span>`:"")(dbCatOf(x))}${x.sheet?`<span class="dbk tbl">из таблицы</span>`:""}<span>${fd(x.date)}</span>${late?`<span class="dbk late">просрочен</span>`:""}</small>${x.note?`<small class="dbnt">${esc(x.note)}</small>`:""}${done?dbClTxt(x):""}</span></span>
      <span class="pdd"><small${done?"":` class="dbleft"`}>${done?(forg?"Закрыт":"Погашен"):"Осталось"}</small><b>${done?fm(sum):fm(left)}</b>${part?`<small class="dbof">из ${fm(sum)}</small>`:""}</span><span class="pda" aria-hidden="true">▾</span>
      ${part?`<span class="dbprog"><span class="pdbar"><i style="--w:${w.toFixed(1)}%"></i></span><small>${inn?"вернули":"отдали"} ${fm(paid)} ₽ · ${Math.round(w)}%</small></span>`:""}`;
}
function dbBody(x){
  const left=dbLeft(x), inn=x.side!==DB_OUT, paid=+x.paid||0, sum=+x.sum||0, forg=String(x.closed)==="1" && paid<sum-0.004, pays=dbPays(x).filter(p=>forg || !p.cl), nPay=pays.filter(p=>!p.cl).length, clo=!!(DBUI.cl && DBUI.cl.id===x.id), half=r2(left/2);
  const pay=left>0.004?`<div class="dbpz dbpzc${clo?" cls":""}"><div class="dbpart"${clo?" inert":""}><div><div class="dbpzh"><b>${inn?"Вам вернули часть?":"Отдали часть?"}</b><span class="muted">Осталось ${fm(left)} ₽</span></div>
      <div class="dbpay"><label class="f dbpv"><span>${inn?"Сколько вернули":"Сколько отдали"}, ₽</span><input id="db-pay" inputmode="decimal" placeholder="${esc(fm(left))}" value="${esc(DBUI.pay||"")}"></label><label class="f dbpd"><span>Дата</span><input type="date" id="db-paydate" value="${esc(DBUI.payDate||todayISO())}"></label><label class="f dbpn"><span>Комментарий</span><input id="db-paynote" maxlength="200" value="${esc(DBUI.payNote||"")}" placeholder="например, через Таню"></label></div>
      <div class="dbqk">${half>=1?`<button type="button" class="chip" data-dbq="${half}">Половину · ${fm(half)}</button>`:""}<button type="button" class="chip" data-dbq="${left}">Весь остаток · ${fm(left)}</button></div>
      <div class="dbph2" id="db-payh" aria-live="polite"></div>
      <div class="dbpb"><button type="button" class="btn pri" data-dbpay="${esc(x.id)}">Записать погашение</button><button type="button" class="btn" data-dball="${esc(x.id)}">Всё погашено</button></div></div></div>${dbClHtml(x)}</div>`
    :`<div class="dbdone">${forg?`Закрыт без оплаты · не вернули ${fm(r2(sum-paid))} ₽`:`Погашен полностью · ${fm(sum)} ₽`}</div>`;
  const hist=`<div class="dbhs"><div class="dbhsh"><b>История погашений</b>${nPay?`<span class="muted">${nPay} · ${fm(paid)} ₽</span>`:""}</div>${pays.length?`<div class="dbhist">${pays.slice().reverse().map(p=>dbHistRow(x, p)).join("")}</div>`:`<div class="muted dbnone">Погашений пока нет</div>`}</div>`;
  const ed=`<details class="dbed"><summary>Изменить долг</summary><div class="grid"><label class="f">Кто<input class="db-name" value="${esc(x.name||"")}"></label><label class="f">Сторона<select class="db-side"><option value="${DB_IN}"${inn?" selected":""}>${DB_IN}</option><option value="${DB_OUT}"${!inn?" selected":""}>${DB_OUT}</option></select></label><label class="f">Сумма долга<input class="db-sum" inputmode="decimal" value="${esc(String(x.sum||"").replace(".",","))}"></label><label class="f">Вернуть до<input type="date" class="db-due" value="${esc(x.due||"")}"></label><label class="f wide">Заметка<input class="db-note" maxlength="200" value="${esc(x.note||"")}"></label></div>
      <div class="dbeda"><button type="button" class="btn sm" data-dbedit="${esc(x.id)}">Сохранить правку</button>${left>0.004?`<button type="button" class="btn ghost sm" data-dbclose="${esc(x.id)}">Закрыть без оплаты</button>`:(forg?`<button type="button" class="btn ghost sm" data-dbre="${esc(x.id)}">Снова открыть</button>`:"")}<span style="flex:1"></span><button type="button" class="btn ghost sm danger" data-dbdel="${esc(x.id)}">Удалить</button></div></details>`;
  if(typeof isTax==="function" && isTax(x)) return taxBox(x)+(clo?`<div class="dbpz dbpzc cls">${dbClHtml(x)}</div>`:"")+hist+ed;
  return dbCatRow(x)+pay+hist+ed;
}
/* ---- комментарий к закрытию и к погашениям (29.12.2026, просьба Даниила: «закрыл с прихода от Оренбурга», «через Таню») ----
   «Всё погашено» и «Закрыть без оплаты» раскрывают «Закрываем долг»: комментарий, дата, подсказки из прошлых комментариев.
   Хранение — в тех же `pays`: у погашения поле note; закрытие без оплаты — строка {sum:"0", cl:1, date, note}, в «погашено» не входит. */
const dbLastPay=x=>{ const L=dbPays(x), forg=(+x.paid||0)<(+x.sum||0)-0.004; return forg ? L.filter(p=>p.cl).pop()||null : L.filter(p=>!p.cl).pop()||null; };
function dbClTxt(x){ const p=dbLastPay(x); return p && p.note ? `<small class="dbnt dbcln">${IC_CM}<span>${esc(p.note)}</span></small>` : ""; }
const DB_CM=["Через Таню","С прихода от ","Наличными","Переводом на карту"];
function dbCmList(){ const seen=new Set(), out=[], L=[]; pfArr("debts").forEach(x=>dbPays(x).forEach(p=>{ const n=(p.note||"").trim(); if(n && n.length<=48 && !/^Доска «/.test(n)) L.push([p.date||"", n]); }));
  L.sort((a,b)=>a[0]<b[0]?1:a[0]>b[0]?-1:0).map(a=>a[1]).concat(DB_CM).forEach(n=>{ const k=norm(n); if(out.length<5 && !seen.has(k)){ seen.add(k); out.push(n); } }); return out; }
function dbClHtml(x){ const c=DBUI.cl, on=!!(c && c.id===x.id), no=on && c.k==="no", left=dbLeft(x);
  return `<div class="dbclp"${on?"":" inert"}><div><div class="dbpzh"><b id="db-clh">${no?"Закрываем без оплаты":"Закрываем долг"}</b><span class="muted" id="db-cls">${no?"не ждём ":""}${fm(left)} ₽</span></div>
    <div class="dbclg"><label class="f"><span>Комментарий</span><input id="db-clnote" maxlength="200" autocomplete="off" enterkeyhint="done" placeholder="например, с прихода от Оренбурга" value="${esc(on?DBUI.clNote||"":"")}"></label><label class="f"><span>Дата</span><input type="date" id="db-cldate" value="${esc(DBUI.payDate||todayISO())}"></label></div>
    <div class="dbqk" role="group" aria-label="Подсказки">${dbCmList().map(n=>`<button type="button" data-dbcc="${esc(n)}">${esc(n.trim())}${/\s$/.test(n)?"…":""}</button>`).join("")}</div>
    <div class="dbpb"><button type="button" class="btn pri" data-dbclgo="${esc(x.id)}">Закрыть долг</button><button type="button" class="btn ghost" data-dbclx="${esc(x.id)}">Отмена</button></div></div></div>`; }
const dbBox=id=>document.querySelector('#db-list .dbc[data-id="'+CSS.escape(id)+'"]');
function dbClOpen(id, k){ const x=pfArr("debts").find(y=>y.id===id); if(!x || !(dbLeft(x)>0.004)) return; const c=dbBox(id);
  DBUI.cl={id, k}; DBUI.clNote=DBUI.payNote||""; if(!DBUI.payDate) DBUI.payDate=todayISO();
  let z=c&&c.querySelector(".dbpzc"); if(c && !z){ dbSoft(id); z=c.querySelector(".dbpzc"); } if(!z) return;
  const p=z.querySelector(".dbclp"), t=document.createElement("div"); t.innerHTML=dbClHtml(x); p.innerHTML=t.firstElementChild.innerHTML; p.inert=false;
  const a=z.querySelector(".dbpart"); if(a) a.inert=true; void z.offsetHeight; z.classList.add("cls");
  const i=$("#db-clnote"); if(i){ i.focus({preventScroll:true}); i.setSelectionRange(i.value.length,i.value.length); }
  setTimeout(()=>{ const r=z.getBoundingClientRect(); if(r.top<90 || r.bottom>innerHeight-70) z.scrollIntoView({behavior:"smooth", block:"center"}); }, 340); }
function dbClShut(){ const c=DBUI.cl; if(!c) return; DBUI.payNote=DBUI.clNote; DBUI.cl=null; DBUI.clNote=""; const z=dbBox(c.id)&&dbBox(c.id).querySelector(".dbpzc"); if(!z) return;
  z.classList.remove("cls"); const a=z.querySelector(".dbpart"), p=z.querySelector(".dbclp"); p.inert=true;
  if(!a){ setTimeout(()=>z.remove(), 320); return; } a.inert=false; const n=$("#db-paynote"), d=$("#db-paydate"); if(n) n.value=DBUI.payNote; if(d) d.value=DBUI.payDate; const b=a.querySelector("[data-dball]"); if(b) b.focus({preventScroll:true}); }
function dbClGo(id){ const c=DBUI.cl; if(!c || c.id!==id) return; if(c.k==="no") dbForgive(id); else dbPay(id, true); }
/* строка истории: дата, комментарий (нажатие — вписать или поправить), сумма, «×» */
function dbHistRow(x, p){ const k=esc(x.id)+"|"+esc(p.id||""), ed=DBUI.en===x.id+"|"+(p.id||"") && p.id;
  return `<div class="dbhr${ed?" ed":""}" data-p="${esc(p.id||"")}"><span class="dbhd">${fd(p.date)}${p.cl?" · закрыт без оплаты":""}</span>${ed
    ?`<span class="dbhe"><input id="db-ennote" maxlength="200" autocomplete="off" enterkeyhint="done" aria-label="Комментарий" placeholder="например, через Таню" value="${esc(DBUI.enV||"")}"><button type="button" class="btn pri sm" data-dbens>Сохранить</button><button type="button" class="btn ghost sm" data-dbenx>Отмена</button></span>`
    :p.id?`<button type="button" class="dbhn${p.note?"":" no"}" data-dben="${k}" title="${p.note?"Изменить комментарий":"Добавить комментарий"}">${p.note?`<span>${esc(p.note)}</span>${IC_EDIT}`:`<span>+ комментарий</span>`}</button>`:`<span class="dbhn">${esc(p.note||"")}</span>`}
    <b>${p.cl?"":fm(+p.sum||0)+" ₽"}</b><button type="button" class="dbpx" data-dbpdel="${k}" title="${p.cl?"Снова открыть долг":"Убрать это погашение"}" aria-label="${p.cl?"Снова открыть долг":"Убрать это погашение"}">×</button></div>`; }
function dbEnRow(key){ const [id,pid]=String(key||"").split("|"), x=pfArr("debts").find(y=>y.id===id), p=x&&dbPays(x).find(q=>q.id===pid), c=dbBox(id), r=c&&c.querySelector('.dbhr[data-p="'+CSS.escape(pid||"")+'"]'); if(r&&p) r.outerHTML=dbHistRow(x, p); return {x, p, c}; }
function dbEnOpen(key){ const was=DBUI.en, [id,pid]=key.split("|"), x=pfArr("debts").find(y=>y.id===id), p=x&&dbPays(x).find(q=>q.id===pid); if(!p) return; DBUI.en=key; DBUI.enV=p.note||""; if(was && was!==key) dbEnRow(was); dbEnRow(key); const i=$("#db-ennote"); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } }
function dbEnShut(save){ const key=DBUI.en; if(!key) return; const v=(DBUI.enV||"").trim(), [id,pid]=key.split("|"), x=pfArr("debts").find(y=>y.id===id); DBUI.en=null; DBUI.enV="";
  if(save && x){ const L=dbPays(x), p=L.find(q=>q.id===pid); if(p && (p.note||"")!==v){ p.note=v; x.pays=JSON.stringify(L); dirty("debts", id); logEv("Прибыль","Долг «"+x.name+"»: комментарий к погашению "+fd(p.date)+" — "+(v||"убран")); saveLocal(); toast("ok", v?"Комментарий сохранён":"Комментарий убран", x.name+(v?" · "+v:"")); } }
  const r=dbEnRow(key); if(r.c && r.x) r.c.querySelector(".pdh").innerHTML=dbHead(r.x); }
function dbClClick(b){ const d=b.dataset;
  if(d.dbclx!=null){ dbClShut(); return true; } if(d.dbclgo){ dbClGo(d.dbclgo); return true; }
  if(d.dbcc!=null){ const i=$("#db-clnote"); DBUI.clNote=d.dbcc; if(i){ i.value=d.dbcc; i.focus(); i.setSelectionRange(i.value.length,i.value.length); } return true; }
  if(d.dben){ dbEnOpen(d.dben); return true; } if(d.dbens!=null){ dbEnShut(true); return true; } if(d.dbenx!=null){ dbEnShut(false); return true; } return false; }
function dbClKey(e){ const id=e.target.id; if(id!=="db-clnote" && id!=="db-ennote") return false; if(e.isComposing) return true;
  if(e.key==="Enter"){ e.preventDefault(); if(id==="db-ennote") dbEnShut(true); else if(DBUI.cl) dbClGo(DBUI.cl.id); return true; }
  if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); if(id==="db-ennote") dbEnShut(false); else dbClShut(); return true; } return false; }
function dbCard(x, i){
  const left=dbLeft(x), op=dbOpen===x.id, inn=x.side!==DB_OUT;
  return `<article class="pdc dbc ${inn?"in":"out"}${op?" open":""}${left<=0.004?" clear":""}" data-id="${esc(x.id)}" style="--d:${Math.min(i,12)*35}ms">
    <button type="button" class="pdh" data-dbopen="${esc(x.id)}" aria-expanded="${op}">${dbHead(x)}</button>
    <div class="pdb"><div class="pdbi">${op?(x.sheet?dbtBody():dbBody(x)):""}</div></div></article>`;
}
/* раскрыть/свернуть карточку на месте — плавно, без перерисовки списка */
function dbToggle(id){
  const list=$("#db-list"); if(!list){ dbOpen=dbOpen===id?"":id; return; }
  const close=c=>{ if(!c) return; c.classList.remove("open"); c.querySelector(".pdh").setAttribute("aria-expanded","false"); const bi=c.querySelector(".pdbi"); bi.querySelectorAll("[id]").forEach(e=>e.removeAttribute("id")); setTimeout(()=>{ if(!c.classList.contains("open")) bi.innerHTML=""; }, 380); };
  const prev=dbOpen?list.querySelector('.dbc[data-id="'+CSS.escape(dbOpen)+'"]'):null;
  if(dbOpen===id){ dbOpen=""; close(prev); return; }
  close(prev); dbOpen=id; DBUI.pay=""; DBUI.payNote=""; DBUI.cl=null; DBUI.clNote=""; DBUI.en=null; DBUI.payDate=todayISO();
  const c=list.querySelector('.dbc[data-id="'+CSS.escape(id)+'"]'), x=dbAll().find(y=>y.id===id); if(!c||!x) return;
  c.querySelector(".pdbi").innerHTML=x.sheet?dbtBody():dbBody(x); if(x.sheet) dbtLoad(); c.querySelector(".pdh").setAttribute("aria-expanded","true");
  void c.offsetHeight; c.classList.add("open");
  setTimeout(()=>{ const r=c.getBoundingClientRect(); if(r.bottom>innerHeight-70) c.scrollIntoView({behavior:"smooth", block:"nearest"}); }, 380);
}
/* после погашения/правки — обновить плитки и одну карточку на месте, полоса едет плавно */
function dbSoft(id){
  const box=$("#pv-debt"), list=$("#db-list"); if(!box||!list||!box.querySelector(".dbkpi")) return false;
  const k=box.querySelector(".dbkpi"); k.outerHTML=dbKpiHtml().replace('class="pvkpi dbkpi"','class="pvkpi dbkpi calm"');
  pvDbBadge();
  const c=list.querySelector('.dbc[data-id="'+CSS.escape(id)+'"]'), x=pfArr("debts").find(y=>y.id===id), show=x && dbShow().some(y=>y.id===id);
  if(c && x){ const oi=c.querySelector(".dbprog .pdbar i"), ow=oi?getComputedStyle(oi).width:null;
    c.classList.add("calm"); c.querySelector(".pdh").innerHTML=dbHead(x); c.classList.toggle("clear", dbLeft(x)<=0.004);
    const ni=c.querySelector(".dbprog .pdbar i"); if(ni){ const nw=ni.style.getPropertyValue("--w"); ni.style.setProperty("--w", ow||"0%"); void ni.offsetWidth; requestAnimationFrame(()=>ni.style.setProperty("--w", nw)); }
    if(c.classList.contains("open")){ const bi=c.querySelector(".pdbi"), ed=bi.querySelector(".dbed"), eo=ed&&ed.open; bi.innerHTML=dbBody(x); if(eo){ const e2=bi.querySelector(".dbed"); if(e2) e2.open=true; } }
  }
  if(c && !show){ const h=c.offsetHeight; c.style.height=h+"px"; c.style.overflow="hidden"; void c.offsetHeight; c.classList.add("bye"); c.style.height="0px";
    setTimeout(()=>{ c.remove(); if(!list.querySelector(".dbc")) dbPaintList(); }, 420); if(dbOpen===id) dbOpen=""; }
  else if(!c && show) dbPaintList();
  return true;
}
function dbPayHint(){ const h=$("#db-payh"), x=pfArr("debts").find(y=>y.id===dbOpen); if(!h||!x) return; const left=dbLeft(x), v=+num(DBUI.pay||"");
  if(!(v>0)){ h.className="dbph2"; h.textContent=""; return; }
  if(v>left+0.004){ h.className="dbph2 bad"; h.textContent="Больше остатка — осталось "+fm(left)+" ₽"; return; }
  const rest=r2(left-v); h.className="dbph2 ok"; h.textContent=rest<=0.004?"Долг закроется полностью":"После этого останется "+fm(rest)+" ₽"; }
function dbPaintList(){
  const box=$("#db-list"); if(!box) return;
  const L=dbShow();
  box.innerHTML=L.length?L.map(dbCard).join(""):`<div class="dbempty"><b>${dbAll().length?"В этом фильтре пусто":"Долгов пока нет"}</b><span class="muted">${pfArr("debts").length?"Смените фильтр или поиск.":"Добавьте первую запись сверху."}</span></div>`;
  document.querySelectorAll("#db-tools [data-dbf]").forEach(b=>{ const on=b.dataset.dbf===DBUI.flt; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
function dbKpiHtml(){
  const cm=dbCatMap(), all=dbAll().filter(x=>dbCatOk(x, cm)), inn=r2(all.filter(x=>x.side!==DB_OUT).reduce((a,x)=>a+dbLeft(x),0)), out=r2(all.filter(x=>x.side===DB_OUT).reduce((a,x)=>a+dbLeft(x),0)), net=r2(inn-out), lateN=all.filter(dbLate).length;
  return `<div class="pvkpi dbkpi"><div class="pos go" data-dbf="in" role="button" tabindex="0" title="Показать, кто должен мне"><small>Мне должны</small><b>${fm(inn)} ₽</b><span>${all.filter(x=>x.side!==DB_OUT && dbLeft(x)>0.004).length} открытых</span></div>
      <div class="due go" data-dbf="out" role="button" tabindex="0" title="Показать, кому должен я"><small>Я должен</small><b>${fm(out)} ₽</b><span>${all.filter(x=>x.side===DB_OUT && dbLeft(x)>0.004).length} открытых</span></div>
      <div class="${net<0?"neg":"pos"} go" data-dbf="${lateN?"late":"open"}" role="button" tabindex="0" title="${lateN?"Показать просроченные":"Показать все открытые"}"><small>Разница</small><b>${net<0?"−":""}${fm(Math.abs(net))} ₽</b><span>${Math.abs(net)<0.005?"всё ровно":net<0?"вы должны больше":"вам должны больше"}${lateN?" · просрочено "+lateN:""}</span></div></div>`;
}
function dbDraw(){
  const box=$("#pv-debt"); if(!box) return; if(PV().dv==="board"){ PV().dv="book"; saveLocal(); } if(PV().dv==="credit") return crDraw(); if(PV().dv==="fix") return fxDraw(); if(PV().dv==="find") return fnDraw();
  if(!DBUI.date) DBUI.date=todayISO(); if(!DBUI.payDate) DBUI.payDate=todayISO(); if(!DB_CATS[DBUI.ac]) DBUI.ac=DB_CATS[DBUI.cat]?DBUI.cat:DB_CATS[getPrefs().dbCatLast]?getPrefs().dbCatLast:"sup";
  const ae=document.activeElement, fid=ae && box.contains(ae) && ae.id ? ae.id : "", pos=fid?ae.selectionStart:null;
  const all=pfArr("debts"), inn=r2(all.filter(x=>x.side!==DB_OUT).reduce((a,x)=>a+dbLeft(x),0)), out=r2(all.filter(x=>x.side===DB_OUT).reduce((a,x)=>a+dbLeft(x),0)), net=r2(inn-out);
  const lateN=all.filter(dbLate).length; dbtLoad(); if(typeof taxSync==="function") setTimeout(()=>{ if(taxSync()) dbPaintList(); }, 30);
  box.innerHTML=`<div class="dbhead"><div><h2>Долги</h2><small>Отдельная книжка: кто должен вам и кому должны вы. Оплаты накладных остаются в «Обзоре».</small></div><div class="mbhr">${mbSwitch("book")}</div></div>
    <p class="note" ${pfLoaded && !D.dbSrv?"":"hidden"}>Чтобы долги были видны на всех устройствах, обновите скрипт таблицы. Пока они хранятся только здесь.</p>
    ${dbCatBar()}
    ${dbKpiHtml()}
    <button type="button" class="dbnew${dbAddOn()?" on":""}" data-dbnew aria-expanded="${dbAddOn()}"><span aria-hidden="true">+</span> Новый долг<i aria-hidden="true"></i></button>
    <div class="dbadd${dbAddOn()?" dbopen":""}"><label class="f dbkind"><span>Сторона</span><div class="fdseg" id="db-side" style="--x:${DBUI.side===DB_OUT?"100%":"0"}"><i></i><button type="button" data-dbk="${DB_IN}" class="${DBUI.side===DB_OUT?"":"on"}" aria-pressed="${DBUI.side!==DB_OUT}">Мне должны</button><button type="button" data-dbk="${DB_OUT}" class="${DBUI.side===DB_OUT?"on":""}" aria-pressed="${DBUI.side===DB_OUT}">Я должен</button></div></label>
      <div class="f dbwho"><label for="db-name">Кто</label><div class="dbsw"><input id="db-name" maxlength="160" placeholder="имя или компания" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="db-sug" value="${esc(DBUI.name||"")}"><div class="dbsug" id="db-sug" role="listbox" hidden></div></div></div>
      <label class="f dbsum"><span>Сумма, ₽</span><input id="db-sum" inputmode="decimal" placeholder="0" value="${esc(DBUI.sum||"")}"></label>
      <label class="f dbgo"><span class="dbph">.</span><button type="button" class="btn pri" data-dbadd>Добавить</button></label>
      <label class="f dbac"><span>Вид долга</span><div class="fdseg fd3" id="db-ac" style="--x:${dbAcX()}"><i></i>${Object.keys(DB_CATF).map(k=>`<button type="button" data-dbac="${k}" class="${DBUI.ac===k?"on":""}" aria-pressed="${DBUI.ac===k}">${DB_CATF[k]}</button>`).join("")}</div></label>
      <label class="f dbwhen"><span>Когда возник</span><input type="date" id="db-date" value="${esc(DBUI.date)}"></label>
      <label class="f dbdue"><span>Вернуть до</span><input type="date" id="db-due" value="${esc(DBUI.due||"")}"></label>
      <label class="f dbnote"><span>Заметка</span><input id="db-note" maxlength="200" placeholder="за что" value="${esc(DBUI.note||"")}"></label></div>
    <div class="dbtools" id="db-tools"><div class="pfchips" role="group" aria-label="Какие долги показать"><button type="button" data-dbf="open">Открытые</button><button type="button" data-dbf="in">Мне должны</button><button type="button" data-dbf="out">Я должен</button><button type="button" data-dbf="late">Просрочены</button><button type="button" data-dbf="all">Все</button></div>
      <label class="pvsearch">${pvIco("search")}<input id="db-q" type="search" placeholder="Поиск по имени, заметке, комментарию" value="${esc(DBUI.q||"")}" aria-label="Поиск долга"></label></div>
    <div id="db-list"></div>`;
  dbPaintList();
  if(fid){ const el=document.getElementById(fid); if(el){ el.focus(); try{ if(pos!=null && el.setSelectionRange) el.setSelectionRange(pos,pos); }catch(e){} } }
}
/* на телефоне форма «Новый долг» свёрнута, пока её не открыли или в ней что-то не вписано */
function dbAddOn(){ return !!(DBUI.addOpen || DBUI.name || DBUI.sum || DBUI.note); }
function dbAddToggle(){ DBUI.addOpen=!dbAddOn(); if(!DBUI.addOpen){ DBUI.name=""; DBUI.sum=""; DBUI.note=""; DBUI.due=""; }
  const f=document.querySelector("#pv-debt .dbadd"), b=document.querySelector("#pv-debt .dbnew"); if(!f||!b){ dbDraw(); return; }
  f.classList.toggle("dbopen", DBUI.addOpen); b.classList.toggle("on", DBUI.addOpen); b.setAttribute("aria-expanded", DBUI.addOpen);
  if(DBUI.addOpen){ const n=$("#db-name"); if(n) setTimeout(()=>n.focus(), 60); } else f.querySelectorAll("#db-name,#db-sum,#db-note,#db-due").forEach(i=>i.value=""); }
function dbInput(e){ const t=e.target;
  if(t.id==="db-name"){ DBUI.name=t.value; dbSugOpen(); dbAcAuto(); } else if(t.id==="db-sum") DBUI.sum=t.value; else if(t.id==="db-date") DBUI.date=t.value; else if(t.id==="db-due") DBUI.due=t.value; else if(t.id==="db-note") DBUI.note=t.value;
  else if(t.id==="db-q"){ DBUI.q=t.value; dbPaintList(); } else if(t.id==="db-pay"){ DBUI.pay=t.value; dbPayHint(); } else if(t.id==="db-paydate") DBUI.payDate=t.value; else if(t.id==="db-paynote") DBUI.payNote=t.value; else if(t.id==="db-clnote") DBUI.clNote=t.value; else if(t.id==="db-cldate") DBUI.payDate=t.value; else if(t.id==="db-ennote") DBUI.enV=t.value;
}
/* «Кто» уже был в долгах с видом — подставить его вид */
function dbAcAuto(){ const c=dbCatByName(DBUI.name); if(!c || c===DBUI.ac) return; DBUI.ac=c; dbAcPaint(); }
function dbClick(e){ if(typeof taxClick==="function" && taxClick(e)) return; const sg=e.target.closest("[data-dbsug]"); if(sg){ const el=$("#db-name"); DBUI.name=sg.dataset.dbsug; if(el){ el.value=DBUI.name; } dbSugClose(); dbAcAuto(); const nx=$("#db-sum"); if(nx) nx.focus(); return; }
  if(e.target.closest("[data-dbnew]")){ dbAddToggle(); return; }
  const b=e.target.closest("[data-dbk],[data-dbf],[data-dbopen],[data-dbadd],[data-dbpay],[data-dball],[data-dbundo],[data-dbclose],[data-dbre],[data-dbedit],[data-dbdel],[data-dbq],[data-dbpdel],[data-dbtre],[data-dbc],[data-dbac],[data-dbcat],[data-dbclx],[data-dbclgo],[data-dbcc],[data-dben],[data-dbens],[data-dbenx]"); if(!b) return;
  if(dbClClick(b)) return;
  if(b.dataset.dbc!=null){ DBUI.cat=b.dataset.dbc; if(DB_CATS[DBUI.cat]) DBUI.ac=DBUI.cat; dbDraw(); return; }
  if(b.dataset.dbac){ DBUI.ac=b.dataset.dbac; dbAcPaint(); return; }
  if(b.dataset.dbcat){ const [id,c]=b.dataset.dbcat.split("|"), x=dbAll().find(y=>y.id===id); const was=dbCatOf(x); dbCatSet(id, was===c && DB_CATS[dbCatMap()[id]]?"":c); toast("ok", x?(x.name||"Долг"):"Долг", DB_CATS[dbCatOf(x)]?"Теперь в «"+DB_CATS[dbCatOf(x)]+"»":"Вид снят"); dbDraw(); return; }
  if(b.dataset.dbtre!=null){ dbtLoad(true); return; }
  if(b.dataset.dbq){ const el=$("#db-pay"); DBUI.pay=String(b.dataset.dbq).replace(".",","); if(el){ el.value=DBUI.pay; el.focus(); } dbPayHint(); return; }
  if(b.dataset.dbpdel){ const [id,pid]=b.dataset.dbpdel.split("|"); if(!armed(b,"Убрать?")) return; dbUndo(id, pid||""); return; }
  if(b.dataset.dbk){ DBUI.side=b.dataset.dbk; dbDraw(); return; }
  if(b.dataset.dbf){ DBUI.flt=b.dataset.dbf; dbPaintList(); if(b.closest(".dbkpi")){ const t=$("#db-tools"); if(t) t.scrollIntoView({behavior:"smooth", block:"start"}); } return; }
  if(b.dataset.dbopen!=null){ dbToggle(b.dataset.dbopen); return; }
  if(b.dataset.dbadd!=null){ dbAdd(); return; }
  if(b.dataset.dbpay){ dbPay(b.dataset.dbpay, false); return; }
  if(b.dataset.dball){ dbClOpen(b.dataset.dball, "all"); return; }
  if(b.dataset.dbundo){ dbUndo(b.dataset.dbundo); return; }
  if(b.dataset.dbclose){ dbClOpen(b.dataset.dbclose, "no"); return; }
  if(b.dataset.dbre){ dbReopen(b.dataset.dbre); return; }
  if(b.dataset.dbedit){ dbEdit(b.dataset.dbedit); return; }
  if(b.dataset.dbdel){ if(!armed(b,"Удалить?")) return; dbDel(b.dataset.dbdel); }
}

/* ===== «Расходы и доходы»: период календарём, окна «Прибыль с накладных / Прочие доходы / Расходы / Личные», правая кнопка (18.11.2026, просьба Даниила) =====
   Записи меняются одним местом — pvRecSet (вид и категория) / pvRecDel / pvRecRename; у каждого действия «Отменить» (мимо общей отмены — UNDO.paused). */
rpgReg("pvfin", { get:()=>{ const R=pvCusR(); return R.all?{a:"all"}:{a:R.a, b:R.b}; },
  set:(a,b)=>{ pvSetR(a,b); PV().fday=""; pvFinDraw(); if(PVFW.on) pvFlowRedraw(); },
  dots:()=>{ const S=new Set(pfArr("pother").map(x=>x.date)); D.journal.forEach(j=>{ if(j.snap && !isArch(j)) S.add(j.date); }); return S; } });
const PV_KIND_V = {exp:PO_EXP, inc:PO_INC, per:PO_PER};
const PV_KNAME = {exp:"расходы бизнеса", inc:"доходы", per:"личные"};
const PV_KTO = {exp:"Перенести в расходы бизнеса", inc:"Сделать доходом", per:"Перенести в личные"};
/* категория для записи при переносе в другой вид: как у прошлой записи с тем же текстом этого вида */
function pvGuessCat(x, k){ if(k==="per") return ""; const n=(x.note||"").trim().toLowerCase();
  const last=n ? pfArr("pother").filter(y=>y.id!==x.id && (y.note||"").trim().toLowerCase()===n && pvKind(y)===k && y.cat).sort((a,b)=>a.date<b.date?1:-1)[0] : null;
  return last && pvCats().some(c=>c.id===last.cat && (c.k===k||c.k==="both")) ? last.cat : ""; }
function pvRecAfter(){ saveLocal(); drawProfit(); if(PVFW.on) pvFlowRedraw(); }
/* k — новый вид (или null — тот же), cat — новая категория (undefined — подобрать/оставить) */
function pvRecSet(ids, k, cat, quiet){ const L=pfArr("pother").filter(x=>ids.includes(x.id)); if(!L.length) return;
  const prev=L.map(x=>({x, kind:x.kind, cat:x.cat, catName:x.catName, note:x.note}));
  UNDO.paused++; try{ L.forEach(x=>{ const kk=k||pvKind(x), was=pvKind(x); x.kind=PV_KIND_V[kk];
    if(kk==="per"){ if(!x.note) x.note=pvCatOf(Object.assign({},x,{kind:PO_EXP})).n; if(pvCatOk()){ x.cat=""; x.catName=""; } }
    else if(pvCatOk()){ const c = cat!==undefined ? cat : (kk!==was ? pvGuessCat(x, kk) : x.cat||""); x.cat=c; x.catName=c?pvCat(c).n:""; }
    dirty("pother", x.id); }); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); }
  const sum=r2(L.reduce((a,x)=>a+(+x.sum||0),0)), what = k ? "в "+PV_KNAME[k] : "в категорию «"+(cat?pvCat(cat).n:"Без категории")+"»";
  logEv("Прибыль","Перенесено "+what+": "+(L.length>1?L.length+" записей на "+fm(sum)+" ₽":(L[0].note||"")+" — "+fm(sum)+" ₽"));
  pvRecAfter();
  if(!quiet) toast("ok", (L.length>1?L.length+" "+plural(L.length,["запись","записи","записей"])+" перенесено ":"Перенесено ")+what, fm(sum)+" ₽",
    {action:{label:"Отменить", fn:()=>{ UNDO.paused++; try{ prev.forEach(p=>{ Object.assign(p.x, {kind:p.kind, cat:p.cat, catName:p.catName, note:p.note}); dirty("pother", p.x.id); }); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); }
      logEv("Прибыль","Отменён перенос "+what); pvRecAfter(); toast("info","Отменено","Как было."); }}}); }
function pvRecDel(ids){ const L=pfArr("pother").filter(x=>ids.includes(x.id)); if(!L.length) return; const sum=r2(L.reduce((a,x)=>a+(+x.sum||0),0));
  UNDO.paused++; try{ D.pother=pfArr("pother").filter(x=>!ids.includes(x.id)); L.forEach(x=>dirty("pother", x.id, true)); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); } bgForget(ids);
  logEv("Прибыль","Удалено: "+(L.length>1?L.length+" записей на "+fm(sum)+" ₽":(L[0].note||pvCatOf(L[0]).n)+" — "+fm(sum)+" ₽")); pvRecAfter();
  toast("ok", L.length>1?"Удалено записей: "+L.length:"Запись удалена", fm(sum)+" ₽", {action:{label:"Отменить", fn:()=>{ UNDO.paused++; try{ L.forEach(x=>{ pfArr("pother").push(x); dirty("pother", x.id); }); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); }
    logEv("Прибыль","Возвращено удалённое: "+L.length+" "+plural(L.length,["запись","записи","записей"])); pvRecAfter(); toast("info","Вернул","Записи снова на месте."); }}}); }
/* записи группы из разбивки (kind:id) за выбранный период */
function pvGroupIds(key){ const [k, id]=key.split(/:(.*)/s), FR=pvFinR();
  return pfArr("pother").filter(x=>x.date>=FR.d1 && x.date<=FR.d2 && pvKind(x)===k && (k==="per" ? (x.note||"Без описания").trim().toLowerCase()===id : pvCat(x.cat).id===id)).map(x=>x.id); }
/* переименовать «на что» у записей (личные «Йота» → «Мобильная связь») */
function pvRecRename(ids, title){ const L=pfArr("pother").filter(x=>ids.includes(x.id)); if(!L.length) return; const old=L[0].note||"";
  CARD_RE=null;
  openCard(`<div class="dc-head"><div><div class="dc-kicker">${L.length} ${plural(L.length,["запись","записи","записей"])} за период</div><h3>${esc(title||"Переименовать")}</h3></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <label class="f"><span>Новое название</span><input id="pvrn-in" maxlength="200" value="${esc(old)}" autocomplete="off"></label>
    <div class="pvea"><button type="button" class="btn pri" id="pvrn-go">Сохранить</button><button type="button" class="btn ghost" data-dc="close">Отмена</button></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvi-d"); const go=()=>{ const v=$("#pvrn-in").value.trim(); if(!v){ $("#pvrn-in").focus(); return; } const prev=L.map(x=>[x, x.note]);
    UNDO.paused++; try{ L.forEach(x=>{ x.note=v; dirty("pother", x.id); }); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); }
    logEv("Прибыль","Переименовано «"+old+"» → «"+v+"» ("+L.length+")"); pvCloseCard(); pvRecAfter();
    toast("ok","Переименовано","«"+old+"» → «"+v+"»",{action:{label:"Отменить", fn:()=>{ UNDO.paused++; try{ prev.forEach(([x,n])=>{ x.note=n; dirty("pother", x.id); }); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); } pvRecAfter(); }}}); };
  d.addEventListener("click", e=>{ if(e.target.closest("#pvrn-go")) go(); }); d.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.id==="pvrn-in"){ e.preventDefault(); go(); } });
  setTimeout(()=>{ const i=$("#pvrn-in"); if(i){ i.focus(); i.select(); } }, 60); }
/* новая запись сразу в нужной категории / с нужным текстом */
function pvAddTo(k, cat, note){ pvItemOpen(null, k); setTimeout(()=>{ if(k!=="per" && cat && PVI){ PVI.cat=cat; pvItemCats(); } if(note){ const n=$("#pvi-note"); if(n) n.value=note; } }, 30); }

/* ---------- окно «Прибыль с накладных» / «Прочие доходы» / «Расходы» / «Личные расходы» ---------- */
const PVFW={on:false, k:"", q:"", s:"d", c:"", f:"", sel:new Set(), n:60};
const PVFW_T={doc:["Прибыль с накладных","прибыль каждой накладной после закупки, налога и её расходов"], inc:["Прочие доходы","всё, что пришло не за накладные"], exp:["Расходы бизнеса","всё, что не закупка товара"], per:["Личные расходы","в прибыль бизнеса не входят — вычитаются в «Остаётся вам»"]};
function pvFlowCard(k, o){ if(!PVFW_T[k]) return; o=o||{}; if(PVFW.k!==k || o.c!==undefined){ Object.assign(PVFW, {k, q:o.q||"", s:"d", c:o.c||"", f:o.f||"", sel:new Set(), n:60}); }
  PVFW.on=true; CARD_RE=()=>pvFlowCard(k);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Расходы и доходы · ${esc(pvFinR().R.lab)}</div><h3>${PVFW_T[k][0]}</h3><div class="dc-sub">${PVFW_T[k][1]}</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="pvfw" class="k-${k}"></div>`, true, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvfw-d"); d.addEventListener("click", pvFlowClick); d.addEventListener("change", pvFlowChange);
  d.addEventListener("input", e=>{ if(e.target.id==="pvw-q"){ PVFW.q=e.target.value; clearTimeout(PVFW.t); PVFW.t=setTimeout(()=>pvFlowRedraw(true), 120); } });
  d.addEventListener("keydown", e=>{ if(e.target.id==="pvw-q" && e.key==="Escape" && PVFW.q){ e.preventDefault(); e.stopPropagation(); PVFW.q=""; e.target.value=""; pvFlowRedraw(true); }
    if((e.key==="Enter"||e.key===" ") && e.target.matches("[data-pvwx],[data-pvwdoc]")){ e.preventDefault(); e.target.click(); } });
  d.addEventListener("close", ()=>{ setTimeout(()=>{ if(!document.querySelector("#fd-dcard #pvfw")) PVFW.on=false; }, 400); });
  pvFlowRedraw(); }
function pvFlowRedraw(keepFocus){ const box=document.querySelector("#fd-dcard #pvfw"); if(!box){ return; } const foc=keepFocus && document.activeElement && document.activeElement.id==="pvw-q", pos=foc?document.activeElement.selectionStart:0;
  box.innerHTML = PVFW.k==="doc" ? pvFlowDocs() : pvFlowRecs(); if(foc){ const i=$("#pvw-q"); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(_){} } } }
const pvwQ = s => pvFsN(s).trim();
const pvwSort = (arr, val, date) => arr.sort((a,b)=> PVFW.s==="o" ? (date(a)<date(b)?-1:date(a)>date(b)?1:0) : PVFW.s==="s" ? val(b)-val(a) : PVFW.s==="u" ? val(a)-val(b) : (date(a)<date(b)?1:date(a)>date(b)?-1:0));
const pvwSortBar = opts => `<div class="pvfos pvwso" role="group" aria-label="Порядок">${opts.map(([v,l])=>`<button type="button" data-pvws="${v}" class="${PVFW.s===v?"on":""}" aria-pressed="${PVFW.s===v}">${l}</button>`).join("")}</div>`;
/* записи одного вида */
function pvFlowRecs(){ const k=PVFW.k, FR=pvFinR(), all=pfArr("pother").filter(x=>x.date>=FR.d1 && x.date<=FR.d2 && pvKind(x)===k), tot=r2(all.reduce((a,x)=>a+(+x.sum||0),0));
  const gkey = x => k==="per" ? (x.note||"Без описания").trim().toLowerCase() : pvCat(x.cat).id;
  const G=new Map(); all.forEach(x=>{ const g=gkey(x); if(!G.has(g)) G.set(g,{id:g, c:k==="per"?Object.assign({},PV_PERC,{n:(x.note||"Без описания").trim()}):pvCat(x.cat), s:0, n:0}); const y=G.get(g); y.s+=+x.sum||0; y.n++; });
  const gs=[...G.values()].sort((a,b)=>b.s-a.s); if(PVFW.c && !G.has(PVFW.c)) PVFW.c="";
  const q=pvwQ(PVFW.q), T=q?pvFsToks(q):[], L=pvwSort(all.filter(x=>(!PVFW.c || gkey(x)===PVFW.c) && (!T.length || pvFsHit(pvFsHay(x), T))), x=>+x.sum||0, x=>x.date);
  [...PVFW.sel].forEach(id=>{ if(!L.some(x=>x.id===id)) PVFW.sel.delete(id); });
  const ls=r2(L.reduce((a,x)=>a+(+x.sum||0),0)), big=all.slice().sort((a,b)=>(+b.sum||0)-(+a.sum||0))[0], sel=[...PVFW.sel], selS=r2(L.filter(x=>PVFW.sel.has(x.id)).reduce((a,x)=>a+(+x.sum||0),0));
  const sign = k==="inc" ? 1 : -1, cls = k==="inc" ? "pos" : k==="per" ? "per" : "neg";
  const tiles=`<div class="pfd-sum"><div class="${k==="inc"?"ok":k==="per"?"":"bad"}"><small>Всего</small><b>${fm(tot)} ₽</b><span>${all.length} ${plural(all.length,["запись","записи","записей"])}</span></div>
    ${all.length?`<div><small>В среднем за запись</small><b>${fm(r2(tot/all.length))} ₽</b><span>${gs.length} ${k==="per"?plural(gs.length,["вид трат","вида трат","видов трат"]):plural(gs.length,["категория","категории","категорий"])}</span></div>`:""}
    ${big?`<div class="go" data-pvwx="${esc(big.id)}" role="button" tabindex="0" title="Открыть запись"><i class="pkgo" aria-hidden="true">›</i><small>Самая крупная</small><b>${fm(+big.sum||0)} ₽</b><span>${esc(big.note||pvCatOf(big).n)} · ${fdS(big.date)}</span></div>`:""}</div>`;
  const chips = gs.length>1 ? `<div class="pfchips pvwch"><button type="button" data-pvwc="" class="${!PVFW.c?"on":""}">Все<i>${all.length}</i></button>${gs.map(g=>`<button type="button" data-pvwc="${esc(g.id)}" class="${PVFW.c===g.id?"on":""}" title="${fm(r2(g.s))} ₽">${esc(g.c.n)}<i>${g.n}</i></button>`).join("")}</div>` : "";
  const moves=["exp","inc","per"].filter(x=>x!==k), cats=pvCats().filter(c=>c.k===k||c.k==="both");
  const bulk = sel.length ? `<div class="pvwbulk"><b>Выбрано ${sel.length} · ${fm(selS)} ₽</b><span class="pvwba">${moves.map(m=>`<button type="button" class="btn sm" data-pvwmv="${m}">${PV_KTO[m]}</button>`).join("")}
      ${k!=="per" && pvCatOk() ? `<select id="pvw-cat" aria-label="Перенести в категорию"><option value="">Сменить категорию…</option><option value="__none">Без категории</option>${cats.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join("")}</select>` : ""}
      ${k==="per" ? `<button type="button" class="btn sm ghost" data-pvwren="1">Переименовать…</button>` : ""}
      <button type="button" class="btn sm ghost danger" data-pvwdel="sel">Удалить</button><button type="button" class="btn sm ghost" data-pvwsel="none">Снять выбор</button></span></div>` : "";
  const shown=L.slice(0, PVFW.n), byDay=PVFW.s==="d"||PVFW.s==="o";
  let rows="", lastD=""; shown.forEach(x=>{ if(byDay && x.date!==lastD){ lastD=x.date; const ds=r2(L.filter(y=>y.date===x.date).reduce((a,y)=>a+(+y.sum||0),0)); rows+=`<div class="pvwday"><b>${esc(pvDay(x.date))}</b><span>${pvMoney(sign*ds,true)} ₽</span></div>`; }
    const c=pvCatOf(x), on=PVFW.sel.has(x.id);
    rows+=`<div class="pvwr${on?" on":""}"><label class="pvwck"><input type="checkbox" data-pvwck="${esc(x.id)}"${on?" checked":""} aria-label="Выбрать"></label>
      <div class="pvwb" data-pvwx="${esc(x.id)}" role="button" tabindex="0">${pvBubble(c)}<span class="pvitn"><b>${pvFsMark(x.note||c.n, PVFW.q)}</b><small>${byDay?"":esc(fdS(x.date))+" · "}${k==="per"?"личное":esc(c.n)}${x.by?" · "+esc(x.by):""}</small></span><span class="pvits ${cls}">${pvMoney(sign*(+x.sum||0),true)} ₽</span></div>
      <button type="button" class="pvwx" data-pvwdel="${esc(x.id)}" title="Удалить запись" aria-label="Удалить">×</button></div>`; });
  return `${tiles}
    <div class="pvwtb"><button type="button" class="btn pri sm" data-pvwadd="1">+ ${k==="inc"?"Доход":k==="per"?"Личный расход":"Расход"}</button><label class="pvsearch pvwq">${pvIco("search")}<input id="pvw-q" type="search" placeholder="Найти…" value="${esc(PVFW.q)}" autocomplete="off" aria-label="Поиск"></label>${pvwSortBar([["d","Новые"],["o","Старые"],["s","Больше сумма"],["u","Меньше сумма"]])}</div>
    ${chips}${bulk}
    ${L.length?`<div class="pvwsum"><label class="pvwck"><input type="checkbox" data-pvwsel="all"${L.length&&L.every(x=>PVFW.sel.has(x.id))?" checked":""} aria-label="Выбрать все"></label><span>${PVFW.c||q?"Найдено":"Записей"}: ${L.length} · ${fm(ls)} ₽</span><small class="muted">отметьте записи, чтобы перенести или удалить сразу несколько</small></div>
      <div class="pvwl">${rows}</div>${L.length>shown.length?`<button type="button" class="btn ghost pvwmore" data-pvwn="1">Показать ещё ${Math.min(60, L.length-shown.length)} из ${L.length-shown.length}</button>`:""}`
    : `<div class="pvempty">${pvIco("receipt","big")}<b>${all.length?"Ничего не нашлось":"За этот период записей нет"}</b><small>${all.length?"Измените поиск или категорию.":"Нажмите «+ "+(k==="inc"?"Доход":k==="per"?"Личный расход":"Расход")+"»."}</small></div>`}`; }
/* накладные: прибыль, оплата, закупка */
const PVFW_DF=[["","Все"],["paid","Оплачены"],["due","Ждём оплату"],["miss","Без закупки"],["neg","В минус"]];
function pvFlowDocs(){ const FR=pvFinR(), T=pvFinTot(FR.d1, FR.d2), all=T.DL;
  const ok = (x,f) => !f || (f==="paid" ? x.st==="paid" : f==="due" ? x.st!=="paid" : f==="miss" ? x.miss : f==="neg" ? x.p<0 : true);
  const q=pvwQ(PVFW.q), L=pvwSort(all.filter(x=>ok(x,PVFW.f) && (!q || pvFsN(cusNm(x.j.customerId)+" "+jWho(x.j).main+" "+x.j.number).includes(q))), x=>PVFW.s==="r"?docTotal(x.j):x.p, x=>x.date+String(x.j.number).padStart(8,"0"));
  if(PVFW.s==="r") L.sort((a,b)=>docTotal(b.j)-docTotal(a.j)); if(PVFW.s==="m") L.sort((a,b)=>(a.pay.tot?a.p/a.pay.tot:0)-(b.pay.tot?b.p/b.pay.tot:0));
  const ls=r2(L.reduce((a,x)=>a+x.p,0)), rev=r2(L.reduce((a,x)=>a+x.pay.tot,0)), T2=(cls,f,small,big,sub)=>`<div class="${cls} go${PVFW.f===f?" on":""}" data-pvwf="${f}" role="button" tabindex="0"><i class="pkgo" aria-hidden="true">›</i><small>${small}</small><b>${big}</b><span>${sub}</span></div>`;
  const cnt=f=>all.filter(x=>ok(x,f)).length;
  const tiles=`<div class="pfd-sum">${T2(T.dp<0?"bad":"ok","","Прибыль",fm(T.dp)+" ₽",T.docs+" "+plural(T.docs,["накладная","накладные","накладных"])+" · маржа "+(all.reduce((a,x)=>a+x.pay.tot,0)>0?Math.round(T.dp/all.reduce((a,x)=>a+x.pay.tot,0)*100):0)+"%")}
    ${T2("ok","paid","Оплачено",fm(T.dpPaid)+" ₽","прибыль в оплаченных · "+cnt("paid"))}${T2("","due","Ждём оплату",fm(T.dpDue)+" ₽","прибыль в неоплаченных · "+cnt("due"))}${T.miss?T2("warn","miss","Без закупки",String(T.miss),"прибыль у них завышена"):""}${cnt("neg")?T2("bad","neg","В минус",String(cnt("neg")),"накладные с убытком"):""}</div>`;
  const shown=L.slice(0, PVFW.n);
  const rows=shown.map(x=>{ const j=x.j, mg=x.pay.tot?Math.round(x.p/x.pay.tot*100):0;
    return `<div class="pvwr doc"><div class="pvwb" data-pvwdoc="${esc(j.id)}" role="button" tabindex="0">${pvAva(j.customerId||"-")}<span class="pvitn"><b>${esc(cusNm(j.customerId)||jWho(j).main)} · № ${esc(j.number)}</b><small>${fdS(j.date)} · продажа ${fm(x.pay.tot)} · маржа ${mg}%${x.miss?` · <em class="warn">без закупки</em>`:""}</small></span><span class="pvits ${x.p<0?"neg":x.st==="paid"?"pos":"due"}">${pvMoney(x.p,true)} ₽</span></div>
      <span class="pvwda"><button type="button" class="btn sm ghost" data-pvwzk="${esc(j.id)}">Закупка</button><button type="button" class="btn sm ${x.st==="paid"?"ok":"ghost"}" data-pvwpay="${esc(j.id)}" title="${x.st==="paid"?"Снять отметку об оплате":"Отметить оплаченной сегодня"}">${x.st==="paid"?"✓ Оплачена":x.st==="part"?"Частично":"Не оплачена"}</button></span></div>`; }).join("");
  return `${tiles}<div class="pvwtb"><label class="pvsearch pvwq">${pvIco("search")}<input id="pvw-q" type="search" placeholder="Заказчик или № накладной" value="${esc(PVFW.q)}" autocomplete="off" aria-label="Поиск"></label>${pvwSortBar([["d","Новые"],["o","Старые"],["s","Больше прибыль"],["u","Меньше прибыль"],["m","Меньше маржа"],["r","Больше сумма"]])}</div>
    <div class="pfchips pvwch">${PVFW_DF.map(([f,l])=>`<button type="button" data-pvwf="${f}" class="${PVFW.f===f?"on":""}">${l}<i>${cnt(f)}</i></button>`).join("")}</div>
    ${L.length?`<div class="pvwsum"><span>Показано: ${L.length} · прибыль ${fm(ls)} ₽ · продажа ${fm(rev)} ₽</span></div><div class="pvwl">${rows}</div>${L.length>shown.length?`<button type="button" class="btn ghost pvwmore" data-pvwn="1">Показать ещё ${Math.min(60, L.length-shown.length)}</button>`:""}`
      : `<div class="pvempty">${pvIco("box","big")}<b>${all.length?"Таких накладных нет":"За этот период накладных нет"}</b><small>${all.length?"Выберите «Все».":"Выберите другой период."}</small></div>`}`; }
function pvFlowClick(e){ const t=e.target;
  const s=t.closest("[data-pvws]"); if(s){ PVFW.s=s.dataset.pvws; PVFW.n=60; pvFlowRedraw(); return; }
  const c=t.closest("[data-pvwc]"); if(c){ PVFW.c=PVFW.c===c.dataset.pvwc?"":c.dataset.pvwc; PVFW.sel.clear(); PVFW.n=60; pvFlowRedraw(); return; }
  const f=t.closest("[data-pvwf]"); if(f){ PVFW.f=PVFW.f===f.dataset.pvwf?"":f.dataset.pvwf; PVFW.n=60; pvFlowRedraw(); return; }
  if(t.closest("[data-pvwn]")){ PVFW.n+=60; pvFlowRedraw(); return; }
  if(t.closest("[data-pvwadd]")){ pvItemOpen(null, PVFW.k); if(PVFW.c && PVI){ const g=PVFW.c; setTimeout(()=>{ if(PVFW.k==="per"){ const n=$("#pvi-note"), it=pfArr("pother").find(x=>(x.note||"").trim().toLowerCase()===g); if(n&&it) n.value=it.note; } else if(PVI){ PVI.cat=g; pvItemCats(); } }, 30); } return; }
  const ck=t.closest("[data-pvwck]"); if(ck){ const id=ck.dataset.pvwck; if(ck.checked) PVFW.sel.add(id); else PVFW.sel.delete(id); pvFlowRedraw(); return; }
  const sa=t.closest("[data-pvwsel]"); if(sa){ if(sa.dataset.pvwsel==="none" || !sa.checked) PVFW.sel.clear(); else document.querySelectorAll("#pvfw [data-pvwck]").forEach(b=>PVFW.sel.add(b.dataset.pvwck)); if(sa.dataset.pvwsel==="all" && sa.checked){ const FR=pvFinR(); pfArr("pother").filter(x=>x.date>=FR.d1 && x.date<=FR.d2 && pvKind(x)===PVFW.k).forEach(x=>{ if(document.querySelector(`#pvfw [data-pvwck="${CSS.escape(x.id)}"]`)) PVFW.sel.add(x.id); }); } pvFlowRedraw(); return; }
  const mv=t.closest("[data-pvwmv]"); if(mv){ const ids=[...PVFW.sel]; PVFW.sel.clear(); pvRecSet(ids, mv.dataset.pvwmv); return; }
  if(t.closest("[data-pvwren]")){ pvRecRename([...PVFW.sel], "Переименовать выбранные"); PVFW.sel.clear(); return; }
  const dl=t.closest("[data-pvwdel]"); if(dl){ if(!armed(dl, dl.dataset.pvwdel==="sel"?"Точно удалить?":"Удалить?")) return; const ids=dl.dataset.pvwdel==="sel"?[...PVFW.sel]:[dl.dataset.pvwdel]; ids.forEach(i=>PVFW.sel.delete(i)); pvRecDel(ids); return; }
  const x=t.closest("[data-pvwx]"); if(x){ const it=pfArr("pother").find(y=>y.id===x.dataset.pvwx); if(it) pvItemOpen(it); return; }
  const zk=t.closest("[data-pvwzk]"); if(zk){ const j=D.journal.find(y=>y.id===zk.dataset.pvwzk); if(j) zkPageOpen(j); return; }
  const py=t.closest("[data-pvwpay]"); if(py){ const j=D.journal.find(y=>y.id===py.dataset.pvwpay); if(!j) return; const p=payOf(j), on=p.st!=="paid"; jpayToggle([j], on); drawProfit(); pvFlowRedraw(); return; }
  const dc=t.closest("[data-pvwdoc]"); if(dc){ const j=D.journal.find(y=>y.id===dc.dataset.pvwdoc); if(j) docCard(j, false); return; } }
function pvFlowChange(e){ if(e.target.id==="pvw-cat" && e.target.value){ const v=e.target.value==="__none"?"":e.target.value, ids=[...PVFW.sel]; PVFW.sel.clear(); pvRecSet(ids, null, v); } }
/* «У N накладных нет закупки» в «Прибыль → Обзор» — сразу к ним: окно со списком (у каждой «Заполнить») или вкладка «Закупка» с этими накладными */
document.addEventListener("click", e=>{ const t=e.target.closest && e.target.closest("#pf-warn [data-pfmw]"); if(!t) return; const W=$("#pf-warn");
  if(t.dataset.pfmw==="list"){ pfDetail("miss","period"); return; }
  const a=W.dataset.a, b=W.dataset.b; if(!a) return; tabBackFrom("Прибыль", ()=>zkpGoMiss(a, b, a===b?"за "+fd(a):"с "+fd(a)+" по "+fd(b))); });

/* ---------- «История» записей «Расходы и доходы»: когда и что добавляли ---------- */
const PVH={f:"", q:"", n:60, ev:null, evLoad:false};
const pvhTs = s => { if(!s) return 0; if(/^\d\d\.\d\d\.\d{4}/.test(s)){ const d=evParse(s); return d?d.getTime():0; } const t=Date.parse(s); return isNaN(t)?0:t; };
const pvhN = s => String(s||"").replace(/[\s  ]+/g," ").replace(/\s*\[[^\]]*\]/,"").trim().toLowerCase();
/* время добавления старых записей (до колонки «Когда добавлено») — из журнала «События» */
function pvhEvMap(){ const M=new Map(), L=(PVH.ev||[]).concat((typeof evq!=="undefined"?evq:[]).map(e=>Object.assign({user:curUser()}, e)));
  L.forEach(e=>{ if(e.action!=="Прибыль") return; const m=String(e.text||"").match(/^(Изменён )?(прочий доход|прочий расход|личный расход): ([\s\S]*)$/i); if(!m) return;
    const k=pvhN(m[2]+": "+m[3]), t=pvhTs(e.at); if(!t) return; const y=M.get(k)||{}; if(m[1]){ if(!y.u || t>y.u){ y.u=t; y.ub=e.user||""; } } else if(!y.a || t<y.a){ y.a=t; y.ab=e.user||""; } M.set(k,y); });
  return M; }
function pvhKey(x){ const k=pvKind(x), c=pvCatOf(x); return pvhN(({inc:"прочий доход",exp:"прочий расход",per:"личный расход"})[k]+": "+(x.note||"")+" — "+fm(+x.sum||0)+" ₽ от "+fd(x.date)); }
function pvhRows(){ const M=pvhEvMap(); return pfArr("pother").map(x=>{ const e=M.get(pvhKey(x))||{}, a=pvhTs(x.at)||e.a||0, u=pvhTs(x.upd)||e.u||0;
  return {x, k:pvKind(x), a, ab:x.at?(x.by||""):(e.ab||x.by||""), u:u&&u>a+60000?u:0, ub:x.upd?(x.updBy||""):(e.ub||"")}; }); }
const pvhTm = t => { const d=new Date(t); return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0"); };
const pvhIso = t => { const d=new Date(t); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const pvhWhen = t => { const i=pvhIso(t), d=todayISO(), y=pvhIso(Date.now()-864e5); return (i===d?"сегодня":i===y?"вчера":fd(i))+" в "+pvhTm(t); };
function pvHistOpen(){ Object.assign(PVH, {q:"", n:60}); CARD_RE=()=>pvHistOpen();
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Расходы и доходы</div><h3>История записей</h3><div class="dc-sub">когда и кто добавил расход, доход или личное — и за какую дату</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="pvh"></div>`, true, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvh-d");
  d.addEventListener("click", e=>{ const t=e.target;
    const f=t.closest("[data-pvhf]"); if(f){ PVH.f=f.dataset.pvhf; PVH.n=60; pvhDraw(); return; }
    if(t.closest("[data-pvhn]")){ PVH.n+=60; pvhDraw(); return; }
    const r=t.closest("[data-pvhx]"); if(r){ const it=pfArr("pother").find(y=>y.id===r.dataset.pvhx); if(it) pvItemOpen(it); } });
  d.addEventListener("keydown", e=>{ if(e.target.id==="pvh-q" && e.key==="Escape" && PVH.q){ e.preventDefault(); e.stopPropagation(); PVH.q=""; e.target.value=""; pvhDraw(true); }
    if((e.key==="Enter"||e.key===" ") && e.target.matches("[data-pvhx]")){ e.preventDefault(); e.target.click(); } });
  d.addEventListener("input", e=>{ if(e.target.id==="pvh-q"){ PVH.q=e.target.value; clearTimeout(PVH.t); PVH.t=setTimeout(()=>pvhDraw(true), 120); } });
  pvhDraw();
  if(!PVH.ev && !PVH.evLoad && me() && me().admin){ PVH.evLoad=true;
    (evCache ? Promise.resolve({events:evCache}) : api({action:"events", limit:3200})).then(j=>{ PVH.ev=j.events||[]; if(!evCache) evCache=PVH.ev; }).catch(()=>{ PVH.ev=[]; }).finally(()=>{ PVH.evLoad=false; pvhDraw(); }); } }
function pvhDraw(keep){ const box=document.querySelector("#fd-dcard #pvh"); if(!box) return; const foc=keep && document.activeElement && document.activeElement.id==="pvh-q", pos=foc?document.activeElement.selectionStart:0;
  const all=pvhRows(), cnt={"":all.length, exp:0, inc:0, per:0}; all.forEach(r=>cnt[r.k]++);
  const q=pvwQ(PVH.q), T=q?pvFsToks(q):[], L=all.filter(r=>(!PVH.f || r.k===PVH.f) && (!T.length || pvFsHit(pvFsHay(r.x), T)));
  L.sort((a,b)=> (b.a||0)-(a.a||0) || (a.x.date<b.x.date?1:a.x.date>b.x.date?-1:0));
  const shown=L.slice(0, PVH.n), KL={exp:"Расход", inc:"Доход", per:"Личное"};
  let rows="", last=null; shown.forEach(r=>{ const g=r.a?pvhIso(r.a):"";
    if(g!==last){ last=g; const n=L.filter(y=>(y.a?pvhIso(y.a):"")===g).length;
      rows+=`<div class="pvwday"><b>${g?esc((g===todayISO()?"Сегодня · ":g===pvhIso(Date.now()-864e5)?"Вчера · ":"")+pvDay(g)):"Раньше — время добавления не записано"}</b><span>${n} ${plural(n,["запись","записи","записей"])}</span></div>`; }
    const x=r.x, c=pvCatOf(x), sign=r.k==="inc"?1:-1, cls=r.k==="inc"?"pos":r.k==="per"?"per":"neg";
    rows+=`<div class="pvhr" data-pvhx="${esc(x.id)}" role="button" tabindex="0" title="Открыть запись"><time>${r.a?pvhTm(r.a):""}</time>${pvBubble(c)}
      <span class="pvitn"><b>${pvFsMark(x.note||c.n, PVH.q)}</b><small><i class="pvhk ${r.k}">${KL[r.k]}</i>за ${esc(fd(x.date))}${r.k!=="per"&&x.cat?" · "+esc(c.n):""}${r.ab?" · "+esc(r.ab):""}${r.u?` · изменено ${esc(pvhWhen(r.u))}${r.ub?" ("+esc(r.ub)+")":""}`:""}</small></span>
      <span class="pvits ${cls}">${pvMoney(sign*(+x.sum||0),true)} ₽</span></div>`; });
  box.innerHTML=`<div class="pvwtb"><div class="pfchips pvhf">${[["","Все"],["exp","Расходы"],["inc","Доходы"],["per","Личное"]].map(([v,l])=>`<button type="button" data-pvhf="${v}" class="${PVH.f===v?"on":""}" aria-pressed="${PVH.f===v}">${l}<i>${cnt[v]}</i></button>`).join("")}</div>
      <label class="pvsearch pvwq">${pvIco("search")}<input id="pvh-q" type="search" placeholder="Найти…" value="${esc(PVH.q)}" autocomplete="off" aria-label="Поиск"></label></div>
    ${PVH.evLoad?`<p class="muted pvhld">Уточняю время старых записей по журналу «События»…</p>`:""}
    ${L.length?`<div class="pvwl pvhl">${rows}</div>${L.length>shown.length?`<button type="button" class="btn ghost pvwmore" data-pvhn="1">Показать ещё ${Math.min(60, L.length-shown.length)} из ${L.length-shown.length}</button>`:""}`
      :`<p class="muted pvhe">${all.length?"Ничего не нашлось.":"Записей пока нет."}</p>`}`;
  if(foc){ const i=$("#pvh-q"); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(_){} } } }

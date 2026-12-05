/* ===== «Потяните вниз — обновить» и плашка «Данные могли устареть» (05.12.2026, просьба Даниила) =====
   1) На телефоне (сенсорный экран): страница в самом верху, тянем пальцем вниз — сверху кружок со стрелкой,
      дотянули — кружок «готов», отпустили — сайт проверяет новую версию (есть — перезагружается) и подтягивает свежие данные.
   2) Внизу маленькая плашка, если данные давно не обновлялись (не было связи, вкладка спала, обновление не прошло)
      или вышла новая версия сайта: «Данные могли устареть · обновлено в 9:12 · Обновить». */
const PTR = {y0:0, x0:0, on:false, armed:false, d:0, busy:false, el:null};
const PTR_MAX = 120, PTR_GO = 72;
const ptrIc = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
const ptrTouch = () => matchMedia("(pointer:coarse)").matches;
function ptrEl(){ if(PTR.el && PTR.el.isConnected) return PTR.el; const host=document.getElementById("fd-app")||document.body, el=document.createElement("div");
  el.id="fd-ptr"; el.setAttribute("aria-hidden","true"); el.innerHTML=`<i>${ptrIc}</i>`; host.appendChild(el); return PTR.el=el; }
function ptrTop(){ const h=document.querySelector("#fd-app header.top"); return h ? Math.max(0, h.getBoundingClientRect().bottom) : 0; }
/* можно ли начать: страница в самом верху, нет открытых окон, палец не в прокручиваемом блоке, который уже прокручен */
function ptrCan(t){ if(!ptrTouch() || PTR.busy) return false; if(!$("#fd-login").hidden) return false;
  if((window.scrollY||document.documentElement.scrollTop||0) > 0) return false;
  if(document.querySelector("dialog[open], :popover-open:not(#fd-toasts):not(#fd-fresh), #tsheet:not([hidden]), .dpk, .cpk-pop, #pv:not([hidden])")) return false;
  for(let n=t; n && n!==document.body && n.nodeType===1; n=n.parentElement){
    if(n.scrollTop>0) return false;
    if(n.matches && n.matches("input[type=range], textarea, [data-noptr], .mlr.mr, .lng, .invgrip, canvas")) return false; }
  return true; }
function ptrDraw(){ const el=ptrEl(), d=PTR.d, k=Math.min(1, d/PTR_GO);
  el.style.top=(ptrTop()-44+Math.min(d, PTR_MAX))+"px"; el.style.opacity=String(Math.min(1, d/30));
  el.querySelector("i").style.transform=`rotate(${Math.round(k*270)}deg) scale(${.7+.3*k})`;
  el.classList.toggle("go", d>=PTR_GO); el.classList.add("show"); }
function ptrReset(){ const el=PTR.el; PTR.d=0; PTR.on=false; PTR.armed=false; if(!el) return;
  el.classList.add("back"); el.classList.remove("go","spin"); el.style.top=(ptrTop()-44)+"px"; el.style.opacity="0";
  setTimeout(()=>{ if(!PTR.on && !PTR.busy && PTR.el){ PTR.el.classList.remove("show","back"); } }, 260); }
document.addEventListener("touchstart", e=>{ if(e.touches.length!==1){ PTR.armed=false; return; } PTR.armed=ptrCan(e.target); PTR.on=false;
  if(PTR.armed){ PTR.y0=e.touches[0].clientY; PTR.x0=e.touches[0].clientX; PTR.d=0; } }, {passive:true});
document.addEventListener("touchmove", e=>{ if(!PTR.armed || e.touches.length!==1) return;
  const dy=e.touches[0].clientY-PTR.y0, dx=e.touches[0].clientX-PTR.x0;
  if(!PTR.on){ if(dy<0 || Math.abs(dx)>Math.abs(dy)){ if(Math.abs(dx)>10 || dy<-6) PTR.armed=false; return; }
    if(dy<10) return; if((window.scrollY||0)>0){ PTR.armed=false; return; } PTR.on=true; PTR.y0=e.touches[0].clientY; }
  const raw=Math.max(0, e.touches[0].clientY-PTR.y0); PTR.d = Math.min(PTR_MAX+20, raw*.55);
  if(e.cancelable) e.preventDefault(); if(PTR.d<=0){ if(PTR.el) PTR.el.classList.remove("show","go"); return; } ptrDraw(); }, {passive:false});
document.addEventListener("touchend", ()=>{ if(!PTR.on){ PTR.armed=false; return; } const go=PTR.d>=PTR_GO; PTR.on=false; PTR.armed=false;
  if(!go){ ptrReset(); return; } ptrRun(); }, {passive:true});
document.addEventListener("touchcancel", ()=>{ if(PTR.on) ptrReset(); PTR.armed=false; }, {passive:true});
async function ptrRun(){ const el=ptrEl(); PTR.busy=true; el.classList.remove("go"); el.classList.add("spin","show"); el.style.top=(ptrTop()+14)+"px"; el.style.opacity="1";
  el.querySelector("i").style.transform="";
  const t0=Date.now();
  try{ await fdRefresh("pull"); }catch(e){}
  const wait=Math.max(0, 450-(Date.now()-t0)); setTimeout(()=>{ PTR.busy=false; ptrReset(); }, wait); }
/* ---------- новая версия сайта: сравниваем свою app.js?v=… с той, что сейчас в index.html ---------- */
const SITEV = (()=>{ try{ const s=[...document.scripts].map(x=>x.src||"").find(u=>/app\.js\?v=/.test(u)); if(!s) return null;
  return {v:(s.match(/app\.js\?v=([\w-]+)/)||[])[1], idx:new URL("index.html", s).href}; }catch(e){ return null; } })();
let siteNew=false, siteChkAt=0;
async function siteVerCheck(force){ if(!SITEV || !SITEV.v || siteNew) return siteNew; if(!force && Date.now()-siteChkAt<10*60000) return siteNew; siteChkAt=Date.now();
  try{ const r=await fetch(SITEV.idx+(SITEV.idx.includes("?")?"&":"?")+"t="+Date.now(), {cache:"no-store"}); if(!r.ok) return siteNew;
    const m=(await r.text()).match(/app\.js\?v=([\w-]+)/); if(m && m[1] && m[1]!==SITEV.v){ siteNew=true; stlCheck(); } }catch(e){}
  return siteNew; }
/* общее «Обновить»: новая версия сайта — перезагрузка, иначе — свежие данные из таблицы */
async function fdRefresh(src){
  if(await siteVerCheck(true)){ if(hasPending()){ try{ await flush(); }catch(e){} } stlShow(true); try{ drTick && drTick(true); }catch(e){} setTimeout(()=>location.reload(), 300); return "reload"; }
  if(!online()){ toast("warn","Нет связи с таблицей","Данные обновятся, когда появится интернет."); stlCheck(); return "off"; }
  const was=lastPullAt; await pull(true); if(lastPullAt!==was) STL.skew=0;
  if(curTab==="mail" && typeof mlLoad==="function"){ try{ mlLoad(true); }catch(e){} }
  stlCheck(); return "ok"; }
/* ---------- плашка «Данные могли устареть» внизу ---------- */
const STL = {el:null, hideTo:0, busy:false, t0:Date.now(), skew:0};
const STL_EDIT = ["doc","order","purchase","customers","products","suppliers","data"];   /* здесь сайт сам не обновляет, пока вы работаете */
function stlAge(){ const at=lastPullAt || +(lsGet("frudom-lastpull")||0) || 0; return (at ? Date.now()-at : (Date.now()-STL.t0)) + STL.skew; }
function stlEl(){ if(STL.el && STL.el.isConnected) return STL.el; const host=document.getElementById("fd-app")||document.body, el=document.createElement("div");
  el.id="fd-stale"; el.setAttribute("role","status"); el.setAttribute("aria-live","polite"); host.appendChild(el);
  el.addEventListener("click", async e=>{ if(e.target.closest(".stx")){ STL.hideTo=Date.now()+10*60000; stlHide(); return; }
    if(!e.target.closest(".stb") || STL.busy) return; STL.busy=true; el.classList.add("busy");
    try{ const r=await fdRefresh("stale"); if(r!=="reload"){ STL.busy=false; el.classList.remove("busy"); stlCheck(); } }catch(err){ STL.busy=false; el.classList.remove("busy"); } });
  return STL.el=el; }
function stlWhen(){ const at=lastPullAt || +(lsGet("frudom-lastpull")||0); if(!at) return ""; const d=new Date(at), hm=d.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
  return d.toDateString()===new Date().toDateString() ? "обновлено в "+hm : "обновлено "+d.toLocaleDateString("ru-RU",{day:"numeric",month:"short"})+", "+hm; }
function stlShow(reload){ const el=stlEl(), off=!online() || !navigator.onLine;
  const t = siteNew ? "Вышла новая версия сайта" : off ? "Нет связи — данные могли устареть" : "Данные могли устареть";
  const s = siteNew ? (reload ? "Перезагружаю…" : "Обновите, чтобы всё работало правильно") : stlWhen();
  el.innerHTML=`<span class="sti">${ptrIc}</span><span class="stt"><b>${esc(t)}</b>${s?`<small>${esc(s)}</small>`:""}</span><button type="button" class="stb">${reload?"…":"Обновить"}</button><button type="button" class="stx" aria-label="Скрыть">×</button>`;
  el.classList.toggle("nv", siteNew); stlPlace(); requestAnimationFrame(()=>el.classList.add("in")); }
/* не налезать на «Отменить» слева и «Задачи» справа: встаём над ними */
function stlPlace(){ const el=STL.el; if(!el) return; el.style.bottom=""; const r=el.getBoundingClientRect(); if(!r.width) return;
  let top=r.top; ["#fd-undo","#tkf-fab","#fd-toasts .fd-toast"].forEach(q=>document.querySelectorAll(q).forEach(x=>{ const b=x.getBoundingClientRect(), cs=getComputedStyle(x);
    if(!b.width || cs.display==="none" || cs.visibility==="hidden" || +cs.opacity<.1) return; if(b.right<r.left || b.left>r.right || b.bottom<r.top-4 || b.top>r.bottom+4) return; top=Math.min(top, b.top); }));
  if(top<r.top) el.style.bottom=Math.round(innerHeight-top+10)+"px"; }
function stlHide(){ if(STL.el) STL.el.classList.remove("in","busy"); }
function stlCheck(){ if(STL.busy) return;
  const vis=document.visibilityState==="visible", login=$("#fd-login") && !$("#fd-login").hidden;
  if(login || !curUser() || MAILAPP && !siteNew){ stlHide(); return; }
  if(siteNew){ stlShow(); return; }
  if(Date.now()<STL.hideTo || !vis || (typeof FR!=="undefined" && FR.busy) || syncBlocked){ stlHide(); return; }
  const lim = (STL_EDIT.includes(curTab) ? 30 : 5)*60000;
  if(stlAge()>lim) stlShow(); else stlHide(); }
addEventListener("resize", ()=>{ if(STL.el && STL.el.classList.contains("in")) stlPlace(); });
setInterval(()=>{ stlCheck(); if(document.visibilityState==="visible") siteVerCheck(); }, 15000);
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible"){ setTimeout(stlCheck, 2500); siteVerCheck(); } else stlHide(); });
addEventListener("pageshow", e=>{ if(e.persisted){ stlCheck(); if(online() && Date.now()-lastPullAt>20000) pull(); } });   /* страница из памяти браузера — сразу проверяем */
addEventListener("online", ()=>setTimeout(stlCheck, 3000)); addEventListener("offline", stlCheck);
setTimeout(()=>siteVerCheck(true), 20000);
window.__ptr = {can:ptrCan, check:stlCheck, age:stlAge, run:ptrRun, site:()=>({SITEV, siteNew}), setNew:v=>{ siteNew=!!v; stlCheck(); }, skew:ms=>{ STL.skew=ms; STL.hideTo=0; stlCheck(); }};

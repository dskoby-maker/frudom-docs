/* ===== «Прибыль → Расходы → Список»: зачеркнуть строку и выделить строки (23.12.2026, просьба Даниила) =====
   Гипотетический расчёт, только на экране: ничего не пишется ни в таблицу, ни на устройство, после обновления страницы всё как было.
   Зачёркнутая строка (WIF.off) не входит в итоги списка: столбец, «Доход − Расход», «Остаток после личных». «Календарь и сводка», Excel, ИИ — настоящие цифры.
   Выделение (WIF.sel) — как в таблице: провести мышью с зажатой левой кнопкой, Ctrl — добавить, Shift — до строки; на телефоне — долгое нажатие → «Выделить».
   Ключ позиции: "x:<ID записи>" / "d:<ID накладной>"; объединённая строка — все её позиции, поэтому сумма не двоится. */
const WIF = {off:new Set(), sel:new Set(), mode:false, anchor:null, drag:null, eat:0, neu:null, X:null};
const wifKey = it => it.d ? "d:"+it.d.j.id : "x:"+it.x.id;
const wifVal = it => it.d ? (it.d.miss ? 0 : it.d.p) : (+it.x.sum||0);
const wifOk = () => { const b=$("#pv-fin"); return !!b && !!b.offsetParent && PV().fv==="sheet" && curTab==="profit" && !!b.querySelector(".rslw") && !PVFS.q; };
/* поправка итогов на зачёркнутое (зовёт rslData) */
function wifApply(X){ const o=X.was={net:X.net, rest:X.rest, tot:Object.assign({}, X.tot)}, z=X.off={n:0, exp:0, inc:0, per:0};
  RSL_K.forEach(([k])=>X[k].forEach(g=>{ g.v=g.s; g.offN=0; if(!WIF.off.size) return; g.L.forEach(it=>{ if(!WIF.off.has(wifKey(it))) return; const v=wifVal(it); g.offN++; g.v-=v; z[k]+=v;
      if(k==="inc"){ if(it.d){ if(it.d.miss) X.missN--; else { X.paid-=it.d.paid; X.due-=it.d.p-it.d.paid; } } else X.paid-=v; } });
    if(g.offN){ g.v=r2(g.v); z.n += g.offN===g.L.length ? 1 : g.offN; } }));
  if(!z.n) return X; RSL_K.forEach(([k])=>{ z[k]=r2(z[k]); X.tot[k]=r2(o.tot[k]-z[k]); });
  X.net=r2(o.net+z.exp-z.inc); X.rest=r2(o.rest+z.exp-z.inc+z.per); X.paid=r2(X.paid); X.due=r2(X.due); return X; }
const wifN = n => n+" "+plural(n,["строка","строки","строк"]);
const wifSg = v => (v>0?"+":"")+rslM(v)+" ₽";
function wifStrip(X){ const z=X.off; if(!z || !z.n) return ""; const ks=RSL_K.filter(([k])=>Math.abs(z[k])>.004), L=ks.map(([k,l])=>(ks.length>1?l.toLowerCase()+" ":"")+fm(z[k])+" ₽").join(" · ");
  return `<div class="wifsb"><span class="wifst"><b>Зачёркнуто: ${wifN(z.n)}${L?" — "+L:""}</b><small>${X.net!==X.was.net?`<span class="wfw">Доход − Расход было <u>${wifSg(X.was.net)}</u> · </span>`:""}${X.rest!==X.was.rest?`остаток был <u>${wifSg(X.was.rest)}</u> · `:""}только на экране, до обновления страницы</small></span><button type="button" class="btn sm" data-wif="all">Вернуть всё</button></div>`; }
/* числа итогов плавно доезжают до нового значения */
function wifTween(el, a, b, f, dur){ if(!el) return; cancelAnimationFrame(el._wt||0); if(a==null || a===b || matchMedia("(prefers-reduced-motion:reduce)").matches){ el.innerHTML=f(b); return; }
  const t0=performance.now(), T=dur||420, step=t=>{ const p=Math.min(1,(t-t0)/T), e=1-Math.pow(1-p,3); el.innerHTML=f(p<1 ? r2(a+(b-a)*e) : b); if(p<1) el._wt=requestAnimationFrame(step); }; el._wt=requestAnimationFrame(step); }
function wifRender(){ const box=document.querySelector("#pv-fin .rsl"); if(!box){ pvFinDraw(); return; } const old=WIF.X, FR=pvFinR(), X=rslData(FR.d1, FR.d2);
  box.querySelector(".rslw").innerHTML=rslCols(X, FR, false); const P=(o,k)=>o&&o.tot?o.tot[k]:null;
  RSL_K.forEach(([k])=>{ wifTween(box.querySelector(`[data-rslp="${k}"] .rslh strong`), P(old,k), X.tot[k], v=>rslM(v)+" ₽"); wifTween(box.querySelector(`[data-rslk="${k}"] b`), P(old,k), X.tot[k], rsl0); });
  [["net","expect"],["rest","rest"]].forEach(([k,d])=>{ const b=box.querySelector(`.rslsum [data-pvdk="${d}"] b`); if(b){ b.className=X[k]<0?"neg":"pos"; wifTween(b, old?old[k]:null, X[k], wifSg); } });
  const s=box.querySelector(".wifs"), h=wifStrip(X); if(h) s.firstElementChild.innerHTML=h; s.classList.toggle("open", !!h); s.inert=!h; wifDeco(X); WIF.neu=null; }
/* зачеркнуть / вернуть */
function wifOff(keys, on){ WIF.neu=on?new Set(keys):null; keys.forEach(k=>on?WIF.off.add(k):WIF.off.delete(k)); wifRender(); }
/* ---------- строки на экране ---------- */
const wifRowId = r => r.dataset.rslg ? "g:"+r.dataset.rslg : r.dataset.pvx ? "x:"+r.dataset.pvx : "d:"+r.dataset.pvdoc;
function wifFind(X, r){ const id=r.closest(".rslg").dataset.g; for(const [k] of RSL_K){ const g=X[k].find(z=>z.id===id); if(g) return g; } return null; }
function wifKeys(r, X){ if(!r.dataset.rslg) return [wifRowId(r)]; const g=wifFind(X||WIF.X, r); return g ? g.L.map(wifKey) : []; }
const wifRows = p => [...p.querySelectorAll(".rslr")].filter(r=>!r.closest(".rslx[inert]"));
/* раскраска выделенного + плашка; зовётся после любой перерисовки списка */
function wifDeco(X){ if(X) WIF.X=X; const S=WIF.sel, box=document.querySelector("#pv-fin .rslw"); if(box && WIF.X){ box.classList.toggle("wmode", WIF.mode);
    box.querySelectorAll(".rslp").forEach(p=>{ let pr=null; wifRows(p).forEach(r=>{ const K=S.size?wifKeys(r):[], on=K.length>0 && K.every(k=>S.has(k)); r.classList.toggle("ws", on); r.classList.toggle("ws1", on && !pr); if(pr && !on) pr.classList.add("ws2"); if(on) r.classList.remove("ws2"); pr=on?r:null; }); if(pr) pr.classList.add("ws2"); }); }
  wifBar(); }
/* что выделено: {n строк, by: {exp, inc, per}, off, miss, keys} */
function wifSum(){ const X=WIF.X, S=WIF.sel, R={n:0, by:{exp:0,inc:0,per:0}, ks:[], off:0, miss:0, all:0, keys:[], offV:0}; if(!X || !S.size) return R;
  RSL_K.forEach(([k])=>{ let c=0; X[k].forEach(g=>{ const I=g.L.filter(it=>S.has(wifKey(it))); if(!I.length) return; const whole=I.length===g.L.length; let of=0;
      I.forEach(it=>{ const kk=wifKey(it), o=WIF.off.has(kk), v=wifVal(it); R.keys.push(kk); R.all++; c++; if(o){ of++; R.offV+=v; } else { R.by[k]+=v; if(it.d && it.d.miss) R.miss++; } });
      R.n += whole ? 1 : I.length; R.off += whole ? (of===I.length?1:of) : of; }); if(c) R.ks.push(k); });
  RSL_K.forEach(([k])=>{ R.by[k]=r2(R.by[k]); }); R.offV=r2(R.offV); R.allOff=R.keys.length>0 && R.keys.every(k=>WIF.off.has(k)); return R; }
function wifBar(){ let b=document.getElementById("wif-bar"); const app=$("#fd-app"); if(!app) return; const R=WIF.sel.size && wifOk() ? wifSum() : null, on=!!(R && R.keys.length) || (WIF.mode && wifOk());
  if(!b){ if(!on) return; b=document.createElement("div"); b.id="wif-bar"; b.className="jkbar wifbar"; b.setAttribute("role","region"); b.setAttribute("aria-label","Сумма выделенных строк");
    b.innerHTML=`<button type="button" class="jkb-n" data-wif="copy" title="Скопировать сумму"><b></b><small aria-live="polite"></small></button><button type="button" class="btn" data-wif="strike"></button><button type="button" class="jkb-x" data-wif="clear" title="Снять выделение (Esc)" aria-label="Снять выделение">×</button>`;
    b.addEventListener("click", e=>{ const a=e.target.closest("[data-wif]"); if(a) wifAct(a.dataset.wif); }); app.appendChild(b); b.offsetWidth; }
  document.body.classList.toggle("wifbar-on", on); b.classList.toggle("on", on); b.inert=!on; b.setAttribute("aria-hidden", on?"false":"true"); if(!on) return;
  const t=b.querySelector(".jkb-n b"), s=b.querySelector(".jkb-n small"), z=b.querySelector('[data-wif="strike"]');
  if(!R || !R.keys.length){ t.textContent="Выделение строк"; s.textContent="Нажимайте на строки — посчитаю сумму"; z.hidden=true; return; }
  const mix=R.ks.length>1, v=R.allOff ? R.offV : mix ? r2(R.by.inc-R.by.exp-R.by.per) : R.by[R.ks[0]], cnt=R.n-R.off, NM={exp:"расходы", inc:"доходы", per:"личные"};
  WIF.v=v; t.textContent=(mix&&!R.allOff&&v>0?"+":v<0?"−":"")+fm(Math.abs(v))+" ₽";
  s.textContent=[wifN(R.n), R.allOff?(R.n>1?"зачёркнуты":"зачёркнута"):mix?["inc","exp","per"].filter(k=>R.ks.includes(k)).map((k,i)=>(i?"− ":"")+NM[k]+" "+rsl0(R.by[k])).join(" "):cnt>1?"в среднем "+rsl0(r2(v/cnt)):"", !R.allOff&&R.off?"без зачёркнутых: "+R.off:"", R.miss?"без закупки, не в сумме: "+R.miss:""].filter(Boolean).join(" · ");
  z.hidden=false; z.textContent=R.allOff?"Вернуть":"Зачеркнуть"; z.title=R.allOff?"Снова считать эти строки":"Посмотреть, какая сумма была бы без этих строк"; }
function wifClear(){ if(!WIF.sel.size && !WIF.mode) return; WIF.sel.clear(); WIF.mode=false; wifDeco(); }
function wifAct(a){ if(a==="all"){ WIF.off.clear(); WIF.neu=null; wifRender(); return; } if(a==="clear"){ wifClear(); return; } const R=wifSum(); if(!R.keys.length) return;
  if(a==="copy"){ jcxCopy(String(WIF.v).replace(".",",")); return; }
  if(a==="strike"){ const on=!R.allOff; WIF.sel.clear(); WIF.mode=false; wifOff(R.keys, on); } }
/* нажатие на строку: Ctrl — добавить/убрать, Shift — до этой строки, режим выделения на телефоне. true — дальше не обрабатывать */
function wifClick(e){ const a=e.target.closest("[data-wif]"); if(a && a.closest("#pv-fin")){ wifAct(a.dataset.wif); return true; }
  const r=e.target.closest(".rslw .rslg .rslr") || (WIF.mode && e.target.closest(".rslw .rsldb") ? e.target.closest(".rslg").querySelector(".rslr") : null); if(!r || !(WIF.mode || e.ctrlKey || e.metaKey || e.shiftKey)) return false;
  const p=r.closest(".rslp"), K=wifKeys(r);
  if(e.shiftKey && WIF.anchor && WIF.anchor.k===p.dataset.rslp) wifRange(p, WIF.anchor.id, wifRowId(r), new Set());
  else { const on=K.every(k=>WIF.sel.has(k)); K.forEach(k=>on?WIF.sel.delete(k):WIF.sel.add(k)); WIF.anchor={k:p.dataset.rslp, id:wifRowId(r)}; }
  wifDeco(); return true; }
function wifRange(p, a, b, base){ const R=wifRows(p); let i=R.findIndex(r=>wifRowId(r)===a), j=R.findIndex(r=>wifRowId(r)===b); if(i<0) i=j; if(j<0) j=i; if(i<0) return; if(i>j) [i,j]=[j,i]; const S=new Set(base); R.slice(i,j+1).forEach(r=>wifKeys(r).forEach(k=>S.add(k))); WIF.sel=S; }
/* ---------- провести мышью с зажатой левой кнопкой ---------- */
function wifDragTo(){ const d=WIF.drag, p=document.querySelector(`#pv-fin [data-rslp="${d.k}"]`); if(!p) return; const R=wifRows(p); if(!R.length) return; const r=R.find(x=>x.getBoundingClientRect().bottom>d.y) || R[R.length-1], id=wifRowId(r);
  if(id===d.last) return; d.last=id; wifRange(p, d.id, id, d.base); wifDeco(); }
function wifLoop(){ const d=WIF.drag; if(!d || !d.on) return; const top=(($("#fd-app header.top")||{getBoundingClientRect:()=>({bottom:0})}).getBoundingClientRect().bottom)+34, bot=innerHeight-96, v=d.y<top && d.y<d.y0 ? d.y-top : d.y>bot && d.y>d.y0 ? d.y-bot : 0;
  if(v){ scrollBy(0, Math.max(-18, Math.min(18, v*.3))); wifDragTo(); } d.raf=requestAnimationFrame(wifLoop); }
function wifEnd(){ const d=WIF.drag; WIF.drag=null; if(!d) return; cancelAnimationFrame(d.raf||0); document.documentElement.classList.remove("wifdrag"); if(d.on) WIF.eat=performance.now()+120; }
document.addEventListener("pointerdown", e=>{ if(e.button!==0 || !e.target.closest) return;
  const g=e.pointerType!=="touch" && !e.shiftKey && e.target.closest("#pv-fin .rslw .rslg");
  if(g){ const r=e.target.closest(".rslr") || g.querySelector(".rslr"); WIF.drag={k:g.closest(".rslp").dataset.rslp, id:wifRowId(r), x:e.clientX, y:e.clientY, y0:e.clientY, on:false, base:e.ctrlKey||e.metaKey||WIF.mode?new Set(WIF.sel):new Set()}; return; }
  if(WIF.sel.size && !WIF.mode && e.clientX<document.documentElement.clientWidth && !e.target.closest("button,a,input,select,label,dialog,.jcx,.pvrp,#wif-bar,#fd-toasts")) wifClear(); }, true);
document.addEventListener("pointermove", e=>{ const d=WIF.drag; if(!d) return; if(!(e.buttons&1)){ wifEnd(); return; } d.y=e.clientY;
  if(!d.on){ if(Math.hypot(e.clientX-d.x, e.clientY-d.y0)<6) return; d.on=true; WIF.anchor={k:d.k, id:d.id}; document.documentElement.classList.add("wifdrag"); d.raf=requestAnimationFrame(wifLoop); }
  e.preventDefault(); wifDragTo(); }, true);
document.addEventListener("pointerup", wifEnd, true); document.addEventListener("pointercancel", wifEnd, true); addEventListener("blur", wifEnd);
document.addEventListener("click", e=>{ if(performance.now()<WIF.eat){ WIF.eat=0; e.preventDefault(); e.stopPropagation(); return; }
  /* «Доход − Расход» и «Остаток» открывают настоящий расчёт — предупредить, что зачёркнутое там учтено */
  if(WIF.off.size && WIF.X && WIF.X.off.n && e.target.closest && e.target.closest("#pv-fin .rslsum [data-pvdk]")) setTimeout(()=>{ const h=document.querySelector("#fd-dcard .dc-head"); if(h) h.insertAdjacentHTML("afterend",`<p class="note wifnote">Здесь настоящие цифры: зачёркнутые строки тоже посчитаны.</p>`); }, 0);
  if(WIF.sel.size || WIF.mode) setTimeout(wifBar, 0); }, true);
document.addEventListener("keydown", e=>{ if(e.key!=="Escape" || JCX.el || !(WIF.sel.size||WIF.mode) || !wifOk() || document.querySelector("dialog[open]")) return; e.preventDefault(); wifClear(); });
/* ---------- меню правой кнопкой ---------- */
const wifCut = (s, n) => { s=String(s||""); return s.length>n ? s.slice(0,n-1).trimEnd()+"…" : s; };
function wifMenu(L, row){ if(!row.matches(".rslr") || !WIF.X) return L; const K=wifKeys(row); if(!K.length) return L; const off=K.every(k=>WIF.off.has(k)), n=K.length;
  L.sep().it("wif", off?"Вернуть в расчёт":"Зачеркнуть"+(n>1?" — все "+n:""), off?"wback":"wcut", ()=>wifOff(K, !off), {sub:off?"снова считать в сумме":"посмотреть сумму без "+(n>1?"них":"неё")+", ничего не удаляется"});
  if(matchMedia("(pointer:coarse)").matches) L.it("wsel","Выделить строки","wsel",()=>{ WIF.mode=true; K.forEach(k=>WIF.sel.add(k)); wifDeco(); },{sub:"дальше нажимайте на другие — посчитаю сумму"});
  return L.sep(); }
Object.assign(JCX_I, { wcut:'<path d="M4 12h16"/><path d="M16.5 7.5C16 5.6 14.3 5 12 5 9.3 5 7.5 6.2 7.5 8.2c0 1 .4 1.7 1.1 2.3M8 16.2c.4 1.900 2 2.8 4.2 2.8 2.7 0 4.4-1.2 4.4-3.2 0-.6-.1-1.1-.4-1.6"/>', wback:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', wsel:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>' });
/* правой кнопкой по выделенному — действия со всеми выделенными */
cxRegFirst(t=>{ const row=t.closest("#pv-fin .rslw .rslr"); if(!row || WIF.sel.size<1 || !row.classList.contains("ws")) return null; const R=wifSum(); if(R.n<2) return null; const L=cxList(), v=document.querySelector("#wif-bar .jkb-n b");
  L.it("wif", (R.allOff?"Вернуть в расчёт · ":"Зачеркнуть выделенные · ")+R.n, R.allOff?"wback":"wcut", ()=>wifAct("strike"), {sub:R.allOff?"снова считать в сумме":"посмотреть сумму без них, ничего не удаляется"});
  L.it("cp","Скопировать сумму","clip",()=>wifAct("copy")).sep().it("wx","Снять выделение","wsel",wifClear);
  return {row, items:L.done(), label:"Действия с выделенными строками", head:cxHead("Выделено: "+wifN(R.n), "", v?v.textContent:"")}; });
/* объединённая строка (×N) */
cxReg(t=>{ const row=t.closest("#pv-fin .rslw .rslr[data-rslg]"); if(!row || !WIF.X) return null; const g=wifFind(WIF.X, row); if(!g) return null; const L=cxList(), op=RSL.open.has(g.id);
  L.it("open", op?"Свернуть":"Показать, из чего сложилось","open",()=>rslToggle(document.querySelector(`#pv-fin .rslr[data-rslg="${CSS.escape(g.id)}"]`)||row),{kbd:"Enter"}).it("add","Добавить "+RSL_ADD[g.k]+(PV().mg?"":" на этот день"),"plus",()=>pvItemOpen(null, g.k, PV().mg?undefined:g.date));
  wifMenu(L, row); L.it("cp","Скопировать сумму","clip",()=>jcxCopy(String(g.v).replace(".",",")));
  return {row, items:L.done(), label:"Действия со строкой «"+g.name+"»", head:cxHead(wifCut(g.name,80), rslWhen(g)+" · "+g.L.length+" "+plural(g.L.length,["позиция","позиции","позиций"]), fm(g.v)+" ₽")}; });
window.__wif = {st:WIF, sum:wifSum};

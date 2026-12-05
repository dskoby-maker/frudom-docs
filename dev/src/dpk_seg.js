/* ===== Свой выбор даты вместо стандартного окна браузера/телефона (05.12.2026, просьба Даниила) =====
   Любое поле <input type="date"> на сайте (кроме [data-native]) по нажатию открывает своё окошко:
   месяц с плавным листанием, выбор месяца и года по нажатию на заголовок, кнопки «Сегодня», «Вчера», «Завтра» и «Очистить».
   Поле остаётся настоящим полем даты: значение и события input/change — как раньше, ввод с клавиатуры на ПК тоже работает. */
const DPK = {el:null, inp:null, ym:"", view:"d", dir:0, ro:false, fy:0};
const DPK_MON = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const DPK_MONG = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const DPK_WD = ["Воскресенье","Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"];
const dpkIso = d => d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const dpkDate = s => { const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||""); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; };
const dpkAdd = (s, n) => { const d=dpkDate(s); d.setDate(d.getDate()+n); return dpkIso(d); };
const dpkYm = (ym, n) => { const [y,m]=ym.split("-").map(Number), d=new Date(y, m-1+n, 1); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); };
const dpkOk = i => i && i.tagName==="INPUT" && i.type==="date" && !i.disabled && !i.hasAttribute("data-native") && i.isConnected;
const dpkIn = s => { const i=DPK.inp; return !!s && !(i.min && s<i.min) && !(i.max && s>i.max); };
const dpkPhone = () => matchMedia("(max-width:600px)").matches;
const dpkCalm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
function dpkHead(){ const v=DPK.inp.value, d=dpkDate(v), t=todayISO();
  if(!d) return `<div class="dpk-hd"><span class="dpk-y">${(DPK.inp.closest("label")?.childNodes[0]?.textContent||"").trim()||"Дата"}</span><b class="dpk-big">Выберите дату</b></div>`;
  const rel = v===t ? "сегодня" : v===dpkAdd(t,-1) ? "вчера" : v===dpkAdd(t,1) ? "завтра" : "";
  return `<div class="dpk-hd"><span class="dpk-y">${d.getFullYear()}${rel?` · <i class="dpk-rel">${rel}</i>`:""}</span><b class="dpk-big">${d.getDate()} ${DPK_MONG[d.getMonth()]}<small>${DPK_WD[d.getDay()].toLowerCase()}</small></b></div>`; }
function dpkDays(){ const [y,m]=DPK.ym.split("-").map(Number), first=new Date(y, m-1, 1), sh=(first.getDay()+6)%7, start=new Date(y, m-1, 1-sh);
  const v=DPK.inp.value, t=todayISO(); let h="";
  for(let i=0;i<42;i++){ const d=new Date(start); d.setDate(start.getDate()+i); const s=dpkIso(d), out=d.getMonth()!==m-1, ok=dpkIn(s);
    if(i===35 && out) break;
    h+=`<button type="button" class="dpk-d${out?" out":""}${s===t?" td":""}${s===v?" sel":""}${(i%7)>4?" we":""}" data-dpkd="${s}"${ok?"":" disabled"} tabindex="${s===(v||t)?0:-1}" aria-label="${d.getDate()} ${DPK_MONG[d.getMonth()]} ${d.getFullYear()}"${s===v?' aria-pressed="true"':""}>${d.getDate()}</button>`; }
  return h; }
function dpkBody(){ const el=DPK.el; if(!el) return; const [y,m]=DPK.ym.split("-").map(Number);
  if(DPK.view==="m"){ const vy=DPK.fy||y, cur=todayISO().slice(0,7), sel=(DPK.inp.value||"").slice(0,7);
    el.querySelector(".dpk-nav").innerHTML=`<button type="button" class="dpk-ar" data-dpky="-1" aria-label="Прошлый год">${DPK_IC.l}</button><button type="button" class="dpk-ttl" data-dpkv="d">${vy}</button><button type="button" class="dpk-ar" data-dpky="1" aria-label="Следующий год">${DPK_IC.r}</button>`;
    el.querySelector(".dpk-bd").innerHTML=`<div class="dpk-ms${DPK.dir?(DPK.dir<0?" sl-l":" sl-r"):""}">${DPK_MON.map((n,i)=>{ const k=vy+"-"+String(i+1).padStart(2,"0"); return `<button type="button" class="dpk-m${k===cur?" td":""}${k===sel?" sel":""}" data-dpkm="${k}">${n.slice(0,3)}</button>`; }).join("")}</div>`;
  } else {
    el.querySelector(".dpk-nav").innerHTML=`<button type="button" class="dpk-ar" data-dpkn="-1" aria-label="Прошлый месяц">${DPK_IC.l}</button><button type="button" class="dpk-ttl" data-dpkv="m" title="Выбрать месяц и год">${DPK_MON[m-1]} ${y}<span>${DPK_IC.d}</span></button><button type="button" class="dpk-ar" data-dpkn="1" aria-label="Следующий месяц">${DPK_IC.r}</button>`;
    el.querySelector(".dpk-bd").innerHTML=`<div class="dpk-wk">${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((w,i)=>`<span${i>4?' class="we"':""}>${w}</span>`).join("")}</div><div class="dpk-g${DPK.dir?(DPK.dir<0?" sl-l":" sl-r"):""}">${dpkDays()}</div>`; }
  DPK.dir=0; }
const DPK_IC = {
  l:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  r:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  d:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
  x:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  t:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/></svg>' };
function dpkFoot(){ const t=todayISO(), req=DPK.inp.required;
  const chip=(s, n)=>`<button type="button" class="dpk-q${DPK.inp.value===s?" on":""}" data-dpkq="${s}"${dpkIn(s)?"":" disabled"}>${n}</button>`;
  return `<div class="dpk-ft">${chip(dpkAdd(t,-1),"Вчера")}${chip(dpkAdd(t,1),"Завтра")}<span class="dpk-sp"></span>${req||!DPK.inp.value?"":`<button type="button" class="dpk-clr" data-dpkc aria-label="Очистить дату" title="Очистить">${DPK_IC.x}</button>`}<button type="button" class="dpk-today" data-dpkq="${t}"${dpkIn(t)?"":" disabled"}>${DPK_IC.t}Сегодня</button></div>`; }
function dpkDraw(){ const el=DPK.el; if(!el) return;
  el.innerHTML=`${dpkHead()}<div class="dpk-nav"></div><div class="dpk-bd"></div>${dpkFoot()}`; dpkBody(); }
function dpkPlace(){ const el=DPK.el, i=DPK.inp; if(!el || !i) return;
  if(dpkPhone()){ el.classList.add("sh"); el.style.left=el.style.top=""; return; } el.classList.remove("sh");
  const r=i.getBoundingClientRect(), w=el.offsetWidth||320, h=el.offsetHeight||420, vw=innerWidth, vh=innerHeight;
  let top=r.bottom+8; if(top+h>vh-8 && r.top-8-h>8) top=r.top-8-h; top=Math.max(8, Math.min(top, vh-h-8));
  el.style.left=Math.max(8, Math.min(r.left, vw-w-8))+"px"; el.style.top=top+"px";
  el.classList.toggle("up", top<r.top); }
function dpkOpen(inp){ if(DPK.el && DPK.inp===inp) return; dpkClose(true);
  const v=inp.value||todayISO(); DPK.inp=inp; DPK.ym=v.slice(0,7); DPK.view="d"; DPK.dir=0; DPK.fy=0;
  DPK.ro=inp.readOnly; inp.readOnly=true;
  const top=typeof HTMLElement.prototype.showPopover==="function", host=inp.closest("dialog[open]")||document.getElementById("fd-app")||document.body, el=document.createElement("div");
  el.className="dpk"; el.setAttribute("role","dialog"); el.setAttribute("aria-label","Выбор даты"); if(top) el.setAttribute("popover","manual");
  host.appendChild(el); DPK.el=el; if(top) try{ el.showPopover(); }catch(e){}
  dpkDraw(); dpkPlace(); inp.classList.add("dpk-on"); inp.setAttribute("aria-expanded","true");
  requestAnimationFrame(()=>{ if(DPK.el===el){ el.classList.add("on"); if(!matchMedia("(pointer:coarse)").matches){ const f=el.querySelector('.dpk-d[tabindex="0"]'); if(f) f.focus({preventScroll:true}); } } }); }
function dpkClose(now, back){ const el=DPK.el, i=DPK.inp; DPK.el=null; DPK.inp=null; if(!el) return;
  if(i){ i.readOnly=DPK.ro; i.classList.remove("dpk-on"); i.setAttribute("aria-expanded","false"); if(back && !matchMedia("(pointer:coarse)").matches) try{ i.focus({preventScroll:true}); }catch(e){} }
  el.classList.remove("on"); setTimeout(()=>{ try{ if(el.matches(":popover-open")) el.hidePopover(); }catch(e){} el.remove(); }, now||dpkCalm()?0:180); }
function dpkSet(s){ const i=DPK.inp; if(!i) return; const ch=i.value!==s;
  if(ch){ i.readOnly=DPK.ro; i.value=s; i.dispatchEvent(new Event("input",{bubbles:true})); i.dispatchEvent(new Event("change",{bubbles:true})); }
  const el=DPK.el; if(el && s){ const b=el.querySelector(`[data-dpkd="${s}"]`); if(b){ el.querySelectorAll(".dpk-d.sel").forEach(x=>x.classList.remove("sel")); b.classList.add("sel","pop"); } }
  setTimeout(()=>dpkClose(false, true), s && !dpkCalm() ? 140 : 0); }
function dpkGo(n){ DPK.ym=dpkYm(DPK.ym, n); DPK.dir=n; dpkBody(); dpkPlace(); }
/* нажатие на поле даты: своё окно вместо стандартного */
document.addEventListener("pointerdown", e=>{ const t=e.target;
  if(DPK.el && !DPK.el.contains(t) && t!==DPK.inp){ dpkClose(); }
  if(!dpkOk(t) || t.readOnly) return; if(e.pointerType==="mouse" && e.button!==0) return;
  t.readOnly=true; t.dataset.dpkro="1"; }, true);   /* readOnly до нажатия — телефон не открывает своё окно */
document.addEventListener("click", e=>{ const t=e.target;
  if(dpkOk(t) && (t.dataset.dpkro || DPK.inp===t)){ e.preventDefault(); if(t.dataset.dpkro){ delete t.dataset.dpkro; t.readOnly=false; } if(DPK.inp===t) dpkClose(); else dpkOpen(t); return; }
  if(!DPK.el || !DPK.el.contains(t)) return; e.stopPropagation(); const b=t.closest("button"); if(!b || b.disabled) return;
  if(b.dataset.dpkd) return dpkSet(b.dataset.dpkd);
  if(b.dataset.dpkq) return dpkSet(b.dataset.dpkq);
  if(b.hasAttribute("data-dpkc")) return dpkSet("");
  if(b.dataset.dpkn) return dpkGo(+b.dataset.dpkn);
  if(b.dataset.dpkv){ DPK.view=b.dataset.dpkv; DPK.fy=+DPK.ym.slice(0,4); DPK.dir=0; dpkBody(); dpkPlace(); return; }
  if(b.dataset.dpky){ DPK.fy=(DPK.fy||+DPK.ym.slice(0,4))+(+b.dataset.dpky); DPK.dir=+b.dataset.dpky; dpkBody(); return; }
  if(b.dataset.dpkm){ DPK.ym=b.dataset.dpkm; DPK.view="d"; DPK.dir=0; dpkBody(); dpkPlace(); const f=DPK.el.querySelector('.dpk-d:not(.out):not([disabled])'); if(f && !matchMedia("(pointer:coarse)").matches) f.focus({preventScroll:true}); } }, true);
/* клавиатура: на поле Enter / Пробел / Alt+↓ — открыть; в окне — стрелки по дням, PageUp/PageDown — месяц, Esc — закрыть */
document.addEventListener("keydown", e=>{ const t=e.target;
  if(dpkOk(t) && !DPK.el && !t.readOnly && (e.key==="Enter" || e.key===" " || (e.altKey && e.key==="ArrowDown") || e.key==="F4")){ e.preventDefault(); e.stopPropagation(); dpkOpen(t); return; }
  if(!DPK.el) return;
  if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); dpkClose(false, true); return; }
  if(e.key==="Tab" && !DPK.el.contains(t)){ dpkClose(); return; }
  if(!DPK.el.contains(t) || !t.dataset.dpkd) return;
  const mv={ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7}[e.key];
  if(mv || e.key==="PageUp" || e.key==="PageDown" || e.key==="Home"){ e.preventDefault(); e.stopPropagation();
    let s = mv ? dpkAdd(t.dataset.dpkd, mv) : e.key==="Home" ? todayISO() : (()=>{ const d=dpkDate(t.dataset.dpkd); d.setMonth(d.getMonth()+(e.key==="PageUp"?-1:1)); return dpkIso(d); })();
    if(s.slice(0,7)!==DPK.ym){ DPK.dir=s>t.dataset.dpkd?1:-1; DPK.ym=s.slice(0,7); dpkBody(); dpkPlace(); }
    const b=DPK.el.querySelector(`[data-dpkd="${s}"]`); if(b){ DPK.el.querySelectorAll(".dpk-d").forEach(x=>x.tabIndex=-1); b.tabIndex=0; b.focus({preventScroll:true}); } } }, true);
addEventListener("resize", ()=>{ if(DPK.el) dpkPlace(); });
addEventListener("scroll", e=>{ if(DPK.el && !DPK.el.contains(e.target)){ if(dpkPhone()) return; if(!DPK.inp || !DPK.inp.isConnected) return dpkClose(true); dpkPlace(); } }, true);
window.__dpk = {open:i=>dpkOpen(typeof i==="string"?document.querySelector(i):i), close:()=>dpkClose(true), get on(){ return !!DPK.el; }};

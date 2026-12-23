/* ===== «Не записываете ли вы то же самое?» — окно записи «Расходы и доходы» (23.12.2026, просьба Даниила) =====
   Пока заполняется запись, сайт ищет за ту же дату похожие (pother) и показывает их под полем «На что» (#pvi-dup).
   hard — та же статья (или похожая с той же суммой): «Добавить» срабатывает только со второго нажатия.
   soft — просто похожая («Бензин» и «Бензин Гриша»): только подсказка.
   Проверяются и строки «Ещё строка» — с записанным раньше и друг с другом. */
const dupDig = s => (String(s||"").match(/\d+/g)||[]).join(",");
const dupFlat = s => norm(s).replace(/[^a-zа-я]+/g,"").replace(/[аеиоуыэюяйь]+$/,"");
/* отличие не больше чем в одну букву (опечатка) */
function dupTypo(a,b){ if(a===b) return true; if(Math.min(a.length,b.length)<6 || Math.abs(a.length-b.length)>1) return false;
  let i=0; while(i<a.length && a[i]===b[i]) i++; const x=a.slice(i), y=b.slice(i); return x.slice(1)===y.slice(1) || x.slice(1)===y || x===y.slice(1); }
/* a, b: {id?, note, cat} → "same" | "part" | "" */
function dupSim(a,b){ const ka=rslKey(a), kb=rslKey(b), dg=dupDig(a.note)===dupDig(b.note);
  if(ka===kb || dupTypo(dupFlat(a.note), dupFlat(b.note)) && dupFlat(a.note)) return dg ? "same" : "part";
  const A=ka.split(" "), B=kb.split(" "), [s,l]=A.length<B.length?[A,B]:[B,A]; return s.length<l.length && s.every(w=>w.length>1 && l.includes(w)) ? "part" : ""; }
/* r: {id, k, date, note, cat, v}; L — с чем сравнить: {x|r, …то же} → [{…, hard}] */
function dupFind(r, L){ if(!r.date || !norm(r.note)) return []; const out=[];
  L.forEach(y=>{ if(y.date!==r.date || (y.k!==r.k && (y.k==="inc" || r.k==="inc"))) return; const m=dupSim(r,y); if(!m) return; const eq=r.v>0 && Math.abs(r.v-y.v)<.005;
    out.push(Object.assign({}, y, {eq, hard: eq || (m==="same" && y.k===r.k)})); });
  /* вписывают одной суммой то, что уже записано несколькими строчками (6 гарантий за день) */
  const S=out.filter(x=>x.k===r.k && !x.here); if(S.length>1 && r.v>0 && Math.abs(S.reduce((a,x)=>a+x.v,0)-r.v)<1) S.forEach(x=>{ x.hard=true; x.all=true; });
  return out.sort((a,b)=>(b.eq-a.eq) || (b.hard-a.hard) || String(b.at||"").localeCompare(String(a.at||""))); }
const dupNote = (note, cat, k) => String(note||"").trim() || (k!=="per" && cat ? pvCat(cat).n : "");
function dupBase(date, not){ return pfArr("pother").filter(x=>x.date===date && x.id!==not).map(x=>({id:x.id, k:pvKind(x), date:x.date, note:x.note||pvCatOf(x).n, cat:x.cat||"", v:+x.sum||0, at:x.at||"", by:x.by||""})); }
/* что сейчас в окне → {main:[…], rows:[{el, L}], sig} */
function dupNow(){ const s=$("#pvi-sum"); if(!s || !PVI) return null; const k=PVI.k, date=$("#pvi-date").value||todayISO(), me={id:PVI.id, k, date, note:dupNote($("#pvi-note").value, PVI.cat, k), cat:PVI.cat, v:+num(s.value)||0};
  let main=[]; const o=PVI.id && pfArr("pother").find(x=>x.id===PVI.id);
  /* правка: спрашиваем, только если поменяли дату, вид или «на что» */
  if(!o || o.date!==date || pvKind(o)!==k || norm(o.note||pvCatOf(o).n)!==norm(me.note)) main=dupFind(me, dupBase(date, PVI.id));
  const prev=[me], rows=PVI.id?[]:pvRowsGet().map(r=>{ const m={id:r.el.dataset.r, k, date:r.date, note:dupNote(r.note, r.cat, k), cat:r.cat, v:r.v}, L=dupFind(m, dupBase(r.date)).concat(dupFind(m, prev).map(x=>Object.assign(x,{here:1}))); prev.push(m); return {el:r.el, m, L}; });
  const sig=[[me,main],...rows.map(r=>[r.m,r.L])].map(([m,L])=>L.some(x=>x.hard)?[m.k,m.date,norm(m.note),m.v,L.filter(x=>x.hard).map(x=>x.id).join(",")].join("|"):"").filter(Boolean).join("\n");
  return {main, rows, me, sig}; }
const dupDay = iso => iso===todayISO() ? "сегодня" : (+iso.slice(8))+" "+MON[+iso.slice(5,7)-1];
function dupWho(x){ const t=pvhTs(x.at); return [x.k!==PVI.k?({exp:"в расходах",per:"в личных"})[x.k]||"":"", t?"добавлено "+pvhWhen(t):"", x.by||""].filter(Boolean).join(" · "); }
function dupBtn(ask){ const b=document.querySelector('#fd-dcard [data-pvi="save"]'); if(!b) return; const n=PVI.id?0:pvRowsGet().length+(+num($("#pvi-sum").value)>0?1:0);
  b.textContent = (ask?"Всё равно ":"")+(PVI.id?(ask?"сохранить":"Сохранить"):(ask?"добавить":"Добавить"))+(n>1||(n&&pvRowsGet().length)?" ("+n+")":""); b.classList.toggle("dupask", !!ask); }
const DUP_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4.5M12 17h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>';
function dupDraw(){ const w=$("#pvi-dup"); if(!w) return; const N=dupNow(); if(!N) return; if(PVI.dupAsk && PVI.dupAsk!==N.sig) PVI.dupAsk="";
  const L=N.main, hard=L.some(x=>x.hard), ask=!!PVI.dupAsk, box=w.firstElementChild;
  if(L.length){ const sh=L.slice(0,3), eq=L.some(x=>x.eq||x.all), tot=r2(L.reduce((a,x)=>a+x.v,0)), dd=dupDay(N.me.date), D1=dd[0].toUpperCase()+dd.slice(1);
    const h=`<div class="dupb${hard?" hard":""}${ask?" ask":""}"><span class="dupi">${DUP_IC}</span><div class="dupc"><b class="dupt">${ask?(PVI.id?"Точно сохранить?":"Точно добавить ещё раз?"):hard?(eq?"Такая запись уже есть":"Похоже, это уже записано"):"Есть похожая запись"}</b><span class="dups">${D1} уже ${L.length===1?"есть строчка":"есть "+L.length+" "+plural(L.length,["строчка","строчки","строчек"])+" на "+fm(tot)+" ₽"}:</span>
      ${sh.map(x=>`<button type="button" class="dupr" data-duprec="${esc(x.id)}" title="Открыть эту запись"><span class="dupn">${esc(x.note)}<small>${esc(dupWho(x))}</small></span><span class="dupv">${fm(x.v)} ₽</span><i>›</i></button>`).join("")}${L.length>sh.length?`<span class="dups">и ещё ${L.length-sh.length}</span>`:""}</div></div>`;
    if(w._h!==h){ box.innerHTML=h; w._h=h; } }
  else w._h="";
  { const h=$("#pvi-hint"); if(h) h.classList.toggle("dupno", N.me.v>0 && L.some(x=>x.hard && x.k===N.me.k && norm(x.note)===norm(N.me.note))); }   /* «В прошлый раз …» повторило бы то же самое */
  w.classList.toggle("open", L.length>0); w.setAttribute("aria-hidden", L.length?"false":"true"); w.inert=!L.length;
  N.rows.forEach(r=>{ let e=r.el.querySelector(".dupx"); const x=r.L[0]; if(!x){ if(e) e.remove(); return; } if(!e){ e=document.createElement("div"); e.className="dupx"; r.el.appendChild(e); }
    e.classList.toggle("hard", x.hard); const t=(x.here?"Повтор в этом же окне: ":(dupDay(r.m.date)+" уже есть: ").replace(/^./,c=>c.toUpperCase()))+x.note+" — "+fm(x.v)+" ₽"+(r.L.length>1?" и ещё "+(r.L.length-1):""); if(e.textContent!==t) e.textContent=t; });
  document.querySelectorAll("#pvi-rows .pvxr").forEach(el=>{ if(!N.rows.some(r=>r.el===el)){ const e=el.querySelector(".dupx"); if(e) e.remove(); } });
  dupBtn(ask); }
/* перед сохранением: true — можно записывать */
function dupPass(){ const N=dupNow(); if(!N || !N.sig || PVI.dupAsk===N.sig) return true; PVI.dupAsk=N.sig; dupDraw();
  const e=(N.main.some(x=>x.hard) && $("#pvi-dup")) || (N.rows.find(r=>r.L.some(x=>x.hard))||{}).el; if(e){ const d=$("#fd-dcard"), f=d.querySelector(".pvea"), fit=f.getBoundingClientRect().bottom-e.getBoundingClientRect().top < d.clientHeight-130; (fit?f:e).scrollIntoView({block:fit?"nearest":"center", behavior:"smooth"}); const b=e.querySelector(".dupb,.dupx"); if(b){ b.classList.remove("dupsh"); void b.offsetWidth; b.classList.add("dupsh"); } }
  return false; }
/* открыть найденную запись; «‹ Назад» возвращает в эту форму со всем набранным */
function dupOpen(id){ const it=pfArr("pother").find(y=>y.id===id), d=$("#fd-dcard"); if(!it||!d) return;
  const S={id:PVI.id, k:PVI.k, cat:PVI.cat, date:$("#pvi-date").value, sum:$("#pvi-sum").value, note:$("#pvi-note").value, rows:[...document.querySelectorAll("#pvi-rows .pvxr")].map(r=>{ const x=PVI.rows.find(y=>y.id===r.dataset.r)||{}; return {cat:x.cat||"", dm:x.dm, date:r.querySelector(".pvxd").value, n:r.querySelector(".pvxn").value, s:r.querySelector(".pvxs").value}; })};
  d._re=()=>{ const o=S.id && pfArr("pother").find(y=>y.id===S.id); if(S.id && !o){ toast("info","Записи уже нет"); return; } pvItemOpen(o||null, S.k, S.date); if(PVI.k!==S.k) pvItemKind(S.k);
    PVI.cat=S.cat; pvItemCats(); $("#pvi-sum").value=pvGrp(S.sum); $("#pvi-note").value=S.note; const i=$("#pvi-date"); i.value=S.date; i.dispatchEvent(new Event("change",{bubbles:true}));
    if(S.rows.length){ PVI.rows=S.rows.map(r=>({id:"r"+uid().slice(0,6), cat:r.cat, date:r.date, dm:r.dm})); $("#pvi-rows").innerHTML=PVI.rows.map(pvRowHtml).join(""); document.querySelectorAll("#pvi-rows .pvxr").forEach((el,j)=>{ el.querySelector(".pvxn").value=S.rows[j].n; el.querySelector(".pvxs").value=pvGrp(S.rows[j].s); }); }
    pvItemNote(); pvRowsTot(); dupDraw(); };
  pvItemOpen(it); }
/* подключение к окну записи (вызывает pvItemOpen) */
function dupBind(d){ const go=()=>{ if(d.isConnected && $("#fd-dcard")===d) dupDraw(); };
  d.addEventListener("input", go); d.addEventListener("change", ()=>setTimeout(go,0));
  d.addEventListener("click", e=>{ const r=e.target.closest("[data-duprec]"); if(r){ dupOpen(r.dataset.duprec); return; } setTimeout(go,0); if(e.target.closest('[data-pvi="rdel"]')) setTimeout(go,230); });
  setTimeout(go,40);
  /* запись могли добавить с другого устройства — подтянем свежие */
  if(pfLoaded && online() && Date.now()-pfAt>60000){ pfAt=Date.now(); setTimeout(()=>{ Promise.resolve(loadProfit(true)).then(go).catch(()=>{}); }, 450); } }
window.__dup={sim:(a,b)=>dupSim({note:a},{note:b}), old:()=>{ pfAt=0; }};

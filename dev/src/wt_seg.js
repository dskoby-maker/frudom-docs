/* ---------- Ночной смотритель (08.12.2026, просьба Даниила) ----------
   1) Сайт сам сообщает о своих сбоях (раньше они проходили молча): не сохранилось в память устройства, правки не уходят
      в таблицу дольше 10 минут, ошибка на странице. Очередь — на устройстве (frudom-wtq), отправка раз в минуту действием
      watch op:dev (Code.gs ≥ 65), одно и то же — не чаще раза в час с устройства.
   2) «Данные» → карточка «Ночной смотритель» (только Даниил): отчёт последней ночи (текст от Claude + пункты), история,
      «Проверить сейчас», сбои устройств. Утром, если ночью нашлись проблемы, — уведомление «Открыть». */
const WT={q:null, pendAt:0, old:false, sending:false, d:null, busy:false, run:false, err:"", sel:0, toast:false};
const WTQ_K="frudom-wtq", WTS_K="frudom-wtsent", WT_SEEN="frudom-wtseen";
function wtQ(){ if(!WT.q){ try{ WT.q=JSON.parse(localStorage.getItem(WTQ_K)||"[]")||[]; }catch(e){ WT.q=[]; } } return WT.q; }
function wtQSave(){ try{ localStorage.setItem(WTQ_K, JSON.stringify(wtQ().slice(-40))); }catch(e){} }
function wtNote(k, t){
  try{ if(!API_URL || !curUser()) return; }catch(e){ return; }
  const now=Date.now(), key=k+"|"+t, q=wtQ(), ex=q.find(x=>x.k===k && x.t===t);
  if(ex){ ex.n=(ex.n||1)+1; wtQSave(); return; }
  let S={}; try{ S=JSON.parse(localStorage.getItem(WTS_K)||"{}")||{}; }catch(e){}
  if(S[key] && now-S[key]<3600000) return;
  S[key]=now; Object.keys(S).forEach(x=>{ if(now-S[x]>864e5) delete S[x]; }); try{ localStorage.setItem(WTS_K, JSON.stringify(S)); }catch(e){}
  q.push({k, t:String(t).slice(0,300), at:new Date().toISOString(), dev:deviceName(), n:1}); if(q.length>40) q.splice(0, q.length-40); wtQSave(); }
async function wtSend(){
  const q=wtQ(); if(WT.old || WT.sending || !q.length || !online() || !pass() || !curUser()) return;
  WT.sending=true; const part=q.slice(0,20);
  try{ await api({action:"watch", op:"dev", items:JSON.stringify(part)}); q.splice(0, part.length); wtQSave(); }
  catch(e){ if(/unknown action/.test(e.message||"")) WT.old=true; }
  finally{ WT.sending=false; } }
/* правки не уходят в таблицу (есть связь, а очередь не пустеет) */
function wtPendTick(){
  try{ if(!curUser() || !API_URL) return;
    if(!online() || !hasPending()){ WT.pendAt=0; return; }
    if(!WT.pendAt){ WT.pendAt=Date.now(); return; }
    const m=Math.round((Date.now()-WT.pendAt)/60000); if(m<10) return;
    const what=Object.keys(pend).filter(t=>pend[t] && pend[t].size).map(t=>({journal:"накладные", products:"товары", customers:"заказчики", prices:"цены", costs:"закупочные цены", doccosts:"закупка накладных", daytasks:"задачи на день", pother:"расходы"}[t]||t));
    wtNote("pend", (syncBlocked?"Конфликт правок не решён — ":"")+"правки не уходят в таблицу больше 10 минут"+(what.length?" ("+what.join(", ")+")":""));
  }catch(e){} }
setInterval(wtPendTick, 30000);
setInterval(wtSend, 60000);
addEventListener("online", ()=>setTimeout(wtSend, 3000));
/* ошибки на странице — только из кода сайта (не из Тильды и расширений браузера) */
addEventListener("error", e=>{ try{
  const f=e.filename||""; if(f && !/app\.js/.test(f) && f.indexOf(location.origin)!==0) return;
  const m=String(e.message||"").trim(); if(!m || /^Script error\.?$/.test(m) || /ResizeObserver loop/.test(m)) return;
  wtNote("js", "Ошибка на странице: "+m.slice(0,180)+(typeof curTab!=="undefined"?" (вкладка «"+(((document.querySelector('nav.tabs button[data-tab="'+curTab+'"]')||{}).textContent||curTab).trim())+"»)":""));
}catch(x){} });
/* ---------- карточка в «Данные» ---------- */
/* ошибка ИИ — понятно и коротко, без кода ответа (18.12.2026) */
const wtAiErr=e=>{ e=String(e||""); if(/temperature/i.test(e)) return "Claude отказался от запроса — нужно обновить Code.gs (версия 88)"; const m=e.match(/"message"\s*:\s*"([^"]+)"/); return m?("Claude: "+m[1].replace(/`/g,"")):e.length>160?e.slice(0,160)+"…":e; };
const WT_LV={ok:["✓ Всё в порядке","ok"], warn:["Есть замечания","warn"], err:["Нашёл проблемы","err"]};
const wtWhen=iso=>{ const d=new Date(iso); if(isNaN(d)) return ""; const t=d.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}), td=new Date().toDateString(), y=new Date(Date.now()-864e5).toDateString();
  return (d.toDateString()===td?"сегодня":d.toDateString()===y?"вчера":d.toLocaleDateString("ru-RU",{day:"numeric",month:"long"}))+" в "+t; };
function wtCard(){ let c=$("#wt-card"); if(c) return c; const sv=$("#sv-card"); if(!sv) return null;
  c=document.createElement("div"); c.className="card"; c.id="wt-card"; c.hidden=true;
  c.innerHTML=`<h2>Ночной смотритель <small>каждую ночь проверяет, что всё сохранено и работает</small></h2><div id="wt-box"><p class="muted">Загружаю…</p></div>`;
  sv.parentNode.insertBefore(c, sv); return c; }
async function wtLoad(quiet){ if(WT.busy) return; WT.busy=true; if(!quiet) wtDraw();
  try{ WT.d=await api({action:"watch", op:"get"}); WT.err=""; }
  catch(e){ WT.err=/unknown action/.test(e.message||"")?"old":(e.message||"ошибка"); }
  finally{ WT.busy=false; } wtDraw(); return WT.d; }
async function wtRun(){ if(WT.run) return; WT.run=true; wtDraw();
  try{ const j=await api({action:"watch", op:"run"}); WT.d=WT.d||{reports:[]}; WT.d.reports=[j.report].concat(WT.d.reports||[]); WT.sel=0; WT.err="";
    toast(j.report.lv==="ok"?"ok":"warn", j.report.lv==="ok"?"Проверено — всё в порядке":"Проверено — есть что посмотреть", ""); await wtLoad(true); }
  catch(e){ toast("err","Не удалось проверить", /unknown action/.test(e.message||"")?"Нужно обновить скрипт таблицы (Code.gs ≥ 65)":e.message||""); }
  finally{ WT.run=false; wtDraw(); } }
function wtItem(x){ const j=x.id && (D.journal||[]).find(e=>e.id===x.id);
  return `<div class="sv-r wtr ${x.lv==="err"?"err":x.lv==="warn"?"warn":"ok wti"}"><i class="sv-d" aria-hidden="true"></i><span class="sv-n"><b>${esc(x.t)}</b>${x.d?`<small>${esc(x.d)}</small>`:""}</span>${j?`<button type="button" class="btn ghost sm sv-go" data-wtdoc="${esc(x.id)}">Открыть ›</button>`:"<span></span>"}</div>`; }
function wtDraw(){ const box=$("#wt-box"); if(!box) return;
  if(WT.err==="old"){ box.innerHTML=`<p class="muted">Чтобы смотритель заработал, обновите скрипт таблицы (Code.gs) — <button type="button" class="btn ghost sm" id="srvOldHow">как обновить</button></p>`; return; }
  if(!WT.d){ box.innerHTML=WT.err?`<p class="muted">Не удалось загрузить: ${esc(WT.err)}</p><div class="row"><button type="button" class="btn" data-wt="load">Попробовать ещё раз</button></div>`:`<p class="muted">Загружаю…</p>`; return; }
  const R=WT.d.reports||[], r=R[WT.sel]||R[0], runBtn=`<button type="button" class="btn${R.length?"":" pri"}" data-wt="run"${WT.run?" disabled":""}>${WT.run?'<i class="spin"></i> Проверяю… до минуты':"Проверить сейчас"}</button>`;
  const trig = WT.d.trig===false ? `<p class="muted wtn">Расписание пока не включилось. В Apps Script выберите функцию <b>watchSetup</b> → «Выполнить» → «Разрешить» — смотритель будет проверять каждую ночь в ${WT.d.hour||5}:00.</p>` : "";
  if(!r){ box.innerHTML=`<p class="muted">Ещё не проверял. Первая проверка — сегодня ночью в ${WT.d.hour||5}:00, или нажмите «Проверить сейчас».</p>${trig}<div class="row">${runBtn}</div>`; return; }
  const L=WT_LV[r.lv]||WT_LV.ok, I=r.items||[], main=I.filter(x=>x.lv!=="info"), info=I.filter(x=>x.lv==="info"), st=r.st||{};
  const groups={}; main.forEach(x=>(groups[x.g]=groups[x.g]||[]).push(x));
  const head=`<div class="sv-sum ${L[1]}"><b>${r.lv==="ok"?L[0]:L[0]+": "+main.length}</b><span>${esc(wtWhen(r.at))} · ${esc(r.why||"")}${st.live!=null?" · накладных "+st.live+(st.fresh?", новых "+st.fresh:"")+(st.changed?", изменено "+st.changed:"")+(st.arch?", в архив "+st.arch:""):""}</span></div>`;
  const ai = r.ai && r.ai.text ? `<div class="wtai"><div class="wtai-h">Отчёт смотрителя</div><div class="wtai-t">${esc(r.ai.text.replace(/```[a-z]*\n?|```/g,"").trim())}</div></div>`
    : r.ai && r.ai.err ? `<p class="muted wtn">ИИ не написал отчёт: ${esc(wtAiErr(r.ai.err))} — ниже пункты проверки.</p>` : (WT.d.ai===false?`<p class="muted wtn">Ключ Claude не вставлен — отчёт без ИИ («Данные» → «ИИ»).</p>`:"");
  const list = Object.keys(groups).map(g=>`<div class="wtg">${esc(g)}</div><div class="sv-list">${groups[g].map(wtItem).join("")}</div>`).join("")
    + (info.length?`<details class="wtd"><summary>Для сведения · ${info.length}</summary><div class="sv-list">${info.map(wtItem).join("")}</div></details>`:"");
  const hist = R.length>1 ? `<div class="wth"><span class="muted">Прошлые проверки:</span>${R.slice(0,14).map((x,i)=>`<button type="button" class="wthc ${(WT_LV[x.lv]||WT_LV.ok)[1]}${i===WT.sel?" on":""}" data-wtsel="${i}" title="${esc(wtWhen(x.at))}">${new Date(x.at).toLocaleDateString("ru-RU",{day:"numeric",month:"short"})}</button>`).join("")}</div>` : "";
  const dev=(WT.d.dev||[]).slice().reverse(), devH = dev.length ? `<details class="wtd"><summary>Сбои на устройствах · последние ${dev.length}</summary><div class="sv-list">${dev.slice(0,50).map(x=>`<div class="sv-r wtr warn"><i class="sv-d"></i><span class="sv-n"><b>${esc(x.u)}: ${esc(x.t)}${x.n>1?" ("+x.n+" раз)":""}</b><small>${esc(wtWhen(x.at))}${x.dev?" · "+esc(x.dev):""}</small></span><span></span></div>`).join("")}</div></details>` : "";
  box.innerHTML = head + ai + (main.length?list:`<p class="muted wtn">Накладные целы, ничего не пропало, копия есть, сервисы отвечают.</p>${info.length?list:""}`) + hist + devH + trig + `<div class="row">${runBtn}</div>`; }
document.addEventListener("click", e=>{ const t=e.target.closest && e.target.closest("[data-wt],[data-wtsel],[data-wtdoc]"); if(!t || !t.closest("#wt-card")) return;
  if(t.dataset.wt==="run") return wtRun();
  if(t.dataset.wt==="load") return wtLoad();
  if(t.dataset.wtsel!=null){ WT.sel=+t.dataset.wtsel; return wtDraw(); }
  if(t.dataset.wtdoc){ const j=(D.journal||[]).find(x=>x.id===t.dataset.wtdoc); if(j) docCard(j); } });
function wtRender(){ const c=wtCard(); if(!c) return; const ok=online() && me().admin && !!API_URL; c.hidden=!ok; if(!ok) return;
  wtDraw(); if(!WT.busy && (!WT.d || Date.now()-(WT.d._at||0)>120000)) wtLoad(!!WT.d).then(d=>{ if(d) d._at=Date.now(); }); }
{ const r0=renderData; renderData=function(){ const r=r0.apply(this, arguments); try{ wtRender(); }catch(e){} return r; }; }
/* утром: ночью нашлись проблемы — одно уведомление со ссылкой на отчёт */
async function wtMorning(){ if(WT.toast || MAILAPP) return; WT.toast=true;
  try{ if(!me().admin || !online()) return; const d=await wtLoad(true); const r=d && (d.reports||[])[0]; if(!r || r.lv==="ok") return;
    let seen=""; try{ seen=localStorage.getItem(WT_SEEN)||""; }catch(e){} if(seen>=r.at) return;
    try{ localStorage.setItem(WT_SEEN, r.at); }catch(e){}
    const m=(r.items||[]).filter(x=>x.lv!=="info");
    toast(r.lv==="err"?"err":"warn", "Ночной смотритель: "+(r.lv==="err"?"нашёл проблемы":"есть замечания")+" · "+m.length, m.slice(0,2).map(x=>x.t).join("; "),
      {action:{label:"Открыть", fn:()=>{ WT.sel=0; showTab("data"); setTimeout(()=>{ const c=$("#wt-card"); if(c) c.scrollIntoView({behavior:"smooth", block:"start"}); }, 250); }}});
  }catch(e){} }
{ const t=setInterval(()=>{ if(typeof lastPullAt!=="undefined" && lastPullAt){ clearInterval(t); setTimeout(()=>{ wtSend(); try{ if(me().admin) wtMorning(); }catch(e){} }, 4000); } }, 1000); }
window.__wt={note:wtNote, q:()=>wtQ(), send:wtSend, tick:wtPendTick, st:WT, load:wtLoad};

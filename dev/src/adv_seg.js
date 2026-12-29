/* ===== «Предоплата» (29.12.2026, просьба Даниила — «Компот Пенза» внёс 10% за 3 000 кг, товар заберёт в январе) =====
   Накладная на сумму предоплаты помечается руками: snap.meta.adv = {tot — сумма всего заказа, w — когда заберут, n — комментарий, by, at, done?:{by, at}}.
   Сохраняется обычной записью журнала (Code.gs не меняется). Суммы, прибыль и печатные формы не меняются. Гриша и Склад не видят (docLimited). */
const IC_ADV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 12V3.5A8.5 8.5 0 0 1 20.5 12z" fill="currentColor"/></svg>';
const advCan = () => !!curUser() && !docLimited();
/* у госзаказчиков предоплаты не бывает (29.12.2026, Даниил) — ни кнопки, ни значка, ни плашки */
const advFor = cid => advCan() && !isGovCus(cid);
const advOf = j => { const a=((j&&j.snap&&j.snap.meta)||{}).adv; return a && +a.tot>0 ? a : null; };
/* всего / внесено / осталось; количество — если все товары в одной единице: заказ больше накладной во столько же раз, во сколько сумма */
function advInfo(j, tot){ const got=docTotal(j), t=r2(+tot||0), k=calc(j.snap.dr, j.snap), us=[...new Set(k.lines.map(l=>l.unit||""))], q0=k.lines.reduce((s,l)=>s+(+l.qty||0),0);
  const one=us.length===1 && q0>0 && got>0, q=one?r3(q0*t/got):0; return {got, tot:t, left:r2(t-got), pct:t>0?Math.round(got/t*1000)/10:0, u:us[0]||"", q, qleft:one?r3(q-q0):0}; }
const advQ = (q,u) => q>0 ? " ("+nq3(q)+(u?" "+u:"")+")" : "";
const advPct = p => String(p).replace(".",",")+"%";
/* маленький значок под суммой в журнале */
function advIcon(j){ if(!advFor(j.customerId)) return ""; const a=advOf(j); if(!a) return ""; const i=advInfo(j,a.tot);
  const t=a.done ? "Предоплата — товар забрали "+dtShort(a.done.at) : "Предоплата "+advPct(i.pct)+" · весь заказ "+fm(i.tot)+" ₽"+advQ(i.q,i.u)+"\nОсталось получить "+fm(i.left)+" ₽"+(a.w?"\nЗаберут: "+a.w:"")+(a.n?"\n"+a.n:"");
  return `<button type="button" class="jadv${a.done?" ok":""}" data-advform="${j.id}" title="${esc(t)}" aria-label="${esc(t)}">${IC_ADV}</button>`; }
/* блок в окне накладной */
function advHtml(j, arch){ if(!advFor(j.customerId)) return ""; const a=advOf(j);
  if(!a) return arch || !(docTotal(j)>0) ? "" : `<div id="dc-adv" class="dc-advn" data-doc="${j.id}"><button type="button" class="dc-oweadd" data-advform="${j.id}">${IC_ADV}<span>Это предоплата</span></button></div>`;
  const i=advInfo(j,a.tot);
  return `<div id="dc-adv" class="dc-owe" data-doc="${j.id}"><div class="oweh">${IC_ADV}<span>Предоплата ${advPct(i.pct)}</span></div><div class="ower${a.done?" ok":""}">
    <span class="owet"><b>${a.done?"Товар забрали":"Осталось получить "+fm(i.left)+" ₽"}</b><small>Внесли ${fm(i.got)} из ${fm(i.tot)} ₽${i.q?" · весь заказ "+nq3(i.q)+" "+esc(i.u):""}${a.done?" · закрыл(а) "+esc(a.done.by||"")+" "+esc(dtShort(a.done.at)):a.w?" · заберут: "+esc(a.w):""}${a.n?" · "+esc(a.n):""}</small></span>
    ${arch?"":a.done?`<button type="button" class="btn ghost sm" data-advback="${j.id}">Ещё не забрали</button>`:`<button type="button" class="btn sm owed" data-advdone="${j.id}">${IC_OWEOK}<span>Товар забрали</span></button>`}</div>
    ${arch?"":`<button type="button" class="owe-more" data-advform="${j.id}">Изменить</button>`}</div>`; }
/* плашка в «Новом документе»: у заказчика есть открытая предоплата */
function advDocBox(cid, skip){ if(!cid || !advFor(cid)) return ""; const L=D.journal.filter(j=>j.snap && !isArch(j) && j.customerId===cid && j.id!==skip && advOf(j) && !advOf(j).done); if(!L.length) return "";
  return `<div class="oweb advb"><div class="oweh">${IC_ADV}<span>Есть предоплата · ${esc(cusNm(cid)||"")}</span></div>${L.map(j=>{ const a=advOf(j), i=advInfo(j,a.tot);
    return `<div class="ower"><span class="owet"><b>Осталось ${fm(i.left)} ₽${esc(advQ(i.qleft,i.u))}</b><small>Внесли ${fm(i.got)} из ${fm(i.tot)} ₽ · <button type="button" class="owel" data-owedoc="${j.id}">№ ${esc(j.number)} от ${fd(j.date)}</button>${a.w?" · заберут: "+esc(a.w):""}<br>Предоплата уже посчитана в № ${esc(j.number)} — на остаток делайте накладную без неё, иначе в прибыли она посчитается дважды</small></span>
      <button type="button" class="btn owed" data-advdone="${j.id}">${IC_OWEOK}<span>Товар забрали</span></button></div>`; }).join("")}</div>`; }
function advRefresh(j){ oweRefresh(j); const b=document.querySelector("#fd-dcard #dc-adv"); if(b && b.dataset.doc===j.id) b.outerHTML=advHtml(j, isArch(j)); }
function advSet(id, val, what){ const j=D.journal.find(x=>x.id===id); if(!j||!j.snap) return null; const m=j.snap.meta=j.snap.meta||{}, prev=m.adv?Object.assign({},m.adv):null;
  const put=(jj,v,w)=>{ const mm=jj.snap.meta=jj.snap.meta||{}; if(v) mm.adv=v; else delete mm.adv; histPush(mm,[w]); dirty("journal", jj.id); saveLocal(); if(online()) flush().catch(handleErr);
    logEv("Журнал", w.charAt(0).toUpperCase()+w.slice(1)+" — "+jWho(jj).main+" (№ "+jj.number+" от "+fd(jj.date)+")", jj.id); advRefresh(jj); };
  put(j, val, what); return ()=>{ const x=D.journal.find(y=>y.id===id); if(x){ put(x, prev, "отменено: "+what); toast("ok","Отменено",""); } }; }
function advDone(id, on){ const j=D.journal.find(x=>x.id===id), a=advOf(j); if(!a) return; const v=Object.assign({},a); if(on) v.done={by:curUser()||"", at:new Date().toISOString()}; else delete v.done;
  const un=advSet(id, v, on?"предоплата закрыта: товар забрали":"предоплата снова открыта"); if(un) toast("ok", on?"Товар забрали":"Предоплата снова открыта", "№ "+j.number+" · "+jWho(j).main, {action:{label:"Отменить", fn:un}}); }
const ADVF={id:""};
function advForm(j){ if(!j||!j.snap||isArch(j)||!advFor(j.customerId)) return; const a=advOf(j), got=docTotal(j); ADVF.id=j.id; CARD_RE=null;
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Предоплата · № ${esc(j.number)} · ${fd(j.date)}</div><h3>${esc(jWho(j).main)}</h3></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <p class="owe-sub">Внесли сейчас: <b>${fm(got)} ₽</b> — это сумма накладной. Какая это часть заказа?</p>
    <div class="owe-ch">${[10,20,30,50].map(p=>`<button type="button" class="owc" data-advp="${p}" aria-pressed="false"><span>${p}%</span></button>`).join("")}</div>
    <label class="f owe-n"><span>Весь заказ, ₽</span><input id="adv-tot" inputmode="decimal" maxlength="16" value="${a?esc(fm(a.tot)):""}" placeholder="Например: 330 000" autocomplete="off"></label>
    <p class="advc" id="adv-c" aria-live="polite"></p>
    <label class="f owe-n"><span>Когда заберут</span><input id="adv-w" maxlength="60" value="${a?esc(a.w||""):""}" placeholder="Например: январь" autocomplete="off"></label>
    <label class="f owe-n"><span>Комментарий</span><input id="adv-n" maxlength="300" value="${a?esc(a.n||""):""}" placeholder="Необязательно" autocomplete="off"></label>
    <div class="owe-f"><span id="adv-msg" role="alert"></span>${a?`<button type="button" class="btn ghost" id="adv-del">Убрать пометку</button>`:""}<button type="button" class="btn pri" id="adv-go">Сохранить</button></div>`, false, ()=>{});
  const d=$("#fd-dcard"); if(d) d.classList.add("jnwin","owewin","advwin"); advCalc(); }
const advTot = () => r2(+num(($("#adv-tot")||{}).value||"")||0);
function advCalc(){ const j=D.journal.find(x=>x.id===ADVF.id), c=$("#adv-c"); if(!j||!c) return; const t=advTot(), i=advInfo(j,t), g=i.got;
  document.querySelectorAll("#fd-dcard [data-advp]").forEach(b=>b.setAttribute("aria-pressed", String(t>0 && Math.abs(t-r2(g*100/+b.dataset.advp))<0.02)));
  c.textContent = t>g ? "Предоплата "+advPct(i.pct)+" · осталось получить "+fm(i.left)+" ₽"+(i.q?" · весь заказ "+nq3(i.q)+" "+i.u:"") : t>0 ? "Весь заказ должен быть больше внесённых "+fm(g)+" ₽" : ""; }
function advClose(){ if(!navBack()){ const c=document.querySelector('#fd-dcard [data-dc="close"]'); if(c) c.click(); } }
function advSave(){ const j=D.journal.find(x=>x.id===ADVF.id); if(!j) return; const t=advTot(), m=$("#adv-msg"); if(!(t>docTotal(j))){ m.textContent=t>0?"Заказ должен быть больше внесённой суммы":"Впишите сумму всего заказа"; $("#adv-tot").focus(); return; }
  const a=advOf(j), v={tot:String(t), by:curUser()||"", at:new Date().toISOString()}, w=$("#adv-w").value.trim(), n=$("#adv-n").value.trim(); if(w) v.w=w; if(n) v.n=n; if(a&&a.done) v.done=a.done;
  const i=advInfo(j,t), un=advSet(j.id, v, "предоплата "+advPct(i.pct)+", весь заказ "+fm(t)+" ₽"); if(!un) return; advClose(); toast("ok","Отмечено: предоплата "+advPct(i.pct), "Осталось получить "+fm(i.left)+" ₽", {action:{label:"Отменить", fn:un}}); }
document.addEventListener("click", e=>{ const t=e.target; if(!t.closest || !t.closest("#fd-app")) return; const stop=()=>{ e.preventDefault(); e.stopPropagation(); };
  const f=t.closest("[data-advform]"); if(f){ stop(); const j=D.journal.find(x=>x.id===f.dataset.advform); if(!j) return; if(isArch(j)){ docCard(j,true); return; } const d=f.closest("dialog"); if(d) navStash(d); advForm(j); return; }
  const dn=t.closest("[data-advdone],[data-advback]"); if(dn){ stop(); advDone(dn.dataset.advdone||dn.dataset.advback, dn.dataset.advdone!=null); return; }
  const p=t.closest("#fd-dcard [data-advp]"); if(p){ stop(); const j=D.journal.find(x=>x.id===ADVF.id); if(j){ $("#adv-tot").value=fm(r2(docTotal(j)*100/+p.dataset.advp)); $("#adv-msg").textContent=""; advCalc(); } return; }
  if(t.closest("#adv-go")){ stop(); advSave(); return; }
  if(t.closest("#adv-del")){ stop(); const j=D.journal.find(x=>x.id===ADVF.id), un=advSet(ADVF.id, null, "пометка «предоплата» убрана"); if(un){ advClose(); toast("ok","Пометка убрана","№ "+j.number,{action:{label:"Отменить",fn:un}}); } return; } }, true);
document.addEventListener("input", e=>{ if(e.target.id==="adv-tot"){ $("#adv-msg").textContent=""; advCalc(); } });
document.addEventListener("keydown", e=>{ if(e.key==="Enter" && /^adv-(tot|w|n)$/.test(e.target.id||"")){ e.preventDefault(); advSave(); } });

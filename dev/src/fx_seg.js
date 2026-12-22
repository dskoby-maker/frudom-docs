/* ===== «Постоянные расходы» (17.12.2026, просьба Даниила — вместо «Доски денег») =====
   «Прибыль» → «Долги» → «Постоянные расходы» (PV().dv="fix"). Ничего не хранит отдельно: берёт записи «Расходы и доходы»
   (pother: Расход и Личное; без доходов, без записей, созданных кредитами op.po, и без Озона oz-…).
   Статья = вид + категория + основы слов «на что» (fxKey: без чисел, месяцев и служебных слов, слова по алфавиту —
   «ЗП Гриша за ноябрь» = «Гриша зп»). Постоянная — была в половине месяцев окна (не меньше 2) и платилась в последние
   2 месяца или в этом. Сумма в месяц — середина по месяцам, когда платили (своя сумма важнее).
   ИИ (действие aiChat, Code.gs ≥ 38) склеивает разные написания в одну статью и говорит, обязательная ли она.
   Свои решения — в личных настройках prefs.fx {map:{ключ записи: ключ статьи}, it:{статья: {n, on 1|0, sum, ai:{m, why}}},
   man:[своя статья {id, n, sum, day, k}], per (3|6|12), aiAt}. Кредиты — из раздела «Кредиты» (платёж в месяц). */
const FX_STOP = new Set(["за","на","по","от","до","для","при","без","про","это","как","его","еще","ещё","оплат","плат","перев","счет","счёт","руб","рубл","мес","месяц","шт","кг","итог","всего","сумм"]);
const FX_MONW = /^(январ|феврал|март|апрел|мая|май|июн|июл|август|сентябр|октябр|ноябр|декабр|янв|фев|мар|апр|авг|сен|окт|ноя|дек)/;
const FX_SYN = {"зарпл":"зп","зарп":"зп","з/п":"зп","аренд":"аренд","бенз":"бензи","топли":"бензи"};
const FX_MONP = ["январе","феврале","марте","апреле","мае","июне","июле","августе","сентябре","октябре","ноябре","декабре"];
const FXU = {f:"all", open:"", anim:true, add:false, more:false, off:false, ai:{busy:false, err:""}};
const fxP = () => { const p=getPrefs(), o=p.fx && typeof p.fx==="object" ? p.fx : {}; o.map=o.map||{}; o.it=o.it||{}; o.man=Array.isArray(o.man)?o.man:[]; return o; };
function fxSave(P, msg){ const p=getPrefs(); p.fx=P; setPrefs(p, true); if(msg) logEv("Прибыль", "Постоянные расходы: "+msg); }
function fxWords(note){
  const w=norm(note).replace(/[^a-zа-я/ ]/g," ").split(/\s+/).filter(Boolean).map(s=>{ for(const k in FX_SYN) if(s.startsWith(k)) return FX_SYN[k]; return s.length>5?s.slice(0,5):s; })
    .filter(s=>s.length>=2 && !FX_STOP.has(s) && !FX_MONW.test(s));
  return [...new Set(w)].sort().slice(0,4); }
const fxKind = x => pvKind(x)==="per" ? "per" : "exp";
const fxKey = x => fxKind(x)+"|"+(fxKind(x)==="per"?"":(x.cat||""))+"|"+fxWords(/^bg-/.test(String(x.id))?"Банковские гарантии":x.note).join(" ");
const fxMon = iso => iso.slice(0,7);
const fxMonAdd = (m, n) => { const [y,mo]=m.split("-").map(Number), d=new Date(y, mo-1+n, 1); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); };
const fxMed = a => { if(!a.length) return 0; const s=a.slice().sort((x,y)=>x-y), h=s.length>>1; return s.length%2?s[h]:(s[h-1]+s[h])/2; };
/* записи, которые считаются: расходы и личное, без кредитов и Озона */
function fxRecs(from){
  const crPo=new Set(); try{ (typeof crRows==="function"?crRows():[]).forEach(r=>{ try{ crObj(r).ops.forEach(o=>{ if(o.po) crPo.add(o.po); }); }catch(e){} }); }catch(e){}
  return pfArr("pother").filter(x=>x.date && x.date>=from && pvKind(x)!=="inc" && !crPo.has(x.id) && !String(x.id).startsWith("oz-") && (+x.sum||0)>0); }
function fxCalc(){
  const P=fxP(), N=[3,6,12].includes(+P.per)?+P.per:6, cur=fxMon(todayISO()), M=[]; for(let i=N;i>=1;i--) M.push(fxMonAdd(cur,-i));
  const R=fxRecs(M[0]+"-01"), first=R.reduce((a,x)=>!a||x.date<a?x.date:a,""), avail=first?M.filter(m=>m>=fxMon(first)).length:0;
  const G=new Map();
  R.forEach(x=>{ const tk=fxKey(x), g=P.map[tk]||tk; if(!G.has(g)) G.set(g,{key:g, k:fxKind(x), recs:[], tks:new Set(), mon:{}, notes:{}, cats:{}});
    const o=G.get(g), m=fxMon(x.date), s=+x.sum||0; o.recs.push(x); o.tks.add(tk); o.mon[m]=(o.mon[m]||0)+s;
    const n=String(x.note||"").trim(); if(n) o.notes[n]=(o.notes[n]||0)+1; if(x.cat) o.cats[x.cat]=(o.cats[x.cat]||0)+1; });
  const td=todayISO(), dnow=+td.slice(8,10), need=Math.max(2, Math.ceil(avail*0.5)), L=[];
  G.forEach(o=>{ const it=P.it[o.key]||{}, vals=M.map(m=>o.mon[m]||0).filter(v=>v>0), p=vals.length, last2=M.slice(-2).some(m=>o.mon[m]>0)||(o.mon[cur]||0)>0;
    const med=fxMed(vals), dev=med?Math.max(...vals.map(v=>Math.abs(v-med)/med)):0, fixed=p>=2 && dev<=0.2;
    const days=o.recs.filter(x=>x.date<cur+"-01").map(x=>+x.date.slice(8,10)), day=days.length?Math.round(fxMed(days)):0;
    const cat=Object.keys(o.cats).sort((a,b)=>o.cats[b]-o.cats[a])[0]||"", nt=Object.keys(o.notes).sort((a,b)=>o.notes[b]-o.notes[a])[0]||"";
    const name=it.n || (nt ? nt.charAt(0).toUpperCase()+nt.slice(1) : (o.k==="per"?"Личное без описания":pvCat(cat).n));
    const regular=p>=need && last2, ai=it.ai||null;
    let st = it.on===0 ? "off" : it.on===1 ? "on" : (ai && ai.m===false) ? "off" : regular ? "auto" : (ai && ai.m===true && p>=2) ? "auto" : (p>=2 || (o.mon[cur]>0 && p>=1)) ? "cand" : "once";
    const own=it.sum!==undefined && it.sum!=="" && !isNaN(+it.sum), est=r2(own?+it.sum:med), paid=r2(o.mon[cur]||0);
    L.push(Object.assign(o,{it, name, cat, p, med:r2(med), min:vals.length?Math.min(...vals):0, max:vals.length?Math.max(...vals):0, fixed, day, regular, st, own, est, paid, ai, last2}));
  });
  /* свои статьи — всегда считаются */
  P.man.forEach(m=>{ const it=P.it["m:"+m.id]||{}; L.push({key:"m:"+m.id, man:m, k:m.k==="per"?"per":"exp", recs:[], tks:new Set(), mon:{}, notes:{}, it, name:m.n||"Своя статья", cat:m.cat||"", p:0, med:+m.sum||0, min:0, max:0, fixed:true, day:+m.day||0, regular:true, st:it.on===0?"off":"on", own:true, est:r2(+m.sum||0), paid:0, ai:null, last2:true}); });
  L.forEach(o=>{ o.inc = o.st==="auto"||o.st==="on";
    if(o.man){ o.cs="man"; o.ct="своя статья"; return; }
    if(o.est<=0.004){ o.cs="ok"; o.ct=""; return; }
    if(o.paid>=o.est*0.85){ o.cs="ok"; o.ct="заплачено "+fm(o.paid)+" ₽"; }
    else if(o.paid>0){ o.cs="part"; o.ct="заплачено "+fm(o.paid)+" из "+fm(o.est)+" ₽"; }
    else if(o.day && dnow>o.day+3){ o.cs="late"; o.ct="ещё не платили · обычно ~"+o.day+"-го"; }
    else { o.cs="wait"; o.ct=o.day?"ожидается ~"+o.day+"-го":"в этом месяце ещё не было"; } });
  return {P, N, M, cur, avail, L, first}; }
/* кредиты — платёж в месяц из раздела «Кредиты» (только рубли) */
function fxCredits(){ const out=[]; if(typeof crOpen!=="function") return out; const td=todayISO(), end=fxMonAdd(fxMon(td),1)+"-01";
  crOpen().forEach(r=>{ let k, o; try{ k=crCalc(r); o=crObj(r); }catch(e){ return; } if(typeof crRub==="function" && !crRub(o)) return;
    const m=k.kind==="loan" ? (k.done?0:(k.pmt||k.nsum||0)) : (k.minFull||0); if(!(m>0.004)) return;
    let cs="wait", ct=""; if(k.late){ cs="late"; ct="просрочен"; } else if(k.next && k.next>=end){ cs="ok"; ct="следующий платёж "+fd(k.next); } else if(k.next){ ct="платёж "+fd(k.next); }
    out.push({key:"cr:"+r.id, r, k:o.own==="me"?"per":"exp", name:(k.kind==="loan"?"Кредит «":"Карта «")+r.title+"»", est:r2(m), cs, ct}); });
  return out; }
/* маржа с накладных за последние 3 месяца (с закупкой) и выручка по месяцам */
function fxMargin(M){ const a=M[Math.max(0,M.length-3)]+"-01", rv={}; let r=0, p=0;
  D.journal.forEach(j=>{ if(!j.snap || isArch(j) || j.date<M[0]+"-01") return; let x; try{ x=docProfit(j); }catch(e){ return; } const m=fxMon(j.date); rv[m]=(rv[m]||0)+(+x.rev||0);
    if(j.date>=a && !x.miss && x.rev>0){ r+=x.rev; p+=(x.profit-(x.exp||0)); } });
  return {m: r>0?p/r:0, rv}; }
function fxTot(C, CR, k){ const L=C.L.filter(o=>o.inc && (!k||o.k===k)), Q=CR.filter(o=>!k||o.k===k);
  const est=r2(L.reduce((s,o)=>s+o.est,0)+Q.reduce((s,o)=>s+o.est,0)), paid=r2(L.reduce((s,o)=>s+Math.min(o.paid,o.est||o.paid),0)+Q.filter(o=>o.cs==="ok").reduce((s,o)=>s+o.est,0));
  return {est, paid, left:r2(Math.max(0,est-paid)), n:L.length+Q.length}; }
/* ---- отрисовка ---- */
function fxRow(o, i){ const c=o.man?pvCat(o.cat):(o.k==="per"?PV_PERC:pvCat(o.cat)), op=FXU.open===o.key;
  const sub=[o.k==="per"?"личное":o.man?"бизнес":c.n, o.man?"добавлена вручную":(o.p?o.p+" из "+FXU.N+" мес.":"новая"), o.man?"":o.fixed?"сумма стабильная":(o.p>=2?"от "+pvdK(o.min)+" до "+pvdK(o.max):""), o.ai&&o.ai.m===true&&!o.regular?"ИИ: обязательная":""].filter(Boolean).join(" · ");
  return `<article class="fxr ${o.cs||""}${op?" open":""}" data-fxk="${esc(o.key)}" style="--d:${Math.min(i,12)*30}ms">
    <button type="button" class="fxh" data-fxo="${esc(o.key)}" aria-expanded="${op}">${pvBubble(c)}<span class="fxn"><b>${esc(o.name)}</b><small>${esc(sub)}</small></span>
      <span class="fxv"><b>${fm(o.est)} ₽</b><small>в месяц${o.own&&!o.man?" · своя":""}</small></span>${o.ct?`<span class="fxs ${o.cs}">${esc(o.ct)}</span>`:"<span></span>"}</button>
    ${op?fxBody(o):""}</article>`; }
function fxBars(o){ const M=FXU.M.concat([FXU.cur]), mx=Math.max(1,...M.map(m=>o.mon[m]||0), o.est||0);
  return `<div class="fxbars">${M.map(m=>{ const v=o.mon[m]||0, cu=m===FXU.cur; return `<div class="fxbar${cu?" cur":""}" title="${esc(pvMon(m))}: ${fm(v)} ₽"><i style="height:${Math.max(v?6:2, Math.round(v/mx*64))}px"></i><small>${PV_MON[+m.slice(5,7)-1].slice(0,3).toLowerCase()}</small></div>`; }).join("")}${o.est?`<span class="fxln" style="bottom:${18+Math.round(o.est/mx*64)}px" title="в месяц ${fm(o.est)} ₽"></span>`:""}</div>`; }
function fxBody(o){ const others=FXU.L.filter(x=>x.key!==o.key && !x.man && x.k===o.k && x.st!=="once").sort((a,b)=>a.name.localeCompare(b.name,"ru"));
  const recs=o.recs.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);
  return `<div class="fxb">${o.man?"":fxBars(o)}
    ${o.ai&&o.ai.why?`<p class="fxai">ИИ: ${esc(o.ai.why)}</p>`:""}
    <div class="fxed"><label class="f"><span>Название</span><input data-fxname="${esc(o.key)}" value="${esc(o.name)}" maxlength="80"></label>
      <label class="f"><span>Сумма в месяц, ₽</span><input data-fxsum="${esc(o.key)}" data-money inputmode="decimal" placeholder="${o.man?"":"сам: "+esc(fm(o.med))}" value="${o.own?esc(String(o.est)):""}"></label>
      ${o.man?`<label class="f"><span>Число месяца</span><input data-fxday="${esc(o.key)}" inputmode="numeric" maxlength="2" value="${o.day||""}" placeholder="—"></label>`:""}</div>
    <div class="fxa">${o.inc?`<button type="button" class="btn sm" data-fxon="${esc(o.key)}|0">Не считать обязательной</button>`:`<button type="button" class="btn sm pri" data-fxon="${esc(o.key)}|1">Считать обязательной</button>`}
      ${o.it.on!==undefined&&!o.man?`<button type="button" class="btn ghost sm" data-fxon="${esc(o.key)}|">Пусть решает сайт</button>`:""}
      ${!o.man&&others.length?`<label class="fxmg"><span>Объединить с</span><select data-fxmg="${esc(o.key)}"><option value="">— статья —</option>${others.map(x=>`<option value="${esc(x.key)}">${esc(x.name)} · ${fm(x.est)} ₽</option>`).join("")}</select></label>`:""}
      ${o.man?`<button type="button" class="btn ghost sm danger" data-fxdel="${esc(o.man.id)}">Удалить статью</button>`:""}</div>
    ${recs.length?`<div class="fxrec"><small>Последние записи</small>${recs.map(x=>`<button type="button" data-fxrec="${esc(x.id)}"><span>${fd(x.date)}</span><span>${esc(x.note||"без описания")}</span><b>${fm(+x.sum||0)} ₽</b></button>`).join("")}</div>`:""}</div>`; }
function fxDraw(){
  const box=$("#pv-debt"); if(!box) return; if(!pfLoaded){ box.innerHTML=`<div class="dbhead mbhead"><div><h2>Постоянные расходы</h2><small>Загружаю расходы…</small></div><div class="mbhr">${mbSwitch("fix")}</div></div>`; if(typeof loadProfit==="function") loadProfit().then(()=>{ if(PV().dv==="fix") fxDraw(); }); return; }
  const C=fxCalc(), CR=fxCredits(), F=FXU.f, inF=o=>F==="all"||o.k===(F==="per"?"per":"exp");
  Object.assign(FXU, {N:C.N, M:C.M, cur:C.cur, L:C.L});
  const IN=C.L.filter(o=>o.inc&&inF(o)).sort((a,b)=>b.est-a.est), CAND=C.L.filter(o=>o.st==="cand"&&inF(o)).sort((a,b)=>b.p-a.p||b.med-a.med), OFF=C.L.filter(o=>o.st==="off"&&inF(o)&&o.p>=1).sort((a,b)=>b.med-a.med), CRF=CR.filter(inF);
  const T=fxTot(C,CR), TB=fxTot(C,CR,"exp"), TP=fxTot(C,CR,"per"), mg=fxMargin(C.M), lastM=C.M[C.M.length-1], rvL=mg.rv[lastM]||0, need=mg.m>0.01?r2(TB.est/mg.m):0;
  const gross=r2(rvL*mg.m), cov=TB.est>0?Math.round(gross/TB.est*100):0;
  const mon=pvMon(C.cur).split(" ")[0].toLowerCase(), aiAt=C.P.aiAt;
  const seg=`<div class="fdseg fxf" style="--x:${["all","exp","per"].indexOf(F)*100}%"><i></i>${[["all","Все"],["exp","Бизнес"],["per","Личные"]].map(([v,t])=>`<button type="button" data-fxf="${v}" class="${F===v?"on":""}" aria-pressed="${F===v}">${t}</button>`).join("")}</div>`;
  const per=`<label class="fxper"><span>Смотреть за</span><select id="fx-per">${[3,6,12].map(n=>`<option value="${n}"${n===C.N?" selected":""}>${n} мес.</option>`).join("")}</select></label>`;
  box.innerHTML=`<div class="fx${FXU.anim?" anim":""}">
    <div class="dbhead mbhead"><div><h2>Постоянные расходы</h2><small>Сайт сам находит в «Расходах и доходах» то, что вы платите каждый месяц: зарплаты, аренду, бензин, связь. Разовые траты сюда не попадают.</small></div><div class="mbhr">${mbSwitch("fix")}</div></div>
    ${C.first?`<div class="pvkpi fxkpi">
      <div class="due"><small>Обязательные в месяц</small><b>${fm(T.est)} ₽</b><span>бизнес ${pvdK(TB.est)} · личные ${pvdK(TP.est)} · ${T.n} ${plural(T.n,["статья","статьи","статей"])}</span></div>
      <div class="${T.left>0.004?"":"pos"}"><small>В ${FX_MONP[+C.cur.slice(5,7)-1]} заплачено</small><b>${fm(T.paid)} ₽</b><span>${T.left>0.004?"осталось ≈ "+fm(T.left)+" ₽":"всё оплачено"}</span></div>
      <div class="${need?(rvL<need?"neg":"pos"):""}"><small>Нужно продать в месяц</small><b>${need?fm(need)+" ₽":"—"}</b><span>${need?"чтобы покрыть расходы бизнеса · маржа "+Math.round(mg.m*100)+"%":"мало накладных с закупкой"}</span></div>
      <div class="${need&&TB.est&&cov<100?"neg":need?"pos":""}"><small>${pvMon(lastM)}</small><b>${need&&TB.est?cov+"%":"—"}</b><span>${need&&TB.est?"прибыль с накладных "+pvdK(gross)+" ₽ покрыла постоянные бизнеса":"нет накладных с закупкой — не с чем сравнить"}</span></div></div>`:""}
    <div class="fxtools">${seg}${per}<span style="flex:1"></span>
      <button type="button" class="btn sm" data-fxai ${FXU.ai.busy?"disabled":""}>${FXU.ai.busy?`<span class="fxspin"></span>ИИ разбирает…`:"Разобрать с ИИ"}</button>
      <button type="button" class="btn sm" data-fxadd>+ Своя статья</button></div>
    ${FXU.ai.err?`<p class="note fxerr">${esc(FXU.ai.err)}</p>`:""}
    <p class="fxhint">${aiAt?`ИИ разбирал расходы ${fd(new Date(aiAt).toISOString().slice(0,10))}: склеил разные написания одной траты и отметил, какие обязательные. Можно запустить ещё раз после новых записей.`:`Совет: нажмите «Разобрать с ИИ» — он склеит разные написания одной траты («ЗП Гриша», «зарплата Грише») и отделит обязательные от разовых.`}</p>
    ${FXU.add?fxAddHtml():""}
    ${!C.first?`<div class="dbempty"><b>Пока нечего анализировать</b><span class="muted">Записывайте расходы в «Расходы и доходы» — через пару месяцев здесь появятся постоянные.</span></div>`:""}
    ${IN.length?`<div class="fxl">${IN.map(fxRow).join("")}</div>`:C.first?`<div class="dbempty"><b>Постоянных пока не нашлось</b><span class="muted">Нужны траты, которые повторяются хотя бы в половине месяцев. Ниже — похожие на постоянные.</span></div>`:""}
    ${CRF.length?`<div class="fxsec"><h3>Кредиты <small>из раздела «Кредиты»</small></h3><div class="fxl">${CRF.map(o=>`<article class="fxr ${o.cs}"><button type="button" class="fxh" data-fxcr="${esc(o.r.id)}">${pvBubble(pvCat("c-bank"))}<span class="fxn"><b>${esc(o.name)}</b><small>${o.k==="per"?"личный":"бизнес"} · платёж по графику</small></span><span class="fxv"><b>${fm(o.est)} ₽</b><small>в месяц</small></span>${o.ct?`<span class="fxs ${o.cs}">${esc(o.ct)}</span>`:"<span></span>"}</button></article>`).join("")}</div></div>`:""}
    ${CAND.length?`<div class="fxsec"><h3>Похоже на постоянные <small>${CAND.length} · платили 2+ раза, но не каждый месяц</small></h3><div class="fxl">${(FXU.more?CAND:CAND.slice(0,6)).map(fxRow).join("")}</div>${CAND.length>6?`<button type="button" class="btn ghost sm" data-fxmore>${FXU.more?"Свернуть":"Показать все "+CAND.length}</button>`:""}</div>`:""}
    ${OFF.length?`<details class="fxsec fxoff"${FXU.off?" open":""}><summary>Не считаю обязательными · ${OFF.length}</summary><div class="fxl">${OFF.map(fxRow).join("")}</div></details>`:""}
    <p class="fxfoot">Сумма в месяц — середина по месяцам, когда платили (за ${C.N} мес.), если не вписана своя. Не учитываются: доходы, записи, созданные кредитами, и выплаты Озона.</p></div>`;
  FXU.anim=false; }
function fxAddHtml(){ return `<div class="fxadd"><b>Своя статья</b><small>Например, новая аренда со следующего месяца — её ещё нет в записях.</small>
  <div class="fxed"><label class="f"><span>Название</span><input id="fx-an" maxlength="80" placeholder="Аренда склада"></label><label class="f"><span>Сумма в месяц, ₽</span><input id="fx-as" data-money inputmode="decimal" placeholder="0"></label>
  <label class="f"><span>Число месяца</span><input id="fx-ad" inputmode="numeric" maxlength="2" placeholder="—"></label><label class="f"><span>Чьё</span><select id="fx-ak"><option value="exp">Бизнес</option><option value="per">Личное</option></select></label></div>
  <div class="fxa"><button type="button" class="btn pri sm" data-fxadds>Добавить</button><button type="button" class="btn ghost sm" data-fxadd>Отмена</button></div></div>`; }
/* ---- ИИ: склеить написания и отметить обязательные ---- */
const FX_AI_SYS = `Ты помогаешь владельцу небольшого бизнеса (поставки овощей и фруктов, Москва) разобрать его расходы.
Тебе дают список «статей» — записи расходов, уже сгруппированные по похожему тексту. У каждой: номер i, вид (Расход бизнеса или Личное), категория, примеры текста, сколько записей, в скольких месяцах из последних 12 встречалась, сумма, средняя в месяц.
Задача:
1) Объедини номера, которые означают ОДНУ И ТУ ЖЕ регулярную трату (одна зарплата одного человека в разных написаниях, одна аренда, один бензин, одна подписка). Бизнес и Личное не смешивай. Разные люди — разные статьи.
2) Для каждой группы реши mandatory: true — постоянная обязательная трата каждый месяц (зарплаты, аренда, коммунальные, связь и интернет, подписки и сервисы, лизинг, страховка, регулярный бензин и машина, ежемесячные налоги и взносы, ипотека, детский сад); false — разовые или необязательные (покупки товара и закупка, ремонт, техника, штрафы, подарки, отпуск, разовые доставки).
3) name — короткое понятное название по-русски («Зарплата Гриша», «Аренда склада», «Бензин»). why — до 12 слов, почему так.
Каждый номер должен попасть ровно в одну группу. Ответь ТОЛЬКО JSON без пояснений:
{"groups":[{"name":"…","items":[1,4],"mandatory":true,"why":"…"}]}`;
function fxAiData(){ const cur=fxMon(todayISO()), from=fxMonAdd(cur,-12)+"-01", R=fxRecs(from), T=new Map();
  R.forEach(x=>{ const tk=fxKey(x); if(!T.has(tk)) T.set(tk,{tk, k:fxKind(x), cat:x.cat, ex:{}, n:0, s:0, mon:new Set()}); const o=T.get(tk); o.n++; o.s+=(+x.sum||0); o.mon.add(fxMon(x.date)); const n=String(x.note||"").trim(); if(n) o.ex[n]=1; });
  const L=[...T.values()].sort((a,b)=>b.s-a.s).slice(0,260);
  const data=L.map((o,i)=>({i:i+1, вид:o.k==="per"?"Личное":"Расход бизнеса", категория:o.k==="per"?"":pvCat(o.cat).n, примеры:Object.keys(o.ex).slice(0,3), записей:o.n, месяцев:o.mon.size, сумма:Math.round(o.s), вМесяц:Math.round(o.s/Math.max(1,o.mon.size))}));
  return {L, data}; }
async function fxAiRun(){ if(FXU.ai.busy) return; if(!online()){ FXU.ai.err="Нет интернета."; fxDraw(); return; }
  const {L, data}=fxAiData(); if(!L.length){ FXU.ai.err="Нет расходов за 12 месяцев."; fxDraw(); return; }
  FXU.ai={busy:true, err:""}; fxDraw();
  try{ const j=await apiFetch(API_URL,{method:"POST", tmo:300000, body:JSON.stringify({key:pass(), user:curUser(), action:"aiChat", model:"claude-sonnet-5-5", think:2048, system:FX_AI_SYS, msgs:JSON.stringify([{role:"user", content:"Статьи расходов:\n```json\n"+JSON.stringify(data)+"\n```"}])})});
    const t=(j.content||[]).filter(c=>c.type==="text").map(c=>c.text).join("").trim(), a=t.indexOf("{"), b=t.lastIndexOf("}"); if(a<0||b<a) throw new Error("ИИ ответил не в том виде — попробуйте ещё раз");
    const res=JSON.parse(t.slice(a,b+1)), gs=Array.isArray(res.groups)?res.groups:[]; if(!gs.length) throw new Error("ИИ не вернул групп — попробуйте ещё раз");
    const P=fxP(); let n=0;
    gs.forEach(g=>{ const its=(g.items||[]).map(i=>L[+i-1]).filter(Boolean); if(!its.length) return; const k=its[0].k, nm=String(g.name||"").trim().slice(0,80)||"Без названия";
      const gk="ai:"+k+":"+norm(nm).replace(/[^a-zа-я0-9]+/g,"-").slice(0,40);
      its.filter(o=>o.k===k).forEach(o=>{ P.map[o.tk]=gk; n++; });
      const it=P.it[gk]||{}; P.it[gk]=Object.assign(it, {ai:{m:g.mandatory===true?true:g.mandatory===false?false:null, why:String(g.why||"").slice(0,120)}}); if(!it.nU) it.n=nm; });
    /* старые группы ИИ, в которые больше ничего не входит, — убрать */
    const used=new Set(Object.values(P.map)); Object.keys(P.it).forEach(k=>{ if(k.startsWith("ai:") && !used.has(k) && P.it[k].on===undefined && P.it[k].sum===undefined) delete P.it[k]; });
    P.aiAt=Date.now(); fxSave(P, "разобраны ИИ ("+gs.length+" статей)"); FXU.ai={busy:false, err:""}; FXU.anim=true; fxDraw(); toast("ok","ИИ разобрал расходы", gs.length+" статей из "+n+" видов записей. Проверьте и поправьте, если надо.");
  }catch(e){ const m=e.message||String(e); FXU.ai={busy:false, err: m==="unknown action"?"Скрипт таблицы старый — обновите Code.gs (нужна версия 38).":m==="nokey"?"Не вставлен ключ Claude: «Данные» → «ИИ».":m==="badkey"?"Ключ Claude не подходит — проверьте в «Данные» → «ИИ».":"ИИ: "+m}; fxDraw(); } }
/* ---- действия ---- */
function fxSet(key, patch, msg){ const P=fxP(), it=P.it[key]||{}; Object.keys(patch).forEach(k=>{ if(patch[k]===undefined) delete it[k]; else it[k]=patch[k]; }); P.it[key]=it; fxSave(P, msg); }
function fxFind(key){ return (FXU.L||[]).find(o=>o.key===key); }
function fxClick(e){ if(PV().dv!=="fix") return; const t=e.target;
  const f=t.closest("[data-fxf]"); if(f){ FXU.f=f.dataset.fxf; FXU.anim=true; fxDraw(); return; }
  const o=t.closest("[data-fxo]"); if(o){ FXU.open=FXU.open===o.dataset.fxo?"":o.dataset.fxo; fxDraw(); const el=document.querySelector('.fxr[data-fxk="'+CSS.escape(FXU.open)+'"]'); if(el){ const r=el.getBoundingClientRect(); if(r.bottom>innerHeight-60) el.scrollIntoView({behavior:"smooth", block:"nearest"}); } return; }
  const on=t.closest("[data-fxon]"); if(on){ const [k,v]=on.dataset.fxon.split("|"), x=fxFind(k); fxSet(k, {on: v===""?undefined:+v}, (x?x.name:"статья")+(v==="1"?" — обязательная":v==="0"?" — не обязательная":" — решает сайт")); fxDraw(); return; }
  const rc=t.closest("[data-fxrec]"); if(rc){ const it=pfArr("pother").find(y=>y.id===rc.dataset.fxrec); if(it) pvItemOpen(it); return; }
  const cr=t.closest("[data-fxcr]"); if(cr){ crGo(cr.dataset.fxcr); return; }
  if(t.closest("[data-fxmore]")){ FXU.more=!FXU.more; fxDraw(); return; }
  if(t.closest("[data-fxai]")){ fxAiRun(); return; }
  if(t.closest("[data-fxadds]")){ const n=($("#fx-an").value||"").trim(), s=+num($("#fx-as").value||""), d=Math.min(31,Math.max(0,parseInt($("#fx-ad").value,10)||0));
    if(!n){ toast("err","Напишите название"); $("#fx-an").focus(); return; } if(!(s>0)){ toast("err","Впишите сумму в месяц"); $("#fx-as").focus(); return; }
    const P=fxP(); P.man.push({id:uid(), n, sum:r2(s), day:d||"", k:$("#fx-ak").value==="per"?"per":"exp"}); fxSave(P, "своя статья «"+n+"» "+fm(s)+" ₽"); FXU.add=false; FXU.anim=true; fxDraw(); return; }
  if(t.closest("[data-fxadd]")){ FXU.add=!FXU.add; fxDraw(); if(FXU.add){ const el=$("#fx-an"); if(el) el.focus(); } return; }
  const dl=t.closest("[data-fxdel]"); if(dl){ if(!armed(dl,"Точно удалить?")) return; const P=fxP(), m=P.man.find(x=>x.id===dl.dataset.fxdel); P.man=P.man.filter(x=>x.id!==dl.dataset.fxdel); delete P.it["m:"+dl.dataset.fxdel]; fxSave(P, "удалена своя статья «"+(m?m.n:"")+"»"); FXU.open=""; fxDraw(); return; }
  if(t.closest(".fxoff>summary")) FXU.off=!t.closest(".fxoff").open; }
function fxChange(e){ if(PV().dv!=="fix") return; const t=e.target;
  if(t.id==="fx-per"){ const P=fxP(); P.per=+t.value; fxSave(P); FXU.anim=true; fxDraw(); return; }
  const mg=t.dataset.fxmg; if(mg && t.value){ const src=fxFind(mg), dst=fxFind(t.value); if(!src||!dst) return; const P=fxP(); src.tks.forEach(tk=>{ P.map[tk]=dst.key; });
    if(P.it[mg] && !mg.startsWith("m:")) delete P.it[mg]; fxSave(P, "«"+src.name+"» объединена с «"+dst.name+"»"); FXU.open=dst.key; toast("ok","Объединено","«"+src.name+"» теперь в «"+dst.name+"»"); fxDraw(); return; }
  const nm=t.dataset.fxname; if(nm!=null){ const v=t.value.trim(), x=fxFind(nm); if(x&&x.man){ const P=fxP(), m=P.man.find(y=>"m:"+y.id===nm); if(m&&v){ m.n=v; fxSave(P); } } else fxSet(nm, v?{n:v, nU:1}:{n:undefined, nU:undefined}); fxDraw(); return; }
  const sm=t.dataset.fxsum; if(sm!=null){ const v=String(t.value||"").trim(), s=+num(v), x=fxFind(sm);
    if(x&&x.man){ if(s>0){ const P=fxP(), m=P.man.find(y=>"m:"+y.id===sm); if(m){ m.sum=r2(s); fxSave(P); } } }
    else fxSet(sm, {sum: v===""||!(s>=0)?undefined:r2(s)}, (x?x.name:"статья")+": сумма в месяц "+(v===""?"— как считает сайт":fm(s)+" ₽")); fxDraw(); return; }
  const dy=t.dataset.fxday; if(dy!=null){ const P=fxP(), m=P.man.find(y=>"m:"+y.id===dy); if(m){ m.day=Math.min(31,Math.max(0,parseInt(t.value,10)||0))||""; fxSave(P); fxDraw(); } } }
function fxKey2(e){ if(PV().dv!=="fix") return; if(e.key==="Enter" && e.target.matches("[data-fxname],[data-fxsum],[data-fxday]")){ e.preventDefault(); e.target.blur(); }
  if(e.key==="Enter" && e.target.closest(".fxadd") && e.target.matches("input")){ e.preventDefault(); const b=document.querySelector("[data-fxadds]"); if(b) b.click(); } }
(function(){ const hook=()=>{ const d=$("#pv-debt"); if(!d || d._fx) return !!d; d._fx=1; d.addEventListener("click", fxClick); d.addEventListener("change", fxChange); d.addEventListener("keydown", fxKey2); return true; };
  if(!hook()){ const t=setInterval(()=>{ if(hook()) clearInterval(t); }, 500); } })();
window.__fx = {calc:fxCalc, key:fxKey, words:fxWords, aiData:()=>fxAiData().data};

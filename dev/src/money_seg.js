/* ===== «Деньги» («Прибыль» → «Деньги», 17.12.2026, просьба Даниила: «сколько у меня всего денег — чтобы видеть картину и получать советы») =====
   Остатки на всех счетах в одном месте + сколько мне должны и сколько должен я → «свободные деньги».
   Хранение: лист «Деньги на счетах» (money: одна строка = один счёт), Code.gs ≥ 87; со старым скриптом раздел только читает и просит обновить скрипт.
   · Счета Т-Бизнеса (ИП с подключённым банком, «Поступления» → «Подключение банка») — ID «tb-<номер счёта>», остаток ставит скрипт:
     bank op:'bal' (/api/v4/bank-accounts через того же посредника) — сайт зовёт его при открытии раздела не чаще раза в 20 минут и по кнопке;
     ночной смотритель (watchRun_) делает то же раз в сутки — история копится и без сайта.
   · Остальные счета (Озон Банк, личные карты, наличные) — kind "man": остаток вписывается вручную, сайт напоминает, если давно не обновляли.
   · data = JSON {h:[[дата, остаток]] — остаток на конец дня (последний известный за день), hold — заблокировано банком}.
   · Валюта: рубли или евро; евро в итогах — по курсу 1 € = 100 ₽ (как в «Кредитах», CR_RATE). */
const MN_RATE={RUB:1, EUR:100};
const MN_CU={RUB:"₽", EUR:"€"};
const MN_BANKS=[{n:"Т-Банк", h:48, s:"Т"}, {n:"Озон Банк", h:218, s:"O"}, {n:"Сбер", h:140, s:"С"}, {n:"Альфа-Банк", h:0, s:"А"}, {n:"ВТБ", h:228, s:"В"}, {n:"Точка", h:270, s:"Т"}, {n:"Наличные", h:95, s:"₽"}];
const MN_STALE=7;   /* ручной остаток старше 7 дней — жёлтый, старше 21 — красный */
const MNU={open:"", busy:false, err:"", at:0, anim:true, del:"", ed:"", pre:null};
const mnRows=()=>pfArr("money");
const mnObj=r=>{ if(r._o) return r._o; let o; try{ o=JSON.parse(r.data||"{}")||{}; }catch(e){ o={}; } o.h=Array.isArray(o.h)?o.h:[]; Object.defineProperty(r,"_o",{value:o, writable:true, enumerable:false, configurable:true}); return o; };
const mnLive=()=>mnRows().filter(r=>String(r.arch)!=="1").sort((a,b)=>(+a.ord||0)-(+b.ord||0) || String(a.title).localeCompare(String(b.title),"ru"));
const mnHas=r=>r.bal!=="" && r.bal!=null && !isNaN(+r.bal);
const mnCur=r=>MN_RATE[r.cur]?r.cur:"RUB";
const mnRub=r=>mnHas(r)?r2((+r.bal)*MN_RATE[mnCur(r)]):0;
const mnMe=r=>/личн/i.test(String(r.own||""));
const mnApi=r=>r.kind==="api";
const mnBank=r=>MN_BANKS.find(b=>norm(b.n)===norm(r.bank||""))||{n:r.bank||"Счёт", h:null, s:(String(r.bank||r.title||"?").trim()[0]||"?").toUpperCase()};
const mnSrvOk=()=>!!D.mnSrv;
function mnAge(r){ if(!r.at) return null; const t=Date.parse(r.at); return isNaN(t)?null:Math.max(0,(Date.now()-t)/864e5); }
function mnFresh(r){ const a=mnAge(r); if(!mnHas(r)) return {c:"bad", t:"остаток не вписан"}; if(a==null) return {c:"", t:""};
  if(mnApi(r)){ const t=new Date(Date.parse(r.at)); return {c:a>2?"warn":"", t:(a<1&&t.toDateString()===new Date().toDateString()?"из банка в "+String(t.getHours()).padStart(2,"0")+":"+String(t.getMinutes()).padStart(2,"0"):"из банка "+fd(jIso(t)))}; }
  const d=Math.floor(a); return {c:a>21?"bad":a>MN_STALE?"warn":"", t:d<1?"вписано сегодня":d<2?"вписано вчера":"вписано "+d+" "+plural(d,["день","дня","дней"])+" назад"}; }
function mnMerge(list){
  if(!Array.isArray(list)){ D.mnSrv=false; return; }
  const loc=mnRows(), keep=loc.filter(x=>pend.money.has(x.id) && !pend.money.get(x.id).del), gone=new Set([...pend.money.entries()].filter(([,v])=>v.del).map(([k])=>k));
  D.money=list.filter(x=>!gone.has(x.id)); keep.forEach(x=>{ const i=D.money.findIndex(y=>y.id===x.id); if(i>=0) D.money[i]=x; else D.money.push(x); });
  const was=D.mnSrv; D.mnSrv=true; if(!was && pend.money.size) changed();
}
function mnSave(r, msg){ const o=mnObj(r); r.data=JSON.stringify(o); r.upd=new Date().toISOString(); r.by=curUser()||"";
  if(!mnRows().includes(r)) mnRows().push(r); dirty("money", r.id); if(msg) logEv("Прибыль","Деньги: «"+r.title+"» — "+msg); saveLocal(); }
/* новый остаток: на сегодня в историю (за день — последний) */
function mnSetBal(r, v){ const o=mnObj(r), d=todayISO(); r.bal=String(r2(v)); r.at=new Date().toISOString(); o.h=o.h.filter(x=>x&&x[0]!==d); o.h.push([d, r2(v)]); o.h=o.h.slice(-400); }

/* ---------- «Скрыть личные» (23.12.2026, просьба Даниила: «увидеть, сколько должен или имеет бизнес») ----------
   Включено (PV().mnb) — из плиток, окон, списка счетов и графика уходят личные счета, личные долги (вид «Личное» в книжке) и личные кредиты.
   Только вид раздела: данные не меняются, прогноз «Деньги на 30 дней», ИИ и помощник считают всё, как раньше (mnTot() без biz).
   Долг без вида считается бизнесом — о таких раздел предупреждает. */
const mnBiz=()=>!!PV().mnb;
const mnDbMe=(x,m)=>typeof dbCatOf==="function" && dbCatOf(x,m)==="me";
/* ---------- итоги ---------- */
function mnTot(only){
  const L=mnLive().filter(r=>!only||!mnMe(r)), has=L.filter(mnHas), sum=f=>r2(has.filter(f).reduce((a,r)=>a+mnRub(r),0));
  const acc=sum(()=>1), biz=sum(r=>!mnMe(r)), me=sum(mnMe);
  const docs=D.journal.filter(j=>j.snap && !isArch(j)).map(j=>({j, p:payOf(j)})).filter(x=>x.p.left>0.004), inv=r2(docs.reduce((a,x)=>a+x.p.left,0));
  const dbm=typeof dbCatMap==="function"?dbCatMap():{}, dbl=(typeof dbAll==="function"?dbAll():pfArr("debts")).filter(x=>!only||!mnDbMe(x,dbm)), dIn=dbl.filter(x=>x.side===DB_IN), dOut=dbl.filter(x=>x.side===DB_OUT);
  const din=r2(dIn.reduce((a,x)=>a+dbLeft(x),0)), dout=r2(dOut.reduce((a,x)=>a+dbLeft(x),0));
  const tax=r2(dOut.filter(x=>typeof isTax==="function" && isTax(x)).reduce((a,x)=>a+dbLeft(x),0));
  const crs=(typeof crOpen==="function"?crOpen():[]).map(r=>{ try{ const k=crCalc(r), o=crObj(r); return {r, debt:r2((+k.debt||0)*((typeof CR_RATE!=="undefined"&&CR_RATE[(o&&o.cur)||"RUB"])||1)), eur:!!(o&&o.cur&&o.cur!=="RUB"), me:o&&o.own==="me"}; }catch(e){ return null; } }).filter(x=>x&&x.debt>0.004&&(!only||!x.me));
  const cr=r2(crs.reduce((a,x)=>a+x.debt,0)), owed=r2(inv+din), owe=r2(dout+cr);
  const stale=L.filter(r=>!mnApi(r) && (!mnHas(r) || (mnAge(r)||0)>MN_STALE));
  const eur=has.some(r=>mnCur(r)!=="RUB") || crs.some(x=>x.eur);
  return {L, acc, biz, me, docs, inv, din, dout, tax, dIn:dIn.filter(x=>dbLeft(x)>0.004), dOut:dOut.filter(x=>dbLeft(x)>0.004), crs, cr, owed, owe, net:r2(acc+owed-owe), stale, eur, miss:L.length-has.length}; }
/* для прогноза «Деньги на 30 дней» (pfd_seg.js): остаток всех счетов, если они заведены */
function mnCashNow(){ const L=mnLive().filter(mnHas); if(!L.length) return null; const at=L.map(r=>r.at||"").sort()[0]||""; return {s:r2(L.reduce((a,r)=>a+mnRub(r),0)), d:at.slice(0,10)||todayISO(), mn:1}; }
/* для ИИ-анализа и помощника */
function mnAi(){ if(!mnRows().length) return null; const T=mnTot();
  return {всего_на_счетах:T.acc, на_счетах_бизнеса:T.biz, на_личных:T.me, мне_должны:{накладные_не_оплачены:T.inv, книжка_долгов:T.din}, я_должен:{книжка_долгов:T.dout, из_них_налоги:T.tax, кредиты:T.cr},
    свободные_деньги:T.net, счета:T.L.map(r=>({счёт:r.title, банк:r.bank, чей:r.own, ип:r.sup?supSurname(r.sup):"", валюта:mnCur(r), остаток:mnHas(r)?+r.bal:null, остаток_на:(r.at||"").slice(0,10), авто:mnApi(r)})),
    история_всего:mnHist(90).filter((x,i,a)=>i%7===0||i===a.length-1).map(x=>({дата:x.d, всего:x.v}))}; }
/* всего на счетах по дням (последний известный остаток каждого счёта) */
function mnHist(days, only){ const L=mnLive().filter(r=>!only||!mnMe(r)), td=todayISO(), from=jIso(new Date(Date.now()-days*864e5)), H=L.map(r=>({r, h:mnObj(r).h.filter(x=>x&&x[0]).slice().sort((a,b)=>a[0]<b[0]?-1:1)})).filter(x=>x.h.length);
  if(!H.length) return []; const first=H.reduce((a,x)=>!a||x.h[0][0]<a?x.h[0][0]:a,""), start=first>from?first:from, out=[];
  for(let d=start; d<=td; d=jIso(new Date(Date.parse(d+"T12:00:00")+864e5))){ let v=0; H.forEach(x=>{ let last=null; for(const p of x.h){ if(p[0]<=d) last=p[1]; else break; } if(last!=null) v+=(+last)*MN_RATE[mnCur(x.r)]; }); out.push({d, v:r2(v)}); }
  return out; }

/* что личного есть вообще: счета, долги, кредиты — для кнопки и строки «скрыто» */
function mnPers(){ const L=mnLive().filter(mnMe), m=typeof dbCatMap==="function"?dbCatMap():{}, A=(typeof dbAll==="function"?dbAll():pfArr("debts")).filter(x=>dbLeft(x)>0.004), D1=A.filter(x=>mnDbMe(x,m)), sm=(l,f)=>r2(l.reduce((a,x)=>a+f(x),0));
  const C=mnTot().crs.filter(x=>x.me), none=A.filter(x=>typeof dbCatOf==="function" && !dbCatOf(x,m)), i=D1.filter(x=>x.side===DB_IN), o=D1.filter(x=>x.side===DB_OUT);
  return {n:L.length+D1.length+C.length, accN:L.length, acc:sm(L,mnRub), inN:i.length, inS:sm(i,dbLeft), outN:o.length, outS:sm(o,dbLeft), crN:C.length, crS:sm(C,x=>x.debt), none, noneS:sm(none,dbLeft)}; }
const MN_EYE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path class="sl" d="M4 4l16 16"/></svg>';
function mnBizBar(P){ if(!mnBiz()) return ""; const p=[P.accN&&`счета ${pvdK(P.acc)}`, P.crN&&`кредиты ${pvdK(P.crS)}`, P.outN&&`вы должны ${pvdK(P.outS)}`, P.inN&&`вам должны ${pvdK(P.inS)}`].filter(Boolean);
  return `<div class="mnbz"><div class="mnbz-t"><b>Показан только бизнес</b><span>${p.length?"Скрыто личное: "+p.join(" · "):"Личного сейчас нет"}</span>${P.none.length?`<button type="button" class="mnbz-w" data-mnnone>${P.none.length} ${plural(P.none.length,["долг","долга","долгов"])} на ${fm(P.noneS)} ₽ без вида: ${P.none.slice(0,3).map(x=>esc(x.name||"—")).join(", ")}${P.none.length>3?" и ещё "+(P.none.length-3):""} — считаю бизнесом. Отметить ›</button>`:""}</div></div>`; }
/* плавно: числа плиток набегают, личные счета сворачиваются / раскрываются */
function mnBizSet(on){ const box=$("#pv-money"), rm=matchMedia("(prefers-reduced-motion: reduce)").matches||typeof Element.prototype.animate!=="function", K=["acc","in","out","net"], v=T=>({acc:T.acc,in:T.owed,out:T.owe,net:T.net}), a=v(mnTot(mnBiz()));
  const old=on&&!rm&&box?box.querySelector('.mng[data-mng="me"]'):null, h=old?old.offsetHeight:0, gh=old?old.cloneNode(true):null;
  PV().mnb=on?1:0; if(MNU.open && on && mnMe(mnRows().find(r=>r.id===MNU.open)||{})) MNU.open=""; saveLocal(); mnDraw(); if(rm||!box) return; const b=v(mnTot(on));
  K.forEach(k=>{ const el=box.querySelector(`[data-mnt="${k}"] b`); if(el && a[k]!==b[k]) mnRoll(el, a[k], b[k]); });
  const fold=(el,H,show)=>{ const g=14, S={height:H+"px",opacity:1,marginTop:"0px"}, Z={height:"0px",opacity:0,marginTop:-g+"px"}; el.style.overflow="hidden"; const an=el.animate(show?[Z,S]:[S,Z],{duration:380,easing:"cubic-bezier(.3,.7,.1,1)"}); const end=()=>{ if(show) el.style.overflow=""; else el.remove(); }; an.finished.then(end,end); };
  if(gh){ gh.querySelectorAll("[id]").forEach(x=>x.removeAttribute("id")); gh.removeAttribute("data-mng"); gh.inert=true; gh.setAttribute("aria-hidden","true"); const L=box.querySelectorAll(".mng"), at=L.length?L[L.length-1]:box.querySelector(".dbempty"); if(at){ at.after(gh); fold(gh, h, false); } }
  const nw=box.querySelector('.mng[data-mng="me"]'); if(!on && nw) fold(nw, nw.offsetHeight, true);
  const br=box.querySelector(".mnbz"); if(on && br) fold(br, br.offsetHeight, true); }
function mnRoll(el, a, b){ const t0=performance.now(), D1=520, f=t=>{ if(!el.isConnected) return; const p=Math.min(1,(t-t0)/D1), e=1-Math.pow(1-p,3); el.textContent=fm(p<1?r2(a+(b-a)*e):b)+" ₽"; if(p<1) requestAnimationFrame(f); }; el.textContent=fm(a)+" ₽"; requestAnimationFrame(f); }

/* ---------- обновить из банка ---------- */
async function mnSync(force){
  if(MNU.busy || !online()) return; if(!force && Date.now()-MNU.at<20*60e3) return;
  MNU.busy=true; MNU.at=Date.now(); if(PV().v==="money") mnDraw();
  try{ const j=await api({action:"bank", op:"bal"});
    if(!j || j.ok===false) throw new Error(j&&j.error||"нет ответа");
    if(!Array.isArray(j.money)) throw new Error("old");
    mnMerge(j.money); if(!pend.money.size && typeof rememberBase==="function") rememberBase({money:j.money}); saveLocal(); MNU.err=(j.errs||[]).join(" · ");
    if(force) toast(MNU.err?"warn":"ok", j.n?"Остатки из банка обновлены":"Банк не показал счетов", MNU.err||(j.n?j.n+" "+plural(j.n,["счёт","счёта","счетов"]):"Подключите банк: «Поступления» → «Подключение банка»"));
  }catch(e){ const m=e.message||String(e); MNU.err=m==="old"||m==="unknown action"?"Скрипт таблицы старый — обновите Code.gs (нужна версия 87), тогда остатки Т-Бизнеса будут подтягиваться сами.":"Банк: "+m; if(force) toast("err","Не получилось обновить", MNU.err); }
  MNU.busy=false; if(PV().v==="money") mnDraw(); }

/* ---------- разметка ---------- */
const mnMoney=(v,c)=>fm(v)+" "+(MN_CU[c]||"₽");
function mnBubble(r){ const b=mnBank(r); return `<span class="mnbub" style="${b.h==null?"--h:0;--s:0%":"--h:"+b.h+";--s:62%"}" aria-hidden="true">${esc(b.s)}</span>`; }
function mnSpark(r){ const h=mnObj(r).h.slice(-60); if(h.length<2) return `<p class="muted mnsp0">История появится, когда остаток обновится хотя бы два дня.</p>`;
  const W=300, H=54, v=h.map(x=>+x[1]), lo=Math.min(...v), hi=Math.max(...v), Y=x=>4+(hi-x)/((hi-lo)||1)*(H-8), X=i=>i*(W/(h.length-1));
  const d=h.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(+x[1]).toFixed(1)).join(" "), ch=r2(v[v.length-1]-v[0]);
  return `<div class="mnsp"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg><small>${fd(h[0][0])} — ${fd(h[h.length-1][0])}: ${ch>=0?"+":"−"}${mnMoney(Math.abs(ch), mnCur(r))} · меньше всего ${mnMoney(lo, mnCur(r))}, больше всего ${mnMoney(hi, mnCur(r))}</small></div>`; }
function mnRow(r){ const f=mnFresh(r), open=MNU.open===r.id, c=mnCur(r), sub=[mnBank(r).n, r.acc?"счёт •••"+String(r.acc).slice(-4):"", r.sup&&!mnMe(r)?"ИП "+supSurname(r.sup):""].filter(Boolean).join(" · ");
  const hold=mnObj(r).hold;
  return `<article class="mnr ${open?"open":""} ${f.c}" data-mnid="${esc(r.id)}">
    <button type="button" class="mnh" data-mno="${esc(r.id)}" aria-expanded="${open}">${mnBubble(r)}<span class="mnn"><b>${esc(r.title||"Счёт")}</b><small>${esc(sub)}</small></span>
      <span class="mnv"><b class="${mnHas(r)&&+r.bal<0?"neg":""}">${mnHas(r)?mnMoney(+r.bal,c):"—"}</b><small class="${f.c}">${esc(f.t)}</small></span><i class="mnchev" aria-hidden="true">›</i></button>
    ${open?`<div class="mnb">${mnApi(r)?`<p class="mnnote">Остаток приходит из Т-Бизнеса сам${hold?` · заблокировано банком ${mnMoney(+hold,c)}`:""}. Обновить сейчас — кнопка «Обновить из банка» вверху.</p>`
      :`<div class="mnupd"><label class="f"><span>Остаток сейчас, ${MN_CU[c]}</span><input id="mn-bal" data-money inputmode="decimal" placeholder="0" value="${mnHas(r)?esc(String(+r.bal)):""}" autocomplete="off"></label><button type="button" class="btn pri" data-mnbal="${esc(r.id)}">Сохранить</button></div>
        <p class="mnnote">${esc(mnBank(r).n)} не отдаёт остаток сайту — посмотрите в приложении банка и впишите. Раз в несколько дней достаточно${MN_STALE?`: после ${MN_STALE} дней строка станет жёлтой`:""}.</p>`}
      ${mnSpark(r)}
      <div class="mna"><button type="button" class="btn ghost sm" data-mned="${esc(r.id)}">Изменить</button>
        <button type="button" class="btn ghost sm" data-mnhide="${esc(r.id)}">Скрыть счёт</button>
        ${mnApi(r)?"":`<button type="button" class="btn ghost sm danger" data-mndel="${esc(r.id)}">${MNU.del===r.id?"Точно удалить?":"Удалить"}</button>`}</div></div>`:""}</article>`; }
function mnGroups(L){ const G=[], add=(k,t,f)=>{ const x=L.filter(f); if(x.length) G.push({k, t, L:x, s:r2(x.filter(mnHas).reduce((a,r)=>a+mnRub(r),0))}); };
  const sups=[...new Set(L.filter(r=>!mnMe(r)&&r.sup).map(r=>r.sup))];
  sups.forEach(s=>add("s:"+s, (sup(s)||{}).name||"ИП", r=>!mnMe(r)&&r.sup===s));
  add("biz","Бизнес", r=>!mnMe(r)&&!r.sup); add("me","Личные", mnMe); return G; }
/* заготовки — счета, которые Даниил назвал 17.12.2026 */
function mnPresets(){ const S=D.suppliers||[], f=rx=>{ const x=S.find(s=>rx.test(s.name||"")); return x?x.id:""; }, sk=f(/Скоб/i), sh=f(/Сухов/i);
  return [{k:"tbme", title:"Т-Банк — личный", bank:"Т-Банк", own:"Личный", sup:""},
    {k:"ozsk", title:"Озон Банк · ИП Скобёлкин", bank:"Озон Банк", own:"Бизнес", sup:sk},
    {k:"ozsh", title:"Озон Банк · ИП Суховерхова", bank:"Озон Банк", own:"Бизнес", sup:sh},
    {k:"ozme", title:"Озон Банк — личный (Суховерхова)", bank:"Озон Банк", own:"Личный", sup:""}].filter(p=>!mnRows().some(r=>norm(r.title)===norm(p.title))); }
function mnChart(){ const S=mnHist(90, mnBiz()); if(S.length<2) return "";
  const W=640, H=120, v=S.map(x=>x.v), lo=Math.min(0,...v), hi=Math.max(...v)||1, Y=x=>8+(hi-x)/((hi-lo)||1)*(H-16), X=i=>i*(W/(S.length-1));
  const d=S.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x.v).toFixed(1)).join(" "), a=d+` L${W} ${H} L0 ${H} Z`;
  const k30=S.length>30?S[S.length-31]:S[0], ch=r2(S[S.length-1].v-k30.v), mn=S.reduce((a,x)=>x.v<a.v?x:a,S[0]);
  return `<div class="mnch"><div class="mnchh"><b>Как менялись деньги на счетах${mnBiz()?" бизнеса":""}</b><small>с ${fd(k30.d)}: <span class="${ch<0?"neg":"pos"}">${ch>=0?"+":"−"}${fm(Math.abs(ch))} ₽</span> · меньше всего было ${fm(mn.v)} ₽ (${fd(mn.d)})</small></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="ar" d="${a}"/><path class="ln" d="${d}"/></svg><small class="mnchf">Только счета, у которых записан остаток. Каждый день — последний известный остаток каждого счёта.</small></div>`; }
function mnDraw(){
  const box=$("#pv-money"); if(!box) return; const bz=mnBiz(), T=mnTot(bz), G=mnGroups(T.L), P=mnPers(), pre=mnPresets().filter(p=>!bz||p.own!=="Личный");
  if(!MNU.busy && mnSrvOk() && Date.now()-MNU.at>20*60e3) setTimeout(()=>mnSync(false), 50);
  const tile=(k,cls,t,v,s)=>`<button type="button" class="mnt ${cls}" data-mnt="${k}"><small>${t}</small><b>${v}</b><span>${s}</span></button>`;
  box.innerHTML=`<div class="mn${MNU.anim?" anim":""}">
    <div class="dbhead mnhead"><div><div class="mnh2"><h2>Деньги</h2>${P.n||bz?`<button type="button" class="mneye${bz?" on":""}" data-mnbiz aria-pressed="${bz}" title="${bz?"Вернуть личные счета, долги и кредиты":"Убрать личные счета, долги и кредиты — останется только бизнес"}">${MN_EYE}<span>${bz?"Показать личные":"Скрыть личные"}</span></button>`:""}</div><small>${bz?"Только бизнес: сколько у него денег, сколько ему должны и сколько должен он.":"Сколько денег на всех счетах, сколько вам должны и сколько должны вы — одной картиной."}</small></div>
      <div class="mnhb"><button type="button" class="btn sm" data-mnsync ${MNU.busy||!mnSrvOk()?"disabled":""}>${MNU.busy?`<span class="fxspin"></span>Обновляю…`:pvIco("bank")+"Обновить из банка"}</button><button type="button" class="btn sm pri" data-mnadd ${mnSrvOk()?"":"disabled"}>+ Счёт</button></div></div>
    ${!mnSrvOk()?`<p class="note mnerr">Скрипт таблицы старый — обновите Code.gs (нужна версия 87). До этого счета не сохранятся, поэтому добавлять их пока нельзя.</p>`:MNU.err?`<p class="note mnerr">${esc(MNU.err)}</p>`:""}
    <div class="mnkpi">
      ${tile("acc","", bz?"На счетах бизнеса":"На счетах сейчас", fm(T.acc)+" ₽", T.L.length?(bz?T.L.length+" "+plural(T.L.length,["счёт","счёта","счетов"]):"бизнес "+pvdK(T.biz)+" · личные "+pvdK(T.me))+(T.miss?` · <em class="warn">без остатка: ${T.miss}</em>`:""):"счета ещё не добавлены")}
      ${tile("in","pos", bz?"Бизнесу должны":"Вам должны", fm(T.owed)+" ₽", "накладные "+pvdK(T.inv)+(T.din?" · долги "+pvdK(T.din):""))}
      ${tile("out","neg", bz?"Бизнес должен":"Вы должны", fm(T.owe)+" ₽", (T.cr?"кредиты "+pvdK(T.cr):"кредитов нет")+(T.tax?" · налоги "+pvdK(T.tax):"")+(T.dout-T.tax>0.004?" · долги "+pvdK(r2(T.dout-T.tax)):""))}
      ${tile("net", T.net<0?"bad":"due", bz?"Свободно у бизнеса":"Свободные деньги", fm(T.net)+" ₽", bz?"если все рассчитаются":"если всё вернут и вы всё отдадите")}</div>
    ${mnBizBar(P)}
    ${T.stale.length?`<p class="mnstale">${pvIco("alert")}<span>Давно не обновляли: ${T.stale.slice(0,4).map(r=>"«"+esc(r.title)+"»").join(", ")}${T.stale.length>4?" и ещё "+(T.stale.length-4):""} — цифры могут быть неточными.</span></p>`:""}
    ${pre.length&&mnSrvOk()?`<div class="mnpre"><div><b>Ваши счета без банка по API</b><small>Т-Бизнес подтягивается сам. Озон Банк и личные карты сайту остаток не отдают — добавьте их и впишите остаток.</small></div>
      <div class="mnprec">${pre.map(p=>`<button type="button" class="btn ghost sm" data-mnpre="${p.k}">+ ${esc(p.title)}</button>`).join("")}${pre.length>1?`<button type="button" class="btn sm pri" data-mnpre="*">Добавить все ${pre.length}</button>`:""}</div></div>`:""}
    ${G.length?G.map(g=>`<section class="mng" data-mng="${esc(g.k)}"><h3><span>${esc(g.t)}</span><b>${fm(g.s)} ₽</b></h3><div class="mnl">${g.L.map(mnRow).join("")}</div></section>`).join("")
      :`<div class="dbempty"><b>Счетов пока нет</b><span class="muted">Нажмите «Обновить из банка» — подтянутся счета Т-Бизнеса. Остальные — «+ Счёт».</span></div>`}
    ${mnChart()}
    ${T.eur?`<p class="mnfoot">Евро в итогах — по курсу 1 € = 100 ₽.</p>`:""}
    <p class="mnfoot">«Вам должны» — неоплаченные накладные и «Мне должны» из книжки долгов. «Вы должны» — «Я должен» из книжки и остаток по кредитам. Всё нажимается — откроется, из чего сложилось.</p></div>`;
  MNU.anim=false; }

/* ---------- подробности плиток ---------- */
function mnBreak(k){ const bz=mnBiz(), T=mnTot(bz); CARD_RE=()=>mnBreak(k);
  const row=(t,s,v,go,cls)=>`<button type="button" class="pvddr" data-mngo="${go}"><span>${esc(t)}<small>${esc(s)}</small></span><em class="${cls||""}">${fm(v)} ₽</em><i aria-hidden="true">›</i></button>`;
  let h="", tt="", sub="";
  if(k==="in"){ tt=bz?"Бизнесу должны":"Вам должны"; sub=fm(T.owed)+" ₽";
    h=row("Неоплаченные накладные", T.docs.length+" "+plural(T.docs.length,["накладная","накладные","накладных"])+(T.docs.length?" · самой старой "+daysSince(T.docs.reduce((a,x)=>x.j.date<a?x.j.date:a,"9999"))+" дн.":""), T.inv, "inv", "pos")
     +T.dIn.map(x=>row(x.name||"—", "книжка долгов"+(x.due?" · вернуть до "+fd(x.due):""), dbLeft(x), "db", "pos")).join(""); }
  else if(k==="out"){ tt=bz?"Бизнес должен":"Вы должны"; sub=fm(T.owe)+" ₽";
    h=T.crs.map(x=>row(x.r.title, (x.me?"личный":"бизнес")+" · остаток долга"+(x.eur?" (из евро, 1 € = 100 ₽)":""), x.debt, "cr:"+x.r.id, "neg")).join("")
     +T.dOut.map(x=>row(x.name||"—", (typeof isTax==="function"&&isTax(x)?"налог · "+(taxEstOf(x)?"примерно":"сумма от налоговой"):"книжка долгов")+(x.due?" · вернуть до "+fd(x.due):""), dbLeft(x), "db", "neg")).join(""); }
  else { tt=bz?"Свободные деньги бизнеса":"Свободные деньги"; sub=bz?"на счетах бизнеса + ему должны − он должен":"на счетах + вам должны − вы должны";
    h=row(bz?"На счетах бизнеса":"На счетах сейчас", T.L.length+" "+plural(T.L.length,["счёт","счёта","счетов"]), T.acc, "acc")+row(bz?"Бизнесу должны":"Вам должны", "накладные и книжка долгов", T.owed, "in", "pos")+row(bz?"Бизнес должен":"Вы должны", "кредиты и книжка долгов", -T.owe, "out", "neg")
     +`<div class="pvddr st"><span><b>Итого</b><small>столько останется, если всё вернут и вы всё отдадите</small></span><em class="${T.net<0?"neg":""}"><b>${fm(T.net)} ₽</b></em></div>`; }
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Деньги${bz?" · только бизнес, личное скрыто":""}</div><h3>${tt}</h3><div class="dc-sub">${sub}</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvddl">${h||`<p class="muted">Ничего нет.</p>`}</div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvd-d");
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-mngo]"); if(!b) return; const g=b.dataset.mngo;
    if(g==="inv"){ pfDetail("debt"); return; }
    if(g==="in"||g==="out"){ mnBreak(g); return; }
    if(g==="acc"){ pvCloseCard(); mnScroll(); return; }
    if(g==="db"){ pvCloseCard(); PV().v="debt"; PV().dv=""; saveLocal(); pvDraw(); window.scrollTo({top:0, behavior:"smooth"}); return; }
    if(g.startsWith("cr:")){ pvCloseCard(); crGo(g.slice(3)); } }); }
function mnScroll(){ const el=document.querySelector("#pv-money .mng"); if(el) el.scrollIntoView({behavior:"smooth", block:"start"}); }

/* ---------- окно счёта (новый / изменить) ---------- */
function mnEdit(r){ const isNew=!r, x=r||{title:"", bank:"Озон Банк", own:"Бизнес", sup:"", cur:"RUB", kind:"man"}, api=mnApi(x);
  const sups=(D.suppliers||[]).map(s=>`<option value="${esc(s.id)}"${s.id===x.sup?" selected":""}>${esc(s.name||"")}</option>`).join("");
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Деньги</div><h3>${isNew?"Новый счёт":"Счёт «"+esc(x.title)+"»"}</h3><div class="dc-sub">${api?"Остаток этого счёта приходит из Т-Бизнеса — здесь меняется только название и чей он.":"Остаток вписывается вручную."}</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvform mnform"><label class="f"><span>Название</span><input id="mne-t" maxlength="80" value="${esc(x.title||"")}" placeholder="Озон Банк · ИП Скобёлкин"></label>
      ${api?"":`<label class="f"><span>Банк</span><input id="mne-b" maxlength="40" list="mne-bl" value="${esc(x.bank||"")}" placeholder="Озон Банк"><datalist id="mne-bl">${MN_BANKS.map(b=>`<option value="${esc(b.n)}">`).join("")}</datalist></label>`}
      <label class="f"><span>Чей</span><select id="mne-o"><option value="Бизнес"${mnMe(x)?"":" selected"}>Бизнес</option><option value="Личный"${mnMe(x)?" selected":""}>Личный</option></select></label>
      <label class="f"><span>ИП (для бизнеса)</span><select id="mne-s"><option value="">— не важно —</option>${sups}</select></label>
      ${api?"":`<label class="f"><span>Валюта</span><select id="mne-c"><option value="RUB"${mnCur(x)==="RUB"?" selected":""}>Рубли ₽</option><option value="EUR"${mnCur(x)==="EUR"?" selected":""}>Евро €</option></select></label>
      <label class="f"><span>Остаток сейчас</span><input id="mne-v" data-money inputmode="decimal" placeholder="можно позже" value="${mnHas(x)?esc(String(+x.bal)):""}"></label>`}
      <div class="pvea"><button type="button" class="btn pri" data-mne="save">${isNew?"Добавить":"Сохранить"}</button><button type="button" class="btn ghost" data-dc="close">Отмена</button></div></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvi-d");
  const go=()=>{ const t=($("#mne-t").value||"").trim(); if(!t){ toast("err","Напишите название счёта"); $("#mne-t").focus(); return; }
    const o=r||{id:"mn-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6), kind:"man", bal:"", at:"", acc:"", arch:"", ord:String(mnRows().length+1), data:"{}"};
    o.title=t; o.own=$("#mne-o").value; o.sup=$("#mne-s").value; if(!api){ o.bank=($("#mne-b").value||"").trim(); o.cur=$("#mne-c").value; const v=($("#mne-v").value||"").trim();
      if(v!=="" && !isNaN(+num(v)) && (!mnHas(o) || r2(+num(v))!==r2(+o.bal))) mnSetBal(o, +num(v)); }
    mnSave(o, isNew?"добавлен":"изменён"); pvCloseCard(); MNU.open=o.id; mnDraw(); toast("ok", isNew?"Счёт добавлен":"Сохранено", isNew&&!mnHas(o)?"Впишите остаток — откройте счёт в списке":""); };
  d.addEventListener("click", e=>{ if(e.target.closest("[data-mne]")) go(); });
  d.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.matches("input")){ e.preventDefault(); go(); } });
  setTimeout(()=>{ const s=$("#mne-t"); if(s && isNew) s.focus(); }, 60); }

/* ---------- нажатия ---------- */
function mnClick(e){ const t=e.target;
  const tl=t.closest("[data-mnt]"); if(tl){ const k=tl.dataset.mnt; if(k==="acc") mnScroll(); else mnBreak(k); return; }
  if(t.closest("[data-mnbiz]")){ mnBizSet(!mnBiz()); return; }
  if(t.closest("[data-mnnone]")){ PV().v="debt"; PV().dv=""; DBUI.cat="none"; DBUI.flt="open"; saveLocal(); pvDraw(); window.scrollTo({top:0, behavior:"smooth"}); return; }
  if(t.closest("[data-mnsync]")){ mnSync(true); return; }
  if(t.closest("[data-mnadd]")){ if(mnSrvOk()) mnEdit(null); return; }
  const pr=t.closest("[data-mnpre]"); if(pr){ if(!mnSrvOk()) return; const P=mnPresets(), L=pr.dataset.mnpre==="*"?P:P.filter(p=>p.k===pr.dataset.mnpre);
    L.forEach((p,i)=>{ const o={id:"mn-"+Date.now().toString(36)+i+Math.random().toString(36).slice(2,5), title:p.title, bank:p.bank, own:p.own, sup:p.sup, kind:"man", bal:"", cur:"RUB", at:"", acc:"", arch:"", ord:String(mnRows().length+1), data:"{}"}; mnSave(o, "добавлен"); if(i===0) MNU.open=o.id; });
    MNU.anim=true; mnDraw(); toast("ok", L.length>1?"Счета добавлены":"Счёт добавлен", "Откройте счёт и впишите остаток"); setTimeout(()=>{ const i=$("#mn-bal"); if(i){ i.focus(); i.scrollIntoView({behavior:"smooth", block:"center"}); } }, 80); return; }
  const o=t.closest("[data-mno]"); if(o){ MNU.open=MNU.open===o.dataset.mno?"":o.dataset.mno; MNU.del=""; mnDraw(); if(MNU.open) setTimeout(()=>{ const i=$("#mn-bal"); if(i && !mnHas(mnRows().find(r=>r.id===MNU.open)||{})) i.focus(); }, 40); return; }
  const b=t.closest("[data-mnbal]"); if(b){ mnBalSave(b.dataset.mnbal); return; }
  const ed=t.closest("[data-mned]"); if(ed){ const r=mnRows().find(x=>x.id===ed.dataset.mned); if(r) mnEdit(r); return; }
  const hd=t.closest("[data-mnhide]"); if(hd){ const r=mnRows().find(x=>x.id===hd.dataset.mnhide); if(!r) return; r.arch="1"; mnSave(r, "скрыт"); MNU.open=""; mnDraw();
    toast("ok","Счёт скрыт","В итогах не считается", {action:{label:"Вернуть", fn:()=>{ r.arch=""; mnSave(r, "возвращён"); mnDraw(); }}}); return; }
  const dl=t.closest("[data-mndel]"); if(dl){ const id=dl.dataset.mndel; if(MNU.del!==id){ MNU.del=id; mnDraw(); return; }
    const r=mnRows().find(x=>x.id===id); if(!r) return; D.money=mnRows().filter(x=>x!==r); dirty("money", id, true); logEv("Прибыль","Деньги: счёт «"+r.title+"» удалён"); saveLocal(); MNU.del=""; MNU.open=""; mnDraw(); toast("ok","Счёт удалён"); return; } }
function mnBalSave(id){ const r=mnRows().find(x=>x.id===id), i=$("#mn-bal"); if(!r||!i) return; const v=(i.value||"").trim();
  if(v===""||isNaN(+num(v))){ toast("err","Впишите остаток"); i.focus(); return; }
  const was=mnHas(r)?+r.bal:null; mnSetBal(r, +num(v)); mnSave(r, "остаток "+fm(+num(v))+" "+MN_CU[mnCur(r)]); MNU.open=""; mnDraw();
  toast("ok","Остаток сохранён", (was!=null?mnMoney(was,mnCur(r))+" → ":"")+mnMoney(+num(v),mnCur(r))); }
function mnKey(e){ if(e.key==="Enter" && e.target.id==="mn-bal"){ e.preventDefault(); mnBalSave(MNU.open); }
  if(e.key==="Escape" && e.target.id==="mn-bal"){ e.preventDefault(); MNU.open=""; mnDraw(); } }
window.__mn={ai:()=>mnAi(), tot:b=>mnTot(b), pers:()=>mnPers(), oldSrv:()=>{ mnMerge(undefined); PV().v="money"; pvDraw(); }};   /* для тестов */

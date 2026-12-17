/* ===== Налоги АУСН за месяц — в книжке долгов (17.12.2026, просьба Даниила) =====
   По АУСН налоговая сама считает налог за месяц и с 15-го числа следующего месяца присылает платёж в банк
   (Т-Бизнес → «Платежи» → «На подпись»: «Казначейство России (ФНС)»), заплатить нужно до 25-го. До оплаты эти деньги — «Я должен» налоговой.
   Поэтому сайт сам заводит в «Прибыль → Долги» долг на каждый ИП за каждый закончившийся месяц (с ноября 2026):
   · ID «tax-<ID поставщика>-<гггг-мм>» — одна запись на ИП и месяц, на всех устройствах одна и та же;
   · сторона «Я должен», кто «Налог АУСН · ИП <Фамилия>», возник — последний день месяца, вернуть до — 25-е следующего (выходной → понедельник);
   · сумма: пока налоговая не прислала свою — оценка: ставка ИП («Налоги для прибыли», по умолчанию 8%) × поступления этого ИП за месяц
     (по выписке Т-Бизнеса и выпискам других банков, без переводов себе; нет банка — оплаты накладных по дате оплаты + прочие доходы ИП).
     В заметке слово «оценка» — сайт пересчитывает сумму, пока по долгу нет погашений. Вписали сумму из банка («Сумма от налоговой») —
     в заметке «сумма от налоговой», сайт её больше не трогает.
   · оплатили — «Оплатил налог» (погашение на всю сумму) или обычное погашение книжки.
   Видно: «Долги» (вид «Налоги», карточка с блоком налога), «Деньги» → «Вы должны» (отдельно «налоги»), «Деньги на 30 дней» и «Требует внимания»
   (долги «Я должен» со сроком). ИП, скрытые в «Лимит АУСН» (по умолчанию Байдаров), не считаются. Удалили запись — больше не создаётся (prefs.taxNo).
   Code.gs не менялся: это обычные строки листа «Долги». */
const TAX_FROM="2026-11";
const TAX_RX=/^tax-/;
const TAX_EST="оценка", TAX_FIX="сумма от налоговой";
const TAX_MON=["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
const isTax=x=>!!(x && TAX_RX.test(String(x.id||"")));
const taxYm=x=>{ const m=String(x&&x.id||"").match(/-(\d{4}-\d{2})$/); return m?m[1]:""; };
const taxSid=x=>{ const m=String(x&&x.id||"").match(/^tax-(.+)-\d{4}-\d{2}$/); return m?m[1]:""; };
const taxMonTxt=ym=>{ const [y,m]=ym.split("-"); return TAX_MON[+m-1]+" "+y; };
const taxEstOf=x=>new RegExp(TAX_EST,"i").test(String(x&&x.note||""));
function taxNext(ym){ let [y,m]=ym.split("-").map(Number); m++; if(m>12){ m=1; y++; } return y+"-"+String(m).padStart(2,"0"); }
function taxLast(ym){ const [y,m]=ym.split("-").map(Number); return ym+"-"+String(new Date(y,m,0).getDate()).padStart(2,"0"); }
/* срок: 25-е следующего месяца; суббота/воскресенье — ближайший понедельник */
function taxDue(ym){ const [y,m]=taxNext(ym).split("-").map(Number), d=new Date(y,m-1,25); while(d.getDay()===0||d.getDay()===6) d.setDate(d.getDate()+1); return jIso(d); }
function taxSups(){ const off=new Set(typeof auOff==="function"?auOff():[]); return (typeof auSups==="function"?auSups():[]).filter(s=>!off.has(s.id)); }
/* поступления ИП за месяц — как «Лимит АУСН», только за один месяц */
function taxIncome(sid, ym){
  const d1=ym+"-01", d2=taxLast(ym), ownInn=new Set((D.suppliers||[]).map(x=>auDig(x.inn)).filter(Boolean));
  const B=typeof BNK==="function"?BNK():{}, ops=(B.ops||[]).concat(B.hist||[]).filter(o=>o.supplierId===sid && !/^man-/.test(String(o.id||"")));
  const tb=ops.filter(o=>!/^st-/.test(String(o.id||""))), from=tb.reduce((m,o)=>!m||o.date<m?o.date:m,"");
  if(tb.length && from<=d1.replace(/-01$/,"-05")){
    const L=ops.filter(o=>o.date>=d1 && o.date<=d2 && +o.sum>0 && !ownInn.has(auDig(o.payerInn)) && !AU_OWN_RX.test(String(o.purpose||"")));
    return {s:r2(L.reduce((a,o)=>a+(+o.sum||0),0)), n:L.length, how:"по выписке банка"}; }
  let s=0, n=0; (D.journal||[]).forEach(j=>{ if(!j.snap || isArch(j) || j.supplierId!==sid) return; const p=payOf(j); if(p.s>0 && p.d>=d1 && p.d<=d2){ s+=p.s; n++; } });
  pfArr("pother").forEach(x=>{ if(x.kind===PO_INC && x.supplierId===sid && x.date>=d1 && x.date<=d2){ s+=+x.sum||0; n++; } });
  return {s:r2(s), n, how:"по оплатам накладных"}; }
function taxEst(sid, ym){ const I=taxIncome(sid, ym), k=taxOf(sid); return {sum:Math.round(I.s*k/100), inc:I.s, k, how:I.how, n:I.n}; }
const taxName=sid=>"Налог АУСН · ИП "+(supSurname(sid)||"");
const taxNoteEst=(ym,E)=>"за "+taxMonTxt(ym)+" · "+TAX_EST+": "+String(E.k).replace(".",",")+"% от поступлений "+fm(E.inc)+" ₽ ("+E.how+")";
const taxNoteFix=ym=>"за "+taxMonTxt(ym)+" · "+TAX_FIX;
/* создать / обновить записи налогов. Только у Даниила (admin), когда «Прибыль» загружена и лист «Долги» есть в таблице */
let TAXT=0;
function taxSync(){
  if(!me().admin || !pfLoaded || !D.dbSrv) return 0; if(Date.now()-TAXT<20e3) return 0; TAXT=Date.now();
  const no=getPrefs().taxNo||{}, cur=todayISO().slice(0,7), L=pfArr("debts"); let n=0;
  taxSups().forEach(s=>{ for(let ym=TAX_FROM; ym<cur; ym=taxNext(ym)){
    const id="tax-"+s.id+"-"+ym; if(no[id]) continue; const x=L.find(y=>y.id===id);
    if(!x){ const E=taxEst(s.id, ym); if(!(E.sum>0)) continue;
      L.push({id, date:taxLast(ym), side:DB_OUT, name:taxName(s.id), sum:String(E.sum), paid:"0", due:taxDue(ym), note:taxNoteEst(ym,E), closed:"", pays:"[]", by:"сайт"}); dirty("debts", id);
      logEv("Прибыль", "Налог АУСН за "+taxMonTxt(ym)+" · ИП "+supSurname(s.id)+" — примерно "+fm(E.sum)+" ₽, заплатить до "+fd(taxDue(ym))); n++; continue; }
    if(!taxEstOf(x) || (+x.paid||0)>0 || String(x.closed)==="1") continue;
    const E=taxEst(s.id, ym); if(!(E.sum>0) || Math.abs(E.sum-(+x.sum||0))<1) continue;
    x.sum=String(E.sum); x.note=taxNoteEst(ym,E); dirty("debts", x.id); n++; } });
  if(n){ saveLocal(); if(curTab==="profit" && typeof pvDbBadge==="function") pvDbBadge(); }
  return n; }
/* блок налога в раскрытой карточке долга */
function taxBox(x){ const ym=taxYm(x), sid=taxSid(x), est=taxEstOf(x), left=dbLeft(x), due=x.due||"", t=todayISO();
  const dd=due?Math.round((Date.parse(due+"T12:00:00")-Date.parse(t+"T12:00:00"))/864e5):null, E=est?taxEst(sid, ym):null, soon=ym?taxNext(ym)+"-15":"";
  const when=left<=0.004?"оплачен":dd==null?"":dd<0?`<b class="neg">просрочен на ${-dd} ${plural(-dd,["день","дня","дней"])}</b>`:dd===0?`<b class="neg">заплатить сегодня</b>`:`через ${dd} ${plural(dd,["день","дня","дней"])}`;
  return `<div class="dbpz taxbox ${est?"est":"fix"}">
    <div class="dbpzh"><b>Налог АУСН за ${esc(taxMonTxt(ym))} · ИП ${esc(supSurname(sid))}</b><span class="muted">до ${fd(due)} · ${when}</span></div>
    ${est?`<p class="taxn">Сумма пока <b>примерная</b>: ${String(E.k).replace(".",",")}% от поступлений ${fm(E.inc)} ₽ (${esc(E.how)}). Налоговая считает сама по всем банкам — ${t>=soon?"платёж уже должен быть":"с "+fd(soon)+" платёж появится"} в Т‑Бизнесе: «Платежи» → «На подпись» — «Казначейство России (ФНС)». Впишите сумму оттуда.</p>`
      :`<p class="taxn ok">✓ Сумма от налоговой. Сайт её больше не пересчитывает.</p>`}
    ${left>0.004?`<div class="taxrow"><label class="f"><span>Сумма от налоговой, ₽</span><input id="tax-sum" data-money inputmode="decimal" placeholder="${esc(fm(+x.sum||0))}" value="${est?"":esc(String(+x.sum||""))}"></label>
      <button type="button" class="btn" data-taxset="${esc(x.id)}">Сохранить сумму</button>
      <button type="button" class="btn pri" data-taxpaid="${esc(x.id)}">Оплатил налог</button></div>`:""}
    ${!est&&left>0.004?`<button type="button" class="btn ghost sm" data-taxest="${esc(x.id)}">Вернуть оценку сайта</button>`:""}</div>`; }
function taxSet(id){ const x=pfArr("debts").find(y=>y.id===id), i=$("#tax-sum"); if(!x||!i) return; const v=+num(i.value||"");
  if(!(v>0)){ toast("err","Впишите сумму","Её видно в Т‑Бизнесе: «Платежи» → «На подпись»."); i.focus(); return; }
  if(v<(+x.paid||0)-0.004){ toast("err","Сумма меньше уже оплаченного", "Уже оплачено "+fm(+x.paid)+" ₽."); return; }
  const was=+x.sum||0; x.sum=String(r2(v)); x.note=taxNoteFix(taxYm(x)); x.closed=""; dbTouch(x);
  dbPut(x, "Налог АУСН за "+taxMonTxt(taxYm(x))+" · ИП "+supSurname(taxSid(x))+": сумма от налоговой "+fm(v)+" ₽", true);
  toast("ok","Сумма налога сохранена", fm(was)+" → "+fm(v)+" ₽"); }
function taxBack(id){ const x=pfArr("debts").find(y=>y.id===id); if(!x) return; const E=taxEst(taxSid(x), taxYm(x));
  x.note=taxNoteEst(taxYm(x),E); if(!((+x.paid||0)>0) && E.sum>0) x.sum=String(E.sum); dbTouch(x); dbPut(x, "", true); toast("ok","Снова оценка сайта", fm(+x.sum)+" ₽"); }
function taxPaid(id){ const x=pfArr("debts").find(y=>y.id===id); if(!x) return; const i=$("#tax-sum"), v=i?+num(i.value||""):0;
  if(v>0 && Math.abs(v-(+x.sum||0))>=0.01 && v>=(+x.paid||0)){ x.sum=String(r2(v)); x.note=taxNoteFix(taxYm(x)); }
  else if(taxEstOf(x)) x.note=taxNoteFix(taxYm(x));
  dbTouch(x); dbPut(x, "", true); dbPay(id, true); }
function taxClick(e){ const b=e.target.closest("[data-taxset],[data-taxpaid],[data-taxest]"); if(!b) return false;
  if(b.dataset.taxset){ taxSet(b.dataset.taxset); return true; }
  if(b.dataset.taxpaid){ if(!armed(b,"Точно оплатил?")) return true; taxPaid(b.dataset.taxpaid); return true; }
  if(b.dataset.taxest){ taxBack(b.dataset.taxest); return true; }
  return false; }
function taxKey(e){ if(e.key==="Enter" && e.target.id==="tax-sum"){ e.preventDefault(); const c=e.target.closest(".dbc"); if(c) taxSet(c.dataset.id); return true; } return false; }
/* удалили запись налога руками — не создавать снова */
function taxForget(id){ if(!TAX_RX.test(String(id||""))) return; const p=getPrefs(); p.taxNo=Object.assign({}, p.taxNo||{}, {[id]:1}); setPrefs(p,true); }
window.__tax={sync:()=>{ TAXT=0; return taxSync(); }, est:taxEst, due:taxDue};

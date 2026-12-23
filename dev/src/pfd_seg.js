/* ---------- «Прибыль → Расходы и доходы» — финансовый дашборд (15.12.2026, просьба Даниила) ----------
   Надстройка над прежним разделом (pvFinDraw в pfv_seg.js): данные те же (журнал, «Себестоимость накладных», `pother`, кредиты, долги),
   ничего не пересчитывается по-новому в таблице и не сохраняется, кроме того, что пользователь сам меняет (быстрая правка записи, бюджеты, остаток на счетах).
   Блоки:
   · pvdKpi — карточки «Фактическая / Ожидаемая / Предварительная прибыль», «Личные», «Остаётся вам» (каждая нажимается → pvdKpiCard);
   · pvdChart — накопленная прибыль по дням, прошлый период пунктиром, прогноз до конца месяца;
   · pvdAttn — «Требует внимания»: долги старше 30 дней, нет закупки, накладные в минус, ближайшие платежи, перерасход, кассовый разрыв;
   · pvdBudget — бюджеты расходов по категориям (prefs.pvBud) и лимит личных;
   · pvdCash — деньги на 30 дней вперёд: придут оплаты накладных, уйдут кредиты, долги и обычные траты (prefs.cashNow — остаток на счетах);
   · pvdDayPanel — операции выбранного дня рядом с календарём;
   · pvdTable — таблица операций с сортировкой и быстрой правкой (на что / категория / сумма);
   · pvdAi — «ИИ-анализ»: сводка периода уходит в Claude (действие aiChat, Code.gs ≥ 38), ответ только читается — данные не меняются.
   Двойной учёт: «Предварительная» = «Ожидаемая» + оценка накладных без закупки (их прибыль в «Фактическую» и «Ожидаемую» не входит);
   прогноз = накоплено к сегодня + max(темп × оставшиеся дни, уже записанное на будущие даты); в кассовом прогнозе записи, созданные кредитами, не входят в «обычные траты». */
Object.assign(PV_SVG, {
  spark:'<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v4"/><rect x="4" y="8" width="16" height="11" rx="2.5"/><path d="M16 13.5h2"/>',
  table:'<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".8"/><circle cx="4" cy="12" r=".8"/><circle cx="4" cy="18" r=".8"/>'
});
const PVD = {tip:-1, ed:null, ai:{busy:false}, go:{}};
const pvdAdd = (iso, n) => { const d=pvIsoD(iso); d.setDate(d.getDate()+n); return jIso(d); };
const pvdDiff = (a, b) => Math.round((pvIsoD(b)-pvIsoD(a))/864e5);
function pvdDays(a, b){ const out=[]; if(!a || !b || a>b) return out; let d=a; for(let i=0;i<400 && d<=b;i++){ out.push(d); d=pvdAdd(d,1); } return out; }
const pvdK = v => { const a=Math.abs(v); return (v<0?"−":"")+(a>=1e6?String(+(a/1e6).toFixed(a<1e7?2:1)).replace(".",",")+" млн":a>=1e3?String(+(a/1e3).toFixed(a<1e4?1:0)).replace(".",",")+"к":String(Math.round(a))); };
const pvdPct = (a, b) => b ? Math.round(a/b*100) : 0;
/* прошлый период: целый месяц — прошлый месяц, иначе такой же отрезок перед началом */
function pvdPrev(d1, d2, mon){
  if(mon && mon!=="all"){ const pm=pvShift(mon,-1); return [pm+"-01", jIso(new Date(+pm.slice(0,4), +pm.slice(5,7), 0))]; }
  if(d1==="0000") return null; const n=pvdDiff(d1,d2)+1; return [pvdAdd(d1,-n), pvdAdd(d1,-1)]; }

/* ---------- три прибыли ---------- */
/* обычная маржа (прибыль ÷ продажа) накладных с полной закупкой: за период, а если их меньше 3 — за последние 120 дней */
function pvdMargin(T){ let S=T.DL.filter(x=>!x.miss && x.pay.tot>0), src="period";
  if(S.length<3){ const a=pvdAdd(todayISO(),-120); S=D.journal.filter(j=>j.snap && !isArch(j) && j.date>=a && j.date<=todayISO()).map(docProfit).filter(x=>!x.miss && x.rev>0).map(x=>({p:x.profit-x.exp, pay:{tot:x.rev}})); src="120"; }
  const rv=S.reduce((a,x)=>a+x.pay.tot,0), pr=S.reduce((a,x)=>a+x.p,0); return {m: rv>0 ? Math.max(-1, Math.min(1, pr/rv)) : 0, n:S.length, src}; }
function pvdProfit(T){
  const ok=T.DL.filter(x=>!x.miss), ms=T.DL.filter(x=>x.miss), S=(a,f)=>r2(a.reduce((s,x)=>s+f(x),0));
  const okP=S(ok,x=>x.p), okPaid=S(ok,x=>x.paid), missRev=S(ms,x=>x.pay.tot), M=pvdMargin(T), est=r2(missRev*M.m);
  const fact=r2(okPaid+T.I-T.E), expect=r2(okP+T.I-T.E), prelim=r2(expect+est);
  return {fact, expect, prelim, okP, okPaid, okDue:r2(okP-okPaid), okN:ok.length, paidN:ok.filter(x=>x.st==="paid").length, missN:ms.length, missRev, est, M, rest:r2(expect-T.P), restF:r2(fact-T.P)}; }
const pvdCmp = (now, was, inv) => { if(was==null || Math.abs(was)<1) return `<span class="pvdc0">нет данных для сравнения</span>`; const d=(now-was)/Math.abs(was)*100;
  if(Math.abs(d)<0.5) return `<span class="pvdc0">как в прошлом периоде</span>`; return `<span class="pvdc ${(d>0)!==!!inv?"up":"dn"}">${d>0?"▲":"▼"} ${Math.abs(d)>=1000?">999":Math.abs(d).toFixed(0)}%</span><span class="pvdc0"> к прошлому · ${pvdK(was)}</span>`; };

function pvdKpi(T, P, W, WP){
  const lim=+(getPrefs().perLim||0), lp=lim>0?Math.min(100, T.P/lim*100):0;
  const card=(k, cls, ttl, v, sub, cmp, extra)=>`<div class="pvdk ${cls}" data-pvdk="${k}" role="button" tabindex="0" title="Подробнее: ${esc(ttl)}"><div class="pvdkh"><span>${ttl}</span><i class="pvdkgo" aria-hidden="true">›</i></div><b class="pvdkv${v<0?" neg":""}">${pvMoney(v,true)}<em> ₽</em></b><small class="pvdks">${sub}</small>${extra||""}<div class="pvdkc">${cmp}</div></div>`;
  return `<div class="pvdks-row" id="pv-kpi">
    ${card("fact","fact","Фактическая",P.fact,`деньги пришли: ${P.paidN} ${plural(P.paidN,["накладная","накладные","накладных"])} + доходы − расходы`, W?pvdCmp(P.fact, WP.fact):"")}
    ${card("expect","exp","Ожидаемая",P.expect,`+ ждём оплату ${fm(P.okDue)} ₽`, W?pvdCmp(P.expect, WP.expect):"")}
    ${card("prelim","pre","Предварительная",P.prelim,P.missN?`<i class="pvdkw" title="Прибыль накладных без закупки неизвестна — оценка по обычной марже ${Math.round(P.M.m*100)}%">оценка</i> + без закупки: ${P.missN} ${plural(P.missN,["накладная","накладные","накладных"])} ≈ ${fm(P.est)} ₽`:"все накладные с закупкой ✓", W?pvdCmp(P.prelim, WP.prelim):"", "")}
    ${card("per","per","Личные траты",-T.P, lim?`${Math.round(lp)}% лимита · ${T.P>lim?"превышен на "+fm(r2(T.P-lim)):"можно ещё "+fm(r2(lim-T.P))} ₽`:"лимит не задан", W?pvdCmp(T.P, W.P, true):"", lim?`<i class="pvdkb${T.P>lim?" over":""}"><i style="--w:${lp}%"></i></i>`:"")}
    ${card("rest","rest","Остаётся вам",P.rest,`ожидаемая − личные · по факту ${pvMoney(P.restF,true)} ₽`, W?pvdCmp(P.rest, WP.rest):"")}
  </div>`; }

/* окно карточки: из чего сложилось число — строки нажимаются, накладные → docCard, «Все …» → pvFlowCard */
function pvdKpiCard(k){
  const FR=pvFinR(), T=pvFinTot(FR.d1, FR.d2), P=pvdProfit(T), ok=T.DL.filter(x=>!x.miss), ms=T.DL.filter(x=>x.miss);
  const TT={fact:["Фактическая прибыль","Только то, за что деньги уже пришли: оплаченная часть накладных с закупкой + прочие доходы − расходы бизнеса.", P.fact],
    expect:["Ожидаемая прибыль","Все накладные с вписанной закупкой (оплаченные и ждущие оплату) + прочие доходы − расходы.", P.expect],
    prelim:["Предварительная прибыль","Ожидаемая + оценка накладных, где закупка не вписана: их продажа × обычная маржа. Точная цифра — после заполнения закупки.", P.prelim],
    per:["Личные траты","В прибыль бизнеса не входят — вычитаются в «Остаётся вам».", -T.P],
    rest:["Остаётся вам","Ожидаемая прибыль бизнеса минус личные траты.", P.rest],
    restf:["Остаётся вам по факту","Только деньги, которые уже пришли: оплаченная прибыль накладных + прочие доходы − расходы бизнеса − личные траты.", P.restF]}[k]; if(!TT) return;
  const row=(lbl, v, sub, go, cls)=>`<button type="button" class="pvdr ${cls||""}" ${go?`data-pvdgo="${go}"`:"disabled"}><span><b>${lbl}</b>${sub?`<small>${sub}</small>`:""}</span><em class="${v<0?"neg":v>0?"pos":""}">${pvMoney(v,true)} ₽</em>${go?`<i aria-hidden="true">›</i>`:""}</button>`;
  const docs=(L, f, ttl)=>L.length?`<h4 class="pvdh4">${ttl} · ${L.length}</h4><div class="pvddl">${L.slice().sort((a,b)=>Math.abs(f(b))-Math.abs(f(a))).slice(0,8).map(x=>`<button type="button" class="pvddr" data-pvddoc="${esc(x.j.id)}"><span>${esc(cusNm(x.j.customerId)||"Заказчик")} · № ${esc(x.j.number)}<small>${fd(x.date)} · продажа ${fm(x.pay.tot)}${x.st!=="paid"?" · "+(x.st==="part"?"частично":"ждём "+ageTxt(x.date)):""}</small></span><em class="${f(x)<0?"neg":"pos"}">${pvMoney(f(x),true)}</em><i aria-hidden="true">›</i></button>`).join("")}${L.length>8?`<p class="pvdmore muted">и ещё ${L.length-8} — в «Все накладные»</p>`:""}</div>`:"";
  /* «По факту на сегодня» — сразу под ожидаемой суммой: то же самое, но только по пришедшим оплатам */
  const now=(v, sub, go)=>`<button type="button" class="pvdr pvdnow" data-pvdgo="kpi:${go}"><span><b>По факту на сегодня</b><small>${sub}</small></span><em class="${v<0?"neg":v>0?"pos":""}">${pvMoney(v,true)} ₽</em><i aria-hidden="true">›</i></button>`;
  let body="";
  if(k==="fact" || k==="restf") body=row("Оплаченная прибыль накладных", P.okPaid, P.paidN+" оплачено полностью, частичные — долей", "doc:paid")+row("Прочие доходы", T.I, "", "inc")+row("Расходы бизнеса", -T.E, "", "exp")+(k==="restf"?row("Личные траты", -T.P, "", "per"):"")+(P.missN?`<p class="pvdnote">Накладные без закупки (${P.missN}) сюда не входят — их прибыль пока неизвестна.</p>`:"")+docs(ok.filter(x=>x.paid), x=>x.paid, "Оплаченные накладные");
  else if(k==="expect") body=now(P.fact, "только пришедшие оплаты + доходы − расходы", "fact")+row("Прибыль накладных с закупкой", P.okP, P.okN+" "+plural(P.okN,["накладная","накладные","накладных"]), "doc:")+row("из них ждём оплату", P.okDue, "", "doc:due", "sub")+row("Прочие доходы", T.I, "", "inc")+row("Расходы бизнеса", -T.E, "", "exp")+docs(ok.filter(x=>x.due>0.004), x=>x.due, "Ждём оплату");
  else if(k==="prelim") body=row("Ожидаемая прибыль", P.expect, "", "kpi:expect")+row("Оценка накладных без закупки", P.est, P.missN+" "+plural(P.missN,["накладная","накладные","накладных"])+" · продажа "+fm(P.missRev)+" × маржа "+Math.round(P.M.m*100)+"% ("+(P.M.src==="period"?"обычная за период":"за последние 120 дней")+")", "doc:miss")
    +(P.missN?`<div class="pvdea"><button type="button" class="btn pri sm" data-pvdgo="miss">Заполнить закупку · ${P.missN} ›</button></div>`:"")+docs(ms, x=>r2(x.pay.tot*P.M.m), "Без закупки (оценка)");
  else if(k==="per") body=row("Личные траты", -T.P, "", "per")+`<div class="pvdea"><button type="button" class="btn ghost sm" data-pva="lim">${+(getPrefs().perLim||0)?"Изменить лимит":"Задать лимит"}</button></div>`;
  else body=now(P.restF, "только пришедшие оплаты + доходы − расходы − личные", "restf")+row("Ожидаемая прибыль бизнеса", P.expect, "", "kpi:expect")+row("Личные траты", -T.P, "", "per");
  CARD_RE=()=>pvdKpiCard(k);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Расходы и доходы · ${esc(FR.R.lab)}</div><h3>${TT[0]}</h3><div class="dc-sub">${TT[1]}</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvdkt"><b class="${TT[2]<0?"neg":""}">${pvMoney(TT[2],true)} ₽</b></div><div class="pvdkw-b">${body}</div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvd-d"); d.addEventListener("click", pvdCardClick); }
function pvdCardClick(e){ const t=e.target;
  const g=t.closest("[data-pvdgo]"); if(g){ const v=g.dataset.pvdgo;
    if(v.startsWith("doc:")){ pvFlowCard("doc", {f:v.slice(4), c:""}); return; }
    if(v.startsWith("kpi:")){ pvdKpiCard(v.slice(4)); return; }
    if(v==="miss"){ const FR=pvFinR(); pvCloseCard(); tabBackFrom("Прибыль", ()=>zkpGoMiss(FR.d1, FR.d2, FR.R.all?"за всё время":"за "+FR.R.lab.toLowerCase())); return; }
    if(PVFW_T[v]){ pvFlowCard(v, {c:""}); return; } return; }
  const dd=t.closest("[data-pvddoc]"); if(dd){ const j=D.journal.find(y=>y.id===dd.dataset.pvddoc); if(j) docCard(j, false); return; }
  const a=t.closest("[data-pva]"); if(a && a.dataset.pva==="lim"){ pvLimOpen(); return; } }

/* ---------- график ---------- */
function pvdSeries(d1, d2, ser, m){ const T=pvFinTot(d1, d2), by={};
  const add=(d,k,v)=>{ (by[d]=by[d]||{doc:0,inc:0,exp:0,per:0})[k]+=v; };
  T.DL.forEach(x=>add(x.date,"doc", x.miss ? r2(x.pay.tot*m) : x.p));   /* как в «Предварительной»: накладная без закупки — оценка по обычной марже */ T.L.forEach(x=>add(x.date, pvKind(x), +x.sum||0));
  const days=pvdDays(d1, d2); let c=0;
  return days.map(d=>{ const o=by[d]||{doc:0,inc:0,exp:0,per:0}, net=o.doc+o.inc-o.exp-(ser==="rest"?o.per:0); c+=net; return {d, net:r2(net), cum:r2(c), o}; }); }
function pvdChart(d1, d2, mon){
  const f=PV(), ser=f.ch==="rest"?"rest":"biz", td=todayISO();
  if(d1==="0000" || pvdDiff(d1,d2)>92) return `<div class="pvdcard pvdch"><div class="pvdch-h"><b>Динамика</b></div><p class="muted pvdempty">График строится за период до 3 месяцев — выберите месяц в «Периоде».</p></div>`;
  const M=pvdMargin(pvFinTot(d1, d2)).m, S=pvdSeries(d1, d2, ser, M), pr=pvdPrev(d1, d2, mon), PS=pr?pvdSeries(pr[0], pr[1], ser, M):[];
  const tIdx=S.findIndex(x=>x.d===td), live=tIdx>=0 && tIdx<S.length-1;
  let fc=null; if(live){ const done=S[tIdx], pace=done.cum/(tIdx+1), rem=S.length-1-tIdx, fut=r2(S[S.length-1].cum-done.cum);
    const end=r2(done.cum+Math.max(pace*rem, fut)); fc={i:tIdx, from:done.cum, end, pace:r2(pace), fut}; }
  const W=720, H=220, pl=8, pr2=12, pt=16, pb=24, n=S.length, all=S.map(x=>x.cum).concat(PS.slice(0,n).map(x=>x.cum)).concat(fc?[fc.end]:[]);
  let lo=Math.min(0, ...all), hi=Math.max(0, ...all); if(hi-lo<1){ hi+=1; lo-=1; } const pad=(hi-lo)*.08; hi+=pad; lo=lo<0?lo-pad:lo;
  const X=i=>pl+(n<=1?0:i*(W-pl-pr2)/(n-1)), Y=v=>pt+(hi-v)/(hi-lo)*(H-pt-pb), cut=tIdx>=0?tIdx:(S[0]&&S[0].d>td?-1:n-1);
  const line=(arr, upto)=>arr.slice(0, upto+1).map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x.cum).toFixed(1)).join(" ");
  const cur=cut>=0?line(S, cut):"", area=cut>=0?cur+` L${X(cut).toFixed(1)} ${Y(0).toFixed(1)} L${X(0).toFixed(1)} ${Y(0).toFixed(1)} Z`:"";
  const prev=PS.length?line(PS, Math.min(PS.length, n)-1):"";
  const futL=cut<n-1 && cut>=0 && S[n-1].cum!==S[cut].cum ? S.slice(cut).map((x,i)=>(i?"L":"M")+X(cut+i).toFixed(1)+" "+Y(x.cum).toFixed(1)).join(" ") : "";
  const mxb=Math.max(1, ...S.map(x=>Math.abs(x.net))), bh=34;
  const bars=S.map((x,i)=>x.net?`<rect x="${(X(i)-Math.max(1.5,(W-16)/n*.28)).toFixed(1)}" width="${Math.max(3,(W-16)/n*.56).toFixed(1)}" y="${(x.net>0?H-pb-Math.abs(x.net)/mxb*bh:H-pb-Math.abs(x.net)/mxb*bh).toFixed(1)}" height="${(Math.abs(x.net)/mxb*bh).toFixed(1)}" class="${x.net>0?"bp":"bn"}${x.d>td?" bf":""}" rx="1.5"/>`:"").join("");
  const ticks=S.map((x,i)=>({x,i})).filter(({x,i})=>i===0||i===n-1||(+x.d.slice(8)%(n>40?10:5)===0 && n-1-i>=3)).map(({x,i})=>`<text x="${X(i).toFixed(1)}" y="${H-6}" text-anchor="${i===0?"start":i===n-1?"end":"middle"}">${+x.d.slice(8)}.${x.d.slice(5,7)}</text>`).join("");
  const last=cut>=0?S[cut].cum:0, pAt=PS[Math.min(PS.length-1, Math.max(cut,0))], d0=pAt?r2(last-pAt.cum):null;
  const seg=`<div class="fdseg pvdseg" role="group" aria-label="Что показывать"><i style="--x:${ser==="rest"?"100%":"0%"}"></i><button type="button" data-pvdch="biz" class="${ser==="biz"?"on":""}" aria-pressed="${ser==="biz"}" title="Предварительная прибыль: накладные (без закупки — оценка) + доходы − расходы">Бизнес</button><button type="button" data-pvdch="rest" class="${ser==="rest"?"on":""}" aria-pressed="${ser==="rest"}">Остаётся вам</button></div>`;
  PVD.S=S; PVD.PS=PS; PVD.fc=fc; PVD.geo={W,H,pl,pr2,n};
  return `<div class="pvdcard pvdch"><div class="pvdch-h"><div><b>${ser==="rest"?"Остаётся вам":"Прибыль бизнеса"} — нарастающим итогом</b><small>${cut>=0?`на ${fd(S[cut].d).slice(0,5)}: <span class="${last<0?"neg":"pos"}">${pvMoney(last,true)} ₽</span>`:""}${d0!=null&&pr?` · к тому же дню прошлого периода ${d0>=0?"+":"−"}${fm(Math.abs(d0))} ₽`:""}</small></div>${seg}</div>
    <div class="pvdsvgw"><svg class="pvdsvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="График прибыли по дням">
      <line x1="${pl}" x2="${W-pr2}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="z"/>
      <g class="bars">${bars}</g>
      ${prev?`<path d="${prev}" class="pv"/>`:""}${area?`<path d="${area}" class="ar"/>`:""}${futL?`<path d="${futL}" class="fu"/>`:""}${cur?`<path d="${cur}" class="ln"/>`:""}
      ${fc?`<path d="M${X(fc.i).toFixed(1)} ${Y(fc.from).toFixed(1)} L${X(n-1).toFixed(1)} ${Y(fc.end).toFixed(1)}" class="fc"/><circle cx="${X(n-1).toFixed(1)}" cy="${Y(fc.end).toFixed(1)}" r="4" class="fcd"/>`:""}
      ${cut>=0?`<circle cx="${X(cut).toFixed(1)}" cy="${Y(last).toFixed(1)}" r="4.5" class="nd"/>`:""}
      <line class="hx" x1="0" x2="0" y1="${pt}" y2="${H-pb}" visibility="hidden"/>
      <g class="tk">${ticks}</g></svg><div class="pvdtip" hidden></div></div>
    <div class="pvdleg"><span><i class="l1"></i>этот период</span>${prev?`<span><i class="l2"></i>прошлый период</span>`:""}${fc?`<span><i class="l3"></i>прогноз</span>`:""}<span><i class="l4"></i>за день</span></div>
    ${fc?`<div class="pvdfc"><span>${pvIco("trend")}Прогноз на конец месяца</span><b class="${fc.end<0?"neg":"pos"}">${pvMoney(fc.end,true)} ₽</b><small>темп ${pvMoney(fc.pace,true)} ₽ в день${fc.fut?` · уже записано на будущие даты ${pvMoney(fc.fut,true)} ₽`:""}</small></div>`:""}</div>`; }
function pvdTipMove(e){ const w=e.target.closest(".pvdsvgw"); if(!w || !PVD.S) return; const sv=w.querySelector("svg"), r=sv.getBoundingClientRect(), G=PVD.geo; if(!r.width) return;
  const x=(e.clientX-r.left)/r.width*G.W, i=Math.max(0, Math.min(G.n-1, Math.round((x-G.pl)/((G.W-G.pl-G.pr2)/Math.max(1,G.n-1))))); if(i===PVD.tip && !w.querySelector(".pvdtip").hidden) return; PVD.tip=i;
  const s=PVD.S[i], p=PVD.PS[i], tip=w.querySelector(".pvdtip"), hx=sv.querySelector(".hx"), px=G.pl+i*(G.W-G.pl-G.pr2)/Math.max(1,G.n-1);
  hx.setAttribute("x1", px); hx.setAttribute("x2", px); hx.setAttribute("visibility","visible");
  tip.innerHTML=`<b>${pvDay(s.d)}</b><span>за день <em class="${s.net<0?"neg":"pos"}">${pvMoney(s.net,true)}</em></span>${s.o.doc?`<span>накладные ${pvMoney(r2(s.o.doc),true)}</span>`:""}${s.o.inc?`<span>доходы +${fm(s.o.inc)}</span>`:""}${s.o.exp?`<span>расходы −${fm(s.o.exp)}</span>`:""}${s.o.per?`<span>личные −${fm(s.o.per)}</span>`:""}<span>итого <em class="${s.cum<0?"neg":"pos"}">${pvMoney(s.cum,true)}</em></span>${p?`<span class="mu">прошлый период ${pvMoney(p.cum,true)}</span>`:""}`;
  tip.hidden=false; const left=(px/G.W)*r.width; tip.style.left=Math.max(4, Math.min(r.width-tip.offsetWidth-4, left+12))+"px"; }
function pvdTipOut(e){ const w=e.target.closest && e.target.closest(".pvdsvgw"); if(!w) return; const t=w.querySelector(".pvdtip"); if(t) t.hidden=true; const hx=w.querySelector(".hx"); if(hx) hx.setAttribute("visibility","hidden"); PVD.tip=-1; }

/* ---------- кассовый прогноз на 30 дней ---------- */
function pvdPayDelay(){ const by={}; D.journal.forEach(j=>{ if(!j.snap || isArch(j)) return; const p=payOf(j); if(p.st!=="paid" || !p.d) return; const n=pvdDiff(j.date, p.d); if(n<-60 || n>200) return; (by[j.customerId]=by[j.customerId]||[]).push(Math.max(0,n)); });
  const med=a=>{ const s=a.slice().sort((x,y)=>x-y); return s[Math.floor(s.length/2)]; }, all=[].concat(...Object.values(by));
  const def=all.length?med(all):14, out={}; Object.keys(by).forEach(k=>{ out[k]=by[k].length>=2?med(by[k]):def; }); out._def=def; return out; }
function pvdCash(){
  const td=todayISO(), end=pvdAdd(td, 30), F=[], dl=pvdPayDelay();
  D.journal.forEach(j=>{ if(!j.snap || isArch(j)) return; const p=payOf(j); if(p.left<=0.004) return;
    const dly=dl[j.customerId]!=null?dl[j.customerId]:dl._def; let d=pvdAdd(j.date, dly), late=false; if(d<td){ late=true; d=pvdAdd(td, 7); } if(d>end) return;
    const tx=taxOf(j.supplierId)/100, v=r2(p.left*(1-tx)); if(v>0) F.push({d, v, t:"in", late, j, n:cusNm(j.customerId)+" · № "+j.number, s:late?"просрочена — жду в ближайшую неделю":"обычно платит через "+dly+" "+plural(dly,["день","дня","дней"])}); });
  const crPo=new Set(); let crN0=0;
  (typeof crOpen==="function"?crOpen():[]).forEach(r=>{ let k; try{ k=crCalc(r); }catch(e){ return; } try{ crObj(r).ops.forEach(o=>{ if(o.po) crPo.add(o.po); }); }catch(e){}
    if(typeof crRub==="function" && !crRub(crObj(r))) return;   /* кредит не в рублях (личный, в евро) в рублёвый прогноз денег не идёт */
    if(k.kind==="loan"){ (k.S||[]).filter(x=>x.d>=td && x.d<=end).forEach(x=>F.push({d:x.d, v:-x.s, t:"cr", r, n:"Кредит «"+r.title+"»", s:"платёж по графику"})); if(k.late && k.nsum>0){ F.push({d:td, v:-k.nsum, t:"cr", late:true, r, n:"Кредит «"+r.title+"»", s:"просрочен"}); } }
    else if(k.next && k.nsum>0.004 && k.next<=end){ F.push({d:k.next<td?td:k.next, v:-k.nsum, t:"cr", r, n:"Карта «"+r.title+"»", s:"минимальный платёж"}); } crN0++; });
  pfArr("debts").forEach(x=>{ const left=dbLeft(x); if(left<=0.004 || x.side!==DB_OUT) return; const d=x.due||""; if(!d || d>end) return; F.push({d:d<td?td:d, v:-left, t:"db", late:d<td, x, n:"Долг: "+(x.name||"—"), s:d<td?"срок прошёл "+fd(d):"вернуть до "+fd(d)}); });
  const a90=pvdAdd(td,-90), L=pfArr("pother").filter(x=>x.date>a90 && x.date<=td && pvKind(x)!=="inc" && !crPo.has(x.id) && !String(x.id).startsWith("oz-")), daily=r2(L.reduce((a,x)=>a+(+x.sum||0),0)/90);
  const days=pvdDays(td, end), bal=(typeof mnCashNow==="function"&&mnCashNow())||getPrefs().cashNow, b0=bal && +bal.s ? +bal.s : null; let c=0, minV=0, minD="", gap="";
  const S=days.map(d=>{ const fl=F.filter(x=>x.d===d), inn=fl.filter(x=>x.v>0).reduce((a,x)=>a+x.v,0), out=fl.filter(x=>x.v<0).reduce((a,x)=>a+x.v,0)-daily; c=r2(c+inn+out);
    const b=b0!=null?r2(b0+c):c; if(b<minV){ minV=b; minD=d; } if(!gap && b<0) gap=d; return {d, inn:r2(inn), out:r2(out), cum:c, b}; });
  const wk=[]; for(let i=0;i<S.length;i+=7){ const w=S.slice(i,i+7); wk.push({a:w[0].d, b:w[w.length-1].d, inn:r2(w.reduce((s,x)=>s+x.inn,0)), out:r2(w.reduce((s,x)=>s+x.out,0)), end:w[w.length-1].b}); }
  return {S, F, wk, daily, b0, gap, minV:r2(minV), minD, inn:r2(F.filter(x=>x.v>0).reduce((a,x)=>a+x.v,0)), out:r2(F.filter(x=>x.v<0).reduce((a,x)=>a+x.v,0)-daily*S.length), lateIn:F.filter(x=>x.t==="in"&&x.late).length, end}; }
function pvdCashHtml(C){
  const W=320, H=64, n=C.S.length, vals=C.S.map(x=>x.b), lo=Math.min(0,...vals), hi=Math.max(0,...vals)||1, Y=v=>4+(hi-v)/((hi-lo)||1)*(H-8), X=i=>i*(W/(n-1||1));
  const p=C.S.map((x,i)=>(i?"L":"M")+X(i).toFixed(1)+" "+Y(x.b).toFixed(1)).join(" ");
  const st=C.gap?`<span class="pvdbad">${pvIco("alert")}Кассовый разрыв с ${fd(C.gap).slice(0,5)}${C.b0==null?"":""}</span>`:`<span class="pvdok">✓ разрыва не видно</span>`;
  return `<div class="pvdcard pvdcash"><div class="pvdch-h"><div><b>Деньги на 30 дней</b><small>${C.b0!=null?`остаток на счетах ${fm(C.b0)} ₽ · `:""}${st}</small></div><button type="button" class="btn ghost sm" data-pvdc="bal">${pvIco("wallet")}${C.b0!=null?"Остаток":"Указать остаток"}</button></div>
    <svg class="pvdcsv" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" class="z"/><path d="${p}" class="${C.gap?"bad":"ok"}"/></svg>
    <div class="pvdwk">${C.wk.map((w,i)=>`<button type="button" class="pvdw" data-pvdw="${i}"><span>${fd(w.a).slice(0,5)}–${fd(w.b).slice(0,5)}</span><em class="pos">${w.inn?"+"+pvdK(w.inn):"—"}</em><em class="neg">${w.out?pvdK(w.out):"—"}</em><b class="${w.end<0?"neg":""}">${pvdK(w.end)}</b></button>`).join("")}</div>
    <small class="pvdfoot">Придут оплаты накладных (за вычетом налога, по тому, как обычно платит заказчик) · уйдут кредиты, долги со сроком и обычные траты ≈ ${fm(C.daily)} ₽ в день (среднее за 90 дней).${C.b0==null?" Без остатка на счетах — итог от нуля.":""}</small></div>`; }
function pvdCashCard(wi){ const C=pvdCash(), w=C.wk[wi]; if(!w) return; const L=C.F.filter(x=>x.d>=w.a && x.d<=w.b).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:b.v-a.v), nd=pvdDiff(w.a,w.b)+1;
  CARD_RE=()=>pvdCashCard(wi);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Деньги на 30 дней</div><h3>${fd(w.a)} – ${fd(w.b)}</h3><div class="dc-sub">Придёт +${fm(w.inn)} ₽ · уйдёт ${pvMoney(w.out,true)} ₽ · ${C.b0!=null?"остаток к концу недели":"итог с сегодняшнего дня"} ${pvMoney(w.end,true)} ₽</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvddl">${L.map((x,i)=>`<button type="button" class="pvddr" data-pvdcf="${i}"><span>${esc(x.n)}<small>${fd(x.d)} · ${esc(x.s)}</small></span><em class="${x.v<0?"neg":"pos"}">${pvMoney(x.v,true)}</em><i aria-hidden="true">›</i></button>`).join("")}
    <div class="pvddr st"><span>Обычные траты (в среднем)<small>${nd} ${plural(nd,["день","дня","дней"])} × ${fm(C.daily)} ₽</small></span><em class="neg">${pvMoney(-r2(C.daily*nd),true)}</em></div></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvd-d"); d.addEventListener("click", e=>{ const b=e.target.closest("[data-pvdcf]"); if(!b) return; const x=L[+b.dataset.pvdcf]; if(!x) return;
    if(x.j) docCard(x.j, false); else if(x.r){ pvCloseCard(); crGo(x.r.id); } else if(x.x){ pvCloseCard(); PV().v="debt"; PV().dv=""; saveLocal(); pvDraw(); } }); }
function pvdBalOpen(){ const b=getPrefs().cashNow||{};
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Деньги на 30 дней</div><h3>Остаток на счетах</h3><div class="dc-sub">Сколько сейчас денег на всех счетах и в кассе. Тогда прогноз покажет, хватит ли денег каждый день, и найдёт кассовый разрыв.</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvform"><label class="pvsum"><span>Остаток</span><input id="pvd-bal" data-money inputmode="decimal" placeholder="0" value="${b.s?esc(pvGrp(String(b.s))):""}" autocomplete="off"><em>₽</em></label>${b.d?`<p class="muted">Указан ${fd(b.d)}.</p>`:""}
    <div class="pvea"><button type="button" class="btn pri" data-pvdb="save">Сохранить</button><button type="button" class="btn ghost" data-dc="close">Отмена</button><span style="flex:1"></span>${b.s?`<button type="button" class="btn ghost danger" data-pvdb="off">Убрать</button>`:""}</div></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvi-d");
  const go=off=>{ const v=off?0:+num($("#pvd-bal").value)||0, p=getPrefs(); if(v) p.cashNow={s:r2(v), d:todayISO()}; else delete p.cashNow; setPrefs(p,true); pvCloseCard(); pvFinDraw(); toast("ok", v?"Остаток сохранён":"Остаток убран", v?fm(v)+" ₽":""); };
  d.addEventListener("click", e=>{ const x=e.target.closest("[data-pvdb]"); if(x) go(x.dataset.pvdb==="off"); });
  d.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.id==="pvd-bal"){ e.preventDefault(); go(false); } });
  setTimeout(()=>{ const s=$("#pvd-bal"); if(s){ s.focus(); s.select(); } }, 60); }

/* ---------- бюджеты по категориям ---------- */
function pvdCatSpend(a, b){ const m={}; pfArr("pother").forEach(x=>{ if(x.date<a || x.date>b || pvKind(x)!=="exp") return; const id=pvCat(x.cat).id; m[id]=(m[id]||0)+(+x.sum||0); }); return m; }
function pvdBudget(mon){
  if(!mon || mon==="all") return `<div class="pvdcard pvdbud"><div class="pvdch-h"><b>Бюджет расходов</b></div><p class="muted pvdempty">Бюджеты считаются по месяцам — выберите один месяц в «Периоде».</p></div>`;
  const a=mon+"-01", b=jIso(new Date(+mon.slice(0,4), +mon.slice(5,7), 0)), td=todayISO(), dim=+b.slice(8), cur=mon===td.slice(0,7), el=cur?+td.slice(8):dim;
  const now=pvdCatSpend(a,b), avg={}; for(let k=1;k<=3;k++){ const pm=pvShift(mon,-k), s=pvdCatSpend(pm+"-01", jIso(new Date(+pm.slice(0,4), +pm.slice(5,7), 0))); Object.keys(s).forEach(id=>{ avg[id]=(avg[id]||0)+s[id]/3; }); }
  const bud=getPrefs().pvBud||{}, ids=[...new Set(Object.keys(now).concat(Object.keys(bud).filter(id=>+bud[id]>0)))];
  const rows=ids.map(id=>{ const c=pvCat(id), s=r2(now[id]||0), bg=+bud[id]||0, av=r2(avg[id]||0), fc=cur&&el>0?r2(s/el*dim):s, ref=bg||av;
    const st=bg&&s>bg?"over":bg&&fc>bg*1.02?"risk":!bg&&av>0&&fc>av*1.3&&fc-av>3000?"up":""; return {c, s, bg, av, fc, ref, st}; }).sort((x,y)=>(y.st?1:0)-(x.st?1:0)||y.s-x.s);
  const lim=+(getPrefs().perLim||0), T=pvFinTot(a,b), pfc=cur&&el>0?r2(T.P/el*dim):T.P;
  const bar=(s, ref, st)=>`<i class="pvdbb ${st}"><i style="--w:${ref?Math.min(100,s/ref*100):s>0?100:0}%"></i></i>`;
  const txt=r=>r.st==="over"?`перерасход ${fm(r2(r.s-r.bg))} ₽`:r.st==="risk"?`к концу месяца ≈ ${fm(r.fc)} из ${fm(r.bg)}`:r.st==="up"?`больше обычного: в среднем ${fm(r.av)}`:r.bg?`из ${fm(r.bg)} ₽`:r.av?`обычно ≈ ${fm(r.av)} ₽`:"";
  return `<div class="pvdcard pvdbud"><div class="pvdch-h"><div><b>Бюджет расходов</b><small>${pvMon(mon)}${cur?` · прошло ${el} из ${dim} дней`:""}</small></div><button type="button" class="btn ghost sm" data-pvdc="bud">${pvIco("target")}Бюджеты</button></div>
    <div class="pvdbl">${rows.length?rows.slice(0,7).map(r=>`<button type="button" class="pvdbr ${r.st}" data-pvf="exp:${esc(r.c.id)}" title="Показать записи «${esc(r.c.n)}»">${pvBubble(r.c)}<span class="pvdbn"><b>${esc(r.c.n)}</b><small>${txt(r)}</small></span><em>${fm(r.s)}</em>${bar(r.s, r.ref, r.st)}</button>`).join(""):`<p class="muted pvdempty">Расходов в этом месяце пока нет.</p>`}
    ${rows.length>7?`<p class="muted pvdmore">и ещё ${rows.length-7} ${plural(rows.length-7,["категория","категории","категорий"])} — в «По категориям»</p>`:""}
    <button type="button" class="pvdbr per ${lim&&T.P>lim?"over":lim&&pfc>lim?"risk":""}" data-pva="lim">${pvBubble(PV_PERC)}<span class="pvdbn"><b>Личные</b><small>${lim?(T.P>lim?"лимит превышен на "+fm(r2(T.P-lim))+" ₽":cur&&pfc>lim?"к концу месяца ≈ "+fm(pfc)+" из "+fm(lim):"из "+fm(lim)+" ₽"):"лимит не задан — нажмите, чтобы задать"}</small></span><em>${fm(T.P)}</em>${bar(T.P, lim, lim&&T.P>lim?"over":lim&&pfc>lim?"risk":"")}</button></div></div>`; }
function pvdBudOpen(){ const FR=pvFinR(), mon=FR.mon&&FR.mon!=="all"?FR.mon:todayISO().slice(0,7), bud=Object.assign({}, getPrefs().pvBud||{}), avg={};
  for(let k=1;k<=3;k++){ const pm=pvShift(mon,-k), s=pvdCatSpend(pm+"-01", jIso(new Date(+pm.slice(0,4), +pm.slice(5,7), 0))); Object.keys(s).forEach(id=>{ avg[id]=(avg[id]||0)+s[id]/3; }); }
  const cats=pvCats().filter(c=>c.k!=="inc");
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Расходы и доходы</div><h3>Бюджеты на месяц</h3><div class="dc-sub">Сколько вы готовы тратить в месяц по каждой категории. Пусто — без бюджета (сайт сравнит со средним за 3 месяца).</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="pvdbe">${cats.map(c=>`<label class="pvdbe-r">${pvBubble(c)}<span><b>${esc(c.n)}</b><small>${avg[c.id]?"в среднем "+fm(r2(avg[c.id]))+" ₽":"трат не было"}</small></span><input data-money inputmode="decimal" data-pvdbud="${esc(c.id)}" value="${+bud[c.id]?esc(pvGrp(String(bud[c.id]))):""}" placeholder="—" autocomplete="off"><em>₽</em></label>`).join("")}</div>
    <div class="pvea"><button type="button" class="btn pri" data-pvdbs="save">Сохранить</button><button type="button" class="btn ghost" data-pvdbs="avg" title="Вписать в пустые поля средние траты за 3 месяца">Подставить средние</button><button type="button" class="btn ghost" data-dc="close">Отмена</button></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvi-d");
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-pvdbs]"); if(!b) return;
    if(b.dataset.pvdbs==="avg"){ d.querySelectorAll("[data-pvdbud]").forEach(i=>{ const v=avg[i.dataset.pvdbud]; if(!i.value && v>0){ i.value=String(Math.ceil(v/100)*100); i.dispatchEvent(new Event("input",{bubbles:true})); } }); return; }
    const o={}; d.querySelectorAll("[data-pvdbud]").forEach(i=>{ const v=+num(i.value)||0; if(v>0) o[i.dataset.pvdbud]=r2(v); });
    const p=getPrefs(); if(Object.keys(o).length) p.pvBud=o; else delete p.pvBud; setPrefs(p,true); pvCloseCard(); pvFinDraw(); toast("ok","Бюджеты сохранены", Object.keys(o).length+" "+plural(Object.keys(o).length,["категория","категории","категорий"])); }); }

/* ---------- требует внимания ---------- */
function pvdAttn(T, P, C){
  const td=todayISO(), A=[]; PVD.go={};
  const add=(k, lvl, ic, t, s, v, fn)=>{ PVD.go[k]=fn; A.push({k, lvl, ic, t, s, v}); };
  const old=D.journal.filter(j=>j.snap && !isArch(j) && j.date<=pvdAdd(td,-30)).map(j=>({j, p:payOf(j)})).filter(x=>x.p.left>0.004);
  if(old.length) add("old","err","alert","Не оплачено дольше 30 дней", old.length+" "+plural(old.length,["накладная","накладные","накладных"])+" · самая старая "+fd(old.reduce((a,x)=>x.j.date<a?x.j.date:a, td)), r2(old.reduce((a,x)=>a+x.p.left,0)), ()=>pfDetail("old30"));
  const mid=D.journal.filter(j=>j.snap && !isArch(j) && j.date<=pvdAdd(td,-11) && j.date>pvdAdd(td,-30)).map(j=>({j, p:payOf(j)})).filter(x=>x.p.left>0.004);
  if(mid.length) add("mid","warn","clock","Ждём оплату 11–30 дней", mid.length+" "+plural(mid.length,["накладная","накладные","накладных"]), r2(mid.reduce((a,x)=>a+x.p.left,0)), ()=>pfDetail("debt"));
  if(P.missN) add("miss","warn","box","Нет закупочной цены", P.missN+" "+plural(P.missN,["накладная","накладные","накладных"])+" за период — прибыль неточная", P.missRev, ()=>{ const FR=pvFinR(); tabBackFrom("Прибыль", ()=>zkpGoMiss(FR.d1, FR.d2, FR.R.all?"за всё время":"за "+FR.R.lab.toLowerCase())); });
  const neg=T.DL.filter(x=>!x.miss && x.p<0); if(neg.length) add("neg","err","trend","Накладные в минус", neg.length+" "+plural(neg.length,["накладная","накладные","накладных"])+" — проверьте закупку и цену", r2(neg.reduce((a,x)=>a+x.p,0)), ()=>pvFlowCard("doc",{f:"neg", c:""}));
  const low=T.DL.filter(x=>!x.miss && x.p>=0 && x.pay.tot>0 && x.p/x.pay.tot<0.05); if(low.length) add("low","warn","trend","Почти без прибыли (маржа < 5%)", low.length+" "+plural(low.length,["накладная","накладные","накладных"]), r2(low.reduce((a,x)=>a+x.p,0)), ()=>pvFlowCard("doc",{f:"", c:""}));
  (typeof crOpen==="function"?crOpen():[]).forEach(r=>{ let k; try{ k=crCalc(r); }catch(e){ return; } if(typeof crRub==="function" && !crRub(crObj(r))) return; if(!k.next || !(k.nsum>0.004)) return; const n=pvdDiff(td,k.next); if(n>10) return;
    add("cr-"+r.id, n<0?"err":n<=3?"warn":"info","bank",(n<0?"Просрочен платёж: ":"Платёж: ")+r.title, crDt(k.next)+" · "+crWhen(k.next), -k.nsum, ()=>crGo(r.id)); });
  pfArr("debts").forEach(x=>{ const left=dbLeft(x); if(left<=0.004 || !x.due) return; const n=pvdDiff(td,x.due); if(n>10) return; const out=x.side===DB_OUT;
    add("db-"+x.id, n<0?"err":"warn","deal",(out?"Вернуть долг: ":"Должны вернуть: ")+(x.name||"—"), (n<0?"срок прошёл ":"до ")+fd(x.due), out?-left:left, ()=>{ PV().v="debt"; PV().dv=""; saveLocal(); pvDraw(); }); });
  if(C.gap) add("gap","err","wallet","Кассовый разрыв", "с "+fd(C.gap)+" денег может не хватить · минимум "+fd(C.minD).slice(0,5), C.minV, ()=>{ const el=$("#pv-fin .pvdcash"); if(el){ el.scrollIntoView({behavior:"smooth", block:"center"}); el.classList.remove("pvdflash"); void el.offsetWidth; el.classList.add("pvdflash"); } });
  const lim=+(getPrefs().perLim||0); if(lim && T.P>lim) add("lim","warn","user","Личные траты выше лимита", "лимит "+fm(lim)+" ₽", -r2(T.P-lim), ()=>pvdKpiCard("per"));
  const rk={err:0, warn:1, info:2}; A.sort((a,b)=>rk[a.lvl]-rk[b.lvl]);
  return `<div class="pvdcard pvdatt"><div class="pvdch-h"><div><b>Требует внимания</b><small>${A.length?A.filter(x=>x.lvl==="err").length+" важных · "+A.length+" всего":"всё спокойно"}</small></div></div>
    <div class="pvdal">${A.length?A.map((x,i)=>`<button type="button" class="pvda ${x.lvl}" data-pvdatt="${esc(x.k)}" style="--d:${Math.min(i,8)*30}ms"><span class="pvdai">${pvIco(x.ic)}</span><span class="pvdan"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.v?`<em class="${x.v<0?"neg":""}">${pvdK(x.v)}</em>`:""}<i aria-hidden="true">›</i></button>`).join(""):`<div class="pvdcalm">${pvIco("leaf","big")}<b>Ничего срочного</b><small>Нет просроченных оплат, накладных в минус и платежей в ближайшие дни.</small></div>`}</div></div>`; }

/* ---------- день рядом с календарём ---------- */
function pvdDayPanel(T){ const f=PV(), d=f.fday;
  if(!d) return `<aside class="pvdp"><div class="pvdp-e">${pvIco("cal","big")}<b>Выберите день</b><small>Операции дня появятся здесь. Пустой день — сразу новая запись.</small></div></aside>`;
  const L=T.L.filter(x=>x.date===d), G=T.DL.filter(x=>x.date===d), S=k=>r2(L.filter(x=>pvKind(x)===k).reduce((a,x)=>a+(+x.sum||0),0)), dp=r2(G.reduce((a,x)=>a+x.p,0)), net=r2(dp+S("inc")-S("exp")-S("per"));
  const ren=h=>h.replace(/data-pvdoc=/g,"data-pvddoc=").replace(/data-pvx=/g,"data-pvpx=");
  return `<aside class="pvdp" aria-label="Операции за ${esc(fd(d))}"><div class="pvdp-h"><div><small>${d===todayISO()?"сегодня":esc(PV_DOW[pvIsoD(d).getDay()]||"")}</small><b>${esc(pvDay(d).split(",")[0])}</b></div><em class="${net<0?"neg":"pos"}">${pvMoney(net,true)} ₽</em><button type="button" class="pvdp-x" data-pvday="${d}" aria-label="Снять выбор дня">×</button></div>
    <div class="pvdp-s">${G.length?`<span>накладные <b class="${dp<0?"neg":"pos"}">${pvMoney(dp,true)}</b></span>`:""}${S("inc")?`<span>доходы <b class="pos">+${fm(S("inc"))}</b></span>`:""}${S("exp")?`<span>расходы <b class="neg">−${fm(S("exp"))}</b></span>`:""}${S("per")?`<span>личные <b class="per">−${fm(S("per"))}</b></span>`:""}</div>
    <div class="pvdp-l">${G.length||L.length?ren(G.map(pvDocRow).join("")+L.map(x=>pvItRow(x)).join("")):`<p class="muted pvdempty">В этот день записей нет.</p>`}</div>
    <div class="pvdp-a"><button type="button" data-pvdadd="exp" class="exp">− Расход</button><button type="button" data-pvdadd="inc" class="inc">+ Доход</button><button type="button" data-pvdadd="per" class="per">Личное</button></div></aside>`; }

/* ---------- таблица операций с быстрой правкой ---------- */
const PVDT_S=[["d","Дата"],["k","Вид"],["c","Категория"],["n","На что"],["s","Сумма"]];
function pvdTable(L, DLs){ const f=PV(), s=f.ts||"d", dir=f.td==="a"?1:-1;
  const R=L.map(x=>{ const k=pvKind(x), c=pvCatOf(x), v=(k==="inc"?1:-1)*(+x.sum||0); return {x, d:x.date, k, kl:k==="inc"?"Доход":k==="per"?"Личное":"Расход", c:k==="per"?"—":c.n, cc:c, n:x.note||c.n, v, by:x.by||""}; })
    .concat(DLs.map(x=>({j:x, d:x.date, k:"doc", kl:"Накладная", c:cusNm(x.j.customerId)||"Заказчик", n:"№ "+x.j.number+(x.st==="paid"?" · оплачена":x.st==="part"?" · частично":" · ждём оплату")+(x.miss?" · без закупки":""), v:x.p, by:""})));
  const key={d:r=>r.d, k:r=>r.kl, c:r=>String(r.c).toLowerCase(), n:r=>String(r.n).toLowerCase(), s:r=>r.v}[s]||(r=>r.d);
  R.sort((a,b)=>{ const A=key(a), B=key(b); return (A<B?-1:A>B?1:0)*dir || (a.d<b.d?1:-1); });
  const tot=r2(R.reduce((a,r)=>a+r.v,0));
  if(!R.length) return `<div class="pvempty">${pvIco("receipt","big")}<b>Здесь записей нет</b><small>Измените фильтр или день.</small></div>`;
  return `<div class="pvdtw"><table class="pvdt"><thead><tr>${PVDT_S.map(([k,l])=>`<th class="${k==="s"?"num":""}${s===k?" on":""}" aria-sort="${s===k?(dir>0?"ascending":"descending"):"none"}"><button type="button" data-pvdts="${k}">${l}${s===k?`<i>${dir>0?"↑":"↓"}</i>`:""}</button></th>`).join("")}<th class="by">Кто</th></tr></thead>
    <tbody>${R.map(r=>r.j?`<tr class="k-doc" data-pvddoc="${esc(r.j.j.id)}" tabindex="0"><td>${fd(r.d).slice(0,5)}</td><td><span class="pvdtk doc">${r.kl}</span></td><td class="c">${esc(r.c)}</td><td class="n">${esc(r.n)}</td><td class="num ${r.v<0?"neg":"pos"}">${pvMoney(r.v,true)}</td><td class="by"></td></tr>`
      :`<tr class="k-${r.k}" data-pvdrow="${esc(r.x.id)}"><td><button type="button" class="pvdte" data-pvdte="date">${fd(r.d).slice(0,5)}</button></td><td><span class="pvdtk ${r.k}">${r.kl}</span></td><td class="c">${r.k==="per"?`<span class="muted">—</span>`:`<button type="button" class="pvdte" data-pvdte="cat">${pvBubble(r.cc)}${esc(r.c)}</button>`}</td><td class="n"><button type="button" class="pvdte" data-pvdte="note">${esc(r.n)}</button></td><td class="num"><button type="button" class="pvdte ${r.v<0?"neg":"pos"}" data-pvdte="sum">${pvMoney(r.v,true)}</button></td><td class="by"><span>${esc(r.by)}</span><button type="button" class="pvdtx" data-pvx="${esc(r.x.id)}" title="Открыть запись" aria-label="Открыть запись">›</button></td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="4">${R.length} ${plural(R.length,["строка","строки","строк"])} · итого</td><td class="num ${tot<0?"neg":"pos"}">${pvMoney(tot,true)}</td><td></td></tr></tfoot></table></div>
    <p class="muted pvdhint">Нажмите на дату, категорию, «на что» или сумму, чтобы поправить прямо в таблице. Enter — сохранить, Esc — отмена.</p>`; }
function pvdEdStart(cell){ const tr=cell.closest("[data-pvdrow]"), x=pfArr("pother").find(y=>y.id===tr.dataset.pvdrow); if(!x) return; const k=cell.dataset.pvdte, kind=pvKind(x);
  PVD.ed={id:x.id, k}; let h="";
  if(k==="note") h=`<input class="pvdti" data-pvdti maxlength="200" value="${esc(x.note||"")}" autocomplete="off">`;
  else if(k==="sum") h=`<input class="pvdti num" data-pvdti data-money inputmode="decimal" value="${esc(pvGrp(String(+x.sum||0)))}" autocomplete="off">`;
  else if(k==="date") h=`<input class="pvdti" data-pvdti type="date" value="${esc(x.date)}">`;
  else if(k==="cat"){ const cs=pvCats().filter(c=>c.k===kind || c.k==="both" || !c.k); h=`<select class="pvdti" data-pvdti data-native>${cs.map(c=>`<option value="${esc(c.id)}"${pvCat(x.cat).id===c.id?" selected":""}>${esc(c.n)}</option>`).join("")}</select>`; }
  cell.outerHTML=`<span class="pvdtw-e" data-noarrow>${h}</span>`; const i=tr.querySelector("[data-pvdti]"); if(i){ i.focus(); if(i.select) try{ i.select(); }catch(e){} } }
function pvdEdSave(i, cancel){ const E=PVD.ed; if(!E) return; PVD.ed=null; const x=pfArr("pother").find(y=>y.id===E.id); if(!x || cancel){ pvFinDraw(); return; }
  const v=i.value, old={note:x.note, sum:x.sum, date:x.date, cat:x.cat, catName:x.catName}; let what="";
  if(E.k==="note"){ const t=v.trim(); if(!t || t===x.note){ pvFinDraw(); return; } x.note=t; what="«на что»: "+t; }
  else if(E.k==="sum"){ const s=r2(+num(v)||0); if(!(s>0)){ toast("err","Впишите сумму больше нуля",""); pvFinDraw(); return; } if(s===r2(+x.sum||0)){ pvFinDraw(); return; } x.sum=String(s); what="сумма "+fm(s)+" ₽"; }
  else if(E.k==="date"){ if(!/^\d{4}-\d\d-\d\d$/.test(v) || v===x.date){ pvFinDraw(); return; } x.date=v; what="дата "+fd(v); }
  else if(E.k==="cat"){ if(!pvCatOk()){ toast("info","Категории пока не сохраняются","Нужен новый скрипт таблицы."); pvFinDraw(); return; } const c=pvCat(v); if(c.id===pvCat(x.cat).id){ pvFinDraw(); return; } x.cat=c.id; x.catName=c.n; what="категория «"+c.n+"»"; }
  x.upd=new Date().toISOString(); x.updBy=curUser(); dirty("pother", x.id); logEv("Прибыль","Изменена запись (быстрая правка): "+(x.note||"")+" — "+what); saveLocal(); drawProfit();
  toast("ok","Сохранено", what, {action:{label:"Отменить", fn:()=>{ UNDO.paused++; try{ Object.assign(x, old); x.upd=new Date().toISOString(); x.updBy=curUser(); dirty("pother", x.id); } finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); } saveLocal(); drawProfit(); toast("info","Вернул",""); }}});
  setTimeout(()=>{ const r=document.querySelector(`#pv-fin [data-pvdrow="${x.id}"]`); if(r) r.classList.add("fresh"); }, 30); }

/* ---------- ИИ-анализ ---------- */
function pvdAiData(FR0){ const FR=FR0||pvFinR(), d1=FR.d1==="0000"?pvdAdd(todayISO(),-365):FR.d1, d2=FR.d2==="9999"?todayISO():FR.d2, T=pvFinTot(d1,d2), P=pvdProfit(T), mon=FR.mon;
  const months=[]; const base=(mon&&mon!=="all"?mon:todayISO().slice(0,7)); for(let k=5;k>=0;k--){ const m=pvShift(base,-k), a=m+"-01", b=jIso(new Date(+m.slice(0,4), +m.slice(5,7), 0)), t=pvFinTot(a,b), docs=t.DL;
    const rev=r2(docs.reduce((s,x)=>s+x.pay.tot,0)); months.push({месяц:m, продажа:rev, прибыль_накладных:t.dp, доходы:t.I, расходы:t.E, личные:t.P, бизнес_заработал:t.B, накладных:t.docs, без_закупки:t.miss, маржа_проц:rev?Math.round(t.dp/rev*1000)/10:null, расходы_по_категориям:Object.fromEntries(Object.entries(pvdCatSpend(a,b)).map(([id,s])=>[pvCat(id).n, r2(s)]))}); }
  const docs=D.journal.filter(j=>j.snap && !isArch(j) && j.date>=d1 && j.date<=d2).map(docProfit);
  const byC={}; docs.forEach(x=>{ const k=x.j.customerId, o=byC[k]=byC[k]||{заказчик:cusNm(k)||"—", накладных:0, продажа:0, закупка:0, прибыль:0, без_закупки:0, не_оплачено:0}; o.накладных++; o.продажа=r2(o.продажа+x.rev); o.закупка=r2(o.закупка+x.cost); o.прибыль=r2(o.прибыль+x.profit-x.exp); if(x.miss) o.без_закупки++; o.не_оплачено=r2(o.не_оплачено+payOf(x.j).left); });
  Object.values(byC).forEach(o=>{ o.маржа_проц=o.продажа?Math.round(o.прибыль/o.продажа*1000)/10:null; });
  const byP={}; docs.forEach(x=>x.lines.forEach(l=>{ const n=(l.l.name||"").trim()||"?", o=byP[n]=byP[n]||{товар:n, кол:0, продажа:0, закупка:0, есть_закупка:true}; o.кол=r2(o.кол+(+l.l.qty||0)); o.продажа=r2(o.продажа+(+l.l.sum||+l.l.net||0)); if(l.c==null) o.есть_закупка=false; else o.закупка=r2(o.закупка+(l.cu!=null?l.cu:l.c)*(+l.l.qty||0)); }));
  const prods=Object.values(byP).sort((a,b)=>b.продажа-a.продажа).slice(0,30).map(o=>Object.assign(o,{маржа_проц:o.есть_закупка&&o.продажа?Math.round((o.продажа-o.закупка)/o.продажа*1000)/10:null}));
  const unpaid=D.journal.filter(j=>j.snap && !isArch(j)).map(j=>({j,p:payOf(j)})).filter(x=>x.p.left>0.004).map(x=>({заказчик:cusNm(x.j.customerId), номер:x.j.number, дата:x.j.date, дней:daysSince(x.j.date), осталось:x.p.left})).sort((a,b)=>b.дней-a.дней).slice(0,40);
  const neg=docs.filter(x=>!x.miss && x.profit-x.exp<0).map(x=>({заказчик:cusNm(x.j.customerId), номер:x.j.number, дата:x.j.date, продажа:x.rev, закупка:x.cost, прибыль:r2(x.profit-x.exp)})).slice(0,20);
  const recs=T.L.slice().sort((a,b)=>(+b.sum||0)-(+a.sum||0)).slice(0,60).map(x=>({дата:x.date, вид:pvKind(x)==="inc"?"доход":pvKind(x)==="per"?"личное":"расход", категория:pvKind(x)==="per"?"":pvCat(x.cat).n, на_что:x.note||"", сумма:+x.sum||0}));
  const C=pvdCash(), cr=(typeof crOpen==="function"?crOpen():[]).map(r=>{ try{ const k=crCalc(r); return {название:r.title, вид:k.kind==="card"?"карта":"кредит", валюта:typeof crCu==="function"?crCu(crObj(r)):"₽", долг:k.debt, платёж:k.nsum, дата_платежа:k.next, ставка:crObj(r).rate||""}; }catch(e){ return null; } }).filter(Boolean);
  const dbs=pfArr("debts").filter(x=>dbLeft(x)>0.004).map(x=>({сторона:x.side, кто:x.name, осталось:dbLeft(x), срок:x.due||""}));
  return {сегодня:todayISO(), период:{с:d1, по:d2, название:FR.R.lab}, итоги:{фактическая_прибыль:P.fact, ожидаемая_прибыль:P.expect, предварительная_прибыль:P.prelim, ждём_оплату_прибыль:P.okDue, накладных_без_закупки:P.missN, продажа_без_закупки:P.missRev, обычная_маржа_проц:Math.round(P.M.m*1000)/10, прочие_доходы:T.I, расходы:T.E, личные:T.P, лимит_личных:+(getPrefs().perLim||0)||null, остаётся:P.rest},
    по_месяцам:months, заказчики:Object.values(byC).sort((a,b)=>b.продажа-a.продажа), товары_топ30:prods, накладные_в_минус:neg, неоплаченные:unpaid, крупные_записи:recs, кредиты:cr, долги:dbs,
    деньги_на_счетах:(typeof mnAi==="function"?mnAi():null), деньги_30_дней:{остаток_на_счетах:C.b0, придёт:C.inn, уйдёт:C.out, обычные_траты_в_день:C.daily, разрыв_с:C.gap||null, минимум:C.minV, по_неделям:C.wk}}; }
const PVD_AI_SYS=`Ты — опытный финансовый аналитик малого оптового бизнеса «Фруктовый Дом» (поставки свежих овощей, фруктов, зелени, сухофруктов госзаказчикам и компаниям в Москве; владелец — Даниил, три ИП на АУСН 8% без НДС; закупщик Саид покупает товар на рынке под каждую накладную).
Тебе дают сводку реальных данных сайта за выбранный период (JSON). Сделай анализ по-русски, просто, без жаргона, для владельца, который не бухгалтер.
Правила:
- Опирайся только на эти цифры. Ничего не выдумывай; если данных мало или чего-то нет (например, закупка не вписана) — так и скажи.
- Суммы — в рублях с пробелами по тысячам. Сравнивай с прошлыми месяцами из «по_месяцам».
- Ты только советуешь: ничего не меняешь в данных и не предлагаешь, что ты сам что-то изменишь.
- Если накладных без закупки много, предупреди, что прибыль неточная.
Формат ответа (Markdown, коротко, до ~500 слов):
## Главное
2–3 предложения: как прошёл период и главный вывод.
## Проблемы и риски
Список: неоплаченные долги, накладные в минус, снижение маржи, рост расходов, кассовый разрыв, кредиты — с цифрами.
## Аномалии
Что необычно по сравнению с прошлыми месяцами (категории расходов, заказчики, товары, крупные записи).
## Что сделать
5–7 конкретных шагов: как увеличить прибыль и сократить расходы (какие цены поднять, у каких заказчиков взыскать долг, какие траты урезать) — с ожидаемым эффектом в рублях, где можно посчитать.`;
function pvdAiKey(){ const FR=pvFinR(); return FR.d1+"_"+FR.d2; }
function pvdAiLoad(){ try{ return JSON.parse(localStorage.getItem("frudom-pvai")||"{}")||{}; }catch(e){ return {}; } }
function pvdAiOpen(run){ const FR=pvFinR(), k=pvdAiKey(), saved=pvdAiLoad()[k];
  CARD_RE=()=>pvdAiOpen(false);
  openCard(`<div class="dc-head"><div><div class="dc-kicker">ИИ-анализ · ${esc(FR.R.lab)}</div><h3>Анализ финансов</h3><div class="dc-sub">Claude смотрит реальные данные периода: прибыль, расходы, заказчиков, товары, долги, кредиты и прогноз денег. Только советует — данные не меняет.</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div id="pvd-ai" class="pvdaib"></div>`, true, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("pvd-d","pvdai-d");
  d.addEventListener("click", e=>{ if(e.target.closest("[data-pvdai=run]")){ pvdAiRun(); return; }
    const a=e.target.closest("[data-acdoc]"); if(a){ const j=D.journal.find(y=>y.id===a.dataset.acdoc); if(j) docCard(j,false); return; }
    const c=e.target.closest("[data-accus]"); if(c){ pvLedger(c.dataset.accus); return; } });
  pvdAiDraw(saved);
  if(run || !saved) pvdAiRun(); }
function pvdAiDraw(saved){ const box=$("#pvd-ai"); if(!box) return;
  if(PVD.ai.busy){ box.innerHTML=`<div class="pvdai-w"><span class="pvdai-sp" aria-hidden="true"></span><b>Анализирую данные периода…</b><small>Обычно 20–60 секунд. Окно можно закрыть — анализ сохранится.</small></div>`; return; }
  if(PVD.ai.err){ box.innerHTML=`<div class="pvdai-er"><b>Не получилось</b><small>${esc(PVD.ai.err)}</small><button type="button" class="btn pri sm" data-pvdai="run">Попробовать ещё раз</button></div>`; return; }
  if(!saved){ box.innerHTML=`<div class="pvdai-w"><button type="button" class="btn pri" data-pvdai="run">${pvIco("spark")}Запустить анализ</button></div>`; return; }
  box.innerHTML=`<div class="pvdai-m"><small>Анализ от ${new Date(saved.at).toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}${saved.model?" · "+esc(saved.model):""}</small><button type="button" class="btn ghost sm" data-pvdai="run">${pvIco("spark")}Обновить</button></div><div class="pvdai-t acmd">${acMd(saved.t)}</div>`; }
async function pvdAiRun(){ if(PVD.ai.busy) return; if(!online()){ PVD.ai.err="Нет связи с таблицей — нужен интернет."; pvdAiDraw(); return; }
  const k=pvdAiKey(); PVD.ai={busy:true}; pvdAiDraw();
  try{ const data=pvdAiData(), txt=JSON.stringify(data).slice(0,90000), model="claude-sonnet-5-5";
    const j=await apiFetch(API_URL,{method:"POST", tmo:300000, body:JSON.stringify({key:pass(), user:curUser(), action:"aiChat", model, think:2048, system:PVD_AI_SYS, msgs:JSON.stringify([{role:"user", content:"Данные за период «"+data.период.название+"» ("+data.период.с+" — "+data.период.по+"):\n```json\n"+txt+"\n```\nСделай анализ по формату."}])})});
    const t=(j.content||[]).filter(c=>c.type==="text").map(c=>c.text).join("").trim(); if(!t) throw new Error("пустой ответ");
    const all=pvdAiLoad(); all[k]={at:Date.now(), t, model:j.model||model}; const ks=Object.keys(all).sort((a,b)=>all[b].at-all[a].at); ks.slice(12).forEach(x=>delete all[x]);
    try{ localStorage.setItem("frudom-pvai", JSON.stringify(all)); }catch(e){}
    PVD.ai={busy:false}; logEv("Прибыль","ИИ-анализ расходов и доходов: "+pvFinR().R.lab); pvdAiDraw(all[k]); if(!$("#pvd-ai")) toast("ok","ИИ-анализ готов","Откройте «ИИ-анализ» в «Расходы и доходы».");
  }catch(e){ const m=e.message||String(e); PVD.ai={busy:false, err: m==="unknown action"?"Скрипт таблицы старый — обновите Code.gs (нужна версия 38).":m==="nokey"?"Не вставлен ключ Claude: «Данные» → «ИИ».":m==="badkey"?"Ключ Claude не подходит — проверьте в «Данные» → «ИИ».":m==="forbidden"?"ИИ-анализ доступен только Даниилу.":m}; pvdAiDraw(); }
  if(PVD.ai.err){ const e=PVD.ai.err; setTimeout(()=>{ if(PVD.ai.err===e) PVD.ai.err=""; }, 30000); } }

/* ---------- нажатия ---------- */
function pvdClick(e){ const t=e.target;
  const k=t.closest("[data-pvdk]"); if(k){ pvdKpiCard(k.dataset.pvdk); return true; }
  const ch=t.closest("[data-pvdch]"); if(ch){ PV().ch=ch.dataset.pvdch; saveLocal(); pvFinDraw(); return true; }
  const at=t.closest("[data-pvdatt]"); if(at){ const fn=PVD.go[at.dataset.pvdatt]; if(fn) fn(); return true; }
  const c=t.closest("[data-pvdc]"); if(c){ const v=c.dataset.pvdc; if(v==="bal"){ if(typeof mnCashNow==="function" && mnCashNow()){ PV().v="money"; saveLocal(); pvDraw(); window.scrollTo({top:0, behavior:"smooth"}); } else pvdBalOpen(); } else if(v==="bud") pvdBudOpen(); return true; }
  const w=t.closest("[data-pvdw]"); if(w){ pvdCashCard(+w.dataset.pvdw); return true; }
  if(t.closest("[data-pvdai]")){ pvdAiOpen(false); return true; }
  const lt=t.closest("[data-pvdlt]"); if(lt){ PV().lt=lt.dataset.pvdlt; saveLocal(); pvFinDraw(); return true; }
  const ts=t.closest("[data-pvdts]"); if(ts){ const f=PV(), s=ts.dataset.pvdts; if(f.ts===s) f.td=f.td==="a"?"d":"a"; else { f.ts=s; f.td=s==="c"||s==="n"||s==="k"?"a":"d"; } saveLocal(); pvFinDraw(); return true; }
  const te=t.closest("[data-pvdte]"); if(te){ pvdEdStart(te); return true; }
  if(t.closest("[data-pvdti]")) return true;
  const ad=t.closest("[data-pvdadd]"); if(ad){ pvItemOpen(null, ad.dataset.pvdadd, PV().fday||undefined); return true; }
  const dd=t.closest("[data-pvddoc]"); if(dd){ const j=D.journal.find(y=>y.id===dd.dataset.pvddoc); if(j) docCard(j,false); return true; }
  const px=t.closest("[data-pvpx]"); if(px){ const it=pfArr("pother").find(y=>y.id===px.dataset.pvpx); if(it) pvItemOpen(it); return true; }
  const sv=t.closest(".pvdsvgw"); if(sv && PVD.S && PVD.tip>=0){ const s=PVD.S[PVD.tip], f=PV(), FR=pvFinR(); if(s && FR.mon && FR.mon!=="all"){ f.fv="cal"; f.fday=s.d; pvFoOpen("list", true); saveLocal(); pvFinDraw(); setTimeout(()=>{ const c=$("#pv-fin .pvdcw"); if(c) c.scrollIntoView({behavior:"smooth", block:"start"}); }, 40); } return true; }
  return false; }
function pvdKey(e){ const i=e.target;
  if(i.matches && i.matches("[data-pvdti]")){ if(e.key==="Enter"){ e.preventDefault(); pvdEdSave(i); } else if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); pvdEdSave(i, true); } return; }
  if((e.key==="Enter"||e.key===" ") && i.matches && i.matches("[data-pvdk], tr[data-pvddoc]")){ e.preventDefault(); i.click(); } }
function pvdBlur(e){ const i=e.target; if(i.matches && i.matches("[data-pvdti]") && PVD.ed) setTimeout(()=>{ if(PVD.ed && document.activeElement!==i) pvdEdSave(i); }, 120); }

/* ===== Акт сверки взаимных расчётов с заказчиком (01.12.2026, просьба Даниила) =====
   «Заказчики и цены» → кнопка «Акт сверки» (только admin — нужны оплаты из «Прибыли»).
   Окно: ИП, подразделение, договор, период → «Открыть акт» → обычный просмотр (#pv): «Печать», «Скачать PDF», «С печатью и подписью».
   Продажи — накладные (не архив) этого ИП и заказчика; оплаты — платежи банка, разнесённые по этим накладным (дата и сумма платежа),
   остальное из отметок «Оплачено» у накладных (дата оплаты). Сальдо > 0 — заказчик должен ИП. Ничего не сохраняет, только читает. */
const AKS={cid:"", sid:"", br:"", ct:"", a:"", b:"", mirror:true, busy:false};
const aksOk = () => !!(me() && me().admin);
function aksCtrOf(j){ const dr=(j.snap&&j.snap.dr)||{}; if(dr.noCtr) return ""; if(dr.contractId) return String(dr.contractId);
  const b=String(dr.basis||"").trim(); if(!b) return ""; const x=(D.contracts||[]).find(c=>c.customerId===j.customerId && c.basis && b.includes(String(c.basis).trim())); return x?x.id:""; }
const aksBase = cid => D.journal.filter(j=>j.snap && !isArch(j) && j.customerId===cid);
function aksDocs(o){ return aksBase(o.cid).filter(j=>j.supplierId===o.sid && (!o.br || ((j.snap.dr||{}).branchId||"")===o.br) && (!o.ct || (o.ct==="-" ? aksCtrOf(j)==="" : aksCtrOf(j)===o.ct))); }
/* все движения: продажи и оплаты (оплаты не больше отмеченного «оплачено» у накладной) */
function aksMoves(o){ const docs=aksDocs(o), ids=new Map(docs.map(j=>[j.id,j])), per={}, out=[], bank=new Map(), man=new Map();
  docs.forEach(j=>out.push({d:j.date, k:"sale", n:String(j.number), s:docTotal(j), id:j.id}));
  (BNK().ops||[]).filter(op=>op.status==="auto"||op.status==="done").forEach(op=>bnDocsOf(op).forEach(u=>{ if(!ids.has(u.id)) return; const a=r2((+u.s||0)+(+u.pre||0)); if(a>0) (per[u.id]=per[u.id]||[]).push({op, a}); }));
  docs.forEach(j=>{ const p=payOf(j); let left=p.s; (per[j.id]||[]).sort((x,y)=>String(x.op.date).localeCompare(String(y.op.date))).forEach(({op,a})=>{ const t=r2(Math.min(a, left)); if(t<=0) return; left=r2(left-t);
      const k=op.id, g=bank.get(k)||{d:op.date||j.date, k:"pay", bank:!/^man-/.test(String(op.id)), s:0, docs:[]}; g.s=r2(g.s+t); g.docs.push(j.number); bank.set(k,g); });
    if(left>0.005){ const d=p.d||j.date, g=man.get(d)||{d, k:"pay", bank:false, s:0, docs:[], nod:!p.d}; g.s=r2(g.s+left); g.docs.push(j.number); man.set(d,g); } });
  out.push(...bank.values(), ...man.values());
  const nk=x=>x.k==="sale"?0:1, nn=x=>+x.n||0;
  return out.sort((x,y)=>String(x.d).localeCompare(String(y.d)) || nk(x)-nk(y) || nn(x)-nn(y)); }
function aksCalc(o){ const M=aksMoves(o), before=M.filter(m=>m.d<o.a), inP=M.filter(m=>m.d>=o.a && m.d<=o.b), sg=m=>m.k==="sale"?m.s:-m.s;
  const open=r2(before.reduce((a,m)=>a+sg(m),0)), deb=r2(inP.filter(m=>m.k==="sale").reduce((a,m)=>a+m.s,0)), cred=r2(inP.filter(m=>m.k==="pay").reduce((a,m)=>a+m.s,0));
  return {open, rows:inP, deb, cred, close:r2(open+deb-cred), docs:aksDocs(o)}; }
/* поступления этого заказчика, которые ещё не разнесены по накладным — в акт не попадают, предупреждаем */
function aksLoose(o){ const c=cus(o.cid)||{}, inn=String(c.inn||"").replace(/\D/g,""); if(!inn) return [];
  return (BNK().ops||[]).filter(op=>String(op.payerInn||"").replace(/\D/g,"")===inn && op.supplierId===o.sid && (op.status==="wait"||op.status==="new"||!op.status) && (op.date||"")<=o.b); }
function aksSups(cid){ const m=new Map(); aksBase(cid).forEach(j=>{ const x=m.get(j.supplierId)||{n:0,last:""}; x.n++; if(j.date>x.last) x.last=j.date; m.set(j.supplierId,x); });
  return [...m.entries()].filter(([id])=>sup(id)&&sup(id).id).sort((a,b)=>b[1].last.localeCompare(a[1].last)); }
function aksDefPer(){ const P=pvRpPresets(); return +todayISO().slice(8,10)<=15 ? P[1] : P[0]; }
rpgReg("aks", { get:()=>({a:AKS.a, b:AKS.b}), set:(a,b)=>{ if(a==="all") return; AKS.a=a; AKS.b=b; aksDraw(); },
  presets:()=>pvRpPresets().filter(p=>p[1]!=="all"), arrows:true, dots:()=>{ try{ return new Set(aksDocs(AKS).map(j=>j.date)); }catch(e){ return new Set(); } } });
async function aksOpen(cid){
  if(!aksOk()){ toast("info","Акт сверки — только у Даниила","Для акта нужны оплаты из «Прибыли»."); return; }
  const c=cus(cid); if(!c || !c.id || isPriv(cid)){ toast("info","Акт сверки","Выберите заказчика с реквизитами."); return; }
  const S=aksSups(cid), p=aksDefPer(); Object.assign(AKS, {cid, sid:(S[0]&&S[0][0])||(AKS.cid===cid?AKS.sid:"")||"", br:"", ct:"", a:p[1], b:p[2]});
  openCard(`<div class="dc-head"><div><div class="dc-kicker">${esc(cusNm(cid))}</div><h3>Акт сверки</h3><div class="dc-sub">взаимных расчётов за период — продажи по накладным и оплаты</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div><div id="aks"></div>`, false, ()=>{});
  const d=$("#fd-dcard"); d.classList.add("aksd");
  d.addEventListener("change", e=>{ const t=e.target; if(!t.dataset || !t.dataset.aks) return; const k=t.dataset.aks;
    if(k==="mirror") AKS.mirror=t.checked; else { AKS[k]=t.value; if(k==="sid"){ AKS.ct=""; } } aksDraw(); });
  d.addEventListener("click", e=>{ const b=e.target.closest("[data-aksgo]"); if(b){ aksShow(); return; } aksHClick(e); });
  aksHLoad(cid);
  aksDraw();
  if(!pfLoaded){ AKS.busy=true; aksDraw(); try{ await loadProfit(true); }catch(e){} AKS.busy=false; aksDraw(); }
}
function aksDraw(){ const box=document.querySelector("#fd-dcard #aks"); if(!box) return; const o=AKS, c=cus(o.cid)||{}, S=aksSups(o.cid);
  if(o.sid && !S.some(([id])=>id===o.sid)) S.push([o.sid,{n:0}]);
  const B=branches(c), base=aksBase(o.cid).filter(j=>j.supplierId===o.sid), brUsed=new Set(base.map(j=>(j.snap.dr||{}).branchId||""));
  const C=(D.contracts||[]).filter(x=>x.customerId===o.cid && (!x.supplierId || x.supplierId===o.sid)), noC=base.some(j=>aksCtrOf(j)==="");
  if(o.ct && o.ct!=="-" && !C.some(x=>x.id===o.ct)) o.ct=""; if(o.br && !B.some(b=>b.id===o.br)) o.br="";
  const ready=!!(o.sid && o.a && o.b && o.a<=o.b), R=ready?aksCalc(o):null, L=ready?aksLoose(o):[];
  const tile=(t,v,s,cls)=>`<div class="aksk ${cls||""}"><span>${t}</span><b>${v}</b>${s?`<small>${s}</small>`:""}</div>`;
  const nS=R?R.rows.filter(m=>m.k==="sale").length:0, nP=R?R.rows.filter(m=>m.k==="pay").length:0, nod=R?R.rows.filter(m=>m.nod).length:0;
  const warn=[];
  if(!S.length) warn.push("У этого заказчика нет накладных — акт будет пустым.");
  if(L.length) warn.push(`Есть ${L.length} ${plural(L.length,["поступление","поступления","поступлений"])} от заказчика на ${fm(L.reduce((a,x)=>a+(+x.sum||0),0))} ₽, не разнесённые по накладным («Прибыль» → «Поступления») — в акт они не попали.`);
  if(nod) warn.push("У части оплат не указана дата — в акте стоит дата накладной.");
  if(!c.inn) warn.push("У заказчика не заполнен ИНН.");
  if(R && R.docs.some(j=>j.date>o.b)) warn.push("Накладные после конца периода в акт не входят.");
  box.innerHTML=`<div class="aksf">
    <label class="f">ИП (поставщик)<select data-aks="sid">${S.length?S.map(([id,x])=>`<option value="${id}"${id===o.sid?" selected":""}>${esc(sup(id).name||"ИП")}${x.n?" · "+x.n+" "+plural(x.n,["накладная","накладные","накладных"]):""}</option>`).join(""):(D.suppliers||[]).map(s=>`<option value="${s.id}"${s.id===o.sid?" selected":""}>${esc(s.name)}</option>`).join("")}</select></label>
    ${B.length?`<label class="f">Подразделение<select data-aks="br"><option value="">Все подразделения</option>${B.map(b=>`<option value="${b.id}"${b.id===o.br?" selected":""}>${esc(b.label||b.fullName||"ОП")}${brUsed.has(b.id)?"":" (накладных нет)"}</option>`).join("")}</select></label>`:""}
    <label class="f">Договор<select data-aks="ct"><option value="">Все договоры</option>${C.map(x=>`<option value="${x.id}"${x.id===o.ct?" selected":""}>${esc(ctrNm(x))}</option>`).join("")}${noC?`<option value="-"${o.ct==="-"?" selected":""}>Без договора</option>`:""}</select></label>
    <div class="f aksper"><span>Период</span>${rpgBar("aks",{k:""})}</div>
  </div>
  <label class="aksm"><input type="checkbox" data-aks="mirror"${o.mirror?" checked":""}> Заполнить и сторону заказчика — их «Приход» и «Оплата»</label>
  ${o.busy?`<p class="muted aksld"><i class="spin"></i> Загружаю оплаты из «Прибыли»…</p>`:""}
  ${R?`<div class="aksks">${tile("Сальдо на "+fd(o.a), fm(R.open)+" ₽", R.open>0?"должен заказчик":R.open<0?"переплата заказчика":"долга нет")}${tile("Продажи", fm(R.deb)+" ₽", nS+" "+plural(nS,["накладная","накладные","накладных"]))}${tile("Оплаты", fm(R.cred)+" ₽", nP+" "+plural(nP,["платёж","платежа","платежей"]))}${tile("Сальдо на "+fd(o.b), fm(R.close)+" ₽", R.close>0?"заказчик должен ИП":R.close<0?"ИП должен заказчику":"долга нет", R.close>0?"due":"")}</div>`:""}
  ${warn.length?`<div class="aksw">${warn.map(w=>`<div>${esc(w)}</div>`).join("")}</div>`:""}
  ${aksHPanel()}
  <div class="dc-acts aksacts">${aksHBtn()}<button type="button" class="btn pri" data-aksgo="1"${R&&!o.busy?"":" disabled"}>Открыть акт сверки</button><span class="muted aksh">Дальше — «Печать» или «Скачать PDF»</span></div>`; }

/* ---------- печатная форма ---------- */
const aksSupShort = s => isIP(s) ? "ИП "+(initials(s.fio||"")||supShort(s.name)) : (s.name||"");
function aksParty(o){ const c=cus(o.cid)||{}, s=sup(o.sid)||{}, b=branches(c).find(x=>x.id===o.br);
  const cn = b ? (b.fullName || ("ОП «"+(b.label||"").replace(/[«»"]/g,"")+"» "+c.name)) : c.name;
  const x=o.ct&&o.ct!=="-" ? (D.contracts||[]).find(y=>y.id===o.ct) : null;
  let ctr=""; if(x && x.basis){ const bs=basisNorm(String(x.basis).trim()); ctr = /^договор/i.test(bs) ? "по договору"+bs.replace(/^договор[а-я]*/i,"") : /^(государственн\S*\s+)?контракт/i.test(bs) ? "по контракту"+bs.replace(/^(государственн\S*\s+)?контракт[а-я]*/i,"") : "по договору "+bs; }
  return {c, s, cn, cInn:(b&&b.inn)||c.inn||"", sn:s.name||"", sShort:aksSupShort(s), ctr}; }
function aksPerTxt(a,b){ if(a.slice(8)==="01" && b===pvMEnd(b.slice(0,7)) && a.slice(0,7)===b.slice(0,7)){ const m=["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"][+a.slice(5,7)-1]; return m+" "+a.slice(0,4)+" г."; }
  return "с "+fd(a)+" по "+fd(b); }
const aksD2 = iso => iso ? fd(iso).slice(0,6)+fd(iso).slice(8) : "";
function aksPages(o, sig){ const R=aksCalc(o), P=aksParty(o), mir=o.mirror, f=v=>v?fm(v):"";
  const doc=m=> m.k==="sale" ? [`Продажа (${m.n} от ${fd(m.d)})`, `Приход (${m.n} от ${fd(m.d)})`] : (t=>[t,t])(`Оплата (${m.bank?"п/п ":""}от ${fd(m.d)})`);
  const row=(L,Rr,cls)=>({L, R:Rr, cls});
  const op=R.open, rows=[row([ "Сальдо начальное","", op>0?f(op):"", op<0?f(-op):"" ], ["Сальдо начальное","", op<0?f(-op):"", op>0?f(op):""], "b")];
  R.rows.forEach(m=>{ const t=doc(m); rows.push(m.k==="sale" ? row([aksD2(m.d), t[0], f(m.s), ""], [aksD2(m.d), t[1], "", f(m.s)]) : row([aksD2(m.d), t[0], "", f(m.s)], [aksD2(m.d), t[1], f(m.s), ""])); });
  rows.push(row(["Обороты за период","", f(R.deb), f(R.cred)], ["Обороты за период","", f(R.cred), f(R.deb)], "b"));
  const cl=R.close; rows.push(row(["Сальдо конечное","", cl>0?f(cl):"", cl<0?f(-cl):""], ["Сальдо конечное","", cl<0?f(-cl):"", cl>0?f(cl):""], "b"));
  const td=(a,i)=>`<td class="${i>=2?"r":i===0?"c":""}">${a[i]?esc(a[i]):"&nbsp;"}</td>`;
  const tr=r=>{ const span=r.cls==="b"&&!r.L[1]&&/^(Сальдо|Обороты)/.test(r.L[0]); const side=(a,on)=>!on ? `<td></td><td></td><td></td><td></td>` : span ? `<td colspan="2" class="b">${esc(a[0])}</td><td class="r b">${a[2]?esc(a[2]):""}</td><td class="r b">${a[3]?esc(a[3]):""}</td>` : [0,1,2,3].map(i=>td(a,i)).join("");
    return `<tr class="${r.cls||""}">${side(r.L,true)}${side(r.R,mir)}</tr>`; };
  const head=`<thead><tr><th colspan="4">По данным ${esc(P.sShort)}, руб.</th><th colspan="4">По данным ${esc(P.cn)}, руб.</th></tr><tr><th class="w1">Дата</th><th>Документ</th><th class="w3">Дебет</th><th class="w3">Кредит</th><th class="w1">Дата</th><th>Документ</th><th class="w3">Дебет</th><th class="w3">Кредит</th></tr></thead>`;
  const sum=v=>`${fm(Math.abs(v))} руб. (${moneyWords(Math.abs(v))})`;
  const fin=(who)=> cl>0 ? `задолженность в пользу ${esc(P.sShort)} ${sum(cl)}.` : cl<0 ? `задолженность в пользу ${esc(P.cn)} ${sum(cl)}.` : `задолженность отсутствует.`;
  const signer = isIP(P.s) ? "Индивидуальный предприниматель" : "Руководитель";
  const k={sig:sig||null};
  const foot=`<div class="aks-fin"><div><p>По данным ${esc(P.sShort)}<br>на ${fd(o.b)} <b>${fin()}</b></p></div><div>${mir?`<p>По данным ${esc(P.cn)}<br>на ${fd(o.b)} <b>${fin()}</b></p>`:""}</div></div>
    <div class="aks-sg"><div><p class="b">От ${esc(P.sShort)}</p><div class="aks-l"><span>${signer}</span><span class="u sgu">&nbsp;${SGI(k)}</span><span>(${esc(initials(P.s.fio||"")||P.sShort)})</span></div><div class="aks-mp">М.П.${STI(k,"aks")}</div></div>
      <div><p class="b">От ${esc(P.cn)}</p><div class="aks-l"><span class="u w">&nbsp;</span><span class="u sgu">&nbsp;</span><span>(<span class="u w">&nbsp;</span>)</span></div><div class="aks-mp">М.П.</div></div></div>`;
  const top=`<h1 class="aks-h">Акт сверки</h1><p class="c">взаимных расчетов за период: ${aksPerTxt(o.a,o.b)}<br>между ${esc(P.sn)}${P.s.inn?" (ИНН "+esc(P.s.inn)+")":""}<br>и ${esc(P.cn)}${P.cInn?" (ИНН "+esc(P.cInn)+")":""}${P.ctr?"<br>"+esc(P.ctr):""}</p>
    <p class="aks-in">Мы, нижеподписавшиеся, ${signer.toLowerCase()==="индивидуальный предприниматель"?"Индивидуальный предприниматель "+esc(initials(P.s.fio||"")||P.sn):esc(P.sn)}, с одной стороны, и ${esc(P.cn)}, с другой стороны, составили настоящий акт сверки в том, что состояние взаимных расчетов по данным учета следующее:</p>`;
  /* раскладка по листам A4 альбомным: шапка + таблица (шапка таблицы на каждом листе), итоги и подписи — на последнем */
  const P1=30, P2=40, FOOT=13, pages=[]; let i=0;
  while(i<rows.length){ const first=!pages.length, cap=first?P1:P2, left=rows.length-i;
    if(left+FOOT<=cap){ pages.push({rows:rows.slice(i), first, last:true}); i=rows.length; break; }
    const take=left<=cap ? Math.max(1, left-2) : cap; pages.push({rows:rows.slice(i,i+take), first, last:false}); i+=take;
    if(i>=rows.length){ pages.push({rows:[], first:false, last:true}); } }
  const n=pages.length;
  return pages.map((p,ix)=>`<div class="doc doc-aks">${p.first?top:""}${p.rows.length?`<table class="g aks-t"><colgroup><col class="w1"><col><col class="w3"><col class="w3"><col class="w1"><col><col class="w3"><col class="w3"></colgroup>${head}<tbody>${p.rows.map(tr).join("")}</tbody></table>`:""}${p.last?foot:""}${n>1?`<div class="aks-pn">Лист ${ix+1} из ${n}</div>`:""}</div>`); }
function aksSig(o){ if(!D.signOn || !signAllowed()) return null; const s=sup(o.sid)||{}; if(!(s.stamp||s.sign)) return null; let h=0; String(o.cid+o.a+o.b).split("").forEach(ch=>h=(h*31+ch.charCodeAt(0))%997); return {stamp:s.stamp||"", sign:s.sign||"", rot:-12+(h%15)}; }
function aksTitle(o){ const P=aksParty(o); return "Акт сверки — "+cusNm(o.cid)+(o.br?" ("+((branches(P.c).find(b=>b.id===o.br)||{}).label||"ОП")+")":"")+" — "+supShort(P.sn)+" — "+aksPerTxt(o.a,o.b).replace(/^с /,"").replace(" по "," – "); }
function aksRender(o){ const pages=aksPages(o, aksSig(o)), title=aksTitle(o);
  $("#pv-title").textContent=title; $("#pv-warn").hidden=true;
  $("#pv-pages").innerHTML=pages.map(h=>`<div class="sheet landscape">${h}</div>`).join("");
  cur={kind:"aks", title, pages, o:"landscape", k:{dr:{supplierId:o.sid, id:"aks-"+o.cid}}, aks:{o:Object.assign({},o), redraw(){ aksRender(cur.aks.o); }}};
  $("#pv-eis-setup").hidden=$("#pv-xml").hidden=true; fitSheets(); syncSignUI(); }
function aksShow(){ if(!AKS.sid || !AKS.a || !AKS.b) return; const o=Object.assign({}, AKS), d=document.getElementById("fd-dcard");
  CARD_RE=()=>{ aksOpenRe(o); }; if(d && d.open){ try{ d.close(); }catch(e){} }
  aksRender(o); $("#pv").hidden=false; document.body.style.overflow="hidden";
  const R=aksCalc(o); aksSave(o, R); logEvSoft("Акт сверки", "Открыт акт сверки: "+cusNm(o.cid)+" — "+supShort((sup(o.sid)||{}).name)+", "+aksPerTxt(o.a,o.b)+", сальдо "+fm(R.close)+" ₽"); }
function aksOpenRe(o){ aksOpen(o.cid).then(()=>{ Object.assign(AKS, o); aksDraw(); }); Object.assign(AKS, o); aksDraw(); }
/* ---------- история актов сверки (10.12.2026, просьба Даниила) ----------
   Каждое «Открыть акт сверки» сохраняет акт PDF-файлом в акты заказчика (Google Диск, лист «Акты заказчиков», действие aktAdd —
   Code.gs не менялся). Номер операции = хеш содержимого акта: тот же самый акт второй раз не сохраняется.
   В окне акта — кнопка «История · N»: все сохранённые акты сверки заказчика (кто, когда, сальдо), «Открыть», «Скачать», «×». */
const AKSH={cid:"", list:null, err:"", open:false, saving:0};
const AKSH_RE=/^Акт сверки/i;
function aksHash(t){ let a=5381, b=52711; for(let i=0;i<t.length;i++){ const c=t.charCodeAt(i); a=((a<<5)+a+c)|0; b=((b<<5)+b+(c*7))|0; } return (a>>>0).toString(36)+(b>>>0).toString(36)+t.length.toString(36); }
async function aksHLoad(cid){ AKSH.cid=cid; AKSH.list=null; AKSH.err="";
  if(!API_URL || !pass()){ AKSH.list=[]; aksDraw(); return; }
  try{ const j=await api({action:"aktList", customerId:cid}); if(AKSH.cid!==cid) return; AKSH.list=(j.list||[]).filter(x=>AKSH_RE.test(String(x.name||""))); }
  catch(e){ if(AKSH.cid!==cid) return; AKSH.list=[]; AKSH.err=/unknown action/.test(e.message)?"Чтобы хранить историю актов, обновите скрипт Google Таблицы (Code.gs).":"История не загрузилась: "+e.message; }
  aksDraw(); }
function aksHBtn(){ const n=(AKSH.list||[]).length;
  return `<button type="button" class="btn ghost aksh-b${AKSH.open?" on":""}" data-aksh="tog" aria-expanded="${AKSH.open?"true":"false"}">${IC_HIST}<span>История${AKSH.list==null?"":" · "+n}</span>${AKSH.saving?`<i class="spin"></i>`:""}</button>`; }
const IC_HIST=`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4h4"/><path d="M12 7v5l3 2"/></svg>`;
function aksHName(f){ const pre="Акт сверки — "+cusNm(AKSH.cid)+" — "; let n=String(f.name||"").replace(/\.pdf$/i,""); if(n.indexOf(pre)===0) n=n.slice(pre.length); return n; }
function aksHPanel(){ if(!AKSH.open) return "";
  const L=(AKSH.list||[]).slice().sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  return `<div class="aksh-p">${AKSH.err?`<p class="note">${esc(AKSH.err)}</p>`:""}
    ${AKSH.list==null?`<p class="muted">Загружаю историю…</p>`:L.length?`<div class="aksh-l">${L.map(f=>`<div class="aksh-i"><span class="aksh-n"><b>${esc(aksHName(f)).replace(/(\d) (?=\d)/g,"$1&nbsp;")}</b><small>${esc(f.by||"")} · ${skWhen(f.at)}</small></span><span class="aksh-a"><button type="button" class="btn ghost sm" data-akshv="${esc(f.id)}">Открыть</button><button type="button" class="btn ghost sm" data-akshg="${esc(f.id)}">Скачать</button><button type="button" class="btn ghost sm danger" data-akshd="${esc(f.id)}" aria-label="Удалить">×</button></span></div>`).join("")}</div>`
      :`<p class="muted">Сохранённых актов пока нет. Нажмите «Открыть акт сверки» — акт сохранится сюда сам.</p>`}</div>`; }
async function aksHClick(e){ const t=e.target.closest("[data-aksh],[data-akshv],[data-akshg],[data-akshd]"); if(!t) return;
  if(t.dataset.aksh){ AKSH.open=!AKSH.open; if(AKSH.open && AKSH.list==null) aksHLoad(AKSH.cid); aksDraw(); return; }
  if(t.dataset.akshv||t.dataset.akshg){ aktFileGet(t.dataset.akshv||t.dataset.akshg, !!t.dataset.akshv); return; }
  if(t.dataset.akshd){ if(!armed(t,"Удалить?")) return; const id=t.dataset.akshd;
    try{ await api({action:"aktDel", id}); AKSH.list=(AKSH.list||[]).filter(x=>x.id!==id); if(AKTF.cid===AKSH.cid && AKTF.list) AKTF.list=AKTF.list.filter(x=>x.id!==id); aksDraw(); toast("info","Акт удалён из истории",""); }
    catch(er){ toast("err","Не удалилось", er.message); } } }
/* PDF акта собирается за краем экрана (как «Скачать PDF») и уходит в акты заказчика */
async function aksSave(o, R){ if(!API_URL || !pass()) return;
  const pages=aksPages(o, aksSig(o)), rid="aks"+aksHash(o.cid+"|"+o.sid+"|"+o.br+"|"+o.ct+"|"+o.a+"|"+o.b+"|"+pages.join("")).slice(0,60);
  if((AKSH.cid===o.cid) && (AKSH.list||[]).some(x=>x.id===rid)) return;   /* тот же акт уже в истории */
  const name=fileSafe(aksTitle(o)+" — сальдо "+fm(R.close)+" ₽")+".pdf";
  AKSH.saving++; aksDraw(); const box=document.createElement("div");
  try{ await pdfLibs(); box.style.cssText="position:absolute;left:-20000px;top:0;pointer-events:none";
    box.innerHTML=pages.map(h=>`<div class="sheet landscape" style="box-shadow:none;margin:0">${h}</div>`).join(""); $("#fd-app").appendChild(box);
    const st={}; await addSheets(st, box.querySelectorAll(".sheet"), true);
    const data=String(st.pdf.output("datauristring")).split(",")[1]||"";
    let j=null; for(let i=0;i<3 && !j;i++){ try{ j=await api({action:"aktAdd", rid, customerId:o.cid, name, mime:"application/pdf", month:o.b.slice(0,7), data}); }catch(e){ if(!e.net || i===2) throw e; await new Promise(r=>setTimeout(r,1500)); } }
    if(AKSH.cid===o.cid){ AKSH.list=(AKSH.list||[]).filter(x=>x.id!==j.item.id).concat([j.item]); }
    if(AKTF.cid===o.cid && AKTF.list){ AKTF.list=AKTF.list.filter(x=>x.id!==j.item.id).concat([j.item]); try{ aktFilesDraw(); }catch(e){} }
    toast("ok","Акт сверки сохранён в историю", name.replace(/\.pdf$/,""));
  }catch(e){ toast("warn","Акт не сохранился в историю", /unknown action/.test(e.message)?"Обновите скрипт Google Таблицы (Code.gs).":e.message); }
  finally{ box.remove(); AKSH.saving--; aksDraw(); } }
window.__aks={hist:AKSH, save:aksSave, calc:o=>aksCalc(Object.assign({}, AKS, o)), moves:o=>aksMoves(Object.assign({}, AKS, o)), st:AKS, open:aksOpen};

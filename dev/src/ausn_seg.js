/* ================= Лимит АУСН: сколько ещё можно получить на каждый ИП за год (вкладка «Поставщики», только admin) =================
   11.12.2026, просьба Даниила (выиграл зоопарк на 49,9 млн на ИП Скобёлкин). Лимит АУСН — 60 млн ₽ дохода за календарный год
   (кассовый метод: считается по дню, когда деньги пришли). Превысили — АУСН теряется с 1-го числа месяца превышения.
   Откуда «Пришло»:
     • у ИП есть выписка Т-Бизнеса за этот год (D.bank.ops) — все приходы на р/с, кроме переводов самому себе (ИНН своих ИП, «перевод собственных средств»);
     • иначе — оплаты накладных этого ИП (дата оплаты в году, payOf) + «Прочие доходы» с этим ИП (pother, kind «Доход»).
     • плюс вручную: деньги мимо этого счёта (Озон на другой счёт, касса, наличные) — prefs.ausn[год][ID ИП].o
   «Ещё придёт»: неоплаченные накладные ИП (не архив) + «ещё жду до конца года» вручную (prefs.ausn[год][ID ИП].p, например остаток контракта).
   Code.gs не менялся. */
const AU_LIM = 60000000;
const AU_OWN_RX = /перевод\s+(собственных|своих|личных)\s+(денежных\s+)?средств|собственных\s+средств|между\s+своими\s+сч[её]тами|пополнение\s+(своего\s+)?сч[её]та\s+собственными/i;
const auDig = s => String(s||"").replace(/\D/g,"");
const auNum = v => { const n=parseFloat(String(v==null?"":v).replace(/[\s ]/g,"").replace(",",".")); return isFinite(n)?n:0; };
const auRub = v => fm(Math.round(+v||0)).replace(/,00$/,"")+" ₽";
const auMln = v => { const m=(+v||0)/1e6; return (Math.abs(m)>=10?m.toFixed(1):m.toFixed(2)).replace(".",",")+" млн"; };
function auYears(){ const d=new Date(), y=d.getFullYear(); return d.getMonth()===11 ? [y, y+1] : [y-1, y]; }
function auYear(){ const p=getPrefs(), ys=auYears(), y=+p.ausnY; return ys.includes(y) ? y : ys[1]; }
function auMan(y, sid){ const p=getPrefs(), a=(p.ausn||{})[y]||{}; return a[sid]||{}; }
function auManSet(y, sid, k, v){ const p=getPrefs(); p.ausn=p.ausn||{}; p.ausn[y]=p.ausn[y]||{}; const r=p.ausn[y][sid]=p.ausn[y][sid]||{}; if(v) r[k]=v; else delete r[k]; setPrefs(p,true); }
function auSups(){ return (D.suppliers||[]).filter(s=>s && s.id && (!s.vat || s.vat==="none")); }
/* скрытые ИП (14.12.2026, просьба Даниила — «Байдарова убери»): prefs.ausnOff = [ID]; пока не настраивали — скрыт Байдаров */
function auOff(){ const p=getPrefs(); if(Array.isArray(p.ausnOff)) return p.ausnOff; return auSups().filter(s=>/Байдаров/i.test(s.name||"")).map(s=>s.id); }
function auOffSet(L){ const p=getPrefs(); p.ausnOff=L; setPrefs(p,true); }
/* выписка с 1 января (Code.gs ≥ 73, bank op «hist»): один раз за заход — сама, потом кнопкой */
const auHist={};
const auHistSrv = () => (D.srvVer||0) >= 73;
async function auHistLoad(sid, y, manual){
  const k=sid+"|"+y, H=auHist[k]=auHist[k]||{}; if(H.busy || (H.done && !manual)) return; H.busy=1; H.err=""; if(curTab==="suppliers") ausnRender();
  try{ const j=await api({action:"bank", op:"hist", supplierId:sid, from:y+"-01-01"});
    if(!j || j.ok===false) throw new Error(j&&j.error||"нет ответа");
    const B=BNK(); B.keys=j.keys||B.keys; if('proxy' in j) B.proxy=j.proxy; bnMerge(j.ops); saveLocal(); H.done=1;
    if(manual) toast("ok","Выписка загружена", (supShort(sup(sid).name)||"ИП")+": приходов до подключения банка — "+(+j.added||0)+".");
  }catch(e){ H.err=e.message||String(e); H.done=1; if(manual) toast("err","Выписка не загрузилась", H.err); }
  finally{ H.busy=0; if(curTab==="suppliers") ausnRender(); }
}
function auCalc(s, y){
  const d1=y+"-01-01", d2=y+"-12-31", sid=s.id, today=todayISO();
  const ownInn=new Set((D.suppliers||[]).map(x=>auDig(x.inn)).filter(Boolean));
  const B=typeof BNK==="function" ? BNK() : {}, ops=(B.ops||[]).concat(B.hist||[]).filter(o=>o.supplierId===sid && !/^man-/.test(String(o.id||"")));
  const key=(B.keys||[]).find(k=>k.supplierId===sid), histOk=!!(key && key.hist && key.hist<=d1);
  const opsY=ops.filter(o=>o.date>=d1 && o.date<=d2 && +o.sum>0 && !ownInn.has(auDig(o.payerInn)) && !AU_OWN_RX.test(String(o.purpose||"")));
  /* выписки других банков файлом (st-…, 14.12.2026) сами по себе «по выписке» не делают: на счёт Т‑Бизнеса могли прийти деньги, которых в них нет.
     Решает покрытие Т‑Бизнеса; если считаем по оплатам накладных — к ним добавляются поступления из этих выписок, не разнесённые по накладным (выплаты Озона и т. п.) */
  const isSt=o=>/^st-/.test(String(o.id||"")), tbOps=ops.filter(o=>!isSt(o));
  const bankAll=tbOps.length>0, bankFrom=tbOps.reduce((m,o)=>!m||o.date<m?o.date:m,""), useBank=bankAll && (histOk || bankFrom<=d1.replace(/-01-01$/,"-01-15"));
  const stX=opsY.filter(o=>isSt(o) && o.status!=="auto" && o.status!=="done").reduce((a,o)=>a+(+o.sum||0),0);
  const docs=(D.journal||[]).filter(j=>j.snap && !isArch(j) && j.supplierId===sid);
  let pay=0, due=0, nDue=0;
  docs.forEach(j=>{ const p=payOf(j); if(p.s>0 && p.d>=d1 && p.d<=d2) pay+=p.s; if(p.left>0.004 && j.date<=d2 && d2>=today){ due+=p.left; nDue++; } });
  const oth=pfArr("pother").filter(x=>x.kind===PO_INC && x.supplierId===sid && x.date>=d1 && x.date<=d2).reduce((a,x)=>a+(+x.sum||0),0);
  const bank=opsY.reduce((a,o)=>a+(+o.sum||0),0), M=auMan(y,sid), man=auNum(M.o), plan=auNum(M.p);
  const got=(useBank?bank:pay+oth+stX)+man, fut=due+plan, all=got+fut;
  /* темп: только для текущего года */
  let pace=0, hit="";
  const dGo=(new Date()-new Date(y,0,1))/864e5;   /* первые 30 дней года темп не считаем: оплаты декабрьских накладных дают ложный прогноз «лимит скоро кончится» */
  if(+today.slice(0,4)===y && got>0 && dGo>=30){ const st=new Date(y,0,1), end=new Date(y+1,0,1), k=dGo;
    pace=got/k*((end-st)/864e5); if(pace>AU_LIM){ const dHit=new Date(st.getTime()+AU_LIM/(got/k)*864e5); hit=dHit.toLocaleDateString("ru-RU",{month:"long"}); } }
  return {key:!!key, histOk, stX, got, fut, all, left:AU_LIM-got, leftAll:AU_LIM-all, useBank, bank, bankFrom, pay, oth, man, plan, due, nDue, pace, hit};
}
function auLvl(v){ const k=v/AU_LIM; return k>=1 ? "over" : k>=0.9 ? "red" : k>=0.7 ? "warn" : "ok"; }
function auCardHtml(s, y){
  const c=auCalc(s,y), L=auLvl(c.got), LA=auLvl(c.all), M=auMan(y,s.id), pg=Math.min(100,c.got/AU_LIM*100), pa=Math.min(100,c.all/AU_LIM*100);
  const H=auHist[s.id+"|"+y]||{};
  const src=c.useBank ? `по выписке Т‑Бизнеса с 1 января${(typeof BNK==="function"?(BNK().ops||[]).concat(BNK().hist||[]):[]).some(o=>/^st-/.test(String(o.id||""))&&o.supplierId===s.id)?" и выпискам других банков":""} (все приходы на р/с, кроме переводов себе)` : `по оплатам накладных${c.oth?" + прочие доходы":""}${c.stX?" + выписки других банков "+fm(c.stX):""}${c.bank&&!c.useBank?" · выписка банка только с "+fd(c.bankFrom):""}`;
  const hist = c.useBank || !c.key || y>+todayISO().slice(0,4) ? "" : !auHistSrv() ? `<div class="au-msg">Чтобы взять выписку Т‑Бизнеса с 1 января, обновите скрипт таблицы (Code.gs, версия 73). <button type="button" class="btn sm" id="srvOldHow">Как обновить</button></div>`
    : H.busy ? `<div class="au-msg">Загружаю выписку Т‑Бизнеса с 1 января ${y}…</div>`
    : `<div class="au-msg">${H.err?`Выписку с 1 января загрузить не получилось: ${esc(H.err)}. `:"Сейчас считается по оплатам накладных — в них нет Озона, розницы и других приходов. "}<button type="button" class="btn sm" data-auhist="${esc(s.id)}">Загрузить выписку с 1 января</button></div>`;
  const warn = L==="over" ? `<div class="au-msg bad"><b>Лимит превышен.</b> АУСН теряется с 1-го числа месяца, когда доход перевалил за 60 млн. До 15-го числа следующего месяца подайте уведомление о переходе на УСН — иначе окажетесь на общей системе (НДФЛ + НДС). Покажите бухгалтеру.</div>`
    : LA==="over" ? `<div class="au-msg bad">По прогнозу за ${y} год — <b>${auMln(c.all)}</b>, это больше лимита на ${auRub(c.all-AU_LIM)}. Часть продаж (Озон, розница, новые контракты) лучше вести через другой ИП.</div>`
    : LA==="red" ? `<div class="au-msg warn">По прогнозу остаётся всего ${auRub(c.leftAll)} — до лимита близко.</div>`
    : c.hit ? `<div class="au-msg warn">При таком темпе лимит закончится примерно в ${esc(c.hit)}.</div>` : "";
  return `<article class="au-c au-${L}" data-ausid="${esc(s.id)}">
    <div class="au-h"><b>${esc(supShort(s.name)||s.name||"ИП")}</b><button type="button" class="au-x" data-auoff="${esc(s.id)}" title="Убрать этот ИП из блока" aria-label="Убрать">×</button><span class="au-st${L!=="over"&&LA==="over"?" fc":""}">${L==="over"?"превышен":LA==="over"?"прогноз выше лимита":L==="red"?"почти всё":L==="warn"?"больше 70%":"в норме"}</span></div>
    <div class="au-left"><small>Осталось до лимита</small><strong>${c.left>0?auRub(c.left):"0 ₽"}</strong><small>из 60 млн · пришло ${auMln(c.got)} (${(c.got/AU_LIM*100).toFixed(1).replace(".",",")}%)</small></div>
    <div class="au-bar" title="Пришло / с учётом того, что ещё придёт"><i class="au-f2" style="width:${pa}%"></i><i class="au-f1" style="width:${pg}%"></i></div>
    <dl class="au-dl">
      <div><dt>Пришло на ИП</dt><dd>${auRub(c.got)}</dd><small>${src}${c.man?` + вручную ${auRub(c.man)}`:""}</small></div>
      <div><dt>Ещё придёт</dt><dd>${auRub(c.fut)}</dd><small>${c.nDue?`не оплачено накладных: ${c.nDue} на ${auRub(c.due)}`:"неоплаченных накладных нет"}${c.plan?` + жду ${auRub(c.plan)}`:""}</small></div>
      <div><dt>Прогноз за ${y}</dt><dd class="${LA==="over"?"neg":""}">${auMln(c.all)}</dd><small>${c.leftAll>=0?`останется ${auRub(c.leftAll)}`:`больше лимита на ${auRub(-c.leftAll)}`}${c.pace?` · по темпу ≈ ${auMln(c.pace)}`:""}</small></div>
    </dl>
    ${hist}${warn}
    <div class="au-in">
      <label class="f"><span>Деньги мимо этого счёта за ${y} (Озон на другой счёт, касса, наличные), ₽</span><input type="text" inputmode="decimal" data-money data-auk="o" value="${M.o?esc(M.o):""}" placeholder="0"></label>
      <label class="f"><span>Ещё жду до конца года (контракты, Озон…), ₽</span><input type="text" inputmode="decimal" data-money data-auk="p" value="${M.p?esc(M.p):""}" placeholder="например, остаток контракта"></label>
    </div>
  </article>`;
}
function ausnRender(){
  const box=$("#ausn-card"); if(!box) return;
  if(!me().admin){ box.hidden=true; box.innerHTML=""; return; }
  box.hidden=false;
  if(!pfLoaded){ box.innerHTML=`<h2>Лимит АУСН</h2><p class="muted">Загружаю оплаты накладных…</p>`; loadProfit(true).then(()=>{ if(curTab==="suppliers") ausnRender(); }); return; }
  if(typeof BNK==="function" && typeof bnSync==="function" && !ausnRender.bt && ((BNK().keys||[]).length ? !BNK().ops.length : !BNK().at)){ ausnRender.bt=1; bnSync(true).then(()=>{ if(curTab==="suppliers") ausnRender(); }); }
  const y=auYear(), ys=auYears(), off=auOff(), S0=auSups(), S=S0.filter(s=>!off.includes(s.id)), hid=S0.filter(s=>off.includes(s.id));
  if(auHistSrv() && online() && y<=+todayISO().slice(0,4)) S.forEach(s=>{ const c=auCalc(s,y); if(c.key && !c.useBank) setTimeout(()=>auHistLoad(s.id, y), 0); });
  box.innerHTML=`<div class="au-top"><h2>Лимит АУСН <small>60 млн ₽ дохода на каждый ИП за год</small></h2>
      <div class="au-yr" role="group" aria-label="Год">${ys.map(v=>`<button type="button" class="btn sm${v===y?" on":""}" data-auy="${v}" aria-pressed="${v===y}">${v}</button>`).join("")}</div></div>
    ${S.length?`<div class="au-g">${S.map(s=>auCardHtml(s,y)).join("")}</div>`:`<p class="muted">Нет поставщиков без НДС.</p>`}
    ${hid.length?`<p class="au-hid">Скрыты: ${hid.map(s=>`<button type="button" class="btn sm" data-auon="${esc(s.id)}" title="Вернуть в блок">${esc(supShort(s.name)||s.name)} +</button>`).join(" ")}</p>`:""}
    <p class="muted au-note">Доход считается по дню, когда деньги пришли (оплата накладной, Озон, розница — всё, что пришло на ИП). Переводы между своими счетами не считаются. Если деньги приходят мимо Т‑Бизнеса — впишите их в поле «мимо этого счёта» или в «Прибыль → Расходы и доходы» доходом с этим ИП.</p>`;
}
(function(){
  const st=document.createElement("style");
  st.textContent=`#fd-app #ausn-card .au-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
#fd-app #ausn-card h2{margin:0}#fd-app #ausn-card h2 small{font-weight:400;color:var(--muted);font-size:13px;margin-left:6px}
#fd-app .au-yr{display:flex;gap:4px}#fd-app .au-yr .btn.on{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
#fd-app .au-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:12px}
#fd-app .au-c{border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--surface);min-width:0}
#fd-app .au-c.au-warn{border-color:#efd9a8}#fd-app .au-c.au-red,#fd-app .au-c.au-over{border-color:rgba(179,38,30,.45)}
#fd-app .au-h{display:flex;justify-content:space-between;align-items:center;gap:8px}#fd-app .au-h b{font-size:16px}
#fd-app .au-st{font-size:12px;padding:2px 9px;border-radius:99px;background:#eaf5ec;color:var(--ok);white-space:nowrap}
#fd-app .au-warn .au-st{background:var(--warn-soft);color:var(--warn)}#fd-app .au-st.fc,#fd-app .au-red .au-st,#fd-app .au-over .au-st{background:#fbe9e7;color:var(--err)}
#fd-app .au-left{display:flex;flex-direction:column}#fd-app .au-left strong{font-size:26px;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
#fd-app .au-left small,#fd-app .au-dl small{color:var(--muted);font-size:12px}
#fd-app .au-bar{position:relative;height:8px;border-radius:99px;background:rgba(28,34,32,.08);overflow:hidden}
#fd-app .au-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;transition:width .5s ease}
#fd-app .au-f1{background:var(--ok)}#fd-app .au-f2{background:rgba(47,107,69,.28)}
#fd-app .au-warn .au-f1{background:#c98a14}#fd-app .au-red .au-f1,#fd-app .au-over .au-f1{background:var(--err)}
#fd-app .au-dl{display:grid;gap:8px;margin:0}#fd-app .au-dl>div{display:grid;grid-template-columns:1fr auto;gap:0 10px}
#fd-app .au-dl dt{color:var(--muted);font-size:13px}#fd-app .au-dl dd{margin:0;font-weight:600;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
#fd-app .au-dl dd.neg{color:var(--err)}#fd-app .au-dl small{grid-column:1/-1}
#fd-app .au-msg{font-size:13px;line-height:1.4;padding:8px 10px;border-radius:10px;background:var(--warn-soft);color:#6d4a0e}
#fd-app .au-msg.bad{background:#fbe9e7;color:#7a1c15}
#fd-app .au-in{display:grid;gap:8px}#fd-app .au-in .f span{font-size:12px}
#fd-app .au-note{font-size:12.5px;margin:0}
#fd-app .au-h .au-x{margin-left:2px;border:0;background:none;color:var(--muted);font-size:18px;line-height:1;width:26px;height:26px;border-radius:8px;cursor:pointer;opacity:.45;order:3}
#fd-app .au-h{justify-content:flex-start}#fd-app .au-h .au-x:hover{opacity:1;background:rgba(28,34,32,.06)}#fd-app .au-h .au-st{margin-left:auto}
#fd-app .au-msg .btn{margin-top:6px}#fd-app .au-hid{margin:0;font-size:12.5px;color:var(--muted);display:flex;gap:6px;align-items:center;flex-wrap:wrap}`;
  document.head.appendChild(st);
  const box=$("#ausn-card"); if(!box) return;
  box.addEventListener("click",e=>{
    const x=e.target.closest("[data-auoff]"); if(x){ auOffSet(auOff().filter(i=>i!==x.dataset.auoff).concat(x.dataset.auoff)); ausnRender(); return; }
    const o=e.target.closest("[data-auon]"); if(o){ auOffSet(auOff().filter(i=>i!==o.dataset.auon)); ausnRender(); return; }
    const h=e.target.closest("[data-auhist]"); if(h){ auHistLoad(h.dataset.auhist, auYear(), true); return; }
    const b=e.target.closest("[data-auy]"); if(!b) return; const p=getPrefs(); p.ausnY=+b.dataset.auy; setPrefs(p,true); ausnRender(); });
  box.addEventListener("change",e=>{ const i=e.target.closest("[data-auk]"); if(!i) return; const c=i.closest("[data-ausid]"); if(!c) return;
    const v=auNum(i.value); auManSet(auYear(), c.dataset.ausid, i.dataset.auk, v?String(Math.round(v*100)/100):""); ausnRender(); });
})();

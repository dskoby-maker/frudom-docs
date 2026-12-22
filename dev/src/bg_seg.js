/* ===== Комиссии за банковские гарантии → «Расходы и доходы» сами (22.12.2026, просьба Даниила) =====
   Сервер (Code.gs ≥ 89) вместе с поступлениями отдаёт списания Т-Бизнеса, у которых в назначении — плата за гарантию
   (bg: [{id, date, sum, sid, name, purpose}]; переводы себе, залоги, возвраты и выплаты по требованию не отдаёт).
   Один платёж = одна запись pother с ID «bg-<ID операции>» — повторов не бывает и с двух устройств.
   Вписанное руками не задваивается: ручная запись «Банковские гарантии» закрывает платежи того же дня (или ±3 дня) на ту же сумму.
   Что закрыто руками или удалено — в личных настройках prefs.bgNo {ID записи: "man:<ID ручной записи>" | 1}, больше не создаётся. */
const BG_FROM="2026-12-02";   /* раньше — всё вписано руками */
const BG_NAME="Банковские гарантии";
const bgIs=x=>/^bg-/.test(String(x&&x.id||""));
const bgManRx=/гарант|(^|[^а-яёa-z])бг([^а-яёa-z]|$)/i;
const bgDays=(a,b)=>Math.abs(Math.round((Date.parse(a+"T12:00:00Z")-Date.parse(b+"T12:00:00Z"))/864e5));
/* набор платежей на сумму target (копейки в ручной записи могли отбросить — до 1 ₽) */
function bgSubset(L, target){ const T=Math.round(target*100), S=new Map([[0,null]]);
  for(let i=0;i<L.length;i++){ const v=Math.round(L[i].sum*100); for(const s of [...S.keys()]){ const n=s+v; if(n<=T+99 && !S.has(n)) S.set(n,{i,p:s}); } }
  let best=null; for(const s of S.keys()) if(s>0 && Math.abs(s-T)<100 && (best==null || Math.abs(s-T)<Math.abs(best-T))) best=s;
  if(best==null) return null; const out=[]; for(let s=best; s>0;){ const e=S.get(s); out.push(L[e.i]); s=e.p; } return out; }
const bgMans=()=>pfArr("pother").filter(x=>!bgIs(x) && x.kind===PO_EXP && x.date && bgManRx.test(x.note||"") && (+x.sum||0)>0);
/* какие из новых платежей уже вписаны руками: {ID записи: ID ручной} */
function bgCovered(ops, no){ const out={}, used=new Set(Object.values(no).map(v=>String(v).replace(/^man:/,""))), M=bgMans().filter(m=>!used.has(m.id)), old=pfArr("pother").filter(bgIs), busy=new Set();
  for(let r=0;r<=3;r++) for(const m of M){ if(busy.has(m.id)) continue;
    /* вписали руками уже после того, как сайт записал сам, — новые платежи эта запись не закрывает */
    const was=old.filter(x=>bgDays(x.date,m.date)<=r && String(x.at||"")<String(m.at||"")).map(x=>({id:x.id, sum:+x.sum||0}));
    if(was.length && bgSubset(was, +m.sum)){ busy.add(m.id); continue; }
    const S=bgSubset(ops.filter(o=>!out[o.id] && bgDays(o.date,m.date)<=r), +m.sum);
    if(S){ S.forEach(o=>{ out[o.id]=m.id; }); busy.add(m.id); } }
  return out; }
function bgCat(){ if(!pvCatOk()) return null; const l=bgMans().filter(x=>x.cat).sort((a,b)=>a.date<b.date?1:-1)[0], c=pvCats().find(z=>l && z.id===l.cat) || pvCats().find(z=>z.id==="c-bank"); return c||null; }
function bgNote(o){ const m=/гаранти[а-яё]*\s*(?:№|N)\s*([\w\-\/.]*\w)/i.exec(o.purpose||""); return BG_NAME+(m?" № "+m[1]:"")+" · "+bnSup(o.sid); }
function bgPut(list){
  if(!pfLoaded || !D.poSrv || curUser()!=="Даниил" || !Array.isArray(list)) return 0;
  const p=getPrefs(), no=Object.assign({}, p.bgNo||{}), have=new Set(pfArr("pother").map(x=>x.id)), seen=new Set();
  const ops=list.map(o=>Object.assign({}, o, {id:"bg-"+o.id, sum:r2(+o.sum||0)})).filter(o=>o.date>=BG_FROM && o.sum>0 && !have.has(o.id) && !no[o.id] && !seen.has(o.id) && seen.add(o.id))
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:1);
  if(!ops.length) return 0;
  const cov=bgCovered(ops, no), add=ops.filter(o=>!cov[o.id]), c=bgCat(), now=new Date().toISOString();
  if(Object.keys(cov).length){ Object.keys(cov).forEach(id=>{ no[id]="man:"+cov[id]; }); p.bgNo=no; setPrefs(p,true); }
  if(!add.length) return 0;
  UNDO.paused++; try{ add.forEach(o=>{ const x={id:o.id, date:o.date, kind:PO_EXP, sum:String(o.sum), note:bgNote(o), supplierId:"", by:"банк", at:now}; if(c){ x.cat=c.id; x.catName=c.n; } pfArr("pother").push(x); dirty("pother", x.id); }); }
  finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); }
  const s=r2(add.reduce((a,o)=>a+o.sum,0)), t=add.length+" "+plural(add.length,["платёж","платежа","платежей"])+" на "+fm(s)+" ₽";
  logEv("Прибыль","Банк: комиссии за гарантии записаны в расходы — "+t);
  saveLocal(); if(curTab==="profit") drawProfit();
  toast("ok","Банковские гарантии записаны в расходы", t+" — «Прибыль» → «Расходы и доходы».");
  return add.length; }
/* вызывается из bnSync после ответа банка. Давно не заходили (или первый раз) — берём списания за весь пропущенный срок */
async function bgSync(list){ if((D.srvVer||0)<89 || curUser()!=="Даниил" || !BNK().keys.length) return;
  const at=getPrefs().bgAt||"", age=at?Date.now()-new Date(at).getTime():Infinity; let L=Array.isArray(list)?list:[], full=true;
  if(age>4*864e5){ const from=at?new Date(new Date(at).getTime()-5*864e5).toISOString().slice(0,10):BG_FROM;
    const j=await api({action:"bank", op:"bg", from:from<BG_FROM?BG_FROM:from}); if(!j || j.ok===false) return; L=L.concat(j.bg||[]); full=!Object.keys(j.errs||{}).length; }
  if(!pfLoaded || !D.poSrv) return;
  bgPut(L); if(full && age>12*36e5){ const p=getPrefs(); p.bgAt=new Date().toISOString(); setPrefs(p,true); } }
/* удалили запись руками — не создавать снова */
function bgForget(ids){ const L=[].concat(ids).filter(id=>/^bg-/.test(String(id||""))); if(!L.length) return; const p=getPrefs(); p.bgNo=Object.assign({}, p.bgNo||{}); L.forEach(id=>{ p.bgNo[id]=1; }); setPrefs(p,true); }
/* вписывают руками то, что сайт уже записал из банка */
function bgDupWarn(x){ if(!x || bgIs(x) || x.kind!==PO_EXP || !bgManRx.test(x.note||"")) return; const S=bgSubset(pfArr("pother").filter(y=>bgIs(y) && bgDays(y.date,x.date)<=3).map(y=>({id:y.id, sum:+y.sum||0})), +x.sum||0); if(!S) return;
  toast("info","Похоже на повтор","Гарантии на "+fm(+x.sum)+" ₽ сайт уже записал из банка сам.",{action:{label:"Убрать мою запись", fn:()=>{ if(!pfArr("pother").includes(x)) return; D.pother=pfArr("pother").filter(y=>y!==x); dirty("pother", x.id, true); logEv("Прибыль","Удалён повтор: "+x.note+" — "+fm(+x.sum)+" ₽"); saveLocal(); drawProfit(); }}}); }
window.__bg={put:bgPut, sub:bgSubset, sync:bgSync};

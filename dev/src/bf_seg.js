/* ===== Услуги банка → «Расходы и доходы» сами (29.12.2026, просьба Даниила) =====
   Обслуживание счёта, пакеты («Межбанки — без комиссии»), оповещения, комиссии за переводы из Т-Бизнеса.
   Сервер (Code.gs ≥ 92) отдаёт кандидатов fee: [{id, date, sum, sid, name, inn, cat, purpose}] — списания самого банка; что из них расход, решает bfOk.
   Устроено как гарантии (bg_seg.js): один платёж = одна запись pother «bf-<ID операции>», закрытое руками и удалённое — в prefs.bgNo.
   Кредиты, овердрафт, проценты, переводы себе, штрафы, налоги, залоги не берутся — у них свои места или нужно решение Даниила. */
const BF_FROM="2026-12-01";
const bfIs=x=>/^bf-/.test(String(x&&x.id||""));
const BF_NO=/кредит|займ|овердрафт|процент|погашен|задолженн|возврат|возмещен|штраф|неустойк|взыскан|налог|взнос|депозит|вклад|лизинг|зарплат|обеспечен|гарант|(?:собственных|своих|личных)\s+(?:денежных\s+)?средств|между\s+своими|за\s+товар/i;
const BF_YES=/комисси|обслуживани|пакет|оповещен|уведомлен|информирован|смс|sms|тариф|подписк|абонентск|плата\s+за|услуг\S*\s+банка|межбанк|эквайринг/i;
/* у Т-Бизнеса такие списания — категории «fee» (проверено 29.12.2026; погашение овердрафта — «creditPaymentOuter»); нет категории — по словам */
const bfOk=o=>{ const t=String(o&&o.purpose||""), c=String(o&&o.cat||""); return !BF_NO.test(t) && (c ? c.toLowerCase()==="fee" : BF_YES.test(t)); };
/* «Комиссия за внешний банковский перевод. Договор № 708…» → «Банк: комиссия за перевод · Скобёлкин» */
function bfNote(o){ let t=String(o.purpose||"").replace(/\s+/g," ").replace(/[.,;]?\s*(?:по\s+)?договор[а-яё]*\s*(?:№|N)?\s*[\w\-\/]*\d[\w\-\/]*(\s+от\s+[\d.]+)?/gi,"").replace(/[.,;]?\s*(?:без\s+ндс|ндс\s+не\s+облагается)/gi,"").replace(/[\s.,;]+$/,"").trim();
  t=t.replace(/^плата\s+за\s+(?:предоставление\s+)?(?:услуг[иу]\s+)?/i,"").replace(/внешний\s+банковский\s+перевод/i,"перевод")||t;   /* коротко, чтобы влезало в «Список» */
  if(t.length>90) t=t.slice(0,89).trim()+"…"; return "Банк: "+(/^[А-ЯЁ][а-яё]/.test(t)?t[0].toLowerCase()+t.slice(1):t)+" · "+bnSup(o.sid); }
const bfMans=()=>pfArr("pother").filter(x=>!bgIs(x) && !bfIs(x) && x.kind===PO_EXP && x.date && (+x.sum||0)>0 && !bgManRx.test(x.note||"") && !/озон|кредит|овердрафт|процент/i.test(x.note||"") && (BF_YES.test(x.note||"") || /банк/i.test(x.note||"")));
function bfPut(list){
  if(!pfLoaded || !D.poSrv || curUser()!=="Даниил" || !Array.isArray(list)) return 0;
  const p=getPrefs(), no=Object.assign({}, p.bgNo||{}), have=new Set(pfArr("pother").map(x=>x.id)), seen=new Set();
  const ops=list.filter(bfOk).map(o=>Object.assign({}, o, {id:"bf-"+o.id, sum:r2(+o.sum||0)})).filter(o=>o.date>=BF_FROM && o.sum>0 && !have.has(o.id) && !no[o.id] && !seen.has(o.id) && seen.add(o.id))
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id<b.id?-1:1);
  if(!ops.length) return 0;
  const cov=bgCovered(ops, no, bfMans(), bfIs), add=ops.filter(o=>!cov[o.id]), c=bgBanks()||bgCat(), now=new Date().toISOString(), cv=Object.keys(cov);
  if(cv.length){ cv.forEach(id=>{ no[id]="man:"+cov[id]; }); p.bgNo=no; setPrefs(p,true); }
  if(!add.length) return 0;
  UNDO.paused++; try{ add.forEach(o=>{ const x={id:o.id, date:o.date, kind:PO_EXP, sum:String(o.sum), note:bfNote(o), supplierId:"", by:"банк", at:now}; if(c && pvCatOk()){ x.cat=c.id; x.catName=c.n; } pfArr("pother").push(x); dirty("pother", x.id); }); }
  finally{ UNDO.paused--; if(typeof unResync==="function") unResync(); }
  const s=r2(add.reduce((a,o)=>a+o.sum,0)), t=add.length+" "+plural(add.length,["списание","списания","списаний"])+" на "+fm(s)+" ₽";
  logEv("Прибыль","Банк: услуги банка записаны в расходы — "+t);
  saveLocal(); if(curTab==="profit") drawProfit();
  toast("ok","Услуги банка записаны в расходы", t+" — «Прибыль» → «Расходы и доходы».");
  return add.length; }
/* вызывается из bnSync. Первый раз или давно не заходили — берём списания за весь пропущенный срок */
async function bfSync(list){ if((D.srvVer||0)<92 || curUser()!=="Даниил" || !BNK().keys.length) return;
  const at=getPrefs().bfAt||"", age=at?Date.now()-new Date(at).getTime():Infinity; let L=Array.isArray(list)?list:[], full=Array.isArray(list);
  if(age>4*864e5){ const from=at?new Date(new Date(at).getTime()-5*864e5).toISOString().slice(0,10):BF_FROM;
    const j=await api({action:"bank", op:"bg", from:from<BF_FROM?BF_FROM:from}); if(!j || j.ok===false || !Array.isArray(j.fee)) return; L=L.concat(j.fee); full=!Object.keys(j.errs||{}).length; }
  if(!pfLoaded || !D.poSrv) return;
  bfPut(L); if(full && age>12*36e5){ const p=getPrefs(); p.bfAt=new Date().toISOString(); setPrefs(p,true); } }
window.__bf={ok:bfOk, note:bfNote, put:bfPut, sync:bfSync, deb:from=>api({action:"bank", op:"bg", from, all:1})};

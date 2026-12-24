/* ===== Озон → «Цены и остатки» (13.12.2026, просьба Даниила) =====
   Не цена на витрине, а сколько реально придёт на р/с с 1 шт после налога, и прибыль с 1 шт.
   Цена продажи сейчас = цена с акциями продавца (marketing_seller_price), а если товар в акции дешевле — цена акции.
   На р/с с 1 шт = цена × (1 − комиссия Озона) × (1 − эквайринг) − доставка и прочие услуги за 1 шт − доля общих расходов магазина за 1 шт,
   потом минус налог (ozTax). Прибыль = на р/с − себестоимость (у товара Тани — её себестоимость ozTp).
   Комиссия — из Озона (/v5/product/info/prices: sales_percent_fbo / _fbs); в начислениях API её нет, она уже вычтена из «Выручки».
   Доставка, эквайринг и доля общих — по факту за 30 дней (ozCalc); у товара без продаж — середина по магазину (помечено «примерно»).
   Маржа = прибыль ÷ цена продажи. Цели — 15% (не ниже) и 20% (ставим). Кэш на устройстве — OZW_LS, его берёт ozAgGuard для помощника. */
const OZW_LS="frudom-oz-prc", OZW_LO=0.15, OZW_HI=0.20;
/* своя маржа товара (15.12.2026, просьба Даниила — «завалявшийся товар продать по себестоимости, маржа 0%»): prefs.ozMg {артикул: %}.
   Вместо общих 15–20% (realFBS 25–30%) помощник держит эту маржу: ниже — поднимет цену до неё, нет заказов 3 дня — снижает цену на 5% раз в 2 дня, но не ниже неё,
   добавляет в акции/бустинги, где маржа по цене акции не ниже неё. Нужен Code.gs ≥ 83 (иначе скрипт не знает своей маржи и держит общие 15–20%). */
const OZW_MGV=83;
function ozwTgt(art){ const v=(getPrefs().ozMg||{})[art]; return v==null||v===""||!isFinite(+v)?null:Math.max(0, Math.min(80, +v))/100; }
const ozwMgSrv=()=>(D.srvVer||0)>=OZW_MGV;
const OZW={L:null, A:{}, C:{}, cerr:"", at:0, busy:"", err:"", aerr:"", f:"sale", w:"all", q:"", open:"", np:{}, prot:{}, H:null, Hat:0, bg:0};
const ozwR=v=>v==null||!isFinite(v)?"—":Math.round(v).toLocaleString("ru-RU")+" ₽";
const ozwPct=v=>v==null||!isFinite(v)?"—":(Math.round(v*1000)/10).toLocaleString("ru-RU")+"%";
function ozwCache(){ try{ const c=JSON.parse(localStorage.getItem(OZW_LS)||"null"); return c&&c.m?c:null; }catch(e){ return null; } }
function ozwCacheSave(){ if(!OZW.L) return; try{ const m={}; OZW.L.forEach(g=>{ if(!g.art) return;
  m[g.art]={id:g.id, n:g.name, pc:g.pFbo, pf:g.pFbs, p:g.price, mk:g.mkt, o:g.old, mn:g.min, au:g.auto?1:0, st:g.st.fbo[0], sr:g.st.fbs[0]+g.st.rfbs[0], a:(OZW.A[g.id]||[]).map(x=>[x.aid, x.ap]), ar:g.arch?1:0, cr:OZW.C[g.art]||null}; });
  localStorage.setItem(OZW_LS, JSON.stringify({at:Date.now(), m})); }catch(e){} }
/* ---- факт за 30 дней по каждому артикулу: штуки, выручка (как засчитал Озон), на р/с, проценты, доля общих ---- */
function ozwHist(){ if(OZW.H&&Date.now()-OZW.Hat<60e3) return OZW.H; const t=todayISO(), a=ozAdd(t,-29), M={};
  if(!OZ.d){ return {M, med:{F:null, R:null}, rate:ozTax()/100}; }
  const A=ozCalc({a, b:t, sch:"all"}), F=ozCalc({a, b:t, sch:"FBO"}), R=ozCalc({a, b:t, sch:"RFBS"});
  const add=(C,s)=>C.L.forEach(p=>{ const art=ozBase(p.key); if(!art||/^sku:/.test(art)) return;
    const m=M[art]=M[art]||{name:p.name, F:{q:0,rev:0,net:0,pct:0}, R:{q:0,rev:0,net:0,pct:0}, sh:0, qa:0}; const x=m[s];
    let pc=0; Object.entries(p.types||{}).forEach(([k,v])=>{ if(OZ_PCT.test(k)) pc+=v; }); x.q+=p.q; x.rev+=p.sales; x.net+=p.net; x.pct+=pc; });
  add(F,"F"); add(R,"R"); A.L.forEach(p=>{ const m=M[ozBase(p.key)]; if(m){ m.sh+=p.share||0; m.qa+=p.q; } });
  /* середина по магазину — для товаров без продаж */
  const med={}; ["F","R"].forEach(s=>{ const V=Object.values(M).map(m=>m[s]).filter(x=>x.q>=2&&x.rev>0).map(x=>({a:Math.max(0,-x.pct/x.rev), f:-(x.net-x.rev-x.pct)/x.q, k:x.rev/x.q}));
    const md=k=>{ const L=V.map(v=>v[k]).sort((p,q)=>p-q); return L.length?L[Math.floor(L.length/2)]:null; }; med[s]=V.length?{a:md("a"), f:md("f")}:null; });
  const gq=Object.values(M).reduce((s,m)=>s+Math.max(0,m.qa),0), gs=Object.values(M).reduce((s,m)=>s+m.sh,0); med.gen=gq>0?-gs/gq:0;
  OZW.H={M, med, rate:A.rate}; OZW.Hat=Date.now(); return OZW.H; }
/* ---- экономика одного товара: x — строка из Озона (или из кэша) {art, price, mkt, pFbo, pFbs, st, acts} ---- */
/* как продаётся товар: FBO (склад Озона) или realFBS (свой склад) — сам по продажам/остаткам, или как отметили (prefs.ozSch, общее с Даниилом) */
function ozwSchAuto(x, m){ return m&&(m.F.q||m.R.q)?(m.F.q>=m.R.q?"F":"R"):((x.stF||0)>0?"F":(x.stR||0)>0?"R":"F"); }
function ozwEcon(x){ const H=ozwHist(), rate=H.rate, m=H.M[x.art], P=getPrefs(), schSet=((P.ozSch||{})[x.art]||"");
  let s=x.sch?x.sch:(schSet==="F"||schSet==="R")?schSet:ozwSchAuto(x, m); const h=m?m[s]:null;
  const ownKey=s==="R"?"R:"+x.art:x.art, own=(P.ozOwn||{})[ownKey]==="t";
  const cRaw=((own?P.ozTp:P.ozCost)||{})[x.art], cost=cRaw==null||cRaw===""||!isFinite(+cRaw)?null:+cRaw;
  let a, fix, approx=false;
  if(h&&h.q>=1&&h.rev>0){ a=Math.max(0,-h.pct/h.rev); fix=-(h.net-h.rev-h.pct)/h.q; }
  else { const md=H.med[s]||H.med.F||H.med.R; a=md?md.a:0.015; fix=md?md.f:0; approx=true; }
  const gen=m&&m.qa>0?-m.sh/m.qa:H.med.gen||0;
  /* комиссия: если в начислениях её видно (отчёт Excel) — она уже в a, иначе берём процент из Озона */
  /* по факту заказов (комиссия ÷ цена), иначе по цене заказов и «Выручке» начислений, иначе — процент из карточки Озона */
  let cp=(s==="F"?x.pFbo:x.pFbs)||x.pFbo||x.pFbs||0, csrc="ozon"; if(cp>1) cp/=100; const comSeen=a>=0.05;
  const cr=x.cr&&x.cr[s]; if(cr&&cr.pc>0&&cr.c>0){ cp=cr.c/cr.pc; csrc="orders"; }
  else if(cr&&cr.q>=2&&cr.p>0&&h&&h.q>=2&&h.rev>0){ const ci=1-(h.rev/h.q)/(cr.p/cr.q); if(ci>0.02&&ci<0.7){ cp=ci; csrc="calc"; } }
  if(comSeen) cp=0;
  const k=(1-cp)*(1-a), fx=fix+gen;
  const acc=pp=>(pp*k-fx)*(1-rate), unit=pp=>cost==null?null:acc(pp)-cost;
  const den=mg=>k*(1-rate)-mg, need=mg=>cost==null||den(mg)<=0.05?null:Math.ceil((fx*(1-rate)+cost)/den(mg));
  const acts=x.acts||[], amin=acts.reduce((v,y)=>y.ap>0&&(v==null||y.ap<v)?y.ap:v, null);
  let pe=x.mkt>0?x.mkt:x.price; if(amin!=null&&(!(pe>0)||amin<pe)) pe=amin;
  const u=pe>0?unit(pe):null, mg=u!=null&&pe>0?u/pe:null, p0=need(0), p15=need(OZW_LO), p20=need(OZW_HI), tgt=ozwTgt(x.art), ptg=tgt==null?null:need(tgt);
  const st=cost==null?"nocost":!(pe>0)?"noprice":u<-0.5?"loss":mg<(tgt!=null?tgt:OZW_LO)-0.0005?"low":"ok";
  /* факт: сколько в среднем пришло с 1 шт за 30 дней (после налога, с долей общих) */
  const fq=m?m.F.q+m.R.q:0, fnet=m?m.F.net+m.R.net:0, fact=fq>0?{q:fq, acc:(fnet+(m.sh||0))/fq*(1-rate)}:null;
  if(fact&&cost!=null) fact.u=fact.acc-cost;
  return {own, ownKey, schSet, schAuto:ozwSchAuto(x, m), cost, tgt, ptg, s, cp, csrc, a, fix, gen, fx, k, rate, approx, comSeen, pe, amin, acc, unit, u, mg, p0, p15, p20, st, fact, q30:fq, acts}; }
/* ---- загрузка: товары, остатки, цены (ozmGoodsLoad) + в каких акциях товар ---- */
async function ozwActs(){ const A={}; let L=[];
  const r=await ozmApi("/v1/actions", {}, {get:true}); L=ozmA(r,"result").filter(a=>a&&a.id!=null&&(!a.date_end||!(Date.parse(a.date_end)<Date.now()))&&a.participating_products_count!==0).slice(0,30);
  /* 13.12.2026: Озон перевёл акции на «единую логику цен» — сначала /v2/actions/products (цены — объект {amount}), не ответил — старый v1 */
  let v2=true;
  for(const a of L){ let last="";
    for(let i=0;i<20;i++){ let b; try{ b=await ozmApi(v2?"/v2/actions/products":"/v1/actions/products", {action_id:+a.id, limit:100, last_id:last}); }catch(e){ if(v2){ v2=false; i--; continue; } throw e; }
      const R=b.result&&!Array.isArray(b.result)?b.result:b, P=ozmA(R,"products");
      P.forEach(p=>{ const id=String(p.id!=null?p.id:p.product_id); (A[id]=A[id]||[]).push({aid:String(a.id), title:String(a.title||("Акция "+a.id)), ap:ozmN(p.action_price), end:String(a.date_end||"")}); });
      if(P.length<100||!R.last_id||R.last_id===last) break; last=R.last_id; } }
  return A; }
/* комиссия по факту: заказы за 30 дней с финансовыми данными (FBO — /v3/posting/fbo/list, realFBS/FBS — /v4/posting/fbs/list).
   C[артикул] = {F:{p — сумма цен, c — сумма комиссий, q}, R:{…}}; без финансовых данных — только цены заказов */
async function ozwComLoad(){ const C={}, now=Date.now(), since=new Date(now-30*864e5).toISOString(), to=new Date(now).toISOString();
  for(const [path, s] of [["/v3/posting/fbo/list","F"],["/v4/posting/fbs/list","R"]]){ let cur="", wf=true;
    for(let i=0;i<40;i++){ const q={cursor:cur, filter:{since, to}, limit:100, sort_dir:"ASC"}; if(wf) q.with={analytics_data:false, financial_data:true};
      let b; try{ b=await ozmApi(path, q); }catch(e){ if(wf&&/400/.test(e.message||"")){ wf=false; i--; continue; } throw e; }
      const R=b.result&&!Array.isArray(b.result)&&Array.isArray(b.result.postings)?b.result:b, L=ozmA(R,"postings","result");
      L.forEach(po=>{ if(/cancel/i.test(String(po.status||""))) return; const fp=ozmA(po.financial_data||{},"products"), ts=Date.parse(po.in_process_at||po.created_at||""), wk=ts>=now-7*864e5;
        ozmA(po,"products").forEach((x,k)=>{ const a=String(x.offer_id||""), qn=+x.quantity||1, pr=ozmN(x.price)*qn; if(!a||!(pr>0)) return; const f=fp[k]||{}, m=(C[a]=C[a]||{F:{p:0,c:0,q:0,pc:0,w:0},R:{p:0,c:0,q:0,pc:0,w:0}})[s];
          m.p+=pr; m.q+=qn; if(wk) m.w=(m.w||0)+qn; const cm=Math.abs(ozmN(f.commission_amount)); if(cm>0){ m.c+=cm; m.pc+=pr; } }); });
      const nx=String(R.cursor||""); if(!L.length||R.has_next===false||!nx||nx===cur) break; cur=nx; } }
  return C; }
async function ozwLoad(force, quiet){ if(OZW.busy) return; if(!force&&OZW.L&&Date.now()-OZW.at<10*60e3) return;
  if(!ozmOk()){ OZW.err="нужен новый скрипт таблицы (Code.gs ≥ 57)"; ozwPaint(); return; } if(!(OZ.keys||[]).length){ OZW.err="не подключён ключ Озона"; ozwPaint(); return; }
  OZW.busy=quiet?"":"Загружаю цены и остатки из Озона…"; OZW.err=""; if(!quiet) ozwPaint();
  try{ OZW.L=await ozmGoodsLoad(); OZW.at=Date.now(); OZW.aerr="";
    try{ OZW.A=await ozwActs(); }catch(e){ OZW.aerr=e.message||String(e); }
    try{ OZW.C=await ozwComLoad(); OZW.cerr=""; }catch(e){ OZW.cerr=e.message||String(e); }
    ozwCacheSave(); OZW.H=null; }catch(e){ OZW.err=e.message||String(e); }
  OZW.busy=""; ozwPaint(); if(typeof ozAgTick==="function") ozAgTick();
  /* что уже едет на склад Озона — из «Поставок» (тихо, не чаще раза в 30 мин) */
  if(OZW.L&&typeof ozSupLoad==="function"&&!OZS.busy&&Date.now()-(OZS.at||0)>30*60e3) ozSupLoad().then(()=>{ OZS.err=""; ozwPaint(); }, ()=>{}); }
/* фоновое обновление кэша для помощника: раз в 6 часов, пока сайт открыт у Даниила на вкладке «Озон» */
function ozwBg(){ if(OZW.busy||!ozmOk()||!(OZ.keys||[]).length) return; const c=ozwCache(); if(c&&Date.now()-c.at<6*3600e3) return; if(Date.now()-OZW.bg<30*60e3) return; OZW.bg=Date.now(); ozwLoad(true, true); }
function ozwRow(g){ return {art:g.art, price:g.price, mkt:g.mkt, pFbo:g.pFbo, pFbs:g.pFbs, stF:g.st.fbo[0], stR:g.st.fbs[0]+g.st.rfbs[0], acts:OZW.A[g.id]||[], cr:OZW.C[g.art]||null}; }
function ozwItems(){ return (OZW.L||[]).filter(g=>!g.arch&&g.art).map(g=>({g, e:ozwEcon(ozwRow(g))})); }
const ozwInSale=x=>ozmStock(x.g)>0||x.e.q30>0;
function ozwFilt(L){ const q=OZW.q.trim().toLowerCase(), f=OZW.f, w=OZW.w;
  return L.filter(x=>(f==="all"||(f==="sale"?ozwInSale(x):f==="loss"?(x.e.st==="loss"||x.e.st==="low"):f==="out"?ozmStock(x.g)<=0:f==="nocost"?x.e.st==="nocost"&&ozwInSale(x):f==="stk"?ozwsHot(ozwStk(x.g)):true))
    && (w==="all"||(w==="t")===x.e.own) && (!q||(x.g.name+" "+x.g.art+" "+(x.g.sku||"")).toLowerCase().includes(q))); }
const OZW_RANK={loss:0, low:1, nocost:2, noprice:3, ok:4};
function ozwSort(L){ return L.slice().sort((p,q)=>(OZW_RANK[p.e.st]-OZW_RANK[q.e.st])||((p.e.u==null?0:p.e.u)-(q.e.u==null?0:q.e.u))||p.g.name.localeCompare(q.g.name,"ru")); }
/* ---- Склад Озона (FBO): остатки, на сколько хватит, сколько привезти (15.12.2026, просьба Даниила) ----
   Осталось = на складе Озона минус резерв (резерв — уже заказано покупателями).
   Продажи в день — по заказам FBO за 30 дней (без отмен); если товар сейчас есть на складе, последняя неделя весит половину:
   (шт за 30 дн ÷ 30 + шт за 7 дн ÷ 7) ÷ 2. Нет заказов из Озона — по начислениям за 30 дней.
   Привезти = продажи в день × (запас N дней + 7 дней на дорогу и приёмку) − осталось − уже едет (заявки из «Поставок», не завершённые).
   Подсветка: «закончился» (0 шт, а продажи были или едет), «мало» — меньше 10 шт, «скоро закончится» — хватит на 14 дней и меньше. */
const OZWS_LOW=10, OZWS_LEAD=7, OZWS_SOON=14, OZWS_DAYS=[14,30,45,60], OZWS_LS="frudom-ozw-stk";
const OZWS=(()=>{ let s=null; try{ s=JSON.parse(localStorage.getItem(OZWS_LS)||"null"); }catch(e){} return Object.assign({d:30, w:"all", o:1, all:0}, s||{}); })();
function ozwsSave(){ try{ localStorage.setItem(OZWS_LS, JSON.stringify({d:OZWS.d, w:OZWS.w, o:OZWS.o, all:OZWS.all})); }catch(e){} }
/* что уже едет на склад Озона: заявки на поставку из «Поставок», которые ещё не завершены */
function ozwTransit(){ const M={}; if(typeof OZS==="undefined") return M;
  /* 15.12.2026: на приёмке и согласовании акта товар уже лежит на складе Озона (виден в остатке) — «в пути» только до приёмки, иначе считается дважды */
  const gone=st=>OZS_END.includes(st)||OZS_ACT.includes(st);
  (OZS.orders||[]).forEach(o=>{ if(gone(o.state)) return; (o.sup||[]).forEach(s=>{ if(gone(s.state)) return;
    (s.items||[]).forEach(x=>{ const a=String(x.art||""); if(!a||!(x.q>0)) return; const e=M[a]=M[a]||{q:0, n:[]}; e.q+=x.q; if(e.n.indexOf(o.num)<0) e.n.push(o.num); }); }); });
  return M; }
function ozwStk(g, T){ const present=Math.max(0, g.st.fbo[0]||0), res=Math.max(0, g.st.fbo[1]||0), av=Math.max(0, present-res);
  const C=OZW.C[g.art]&&OZW.C[g.art].F, H=ozwHist().M[g.art], src=C&&C.q>0?"orders":"acc";
  const q30=C&&C.q>0?C.q:Math.max(0, H?H.F.q:0), q7=src==="orders"&&C.w!=null?C.w:null;
  const rate=q30>0?(q7!=null&&present>0?(q30/30+q7/7)/2:q30/30):0;
  const tr=(T||ozwTransit())[g.art]||null, trq=tr?tr.q:0, days=rate>0?av/rate:null;
  const need=rate>0?Math.max(0, Math.ceil(rate*(OZWS.d+OZWS_LEAD))-av-trq):0;
  const st=av<=0?(q30>0||trq>0?"out":"none"):av<OZWS_LOW?"low":days!=null&&days<=OZWS_SOON?"soon":"ok";
  const own=(getPrefs().ozOwn||{})[g.art]==="t", rel=!g.arch&&(present>0||q30>0||trq>0);
  return {present, res, av, q30, q7, src, rate, days, tr, trq, need, st, own, rel}; }
const OZWS_RANK={out:0, low:1, soon:2, ok:3, none:4};
const ozwsHot=k=>k.st==="out"||k.st==="low";
function ozwsDays(k){ return k.days==null?"—":k.days<1?"меньше дня":"≈ "+Math.floor(k.days)+" "+plural(Math.floor(k.days),["день","дня","дней"]); }
function ozwsRate(r){ const n=v=>v.toLocaleString("ru-RU",{maximumFractionDigits:1});   /* «1,5 шт в день» / «≈ 1 шт в неделю» / «≈ 2 шт в месяц» */
  return r>=1?n(Math.round(r*10)/10)+" шт в день":r*7>=0.95?"≈ "+n(Math.round(r*7*10)/10)+" шт в неделю":"≈ "+n(Math.round(r*30*10)/10)+" шт в месяц"; }
function ozwsLab(k){ return {out:["закончился","red"], low:["мало · меньше "+OZWS_LOW+" шт","amb"], soon:["скоро закончится","amb"], ok:["запаса хватает","grn"], none:["нет на складе","gray"]}[k.st]; }
function ozwsAll(){ const T=ozwTransit(); return (OZW.L||[]).filter(g=>!g.arch&&g.art).map(g=>({g, k:ozwStk(g, T)})).filter(x=>x.k.rel); }
function ozwsSort(L){ return L.slice().sort((p,q)=>(OZWS_RANK[p.k.st]-OZWS_RANK[q.k.st])||((p.k.days==null?1e9:p.k.days)-(q.k.days==null?1e9:q.k.days))||p.g.name.localeCompare(q.g.name,"ru")); }
function ozwsRow(x){ const g=x.g, k=x.k, lab=ozwsLab(k);
  return `<div class="ozws-r ${k.st}" data-ozwsgo="${esc(g.id)}" role="button" tabindex="0" title="Открыть товар">
    <div class="ozws-n"><b>${esc(g.name)}</b><small>${esc(g.art)}${k.own?` · <span class="ozw-own t">Таня</span>`:""} · <span class="ozws-tag ${lab[1]}">${lab[0]}</span></small></div>
    <div class="ozws-c"><small>Осталось</small><b>${k.av} шт</b><em>${k.res?"ещё "+k.res+" в резерве":"&nbsp;"}</em></div>
    <div class="ozws-c"><small>Продаётся</small><b>${k.rate>0?ozwsRate(k.rate):"—"}</b><em>${k.q30?"за 30 дн "+k.q30+" шт"+(k.q7!=null?" · за 7 дн "+k.q7:""):"за 30 дн продаж нет"}</em></div>
    <div class="ozws-c"><small>Хватит</small><b class="${k.st==="out"||k.days!=null&&k.days<OZWS_LEAD?"neg":k.days!=null&&k.days<=OZWS_SOON?"amb":""}">${k.st==="out"?"закончился":ozwsDays(k)}</b><em>${k.trq?"едет "+k.trq+" шт":"&nbsp;"}</em></div>
    <div class="ozws-c ozws-need"><small>Привезти</small><b class="${k.need>0?"":"muted"}">${k.need>0?k.need+" шт":k.rate>0?"не нужно":"—"}</b><em>${k.need>0?"на "+OZWS.d+" дн":k.trq&&k.rate>0?"с учётом поставки":"&nbsp;"}</em></div>
    <i class="ozw-ch ozws-ar" aria-hidden="true"></i></div>`; }
function ozwsHtml(){ if(!OZW.L) return ""; const A=ozwsAll(); if(!A.length) return "";
  const tn=A.filter(x=>x.k.own), w=tn.length?OZWS.w:"all", L=ozwsSort(A.filter(x=>w==="all"||(w==="t")===x.k.own));
  const n=s=>L.filter(x=>x.k.st===s).length, out=n("out"), low=n("low"), soon=n("soon"), hot=L.filter(x=>x.k.st!=="ok"&&x.k.st!=="none"), rest=L.filter(x=>x.k.st==="ok"||x.k.st==="none");
  const toBring=L.filter(x=>x.k.need>0), op=!!OZWS.o, cntT=s=>A.filter(x=>(s==="all"||(s==="t")===x.k.own)&&ozwsHot(x.k)).length;
  const sum=[out?`<span class="ozws-s red">закончились · ${out}</span>`:"", low?`<span class="ozws-s amb">меньше ${OZWS_LOW} шт · ${low}</span>`:"", soon?`<span class="ozws-s amb2">скоро закончатся · ${soon}</span>`:""].join("")||`<span class="ozws-s grn">всего хватает</span>`;
  const lbl=(t,v)=>v?t+" · "+v:t;
  return `<div class="ozws${op?" open":""}${out+low?" hot":""}" id="ozws">
    <div class="ozws-h" data-ozwst="fold" role="button" tabindex="0" aria-expanded="${op}">
      <div><b>Склад Озона · FBO</b><small>${L.length} ${plural(L.length,["товар","товара","товаров"])}${w==="t"?" Тани":w==="m"?" ваших":""} · сколько осталось, на сколько хватит и что везти</small></div>
      <div class="ozws-sum">${sum}<i class="ozw-ch" aria-hidden="true"></i></div></div>
    ${op?`<div class="ozws-b">
      <div class="ozws-ctl">${tn.length?`<div class="pfchips ozseg">${ozChips([["all",lbl("Все",cntT("all"))],["m",lbl("Мои",cntT("m"))],["t",lbl("Танины",cntT("t"))]], w, "ozwsw")}</div>`:""}
        <div class="ozws-dd"><small>Запас на</small><div class="pfchips ozseg">${ozChips(OZWS_DAYS.map(d=>[String(d), d+" дн"]), String(OZWS.d), "ozwsd")}</div></div></div>
      ${L.length?`<div class="ozws-l">${(hot.length?hot:[]).map(ozwsRow).join("")}${!hot.length?`<div class="ozws-ok">Всего хватает: ни один товар не заканчивается в ближайшие ${OZWS_SOON} дней.</div>`:""}
        ${rest.length?(OZWS.all?rest.map(ozwsRow).join("")+`<button type="button" class="ozws-more" data-ozwst="all">Свернуть</button>`:`<button type="button" class="ozws-more" data-ozwst="all">Ещё ${rest.length} ${plural(rest.length,["товар","товара","товаров"])} — запаса хватает ›</button>`):""}</div>`:`<div class="ozws-ok">Здесь пусто.</div>`}
      <div class="ozws-f">${toBring.length?`<span>К поставке: <b>${toBring.length} ${plural(toBring.length,["товар","товара","товаров"])}, ${toBring.reduce((s,x)=>s+x.k.need,0)} шт</b></span><button type="button" class="btn sm" data-ozwst="copy">Скопировать список к поставке</button>`:`<span>Везти пока ничего не нужно.</span>`}
        <button type="button" class="btn sm ghost" data-ozv2="sup">Поставки ›</button></div>
      <small class="muted ozws-note">Как считается: продажи в день — по заказам со склада Озона за 30 дней (если товар сейчас есть, последняя неделя весит половину). Хватит = осталось ÷ продажи в день. Привезти = продажи в день × (${OZWS.d} дн запаса + ${OZWS_LEAD} дн на дорогу и приёмку) − осталось − то, что уже едет по заявкам из «Поставок». Подсвечено: меньше ${OZWS_LOW} шт или хватит на ${OZWS_SOON} дней и меньше.</small>
    </div>`:""}</div>`; }
function ozwsCopy(){ const A=ozwsSort(ozwsAll().filter(x=>(OZWS.w==="all"||(OZWS.w==="t")===x.k.own)&&x.k.need>0)); if(!A.length){ toast("err","Везти пока ничего не нужно"); return; }
  const who=OZWS.w==="t"?" (товар Тани)":OZWS.w==="m"?" (мой товар)":"";
  const txt="Поставка на склад Озона"+who+", запас на "+OZWS.d+" дн:\n"+A.map((x,i)=>(i+1)+". "+x.g.name+" ("+x.g.art+") — "+x.k.need+" шт · осталось "+x.k.av+" шт"+(x.k.trq?", едет "+x.k.trq:"")).join("\n")+"\nВсего: "+A.reduce((s,x)=>s+x.k.need,0)+" шт";
  (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>toast("ok","Список к поставке скопирован", A.length+" "+plural(A.length,["товар","товара","товаров"]))).catch(()=>{ window.prompt("Скопируйте список:", txt); }); }
function ozwsGo(id){ const g=(OZW.L||[]).find(z=>z.id===id); if(!g) return; OZW.f="all"; OZW.w="all"; OZW.q=""; OZW.open=id; ozwPaint();
  const n=$(`#ozw [data-ozwid="${CSS.escape(id)}"]`); if(n){ n.scrollIntoView({block:"start", behavior:"smooth"}); n.classList.add("ozws-flash"); setTimeout(()=>n.classList.remove("ozws-flash"), 1600); } }
function ozwsClick(t){ const s=t.closest("[data-ozwst]"); if(s){ const v=s.dataset.ozwst;
    if(v==="fold"){ OZWS.o=OZWS.o?0:1; ozwsSave(); ozwPaint(); } else if(v==="all"){ OZWS.all=OZWS.all?0:1; ozwsSave(); ozwPaint(); } else if(v==="copy") ozwsCopy(); return true; }
  const w=t.closest("[data-ozwsw]"); if(w){ OZWS.w=w.dataset.ozwsw; ozwsSave(); ozwPaint(); return true; }
  const d=t.closest("[data-ozwsd]"); if(d){ OZWS.d=+d.dataset.ozwsd||30; ozwsSave(); ozwPaint(); return true; }
  const go=t.closest("[data-ozwsgo]"); if(go){ ozwsGo(go.dataset.ozwsgo); return true; }
  if(t.closest("[data-ozwstile]")){ OZWS.o=1; ozwsSave(); ozwPaint(); const b=$("#ozws"); if(b) b.scrollIntoView({block:"start", behavior:"smooth"}); return true; }
  return false; }
/* в карточке товара: блок «Склад Озона» */
function ozwsBody(g){ const k=ozwStk(g); if(!k.rel) return ""; const lab=ozwsLab(k);
  return `<div class="ozw-sec ozws-sec"><div class="ozw-sh">Склад Озона · FBO <span class="ozws-tag ${lab[1]}">${lab[0]}</span></div>
    ${ozwLine("Осталось на складе Озона", k.av+" шт", k.res?"на складе "+k.present+" шт, из них "+k.res+" в резерве (уже заказаны)":"")}
    ${ozwLine("Продаётся", k.rate>0?ozwsRate(k.rate):"—", k.q30?"за 30 дней "+k.q30+" шт"+(k.q7!=null?" · за 7 дней "+k.q7+" шт":"")+(k.src==="acc"?" · по начислениям":""):"за 30 дней продаж не было")}
    ${ozwLine("Хватит", k.st==="out"?"закончился":ozwsDays(k), k.st!=="out"&&k.days!=null?"примерно до "+fd(ozAdd(todayISO(), Math.floor(k.days))):"")}
    ${k.trq?ozwLine("Уже едет", k.trq+" шт", "заявка № "+k.tr.n.map(esc).join(", ")):""}
    ${ozwLine("Привезти", k.need>0?k.need+" шт":k.rate>0?"не нужно":"—", k.rate>0?"на "+OZWS.d+" дн продаж + "+OZWS_LEAD+" дн на дорогу и приёмку"+(k.trq?", минус то, что едет":""):"нет продаж — не на что считать", "tot "+(k.need>0?"neg":""))}</div>`; }
/* ---- «Исправить всё»: что поменяется ---- */
function ozwPlan(L){ return L.filter(x=>(x.e.st==="loss"||x.e.st==="low")&&(x.e.tgt!=null?x.e.ptg:x.e.p20)).map(x=>{ const e=x.e, pg=e.tgt!=null?e.ptg:e.p20, np=Math.max(pg, Math.ceil(x.g.price||0)), off=e.acts.filter(y=>e.tgt!=null?y.ap>0&&y.ap<e.ptg:(y.ap>0&&e.unit(y.ap)<-0.5||y.ap>0&&y.ap<e.p15));
  return {x, np:np>x.g.price?np:Math.ceil(x.g.price), raise:np>x.g.price, off, min:e.p0}; }); }
/* ---- разметка ---- */
function ozwStBadge(e){ const tg=e.tgt!=null?ozwPct(e.tgt):"", t={loss:["Продаётся в минус","red"], low:[tg?"Ниже своей маржи "+tg:"Маржа ниже 15%","amb"], ok:[tg?"Держу маржу "+tg:"В плюсе","grn"], nocost:["Нет себестоимости","gray"], noprice:["Нет цены","gray"]}[e.st]; return `${tg&&e.st!=="nocost"?`<span class="ozw-tg" title="Своя маржа для этого товара">цель ${tg}</span>`:""}<span class="ozw-b ${t[1]}">${t[0]}</span>`; }
function ozwStock(g){ const f=g.st.fbo[0], r=g.st.fbs[0]+g.st.rfbs[0], k=ozwStk(g), hot=k.rel&&(k.st==="out"||k.st==="low"||k.st==="soon"), cls=k.st==="out"||k.st==="low"?" hot":k.st==="soon"?" soon":"";
  const fb=f?`<span class="ozw-fbo${hot?cls:""}">склад Озона ${f} шт${hot&&k.days!=null?" · хватит "+ozwsDays(k):""}</span>`:(k.st==="out"?`<span class="ozw-fbo hot">склад Озона · закончился</span>`:"");
  return `<span class="ozw-stk${f+r<=0&&k.st!=="out"?" none":""}">${f+r<=0&&k.st!=="out"?"нет в наличии":fb+((f||k.st==="out")&&r?" · ":"")+(r?"свой склад "+r+" шт":"")}</span>`; }
function ozwCard(x){ const g=x.g, e=x.e, op=OZW.open===g.id, cls={loss:"loss", low:"low", ok:"ok"}[e.st]||"na";
  const promo=e.amin!=null&&e.amin<(g.mkt>0?g.mkt:g.price)-0.5;
  return `<div class="ozw-it ${cls}${op?" open":""}" data-ozwid="${esc(g.id)}">
    <div class="ozw-h" data-ozwo="${esc(g.id)}" role="button" tabindex="0" aria-expanded="${op}">
      <div class="ozw-n"><b>${esc(g.name)}</b><small>${esc(g.art)} · <span class="ozw-own ${e.own?"t":""}">${e.own?"Таня":"Мой"}</span> · ${e.s==="R"?"realFBS":"FBO"} · ${ozwStock(g)}</small></div>
      <div class="ozw-k"><span><small>Продаётся по</small><b>${ozwR(e.pe)}</b>${promo?`<em>в акции · на витрине ${ozwR(g.mkt>0?g.mkt:g.price)}</em>`:""}</span>
        <span><small>На р/с с 1 шт</small><b>${e.pe>0?ozwR(e.acc(e.pe)):"—"}</b><em>после налога</em></span>
        <span class="ozw-pr"><small>Прибыль с 1 шт</small><b class="${e.u==null?"":e.u<-0.5?"neg":e.st==="low"?"amb":"pos"}">${e.u==null?"—":(e.u>0.5?"+":"")+ozwR(e.u).replace("-","−")}</b><em>${e.mg==null?(e.st==="nocost"?"впишите себестоимость":""):"маржа "+ozwPct(e.mg).replace("-","−")}</em></span></div>
      <div class="ozw-st">${ozwStBadge(e)}<i class="ozw-ch" aria-hidden="true"></i></div></div>
    ${op?ozwBody(x):""}</div>`; }
function ozwLine(l, v, sub, cls){ return `<div class="ozw-l${cls?" "+cls:""}"><span>${l}${sub?`<small>${sub}</small>`:""}</span><b>${v}</b></div>`; }
function ozwBody(x){ const g=x.g, e=x.e, P=e.pe, np=OZW.np[g.id]!=null?OZW.np[g.id]:"", prot=OZW.prot[g.id]!==false;
  const com=P*(e.comSeen?0:e.cp), acq=P*(1-(e.comSeen?0:e.cp))*e.a;
  const calc=P>0?`<div class="ozw-sec"><div class="ozw-sh">Из чего сейчас складываются деньги с 1 шт</div>
    ${ozwLine("Цена продажи", ozwR(P), e.amin!=null&&e.amin<=P+0.5&&e.acts.length?"цена акции":"с учётом ваших скидок")}
    ${e.comSeen?"":ozwLine("− Комиссия Озона", ozwR(-com).replace("-","−"), ozwPct(e.cp)+" от цены — "+(e.csrc==="orders"?"по вашим заказам за 30 дней":e.csrc==="calc"?"по ценам заказов и начислениям за 30 дней":"по данным карточки Озона"))}
    ${ozwLine("− Эквайринг", ozwR(-acq).replace("-","−"), ozwPct(e.a))}
    ${ozwLine("− Доставка и услуги Озона", ozwR(-e.fix).replace("-","−"), e.approx?"примерно — у товара мало продаж, взято среднее по магазину":"в среднем за 30 дней · "+(e.s==="F"?"FBO":"realFBS"))}
    ${ozwLine("− Доля общих расходов магазина", ozwR(-e.gen).replace("-","−"), "реклама, отзывы, приёмка — на 1 шт")}
    ${ozwLine("− Налог "+Math.round(e.rate*100)+"%", ozwR(-(P*e.k-e.fx)*e.rate).replace("-","−"))}
    ${ozwLine("= На р/с с 1 шт", ozwR(e.acc(P)), "", "tot")}
    ${e.cost!=null?ozwLine("− Себестоимость"+(e.own?" (Таня)":""), ozwR(-e.cost).replace("-","−"))+ozwLine("= Прибыль с 1 шт", (e.u>0.5?"+":"")+ozwR(e.u).replace("-","−"), e.mg!=null?"маржа "+ozwPct(e.mg).replace("-","−"):"", "tot "+(e.u<-0.5?"neg":"pos")):""}
  </div>`:"";
  const fact=e.fact?`<div class="ozw-fact">За 30 дней продано <b>${e.fact.q} шт</b> · в среднем пришло на р/с <b>${ozwR(e.fact.acc)}</b> с 1 шт после налога${e.fact.u!=null?` → прибыль <b class="${e.fact.u<-0.5?"neg":"pos"}">${(e.fact.u>0.5?"+":"")+ozwR(e.fact.u).replace("-","−")}</b>`:""}</div>`:`<div class="ozw-fact">За 30 дней продаж не было — расчёт по ценам Озона и средним расходам магазина.</div>`;
  const acts=e.acts.length?`<div class="ozw-sec"><div class="ozw-sh">В акциях</div>${e.acts.map(y=>{ const u=e.unit(y.ap); return `<div class="ozw-l"><span>${esc(y.title)}<small>по ${ozwR(y.ap)} → ${u==null?"на р/с "+ozwR(e.acc(y.ap)):"прибыль "+(u>0.5?"+":"")+ozwR(u).replace("-","−")+" с 1 шт"}${y.end?" · до "+fd(y.end.slice(0,10)):""}</small></span>${u!=null&&u<-0.5?`<button type="button" class="btn sm ozw-off" data-ozwoff="${esc(y.aid)}">Убрать из акции</button>`:`<b class="${u!=null&&u<-0.5?"neg":""}">${ozwR(y.ap)}</b>`}</div>`; }).join("")}</div>`:"";
  const ch=(v,l)=>v?`<button type="button" class="ozw-chip" data-ozwset="${v}">${l} · ${ozwR(v)}</button>`:"";
  const pv=+String(np).replace(/\s/g,"").replace(",","."), prev=pv>0?ozwPrev(e, pv):"";
  return `<div class="ozw-body"><div class="osh-fr">${fact}<button type="button" class="osh-open" data-osh="${esc(g.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7"/></svg>История продаж<i aria-hidden="true">›</i></button></div>${ozwsBody(g)}${ozwMgHtml(x)}${calc}${acts}
    ${false?``:`<div class="ozw-sec ozw-set"><div class="ozw-sh">Поставить цену на Озоне</div>
      <div class="ozw-chips">${e.tgt!=null&&e.ptg?ch(e.ptg,"Своя маржа "+ozwPct(e.tgt)):""}${ch(e.p0,"Без убытка")}${ch(e.p15,"Маржа 15%")}${ch(e.p20,"Маржа 20%")}</div>
      <div class="ozw-pin"><label>Цена, ₽<input type="text" inputmode="decimal" data-ozwp="${esc(g.id)}" value="${esc(String(np))}" placeholder="сейчас ${Math.round(g.price||0)}" autocomplete="off"></label>
        <button type="button" class="btn pri" data-ozwgo="${esc(g.id)}">Поставить</button></div>
      <div class="ozw-prev" id="ozw-prev-${esc(g.id)}">${prev}</div>
      <label class="ozw-prot"><input type="checkbox" data-ozwprot="${esc(g.id)}"${prot?" checked":""}> Не давать акциям Озона опускать цену ниже «без убытка»${e.p0?" ("+ozwR(e.p0)+")":""}</label>
      <small class="muted">Сейчас на Озоне: цена ${ozwR(g.price)}${g.old>g.price?" · зачёркнутая "+ozwR(g.old):""}${g.min>0?" · минимальная "+ozwR(g.min):""}. Озон обновит витрину за несколько минут.</small></div>`}
    <div class="ozw-sec ozw-ow"><div class="ozw-sh">Как продаётся, чей товар и себестоимость</div>
      <div class="ozw-owl"><small>Как продаётся</small><div class="pfchips ozseg ozw-owc">${ozChips([["F","FBO · склад Озона"],["R","realFBS · свой склад"]], e.s, "ozwsch")}</div>
        <small class="muted">${e.schSet?"отмечено вручную · <button type=\"button\" class=\"linkbtn\" data-ozwsch=\"\">определять само</button>":"определено само — по продажам и остаткам"}</small></div>
      <div class="ozw-owl"><small>Чей товар на ${e.s==="R"?"realFBS":"FBO"}</small><div class="pfchips ozseg ozw-owc">${ozChips([["m","Мой"],["t","Тани"]], e.own?"t":"m", "ozwown")}</div></div>
      <label class="ozw-cost">Себестоимость 1 шт${e.own?" (Таня)":""}, ₽<input type="text" inputmode="decimal" data-ozwcost="${esc(g.art)}" data-ozwt="${e.own?1:""}" value="${e.cost==null?"":esc(String(e.cost))}" placeholder="впишите" autocomplete="off"></label></div></div>`; }
/* «Своя маржа» в карточке товара */
const OZW_MGP=[["","Как у всех"],["0","0% · по себестоимости"],["5","5%"],["10","10%"]];
function ozwMgHtml(x){ const g=x.g, e=x.e, P=getPrefs(), raw=(P.ozMg||{})[g.art], cur=raw==null||raw===""?"":String(+raw), def=e.s==="R"?"25–30%":"15–20%";
  const pick=OZW_MGP.some(([v])=>v===cur)?cur:"c", tg=e.tgt;
  const now=e.mg!=null?`сейчас продаётся по ${ozwR(e.pe)} — маржа ${ozwPct(e.mg).replace("-","−")}`:"";
  const plan=tg==null?`Помощник держит общую маржу ${def}: ниже — поднимает цену, в акции — только если маржа не ниже.`:
    `Помощник держит маржу <b>${ozwPct(tg)}</b>${e.ptg?` (цена не ниже <b>${ozwR(e.ptg)}</b>)`:""}: ниже — поднимет цену до неё; нет заказов 3 дня — снижает цену на 5% раз в 2 дня, но не ниже неё; сам добавляет в акции и бустинги, где маржа по цене акции не ниже ${ozwPct(tg)}.${tg<0.05?" Рекламу на такой товар не включает: при марже "+ozwPct(tg)+" любой рекламный расход — уже минус.":""}`;
  return `<div class="ozw-sec ozw-mg${tg!=null?" on":""}"><div class="ozw-sh">Своя маржа для этого товара</div>
    <div class="ozw-mgr"><div class="pfchips ozseg">${ozChips(OZW_MGP.map(([v,t])=>[v, v===""?t+" · "+def:t]).concat([["c","Другая"]]), pick, "ozwmg")}</div>
      <label class="ozw-mgi${pick==="c"?" sh":""}"><input type="text" inputmode="decimal" data-ozwmgi="${esc(g.art)}" value="${pick==="c"?esc(cur):""}" placeholder="например 3" autocomplete="off"><span>%</span></label></div>
    <small class="ozw-mgn">${plan}${now?" · "+now:""}</small>
    ${tg!=null&&!ozwMgSrv()?`<small class="ozw-mgw">Скрипт таблицы старый (нужен Code.gs ${OZW_MGV}) — пока он не обновлён, помощник держит общие ${def}.</small>`:""}</div>`; }
function ozwMgSet(art, v){ const p=getPrefs(); p.ozMg=Object.assign({}, p.ozMg||{}); if(v==null||v==="") delete p.ozMg[art]; else p.ozMg[art]=Math.max(0, Math.min(80, Math.round(+v*10)/10));
  setPrefs(p,true); OZW.H=null; ozwCacheSave(); ozwPaint(); if(typeof ozAgTick==="function") ozAgTick();
  toast("ok", v==null||v===""?"Маржа товара — как у всех":"Своя маржа товара — "+String(p.ozMg[art]).replace(".",",")+"%", "Помощник учтёт это при следующей проверке (раз в 6 часов) — или «Проверить сейчас»"); }
function ozwPrev(e, p){ const u=e.unit(p), a=e.acc(p), mg=u!=null?u/p:null;
  return `По ${ozwR(p)}: на р/с <b>${ozwR(a)}</b> с 1 шт${u!=null?` · прибыль <b class="${u<-0.5?"neg":"pos"}">${(u>0.5?"+":"")+ozwR(u).replace("-","−")}</b> · маржа ${ozwPct(mg).replace("-","−")}`:""}${e.p0&&p<e.p0?` <span class="neg">— ниже «без убытка»</span>`:""}`; }
/* realFBS: маржа 25–30% (что прислал сайт последний раз) */
function ozwRfLine(){ const g=OZAG.s&&OZAG.s.guard, rf=g&&g.rf, on=OZAG.s&&OZAG.s.cfg&&OZAG.s.cfg.on&&OZAG.s.cfg.pm&&OZAG.s.cfg.pm.on;
  let t; if(!rf) t=`данных ещё нет — сайт пришлёт их сам, когда загрузит закупку из «ДАНЯ»`;
  else if(rf.why) t=`<span class="ozerr">не считаю: ${esc(rf.why)}</span>`;
  else t=`маржа сейчас <b class="${rf.mg!=null&&rf.mg<rf.lo?"neg":"pos"}">${ozwPct(rf.mg)}</b> · закупка за 30 дней ${ozwR(rf.Z)} = ${ozwPct(rf.rho)} от продаж по ценам сейчас (${ozwR(rf.R)}) · ${rf.n} ${plural(rf.n,["товар","товара","товаров"])}`;
  return `<div class="ozw-agl ozw-agrf"><span><b>realFBS — маржа не ниже ${Math.round(OZRFM.lo*100)}% (поднимает до ${Math.round(OZRFM.hi*100)}%)</b><br><small>${t}</small></span><b class="${on?"pos":""}">${on?"включено":"выключено"}</b></div>`; }
/* реклама: ключ Performance API и кампании за 7 дней */
function ozwAdHtml(){ const s=OZAG.s; if(!s) return ""; const pf=s.perf;
  if(!pf) return `<div class="ozw-agl"><span>Реклама — нужен новый скрипт таблицы (Code.gs ≥ 75)</span></div>`;
  if(!pf.on) return `<div class="ozw-ad"><div class="ozw-agl"><span><b>Реклама — не подключена</b><br><small>Помощник будет останавливать кампании, где реклама съедает прибыль. Сам рекламу не запускает и бюджеты не меняет.</small></span></div>
    <details class="ozw-adk"><summary>Подключить рекламу</summary><ol class="ozw-adsteps"><li>Кабинет Озона → «Настройки» → «API-ключи» → вкладка «Performance API».</li><li>«Создать аккаунт» (если его нет) → «Добавить ключ».</li><li>Скопируйте Client ID (кончается на @advertising.performance.ozon.ru) и Client Secret сюда.</li></ol>
      <div class="ozw-adf"><input type="text" id="ozw-adc" placeholder="Client ID" autocomplete="off"><input type="text" id="ozw-ads" placeholder="Client Secret" autocomplete="off" style="-webkit-text-security:disc"><button type="button" class="btn pri" data-ozwad="key">Подключить</button></div></details></div>`;
  const ad=s.ad, R=(ad&&ad.rows||[]).filter(x=>x.run||x.s>0), cpo=x=>x.cpo||/ALL_SKU_PROMO/i.test(x.type||"")||/оплата за заказ/i.test(x.title||""), bad=R.filter(x=>x.run&&!cpo(x)&&x.s>=300&&ad.mg!=null&&(x.drr==null||x.drr>ad.mg));
  const S=R.reduce((v,x)=>v+x.s,0), O=R.reduce((v,x)=>v+x.o,0);
  return `<div class="ozw-ad"><div class="ozw-agl"><span><b>Реклама — подключена</b> <small>ключ …${esc(pf.c4||"")}</small><br><small>${ad?`за 7 дней: расход ${ozwR(S)}, продажи с рекламы ${ozwR(O)}${O>0?" · ДРР "+ozwPct(S/O):""} · средняя маржа товаров ${ozwPct(ad.mg)} — кампанию, где ДРР выше маржи, помощник останавливает`:"кампании проверятся при следующей проверке"}</small></span><span><button type="button" class="btn sm ghost" data-ozwad="stat">Обновить</button> <button type="button" class="btn sm ghost" data-ozwad="del">Отключить</button></span></div>
    ${R.length?`<div class="ozw-adl">${R.slice(0,8).map(x=>`<div class="ozw-adr${bad.indexOf(x)>=0?" bad":""}"><span>${esc(x.title)}<small>${x.run?"работает":"остановлена"}${x.n?" · заказов "+Math.round(x.n):""}</small></span><b>${ozwR(x.s)}</b><em>${cpo(x)?"оплата за заказ":x.drr==null?"нет продаж":"ДРР "+ozwPct(x.drr)}</em></div>`).join("")}</div>`:""}</div>`; }
/* 15.12.2026: товар без продаж 7+ дней — помощник снижает цену на 5% раз в 2 дня, не ниже маржи 15% (realFBS 25%), и добавляет в акции (Code.gs ≥ 81) */
function ozwSlLine(){ const s=OZAG.s, c=s&&s.cfg, on=c&&c.on&&c.mode==="auto", sl=s&&s.run&&s.run.sl, old=(D.srvVer||0)<81;
  const st=old?`<small>нужен новый скрипт таблицы (Code.gs 81)</small>`:!on?`<small>работает, когда помощник включён в режиме «Сам убирает»</small>`:sl?`<small>${sl.err?`<span class="ozerr">${esc(sl.err)}</span>`:`не продаются: ${sl.n} · снижено при последней проверке: ${sl.done}${sl.floor&&sl.floor.length?" · уже на границе маржи: "+sl.floor.length:""}`}${sl.note?" · "+esc(sl.note):""}</small>${sl.list&&sl.list.length?`<small class="ozw-sll">${sl.list.slice(0,6).map(x=>esc(x[1])+" — нет заказов "+esc(x[2])+", маржа "+x[4]+"%").join(" · ")}${sl.list.length>6?" · …":""}</small>`:""}`:`<small>первая проверка — в ближайшие 6 часов</small>`;
  return `<div class="ozw-agl ozw-sl"><span>Нет продаж 7 дней (а товар есть): цена −5% раз в 2 дня и вход в акции Озона — но маржа не ниже 15% (realFBS 25%). Рекламу не включает. Всё видно в «Истории»<br>${st}</span><b class="${on&&!old?"pos":""}">${on&&!old?"включено":"выключено"}</b></div>`; }
function ozwAgHtml(){ const s=OZAG.s, c=s&&s.cfg, pm=c&&c.pm, auto=c&&c.on&&c.mode==="auto", on=c&&c.on;
  const log=(s&&s.log||[]).filter(x=>x.ok).slice(0,3);
  const op=ozwAgOpen();
  return `<div class="ozw-ag${op?" open":""}"><button type="button" class="ozw-agh" data-ozwagf aria-expanded="${op}"><b>Помощник следит за ценами</b><small>${!s?"Загружаю…":on?"проверяет каждые 6 часов"+(s.run&&s.run.at?" · последний раз "+esc(ozAgWhen(s.run.at)):""):"выключен"}</small><span class="ozw-agt">${op?"Свернуть":"Подробнее"}<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></button><div class="ozw-agb"><div class="ozw-agi">
    <div class="ozw-agl"><span>FBO: поднимает цену, если маржа ниже 15% (до 20%), и ставит минимальную цену «без убытка» — акции Озона не опустят ниже</span><b class="${pm&&pm.on&&on?"pos":""}">${pm&&pm.on&&on?"включено":"выключено"}</b></div>
    ${ozwSlLine()}
    <div class="ozw-agl"><span>Убирает товары из акций, где они в минус</span><div class="pfchips ozseg">${ozChips([["adv","Только советует"],["auto","Сам убирает"]], auto?"auto":"adv", "ozwag")}</div></div>
    ${ozwRfLine()}
    ${ozwAdHtml()}
    ${log.length?`<div class="ozw-agg">${log.map(x=>`<small>${esc(ozAgWhen(x.at))} · ${esc(x.name||x.art||"")} — ${x.k==="adoff"?"остановлена реклама":x.k==="adon"?"реклама запущена снова":x.k==="down"?"нет продаж — цена "+(x.prev?Math.round(x.prev)+" → ":"")+Math.round(x.ap)+" ₽":x.k==="price"?"цена "+(x.prev?Math.round(x.prev)+" → ":"")+Math.round(x.ap)+" ₽":x.k==="min"?"защита: не ниже "+Math.round(x.ap)+" ₽":x.k==="off"?"убран из акции «"+esc(x.title||"")+"»":"добавлен в акцию «"+esc(x.title||"")+"»"}</small>`).join("")}</div>`:""}</div></div></div>`; }
function ozwAgOpen(){ try{ return localStorage.getItem("frudom-ozwag")==="1"; }catch(e){ return false; } }
function ozwHtml(hasKey){ if(!hasKey) return `<div class="ozw-empty">Подключите Озон API (кнопка «⋯» сверху) — тогда здесь будут цены, остатки и деньги с каждой штуки.</div>`;
  if(!ozmOk()) return `<div class="ozw-empty">Нужен новый скрипт таблицы (Code.gs ≥ 57) — «Как обновить» в жёлтой плашке сверху.</div>`;
  if(!OZW.L) return `<div class="ozw-empty">${OZW.err?`<span class="ozerr">Не получилось: ${esc(OZW.err)}</span> <button type="button" class="btn sm" data-ozwre>Ещё раз</button>`:`<span class="spin"></span> ${esc(OZW.busy||"Загружаю цены и остатки из Озона…")}`}</div>`;
  const all=ozwItems(), sale=all.filter(ozwInSale), loss=sale.filter(x=>x.e.st==="loss"), low=sale.filter(x=>x.e.st==="low"), noc=sale.filter(x=>x.e.st==="nocost"), plan=ozwPlan(sale);
  const L=ozwSort(ozwFilt(all)), cnt=k=>k==="sale"?sale.length:k==="loss"?loss.length+low.length:k==="out"?all.filter(x=>ozmStock(x.g)<=0).length:k==="nocost"?noc.length:k==="stk"?stH:all.length;
  const tn=all.some(x=>x.e.own), stH=all.filter(x=>ozwsHot(ozwStk(x.g))).length;
  return `<div class="ozw-top">
    <div class="ozw-tiles"><div class="ozw-t red"><small>Продаются в минус</small><b>${loss.length}</b><span>по текущей цене</span></div><div class="ozw-t amb"><small>Маржа ниже 15%</small><b>${low.length}</b><span>в плюсе, но мало</span></div><div class="ozw-t grn"><small>В плюсе</small><b>${sale.filter(x=>x.e.st==="ok").length}</b><span>маржа от 15%</span></div>${noc.length?`<div class="ozw-t gray" data-ozwf="nocost" role="button" tabindex="0"><small>Нет себестоимости</small><b>${noc.length}</b><span>впишите — посчитаю</span></div>`:""}<div class="ozw-t ${stH?"red":"grn"} ozw-tst" data-ozwstile role="button" tabindex="0"><small>Мало на складе Озона</small><b>${stH}</b><span>${stH?"меньше "+OZWS_LOW+" шт — пора везти":"всего хватает"}</span></div></div>
    ${plan.length?`<div class="ozw-fix"><div><b>${plan.length} ${plural(plan.length,["товар продаётся","товара продаются","товаров продаются"])} в минус или с маржой ниже 15%</b><small>Можно исправить разом: цена — до маржи 20%, убрать из акций в минус, защита минимальной ценой. Лучше 1–2 продажи в плюс, чем 40 в минус.</small></div><button type="button" class="btn pri" data-ozwfix>Исправить ›</button></div>`:loss.length+low.length?"":`<div class="ozw-okb">Все товары в продаже — в плюсе с маржой от 15%.</div>`}
    ${ozwsHtml()}
    ${ozwAgHtml()}</div>
    <div class="ozw-flt"><div class="pfchips ozseg">${ozChips([["sale","В продаже · "+cnt("sale")],["loss","В минус и мало · "+cnt("loss")],["stk","Мало на складе · "+cnt("stk")],["out","Нет в наличии · "+cnt("out")],["all","Все · "+cnt("all")]], OZW.f, "ozwf")}</div>
      ${tn?`<div class="pfchips ozseg">${ozChips([["all","Все"],["m","Мои"],["t","Танины"]], OZW.w, "ozww")}</div>`:""}
      <input type="search" id="ozw-q" placeholder="Найти товар или артикул" value="${esc(OZW.q)}" autocomplete="off"></div>
    <div class="ozw-meta"><span>${L.length} ${plural(L.length,["товар","товара","товаров"])} · цены и остатки ${OZW.at?"на "+new Date(OZW.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}):""}${OZW.aerr?` · <span class="ozerr">акции не загрузились: ${esc(OZW.aerr)}</span>`:""}</span><button type="button" class="btn sm ghost" data-ozwre${OZW.busy?" disabled":""}>${OZW.busy?`<span class="spin"></span> Обновляю`:"Обновить"}</button></div>
    <div class="ozw-list">${L.length?L.map(ozwCard).join(""):`<div class="ozw-empty">Ничего не нашлось.</div>`}</div>
    <small class="muted ozw-note">Как считается: цена продажи (с акциями) − комиссия Озона − эквайринг − доставка и услуги за 1 шт (в среднем за 30 дней) − доля общих расходов магазина − налог ${ozTax()}% = на р/с; минус себестоимость = прибыль. Маржа — прибыль ÷ цена продажи.</small>`; }
function ozwPage(hasKey){ if(!OZW.L&&!OZW.busy&&!OZW.err&&hasKey&&ozmOk()) setTimeout(()=>ozwLoad(false), 0); return `<div id="ozw">${ozwHtml(hasKey)}</div>`; }
function ozwPaint(){ const el=$("#ozw"); if(!el) return; const ae=document.activeElement, fq=ae&&ae.id==="ozw-q", fp=ae&&ae.dataset&&(ae.dataset.ozwp||ae.dataset.ozwcost), fk=ae&&ae.dataset&&(ae.dataset.ozwp?"p":ae.dataset.ozwcost?"c":"");
  const y=window.scrollY; el.innerHTML=ozwHtml((OZ.keys||[]).length>0);
  if(fq){ const q=$("#ozw-q"); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  if(fp){ const i=el.querySelector(fk==="p"?`[data-ozwp="${CSS.escape(fp)}"]`:`[data-ozwcost="${CSS.escape(fp)}"]`); if(i){ i.focus(); try{ i.setSelectionRange(i.value.length, i.value.length); }catch(e){} } }
  if(Math.abs(window.scrollY-y)>2) window.scrollTo(0, y); }
const ozwFind=id=>ozwItems().find(x=>x.g.id===id);
/* ---- действия ---- */
async function ozwSetPrice(x, p, prot, quiet){ const g=x.g, e=x.e; p=Math.round(p);
  const min=prot&&e.p0?Math.min(e.p0, p):0, old=g.old>p?g.old:0;
  const body={prices:[{product_id:+g.id, offer_id:g.art, price:String(p), old_price:String(old), min_price:String(min), currency_code:"RUB", auto_action_enabled:g.auto?"ENABLED":"DISABLED"}]};
  const r=await ozmApi("/v1/product/import/prices", body, {w:"Цена на Озоне: "+g.name+" — "+Math.round(g.price||0)+" → "+p+" ₽"+(min?" (не ниже "+min+" ₽ в акциях)":"")}); const y=ozmA(r,"result")[0];
  if(y&&y.updated===false) throw new Error(ozmA(y,"errors").map(z=>z.message||z.code).join("; ")||"Озон не принял цену");
  const was=g.price; Object.assign(g, {price:p, old, min, mkt:p});   /* витрина обновится у Озона через несколько минут — считаем по новой цене (акции учитываются отдельно) */ if(!quiet) toast("ok", "Цена "+p+" ₽ отправлена в Озон", "было "+Math.round(was||0)+" ₽ · витрина обновится за несколько минут"); return true; }
/* убрать из акции по новой логике Озона: «Промокоды» — /v2/actions/products/deactivate; остальные (бустинги и т. п.) — /v1/actions/products/update
   с предельной ценой не ниже «маржа 15%» (нет — «без убытка»): выше лимита акции Озон убирает товар, ниже — оставляет, но уже не в минус */
async function ozwOffAct(x, aid, quiet){ const g=x.g, e=x.e, y=(OZW.A[g.id]||[]).find(z=>z.aid===aid), t="«"+(y?y.title:aid)+"»: "+g.name; let how="";
  try{ const r=await ozmApi("/v2/actions/products/deactivate", {action_id:+aid, product_ids:[String(g.id)]}, {w:"Убрал из акции "+t}); const R=r.result&&!Array.isArray(r.result)?r.result:r;
    if(ozmA(R,"product_ids").map(String).indexOf(String(g.id))>=0) how="убран"; }catch(er){}
  if(!how){ const np=Math.ceil(Math.max(e.p15||0, e.p0||0, (y&&y.ap||0)+1)); if(!(np>0)) throw new Error("нет себестоимости — не знаю, до какой цены поднять");
    const r=await ozmApi("/v1/actions/products/update", {action_id:+aid, products:[{product_id:+g.id, action_price:{amount:String(np), currency:"RUB"}}]}, {w:"Акция "+t+" — предельная цена "+np+" ₽"}); const R=r.result&&!Array.isArray(r.result)?r.result:r;
    const rej=ozmA(R,"rejected").filter(z=>!/no changes/i.test(z.reason||"")); if(rej.length) throw new Error(rej.map(z=>z.reason||"отклонено").join("; "));
    if(ozmA(R,"deactivated_product_ids").map(String).indexOf(String(g.id))>=0) how="убран"; else { how="в акции по "+np+" ₽"; if(y){ y.ap=np; if(!quiet) toast("ok","Цена в акции поднята до "+np+" ₽", y.title); return true; } } }
  OZW.A[g.id]=(OZW.A[g.id]||[]).filter(z=>z.aid!==aid); if(!quiet) toast("ok","Убран из акции", y?y.title:""); return true; }
function ozwFixOpen(){ const plan=ozwPlan(ozwItems().filter(ozwInSale)); if(!plan.length) return;
  const rows=plan.map(p=>{ const e=p.x.e; return `<div class="ozw-fr"><span><b>${esc(p.x.g.name)}</b><small>${e.own?"Таня · ":""}сейчас продаётся по ${ozwR(e.pe)} → прибыль ${(e.u>0.5?"+":"")+ozwR(e.u).replace("-","−")} с 1 шт</small>
    <small>${p.raise?"цена "+ozwR(p.x.g.price)+" → <b>"+ozwR(p.np)+"</b>":"цена остаётся "+ozwR(p.np)}${p.off.length?" · убрать из акций: "+p.off.map(y=>"«"+esc(y.title)+"» ("+ozwR(y.ap)+")").join(", "):""}${p.min?" · не ниже "+ozwR(p.min)+" в акциях":""}</small></span>
    <b class="pos">+${ozwR(e.unit(p.np))}</b></div>`; }).join("");
  openCard(ozHead("Озон · цены", "Исправить товары в минус", plan.length+" "+plural(plan.length,["товар","товара","товаров"]))+`<div class="ozw-fixw">
    <p class="muted">Для каждого товара: цена — до маржи 20%, убрать из акций, где он в минус, и поставить минимальную цену «без убытка», чтобы акции Озона не опускали ниже. Справа — прибыль с 1 шт по новой цене. Продаж станет меньше, зато каждая — в плюс.</p>
    <div class="ozw-frs">${rows}</div><div class="ozw-ff"><button type="button" class="btn pri" data-ozwfixgo>Исправить ${plan.length}</button></div><div id="ozw-fixlog"></div></div>`, true, ()=>{});
  const d=$("#fd-dcard"); if(d&&!d._ozwfx){ d._ozwfx=1; d.addEventListener("click", e=>{ const b=e.target.closest("[data-ozwfixgo]"); if(b) ozwFixGo(b); }); } }
async function ozwFixGo(b){ if(!armed(b, "Точно? Нажмите ещё раз")) return; b.disabled=true; b.innerHTML=`<span class="spin"></span> Исправляю…`;
  const plan=ozwPlan(ozwItems().filter(ozwInSale)), log=$("#ozw-fixlog"), out=[]; let ok=0, bad=0;
  for(const p of plan){ const n=p.x.g.name; try{ for(const y of p.off) await ozwOffAct(p.x, y.aid, true); await ozwSetPrice(p.x, p.np, true, true); ok++; out.push(`<div class="ozw-lg ok">✓ ${esc(n)} — ${ozwR(p.np)}${p.off.length?", убран из акций: "+p.off.length:""}</div>`); }
    catch(e){ bad++; out.push(`<div class="ozw-lg bad">✕ ${esc(n)} — ${esc(e.message||String(e))}</div>`); }
    if(log) log.innerHTML=out.join(""); }
  logEv("Озон", "Цены: исправил товары в минус — "+ok+(bad?", не получилось "+bad:""));
  b.innerHTML=bad?"Готово, с ошибками":"Готово"; toast(bad?"err":"ok", "Исправлено: "+ok+(bad?" · не получилось: "+bad:""), "Озон обновит витрину за несколько минут"); ozwCacheSave(); OZW.H=null; ozwPaint(); if(typeof ozAgTick==="function") ozAgTick(); }
function ozwClick(t){ if(!t.closest("#ozw")) return false;
  const oh=t.closest("[data-osh]"); if(oh){ ozshOpen(oh.dataset.osh); return true; }
  const af=t.closest("[data-ozwagf]"); if(af){ const box=af.closest(".ozw-ag"), op=!box.classList.contains("open"); box.classList.toggle("open",op); af.setAttribute("aria-expanded",op); af.querySelector(".ozw-agt").firstChild.nodeValue=op?"Свернуть":"Подробнее"; try{ localStorage.setItem("frudom-ozwag",op?"1":"0"); }catch(e){} return true; }
  if(ozwsClick(t)) return true;
  if(t.closest("[data-ozwre]")){ ozwLoad(true); return true; }
  const f=t.closest("[data-ozwf]"); if(f){ OZW.f=f.dataset.ozwf; ozwPaint(); return true; }
  const w=t.closest("[data-ozww]"); if(w){ OZW.w=w.dataset.ozww; ozwPaint(); return true; }
  if(t.closest("[data-ozwfix]")){ ozwFixOpen(); return true; }
  const adb=t.closest("[data-ozwad]"); if(adb){ const v=adb.dataset.ozwad; (async()=>{ try{
      if(v==="key"){ const c=($("#ozw-adc")||{}).value||"", k=($("#ozw-ads")||{}).value||""; if(!c.trim()||!k.trim()){ toast("err","Впишите Client ID и Client Secret"); return; }
        adb.disabled=true; const j=await ozAgApi("agPerfKey", {clientId:c.trim(), secret:k.trim()}); if(j.stat) OZAG.s.ad={at:new Date().toISOString(), mg:OZAG.s.ad&&OZAG.s.ad.mg, rows:j.stat.rows}; toast("ok","Реклама подключена", j.statErr?"Кампании пока не загрузились: "+j.statErr:"Кампаний: "+(j.stat?j.stat.rows.length:0)); }
      else if(v==="del"){ if(adb.dataset.sure!=="1"){ adb.dataset.sure="1"; adb.textContent="Точно отключить?"; return; } await ozAgApi("agPerfDel"); toast("ok","Ключ рекламы отключён"); }
      else { const j=await ozAgApi("agPerfStat"); if(j.statErr) toast("err","Не получилось", j.statErr); else if(j.stat){ OZAG.s.ad=Object.assign({}, OZAG.s.ad||{}, {rows:j.stat.rows}); toast("ok","Обновлено"); } }
    }catch(e){ toast("err","Не получилось", e.message); } adb.disabled=false; ozwPaint(); })(); return true; }
  const ag=t.closest("[data-ozwag]"); if(ag){ const v=ag.dataset.ozwag; (async()=>{ try{ const j=await ozAgApi("agCfg", v==="auto"?{on:1, mode:"auto"}:{on:1, mode:"advise"}); if(j.warn) toast("err","Не включилось", j.warn); else toast("ok", v==="auto"?"Помощник сам убирает товары из акций в минус":"Помощник только советует"); }catch(e){ toast("err","Не сохранилось", e.message); } ozwPaint(); })(); return true; }
  const it=t.closest("[data-ozwid]"), id=it&&it.dataset.ozwid;
  const o=t.closest("[data-ozwo]"); if(o&&!t.closest("input,button:not([data-ozwo])")){ OZW.open=OZW.open===id?"":id; ozwPaint(); if(OZW.open){ const n=$(`#ozw [data-ozwid="${CSS.escape(id)}"]`); if(n) n.scrollIntoView({block:"nearest", behavior:"smooth"}); } return true; }
  const st=t.closest("[data-ozwset]"); if(st&&id){ OZW.np[id]=st.dataset.ozwset; ozwPaint(); return true; }
  const ow=t.closest("[data-ozwown]"); if(ow&&id){ const x=ozwFind(id); if(x){ const on=ow.dataset.ozwown==="t"; if(on!==x.e.own){ ozOwnSet(x.e.ownKey||x.g.art, on); OZW.H=null; ozwCacheSave(); } ozwPaint(); } return true; }
  const sc=t.closest("[data-ozwsch]"); if(sc&&id){ const x=ozwFind(id); if(x){ const v=sc.dataset.ozwsch, p=getPrefs(); p.ozSch=Object.assign({}, p.ozSch||{}); if(v) p.ozSch[x.g.art]=v; else delete p.ozSch[x.g.art]; setPrefs(p,true); OZW.H=null; ozwCacheSave(); ozwPaint();
    toast("ok", v?"Отмечено: "+(v==="R"?"realFBS · свой склад":"FBO · склад Озона"):"Как продаётся — сайт определит сам"); } return true; }
  const mgb=t.closest("[data-ozwmg]"); if(mgb&&id){ const x=ozwFind(id); if(x){ const v=mgb.dataset.ozwmg; if(v==="c"){ const it=$(`#ozw [data-ozwid="${CSS.escape(id)}"] .ozw-mgi`); if(it){ it.classList.add("sh"); const i=it.querySelector("input"); if(i) i.focus(); } } else ozwMgSet(x.g.art, v); } return true; }
  const go=t.closest("[data-ozwgo]"); if(go&&id){ const x=ozwFind(id); if(!x) return true; const p=+String(OZW.np[id]||"").replace(/\s/g,"").replace(",",".");
    if(!(p>0)){ toast("err","Впишите цену"); const i=$(`#ozw [data-ozwp="${CSS.escape(id)}"]`); if(i) i.focus(); return true; }
    if(x.e.p0&&p<x.e.p0&&!armed(go, "Ниже «без убытка» — точно?")) return true;
    if(!(x.e.p0&&p<x.e.p0)&&!armed(go, "Поставить "+Math.round(p)+" ₽?")) return true;
    go.disabled=true; (async()=>{ try{ await ozwSetPrice(x, p, OZW.prot[id]!==false); delete OZW.np[id]; ozwCacheSave(); OZW.H=null; if(typeof ozAgTick==="function") ozAgTick(); }catch(e){ toast("err","Озон не принял цену", e.message); } ozwPaint(); })(); return true; }
  const off=t.closest("[data-ozwoff]"); if(off&&id){ const x=ozwFind(id); if(!x) return true; if(!armed(off, "Убрать? Нажмите ещё раз")) return true; off.disabled=true;
    (async()=>{ try{ await ozwOffAct(x, off.dataset.ozwoff); ozwCacheSave(); }catch(e){ toast("err","Не получилось убрать из акции", e.message); } ozwPaint(); })(); return true; }
  return false; }
document.addEventListener("input", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#ozw")) return;
  if(t.id==="ozw-q"){ OZW.q=t.value; clearTimeout(OZW.qt); OZW.qt=setTimeout(ozwPaint, 220); return; }
  if(t.dataset.ozwp){ const id=t.dataset.ozwp; OZW.np[id]=t.value; const x=ozwFind(id), p=+String(t.value).replace(/\s/g,"").replace(",","."), el=$("#ozw-prev-"+CSS.escape(id)); if(el&&x) el.innerHTML=p>0?ozwPrev(x.e, p):""; return; }
  if(t.dataset.ozwprot){ OZW.prot[t.dataset.ozwprot]=t.checked; } });
document.addEventListener("change", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#ozw")) return;
  if(t.dataset.ozwprot){ OZW.prot[t.dataset.ozwprot]=t.checked; return; }
  if(t.dataset.ozwmgi){ const v=String(t.value).replace(/[\s%]/g,"").replace(",","."); if(v===""){ ozwMgSet(t.dataset.ozwmgi, ""); return; } if(!(+v>=0&&+v<=80)){ toast("err","Маржа — число от 0 до 80"); return; } ozwMgSet(t.dataset.ozwmgi, +v); return; }
  if(t.dataset.ozwcost){ const art=t.dataset.ozwcost, v=String(t.value).replace(/\s/g,"").replace(",","."), P=getPrefs(), own=t.dataset.ozwt==="1", f=own?"ozTp":"ozCost";
    if(v!==""&&!(+v>=0)){ toast("err","Себестоимость — число"); return; } P[f]=Object.assign({}, P[f]||{}); if(v==="") delete P[f][art]; else P[f][art]=+v; setPrefs(P,true); OZW.H=null; ozwPaint(); if(typeof ozAgTick==="function") ozAgTick(); } });
document.addEventListener("keydown", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#ozw")) return;
  if((e.key==="Enter"||e.key===" ")&&t.matches("[data-ozwo],[data-ozwf],[data-ozwsgo],[data-ozwst],[data-ozwstile]")){ e.preventDefault(); ozwClick(t); return; }
  if(e.key==="Enter"&&t.dataset.ozwmgi){ e.preventDefault(); t.blur(); return; }
  if(e.key==="Enter"&&t.dataset.ozwp){ e.preventDefault(); const b=$(`#ozw [data-ozwgo="${CSS.escape(t.dataset.ozwp)}"]`); if(b) b.click(); } });
/* ---- для помощника: экономика по каждому артикулу из кэша цен (и товары Тани тоже) ---- */
function ozwGuard(){ const c=ozwCache(); if(!c||Date.now()-c.at>30*864e5) return {}; const M={};
  Object.entries(c.m).forEach(([art,y])=>{ if(y.ar) return; const e=ozwEcon({art, price:y.p, mkt:y.mk, pFbo:y.pc, pFbs:y.pf, stF:y.st, stR:y.sr, acts:(y.a||[]).map(z=>({aid:z[0], ap:z[1]})), cr:y.cr||null});
    if(e.cost==null||!e.p0) return; const r=1-e.k;
    M[art]={n:y.n||art, c:e.cost, r:Math.round(r*1e4)/1e4, fix:Math.round(e.fx*100)/100, p0:e.p0, pt:null, t:e.own?1:0,
      mh:e.mg==null?null:Math.round(e.mg*1e4)/1e4, rv:y.p>0?y.p:null, R15:e.p15, R20:e.p20, q:e.q30, cm:e.cost, pe:e.pe>0?Math.round(e.pe):null, st:(y.st||0)+(y.sr||0), u:e.u==null?null:Math.round(e.u), net:e.pe>0?Math.round(e.acc(e.pe)):null};
    const tgt=ozTarget(), d=e.k*(1-e.rate); M[art].pt=d>0.05?Math.ceil((e.cost+tgt+e.fx*(1-e.rate))/d):null;
    if(e.tgt!=null) Object.assign(M[art], {mm:1, lo:e.tgt, hi:e.tgt, R15:e.ptg, R20:e.ptg}); });
  return M; }
/* ---- realFBS: маржа 25–30% (14.12.2026, просьба Даниила) ----
   Закупку realFBS по товарам не ведём — она записана суммами за день во вкладке «ДАНЯ» (ozRfRows). Поэтому себестоимость 1 шт
   оценивается одной долей на все товары realFBS: ρ = закупка за 30 дней ÷ продажи за 30 дней по ЦЕНАМ СЕЙЧАС (Σ шт × цена продажи сейчас).
   Себестоимость 1 шт = цена сейчас × ρ — в рублях она не меняется, когда поднимаем цену (поэтому подъёмы не «накручиваются»).
   Расходы Озона за 1 шт (комиссия, эквайринг, доставка, доля общих) — свои у каждого товара (ozwEcon по схеме realFBS).
   Помощник (ozPmRun_ в Code.gs) поднимает цену товара, если маржа ниже 25% — до 30%; минимальная цена = цена при марже 25% (акции Озона не опустят ниже). */
const OZRFM={lo:0.25, hi:0.30, days:30};
function ozwRfGuard(){ const out={M:{}, meta:null, why:""}, c=ozwCache();
  if(!c||Date.now()-c.at>30*864e5){ out.why="нет свежих цен Озона — откройте «Цены и остатки»"; return out; }
  if(!OZ.d){ out.why="нет данных Озона"; return out; }
  if(!OZRF.rows){ out.why="закупка из «ДАНЯ» ещё не загружена"; return out; }
  const t=todayISO(), a=ozAdd(t,-(OZRFM.days-1)), Z=ozRfRows().filter(r=>r.d>=a&&r.d<=t&&!r.off).reduce((s,r)=>s+r.s,0);
  const RF=ozCalc({a, b:t, sch:"RFBS"}), Q={};
  RF.L.forEach(p=>{ if(p.tanya) return; const art=ozBase(p.key); if(!art||/^sku:/.test(art)||ozOwnT("R:"+art)) return; Q[art]=(Q[art]||0)+(p.q||0); });
  /* товары, которые лежат на своём складе (realFBS), но за 30 дней не продавались — тоже под защитой */
  Object.entries(c.m).forEach(([art,y])=>{ if(!y.ar&&(y.sr||0)>0&&!(y.st>0)&&Q[art]==null&&!ozOwnT(art)&&!ozOwnT("R:"+art)) Q[art]=0; });
  const L=[]; let Rn=0;
  Object.keys(Q).forEach(art=>{ const y=c.m[art]; if(!y||y.ar) return;
    const e=ozwEcon({art, price:y.p, mkt:y.mk, pFbo:y.pc, pFbs:y.pf, stF:y.st, stR:y.sr, acts:(y.a||[]).map(z=>({aid:z[0], ap:z[1]})), cr:y.cr||null, sch:"R"});
    if(!(e.pe>0)||!(e.k>0)) return; L.push({art, y, e, q:Q[art]}); Rn+=Q[art]*e.pe; });
  if(!(Z>0)){ out.why="в «ДАНЯ» за 30 дней нет закупки с пометкой «Озон»"; return out; }
  if(!(Rn>=1000)){ out.why="за 30 дней мало продаж realFBS"; return out; }
  const rho=Z/Rn; if(!(rho>0.05&&rho<0.95)){ out.why="закупка "+Math.round(rho*100)+"% от продаж — похоже, в «ДАНЯ» что-то не так, цены не трогаю"; return out; }
  let P=0, rate=null;
  L.forEach(({art,y,e,q})=>{ rate=e.rate; const cst=Math.round(e.pe*rho*100)/100, k=e.k, fx=e.fx, R1=1-rate;
    const u=(e.pe*k-fx)*R1-cst, need=m=>{ const d=k*R1-m; return d>0.05?Math.ceil((fx*R1+cst)/d):null; };
    const tg=ozwTgt(art), lo=tg!=null?tg:OZRFM.lo, hi=tg!=null?tg:OZRFM.hi;
    const p0=need(0), plo=need(lo), phi=need(hi); if(!p0) return; P+=q*u;
    out.M[art]={n:y.n||art, c:cst, r:Math.round((1-k)*1e4)/1e4, fix:Math.round(fx*100)/100, p0, pt:phi, t:0, rf:1, lo, hi, mm:tg!=null?1:0,
      mh:Math.round(u/e.pe*1e4)/1e4, rv:y.p>0?y.p:null, R15:plo, R20:phi, q, cm:cst, pe:Math.round(e.pe), st:(y.st||0)+(y.sr||0), u:Math.round(u), net:Math.round(e.acc(e.pe))}; });
  out.meta={at:new Date().toISOString(), a, b:t, Z:Math.round(Z), R:Math.round(Rn), rho:Math.round(rho*1e4)/1e4, mg:Rn>0?Math.round(P/Rn*1e4)/1e4:null, n:Object.keys(out.M).length, lo:OZRFM.lo, hi:OZRFM.hi};
  return out; }
window.__ozw={OZW, items:()=>ozwItems().map(x=>({id:x.g.id, art:x.g.art, e:Object.assign({}, x.e, {acc:null, unit:null})})), guard:()=>ozwGuard(), stock:()=>ozwsAll().map(x=>({g:{id:x.g.id, art:x.g.art}, k:Object.assign({}, x.k, {tr:null})})), rfGuard:()=>ozwRfGuard(), load:()=>ozwLoad(true), prefs:o=>{ const p=getPrefs(); Object.assign(p,o); setPrefs(p,true); }, sync30:()=>ozSync(false, [ozAdd(todayISO(),-29), todayISO()], true)};   /* для тестов (dev/test/ozon-prices.py) */
/* ---- История продаж товара (15.12.2026, просьба Даниила): когда заказали, по какой цене, куда, статус; как цена влияет на продажи ---- */
const OSH={c:{}, busy:"", err:"", id:"", d:30, s:"all", f:"all", day:"", n:60, req:0};
const OSH_ST={awaiting_registration:"Оформляется", acceptance_in_progress:"Принимается", awaiting_approve:"Ждёт подтверждения", awaiting_packaging:"Ждёт сборки", awaiting_verification:"Проверяется",
  awaiting_deliver:"Ждёт отгрузки", sent_by_seller:"Отправлен продавцом", driver_pickup:"У водителя", delivering:"Доставляется", last_mile:"Последняя миля", arbitration:"Спор", client_arbitration:"Спор",
  delivered:"Доставлен", cancelled:"Отменён", cancelled_from_split_pending:"Отменён", not_accepted:"Не принят"};
const oshKind=st=>/cancel|not_accepted/i.test(st)?"cancel":/^delivered$/i.test(st)?"done":"way";
const oshMsk=t=>new Date(t+3*36e5);
const oshDay=t=>oshMsk(t).toISOString().slice(0,10);
const oshTime=t=>oshMsk(t).toISOString().slice(11,16);
const OSH_WD=["вс","пн","вт","ср","чт","пт","сб"], OSH_WDF=["воскресенье","понедельник","вторник","среда","четверг","пятница","суббота"], OSH_WDA=["воскресенье","понедельник","вторник","среду","четверг","пятницу","субботу"];
async function oshLoad(days){ const now=Date.now(), since=new Date(now-days*864e5).toISOString(), to=new Date(now).toISOString(), out=[];
  for(const [path, s] of [["/v3/posting/fbo/list","F"],["/v4/posting/fbs/list","R"]]){ let cur="", wf=2;
    for(let i=0;i<80;i++){ const q={cursor:cur, filter:{since, to}, limit:100, sort_dir:"DESC"}; if(wf===2) q.with={analytics_data:true, financial_data:true}; else if(wf===1) q.with={financial_data:true};
      let b; try{ b=await ozmApi(path, q); }catch(e){ if(wf&&/400/.test(e.message||"")){ wf--; i--; continue; } throw e; }
      const R=b.result&&!Array.isArray(b.result)&&Array.isArray(b.result.postings)?b.result:b, L=ozmA(R,"postings","result");
      L.forEach(po=>{ const fp=ozmA(po.financial_data||{},"products"), an=po.analytics_data||{}, ts=Date.parse(po.in_process_at||po.created_at||"")||0; if(!ts) return;
        ozmA(po,"products").forEach((x,k)=>{ const f=fp[k]||{}, a=String(x.offer_id||""); if(!a) return;
          out.push({a, n:String(po.posting_number||""), s, st:String(po.status||""), t:ts, q:+x.quantity||1, p:ozmN(x.price), op:ozmN(f.old_price), pay:ozmN(f.payout),
            city:String(an.city||an.region||""), wh:String(an.warehouse_name||(po.delivery_method&&po.delivery_method.warehouse)||""), act:ozmA(f,"actions").map(String).filter(Boolean).slice(0,2)}); }); });
      const nx=String(R.cursor||""); if(!L.length||R.has_next===false||!nx||nx===cur) break; cur=nx; } }
  return out; }
/* заказы за N дней: из памяти, если загружали не раньше 15 минут назад (или есть более длинный период) */
function oshGet(d){ const fresh=Object.keys(OSH.c).map(Number).filter(k=>k>=d&&Date.now()-OSH.c[k].at<15*60e3).sort((a,b)=>a-b)[0]; return fresh?OSH.c[fresh]:null; }
async function oshFetch(d){ if(OSH.busy) return; OSH.busy="Загружаю заказы из Озона за "+d+" "+plural(d,["день","дня","дней"])+"…"; OSH.err=""; oshDraw(); const rq=++OSH.req;
  try{ const L=await oshLoad(d); OSH.c[d]={at:Date.now(), L}; }catch(e){ OSH.err=e.message||String(e); }
  if(rq===OSH.req){ OSH.busy=""; oshDraw(); } }
function ozshOpen(id){ const x=ozwFind(id); if(!x) return; OSH.id=id; OSH.s="all"; OSH.f="all"; OSH.day=""; OSH.n=60; if(![7,30,90].includes(OSH.d)) OSH.d=30;
  const g=x.g, e=x.e;
  openCard(ozHead("Озон · история продаж", esc(g.name), `${esc(g.art)} · <span class="ozw-own ${e.own?"t":""}">${e.own?"Таня":"Мой"}</span> · ${e.s==="R"?"realFBS":"FBO"} · сейчас ${ozwR(e.pe)}`)+`<div class="osh" id="osh-b"></div>`, true, ()=>{});
  const d=$("#fd-dcard"); if(d) d.classList.add("oshwin");
  oshDraw(); if(!oshGet(OSH.d)) oshFetch(OSH.d); }
function oshData(){ const x=ozwFind(OSH.id), c=oshGet(OSH.d); if(!x||!c) return null; const art=x.g.art, since=Date.now()-OSH.d*864e5;
  const A=c.L.filter(o=>o.a===art&&o.t>=since).sort((p,q)=>q.t-p.t), S=A.filter(o=>OSH.s==="all"||o.s===OSH.s);
  return {x, A, S, both:A.some(o=>o.s==="F")&&A.some(o=>o.s==="R")}; }
const oshQ=L=>L.reduce((s,o)=>s+o.q,0);
const oshSum=L=>L.reduce((s,o)=>s+o.p*o.q,0);
/* периоды цены: подряд идущие заказы с почти той же ценой (±2%) */
function oshRuns(L){ const R=[]; L.slice().sort((p,q)=>p.t-q.t).forEach(o=>{ const r=R[R.length-1]; if(r&&Math.abs(o.p-r.p)/Math.max(1,r.p)<=0.02){ r.q+=o.q; r.sum+=o.p*o.q; r.p=r.sum/r.q; r.b=o.t; } else R.push({a:o.t, b:o.t, q:o.q, sum:o.p*o.q, p:o.p}); });
  R.forEach((r,i)=>{ const end=i<R.length-1?R[i+1].a:Date.now(); r.days=Math.max(1, (end-r.a)/864e5); r.pd=r.q/r.days; }); return R; }
function oshChart(D, d0){ const days=[], idx={}; for(let i=OSH.d-1;i>=0;i--){ const k=oshDay(Date.now()-i*864e5); idx[k]=days.length; days.push({k, q:0, c:0, s:0, sq:0}); }
  D.S.forEach(o=>{ const j=idx[oshDay(o.t)]; if(j==null) return; const r=days[j]; if(oshKind(o.st)==="cancel") r.c+=o.q; else { r.q+=o.q; r.s+=o.p*o.q; r.sq+=o.q; } });
  const W=720, H=150, pl=4, pr=58, pt=12, pb=4, n=days.length, bw=(W-pl-pr)/n, mq=Math.max(1, ...days.map(r=>r.q+r.c));
  const pz=days.filter(r=>r.sq).map(r=>r.s/r.sq), pmin=pz.length?Math.min(...pz):0, pmax=pz.length?Math.max(...pz):0, pspan=Math.max(1, pmax-pmin);
  const py=v=>pt+(H-pt-pb)*(pmax===pmin?0.4:1-(v-pmin)/pspan*0.85-0.075);
  const bars=days.map((r,i)=>{ const x=pl+i*bw, h1=(H-pt-pb)*r.q/mq, h2=(H-pt-pb)*r.c/mq, y1=H-pb-h1, sel=OSH.day===r.k, dt=new Date(r.k+"T12:00:00Z");
    const tip=`${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}, ${OSH_WD[dt.getUTCDay()]}: ${r.q} шт${r.sq?" · средняя цена "+ozwR(r.s/r.sq):""}${r.c?" · отменено "+r.c+" шт":""}`;
    return `<g class="osh-bar${sel?" sel":""}${OSH.day&&!sel?" dim":""}" data-oshday="${r.k}"><title>${tip}</title><rect class="hit" x="${x}" y="${pt}" width="${bw}" height="${H-pt-pb}"/>`+
      (r.q?`<rect class="q" x="${x+bw*0.16}" y="${y1}" width="${bw*0.68}" height="${Math.max(1.5,h1)}" rx="${Math.min(3,bw*0.2)}"/>`:"")+
      (r.c?`<rect class="c" x="${x+bw*0.16}" y="${y1-h2}" width="${bw*0.68}" height="${Math.max(1.5,h2)}" rx="${Math.min(3,bw*0.2)}"/>`:"")+`</g>`; }).join("");
  const pts=days.map((r,i)=>r.sq?[pl+i*bw+bw/2, py(r.s/r.sq)]:null).filter(Boolean), line=pts.length>1?`<polyline class="pl" points="${pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")}"/>`:"";
  const dots=pts.map(p=>`<circle class="pd" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6"/>`).join("");
  const ax=[0, Math.floor((n-1)/2), n-1].map(i=>{ const dt=new Date(days[i].k+"T12:00:00Z"); return `<span>${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}</span>`; }).join("");
  return `<div class="osh-chw2"><svg class="osh-ch" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Заказы и цена по дням">${bars}${line}${dots}</svg>${pz.length?`<em class="osh-pmax" style="top:${(py(pmax)/H*100).toFixed(1)}%">${ozwR(pmax)}</em>`+(pmax!==pmin?`<em class="osh-pmin" style="top:${(py(pmin)/H*100).toFixed(1)}%">${ozwR(pmin)}</em>`:""):""}<div class="osh-ax">${ax}</div></div>`; }
function oshHtml(){ if(!OSH.id) return ""; const D=oshData();
  const per=`<div class="pfchips ozseg osh-per">${ozChips([["7","7 дней"],["30","30 дней"],["90","90 дней"]], String(OSH.d), "oshd")}</div>`;
  if(!D){ return `<div class="osh-top">${per}</div>`+(OSH.err?`<div class="osh-err">Не получилось загрузить заказы: ${esc(OSH.err)} <button type="button" class="btn sm" data-oshre>Ещё раз</button></div>`
      :`<div class="osh-load"><span class="spin"></span> ${esc(OSH.busy||"Загружаю заказы из Озона…")}<small>Первый раз — до минуты, дальше быстро</small></div>`); }
  const S=D.S, ok=S.filter(o=>oshKind(o.st)!=="cancel"), can=S.filter(o=>oshKind(o.st)==="cancel"), done=S.filter(o=>oshKind(o.st)==="done"), way=S.filter(o=>oshKind(o.st)==="way");
  const q=oshQ(ok), cq=oshQ(can), sum=oshSum(ok), avg=q?sum/q:null, ps=ok.map(o=>o.p), pmin=ps.length?Math.min(...ps):null, pmax=ps.length?Math.max(...ps):null;
  const payL=ok.filter(o=>o.pay>0), payU=oshQ(payL)?payL.reduce((s,o)=>s+o.pay,0)/oshQ(payL):null;
  const sch=D.both?`<div class="pfchips ozseg osh-sch">${ozChips([["all","Все"],["F","FBO"],["R","realFBS"]], OSH.s, "oshs")}</div>`:"";
  const tile=(k, lab, v, sub)=>`<button type="button" class="osh-t${OSH.f===k?" on":""}" data-oshf="${k}"><small>${lab}</small><b>${v}</b>${sub?`<span>${sub}</span>`:""}</button>`;
  const tiles=`<div class="osh-ts">${tile("ok","Заказали", q+" шт", ok.length+" "+plural(ok.length,["заказ","заказа","заказов"])+" · "+(Math.round(q/OSH.d*10)/10).toLocaleString("ru-RU")+" шт в день")}
    ${tile("ok","Средняя цена", avg==null?"—":ozwR(avg), pmin==null?"":pmin===pmax?"одна цена":"от "+ozwR(pmin)+" до "+ozwR(pmax))}
    ${tile("ok","На сумму", ozwR(sum), payU!=null?"Озон перечислит ≈ "+ozwR(payU)+" с 1 шт":"по цене продажи")}
    ${tile("done","Доставлено", oshQ(done)+" шт", way.length?"в пути "+oshQ(way)+" шт":"всё доставлено")}
    ${tile("cancel","Отменили", cq+" шт", q+cq?Math.round(cq/(q+cq)*100)+"% заказов":"")}</div>`;
  /* цена и продажи: как менялась цена и сколько в день продавалось при каждой */
  const runs=oshRuns(ok), rr=runs.slice(-6).reverse(), mpd=Math.max(0.01, ...rr.map(r=>r.pd));
  let tip=""; if(runs.length>=2){ const a=runs[runs.length-2], b=runs[runs.length-1]; if(b.days>=2&&a.days>=2){ const k=b.pd/a.pd, up=b.p>a.p;
      if(up&&k<0.7) tip=`После подъёма цены ${ozwR(a.p)} → ${ozwR(b.p)} заказывают в ${(Math.round(1/k*10)/10).toLocaleString("ru-RU")} раза реже.`;
      else if(!up&&k>1.3) tip=`После снижения цены ${ozwR(a.p)} → ${ozwR(b.p)} заказывают в ${(Math.round(k*10)/10).toLocaleString("ru-RU")} раза чаще.`;
      else if(up&&k>=0.9) tip=`Цену подняли ${ozwR(a.p)} → ${ozwR(b.p)} — заказывают не реже, чем раньше.`; } }
  const e=D.x.e, runRow=r=>{ const u=e.unit?e.unit(r.p):null, a=new Date(r.a+3*36e5), b=new Date(Math.min(Date.now(), r.b)+3*36e5), f=d=>d.getUTCDate()+" "+MON[d.getUTCMonth()];
    return `<div class="osh-r"><span><b>${ozwR(r.p)}</b><small>${f(a)===f(b)?f(a):f(a)+" – "+f(b)} · ${r.q} шт${u!=null?` · прибыль сейчас ${(u>0.5?"+":"")+ozwR(u).replace("-","−")} с 1 шт`:""}</small></span>
      <i class="osh-rb"><i style="width:${Math.max(4, r.pd/mpd*100)}%"></i></i><em>${(Math.round(r.pd*10)/10).toLocaleString("ru-RU")} шт/день</em></div>`; };
  const price=ok.length?`<div class="osh-sec"><div class="osh-h">Цена и продажи<small>по какой цене заказывали и как быстро продавалось</small></div>${tip?`<div class="osh-tip">${tip}</div>`:""}${rr.map(runRow).join("")}</div>`:"";
  /* куда и когда */
  const grp=(L, key)=>{ const M={}; L.forEach(o=>{ const k=o[key]; if(k) M[k]=(M[k]||0)+o.q; }); return Object.entries(M).sort((a,b)=>b[1]-a[1]); };
  const cities=grp(ok,"city").slice(0,6), whs=grp(ok.filter(o=>o.s==="F"),"wh").slice(0,4), mc=cities.length?cities[0][1]:1;
  const wd=[0,0,0,0,0,0,0]; ok.forEach(o=>{ wd[oshMsk(o.t).getUTCDay()]+=o.q; }); const mw=Math.max(1,...wd), best=wd.indexOf(Math.max(...wd));
  const hr=[0,0,0,0]; ok.forEach(o=>{ hr[Math.floor(oshMsk(o.t).getUTCHours()/6)]+=o.q; }); const bh=hr.indexOf(Math.max(...hr)), HRL=["ночью","утром","днём","вечером"];
  const where=ok.length?`<div class="osh-sec osh-2"><div><div class="osh-h">Когда заказывают<small>${q>=5?"чаще всего — "+(best===2?"во ":"в ")+OSH_WDA[best]+", "+HRL[bh]+" (по Москве)":"мало заказов, чтобы судить"}</small></div>
      <div class="osh-wd">${[1,2,3,4,5,6,0].map(i=>`<span title="${OSH_WDF[i]}: ${wd[i]} шт"><i style="height:${Math.max(4, wd[i]/mw*100)}%"${i===best&&q>=5?' class="b"':""}></i><small>${OSH_WD[i]}</small></span>`).join("")}</div></div>
    ${cities.length?`<div><div class="osh-h">Куда везут<small>${whs.length?"со склада: "+whs.map(([w,n])=>esc(w.replace(/_/g," "))+" · "+n).join(", "):"города покупателей"}</small></div>
      ${cities.map(([c,n])=>`<div class="osh-c"><span>${esc(c)}</span><i class="osh-rb"><i style="width:${n/mc*100}%"></i></i><em>${n} шт</em></div>`).join("")}</div>`:""}</div>`:"";
  /* список заказов */
  let L=S; if(OSH.f==="done") L=done; else if(OSH.f==="cancel") L=can; else if(OSH.f==="way") L=way; else if(OSH.f==="ok") L=ok;
  if(OSH.day) L=L.filter(o=>oshDay(o.t)===OSH.day);
  const flab={all:"Все заказы",ok:"Заказы без отменённых",done:"Доставленные",way:"В пути",cancel:"Отменённые"}[OSH.f];
  const shown=L.slice(0, OSH.n); let lastD="", rows="";
  shown.forEach(o=>{ const dk=oshDay(o.t); if(dk!==lastD){ lastD=dk; const dt=new Date(dk+"T12:00:00Z"), dl=L.filter(z=>oshDay(z.t)===dk);
      rows+=`<div class="osh-dh"><b>${dk===oshDay(Date.now())?"Сегодня · ":dk===oshDay(Date.now()-864e5)?"Вчера · ":""}${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}, ${OSH_WD[dt.getUTCDay()]}</b><small>${oshQ(dl)} шт · ${ozwR(oshSum(dl))}</small></div>`; }
    const k=oshKind(o.st), disc=o.op>o.p+0.5?`<s>${ozwR(o.op)}</s>`:"";
    rows+=`<div class="osh-o ${k}"><span class="osh-tm">${oshTime(o.t)}</span><span class="osh-on"><b>${o.q} шт × ${ozwR(o.p)}</b>${disc}<small>№ ${esc(o.n)} · ${o.s==="R"?"realFBS":"FBO"}${o.city?" · "+esc(o.city):""}${o.act.length?" · "+o.act.map(esc).join(", "):""}${o.pay>0?" · Озон перечислит "+ozwR(o.pay):""}</small></span><span class="osh-sst ${k}">${esc(OSH_ST[o.st]||o.st||"—")}</span></div>`; });
  const more=L.length>shown.length?`<button type="button" class="btn sm ghost osh-more" data-oshmore>Показать ещё ${Math.min(60, L.length-shown.length)} из ${L.length-shown.length}</button>`:"";
  const dayChip=OSH.day?`<button type="button" class="osh-dc" data-oshday="">${new Date(OSH.day+"T12:00:00Z").getUTCDate()} ${MON[new Date(OSH.day+"T12:00:00Z").getUTCMonth()]} ×</button>`:"";
  const list=`<div class="osh-sec"><div class="osh-h">${flab}${dayChip}<small>${L.length} ${plural(L.length,["заказ","заказа","заказов"])} · ${oshQ(L)} шт</small></div>${rows||`<div class="muted">Заказов нет.</div>`}${more}</div>`;
  const c=oshGet(OSH.d), ago=c?Math.max(0, Math.round((Date.now()-c.at)/60e3)):0;
  return `<div class="osh-top">${per}${sch}<span class="osh-upd">${OSH.busy?`<span class="spin"></span> обновляю…`:`обновлено ${ago?ago+" мин назад":"только что"} · <button type="button" class="linkbtn" data-oshre>Обновить</button>`}</span></div>
    ${S.length?tiles+`<div class="osh-sec osh-chw"><div class="osh-h">По дням<small><i class="osh-lq"></i>заказали · <i class="osh-lc"></i>отменили · <i class="osh-lp"></i>средняя цена · нажмите на день</small></div>${oshChart(D)}</div>`+price+where+list
      :`<div class="osh-empty">За ${OSH.d} ${plural(OSH.d,["день","дня","дней"])} заказов этого товара не было${OSH.d<90?` · <button type="button" class="linkbtn" data-oshd="90">посмотреть за 90 дней</button>`:""}.</div>`}
    <p class="osh-note">Здесь — заказы: когда покупатель оформил и по какой цене. В «Выплатах» Озон засчитывает продажу позже, когда товар выкупили, — поэтому числа за период могут немного отличаться.</p>`; }
function oshDraw(){ const b=$("#osh-b"); if(!b||!b.isConnected) return; const sc=b.closest("dialog"), y=sc?sc.scrollTop:0; b.innerHTML=oshHtml(); if(sc) sc.scrollTop=y; }
document.addEventListener("click", ev=>{ const t=ev.target; if(!t.closest||!t.closest("#osh-b")) return;
  const d=t.closest("[data-oshd]"); if(d){ OSH.d=+d.dataset.oshd; OSH.day=""; OSH.n=60; oshDraw(); if(!oshGet(OSH.d)) oshFetch(OSH.d); return; }
  const s=t.closest("[data-oshs]"); if(s){ OSH.s=s.dataset.oshs; OSH.n=60; oshDraw(); return; }
  const f=t.closest("[data-oshf]"); if(f){ OSH.f=OSH.f===f.dataset.oshf?"all":f.dataset.oshf; OSH.n=60; oshDraw(); return; }
  const dy=t.closest("[data-oshday]"); if(dy){ const v=dy.dataset.oshday; OSH.day=OSH.day===v?"":v; OSH.n=60; oshDraw(); return; }
  if(t.closest("[data-oshmore]")){ OSH.n+=60; oshDraw(); return; }
  if(t.closest("[data-oshre]")){ delete OSH.c[OSH.d]; Object.keys(OSH.c).forEach(k=>{ if(+k>=OSH.d) delete OSH.c[k]; }); oshFetch(OSH.d); return; } });
window.__osh={open:ozshOpen, st:OSH, data:oshData};

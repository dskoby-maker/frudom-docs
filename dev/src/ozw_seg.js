/* ===== Озон → «Цены и остатки» (13.12.2026, просьба Даниила) =====
   Не цена на витрине, а сколько реально придёт на р/с с 1 шт после налога, и прибыль с 1 шт.
   Цена продажи сейчас = цена с акциями продавца (marketing_seller_price), а если товар в акции дешевле — цена акции.
   На р/с с 1 шт = цена × (1 − комиссия Озона) × (1 − эквайринг) − доставка и прочие услуги за 1 шт − доля общих расходов магазина за 1 шт,
   потом минус налог (ozTax). Прибыль = на р/с − себестоимость (у товара Тани — её себестоимость ozTp).
   Комиссия — из Озона (/v5/product/info/prices: sales_percent_fbo / _fbs); в начислениях API её нет, она уже вычтена из «Выручки».
   Доставка, эквайринг и доля общих — по факту за 30 дней (ozCalc); у товара без продаж — середина по магазину (помечено «примерно»).
   Маржа = прибыль ÷ цена продажи. Цели — 15% (не ниже) и 20% (ставим). Кэш на устройстве — OZW_LS, его берёт ozAgGuard для помощника. */
const OZW_LS="frudom-oz-prc", OZW_LO=0.15, OZW_HI=0.20;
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
function ozwEcon(x){ const H=ozwHist(), rate=H.rate, m=H.M[x.art], P=getPrefs(), own=(P.ozOwn||{})[x.art]==="t";
  const cRaw=((own?P.ozTp:P.ozCost)||{})[x.art], cost=cRaw==null||cRaw===""||!isFinite(+cRaw)?null:+cRaw;
  let s=m&&(m.F.q||m.R.q)?(m.F.q>=m.R.q?"F":"R"):((x.stF||0)>0?"F":(x.stR||0)>0?"R":"F"); const h=m?m[s]:null;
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
  const u=pe>0?unit(pe):null, mg=u!=null&&pe>0?u/pe:null, p0=need(0), p15=need(OZW_LO), p20=need(OZW_HI);
  const st=cost==null?"nocost":!(pe>0)?"noprice":u<-0.5?"loss":mg<OZW_LO-0.0005?"low":"ok";
  /* факт: сколько в среднем пришло с 1 шт за 30 дней (после налога, с долей общих) */
  const fq=m?m.F.q+m.R.q:0, fnet=m?m.F.net+m.R.net:0, fact=fq>0?{q:fq, acc:(fnet+(m.sh||0))/fq*(1-rate)}:null;
  if(fact&&cost!=null) fact.u=fact.acc-cost;
  return {own, cost, s, cp, csrc, a, fix, gen, fx, k, rate, approx, comSeen, pe, amin, acc, unit, u, mg, p0, p15, p20, st, fact, q30:fq, acts}; }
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
      L.forEach(po=>{ if(/cancel/i.test(String(po.status||""))) return; const fp=ozmA(po.financial_data||{},"products");
        ozmA(po,"products").forEach((x,k)=>{ const a=String(x.offer_id||""), qn=+x.quantity||1, pr=ozmN(x.price)*qn; if(!a||!(pr>0)) return; const f=fp[k]||{}, m=(C[a]=C[a]||{F:{p:0,c:0,q:0,pc:0},R:{p:0,c:0,q:0,pc:0}})[s];
          m.p+=pr; m.q+=qn; const cm=Math.abs(ozmN(f.commission_amount)); if(cm>0){ m.c+=cm; m.pc+=pr; } }); });
      const nx=String(R.cursor||""); if(!L.length||R.has_next===false||!nx||nx===cur) break; cur=nx; } }
  return C; }
async function ozwLoad(force, quiet){ if(OZW.busy) return; if(!force&&OZW.L&&Date.now()-OZW.at<10*60e3) return;
  if(!ozmOk()){ OZW.err="нужен новый скрипт таблицы (Code.gs ≥ 57)"; ozwPaint(); return; } if(!(OZ.keys||[]).length){ OZW.err="не подключён ключ Озона"; ozwPaint(); return; }
  OZW.busy=quiet?"":"Загружаю цены и остатки из Озона…"; OZW.err=""; if(!quiet) ozwPaint();
  try{ OZW.L=await ozmGoodsLoad(); OZW.at=Date.now(); OZW.aerr="";
    try{ OZW.A=await ozwActs(); }catch(e){ OZW.aerr=e.message||String(e); }
    try{ OZW.C=await ozwComLoad(); OZW.cerr=""; }catch(e){ OZW.cerr=e.message||String(e); }
    ozwCacheSave(); OZW.H=null; }catch(e){ OZW.err=e.message||String(e); }
  OZW.busy=""; ozwPaint(); if(typeof ozAgTick==="function") ozAgTick(); }
/* фоновое обновление кэша для помощника: раз в 6 часов, пока сайт открыт у Даниила на вкладке «Озон» */
function ozwBg(){ if(OZW.busy||!ozmOk()||!(OZ.keys||[]).length) return; const c=ozwCache(); if(c&&Date.now()-c.at<6*3600e3) return; if(Date.now()-OZW.bg<30*60e3) return; OZW.bg=Date.now(); ozwLoad(true, true); }
function ozwRow(g){ return {art:g.art, price:g.price, mkt:g.mkt, pFbo:g.pFbo, pFbs:g.pFbs, stF:g.st.fbo[0], stR:g.st.fbs[0]+g.st.rfbs[0], acts:OZW.A[g.id]||[], cr:OZW.C[g.art]||null}; }
function ozwItems(){ return (OZW.L||[]).filter(g=>!g.arch&&g.art).map(g=>({g, e:ozwEcon(ozwRow(g))})); }
const ozwInSale=x=>ozmStock(x.g)>0||x.e.q30>0;
function ozwFilt(L){ const q=OZW.q.trim().toLowerCase(), f=OZW.f, w=OZW.w;
  return L.filter(x=>(f==="all"||(f==="sale"?ozwInSale(x):f==="loss"?(x.e.st==="loss"||x.e.st==="low"):f==="out"?ozmStock(x.g)<=0:f==="nocost"?x.e.st==="nocost"&&ozwInSale(x):true))
    && (w==="all"||(w==="t")===x.e.own) && (!q||(x.g.name+" "+x.g.art+" "+(x.g.sku||"")).toLowerCase().includes(q))); }
const OZW_RANK={loss:0, low:1, nocost:2, noprice:3, ok:4};
function ozwSort(L){ return L.slice().sort((p,q)=>(OZW_RANK[p.e.st]-OZW_RANK[q.e.st])||((p.e.u==null?0:p.e.u)-(q.e.u==null?0:q.e.u))||p.g.name.localeCompare(q.g.name,"ru")); }
/* ---- «Исправить всё»: что поменяется ---- */
function ozwPlan(L){ return L.filter(x=>(x.e.st==="loss"||x.e.st==="low")&&x.e.p20).map(x=>{ const e=x.e, np=Math.max(e.p20, Math.ceil(x.g.price||0)), off=e.acts.filter(y=>y.ap>0&&e.unit(y.ap)<-0.5||y.ap>0&&y.ap<e.p15);
  return {x, np:np>x.g.price?np:Math.ceil(x.g.price), raise:np>x.g.price, off, min:e.p0}; }); }
/* ---- разметка ---- */
function ozwStBadge(e){ const t={loss:["Продаётся в минус","red"], low:["Маржа ниже 15%","amb"], ok:["В плюсе","grn"], nocost:["Нет себестоимости","gray"], noprice:["Нет цены","gray"]}[e.st]; return `<span class="ozw-b ${t[1]}">${t[0]}</span>`; }
function ozwStock(g){ const f=g.st.fbo[0], r=g.st.fbs[0]+g.st.rfbs[0]; return `<span class="ozw-stk${f+r<=0?" none":""}">${f+r<=0?"нет в наличии":(f?"склад Озона "+f+" шт":"")+(f&&r?" · ":"")+(r?"свой склад "+r+" шт":"")}</span>`; }
function ozwCard(x){ const g=x.g, e=x.e, op=OZW.open===g.id, cls={loss:"loss", low:"low", ok:"ok"}[e.st]||"na";
  const promo=e.amin!=null&&e.amin<(g.mkt>0?g.mkt:g.price)-0.5;
  return `<div class="ozw-it ${cls}${op?" open":""}" data-ozwid="${esc(g.id)}">
    <div class="ozw-h" data-ozwo="${esc(g.id)}" role="button" tabindex="0" aria-expanded="${op}">
      <div class="ozw-n"><b>${esc(g.name)}</b><small>${esc(g.art)} · <span class="ozw-own ${e.own?"t":""}">${e.own?"Таня":"Мой"}</span> · ${ozwStock(g)}</small></div>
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
  return `<div class="ozw-body">${fact}${calc}${acts}
    <div class="ozw-sec ozw-set"><div class="ozw-sh">Поставить цену на Озоне</div>
      <div class="ozw-chips">${ch(e.p0,"Без убытка")}${ch(e.p15,"Маржа 15%")}${ch(e.p20,"Маржа 20%")}</div>
      <div class="ozw-pin"><label>Цена, ₽<input type="text" inputmode="decimal" data-ozwp="${esc(g.id)}" value="${esc(String(np))}" placeholder="сейчас ${Math.round(g.price||0)}" autocomplete="off"></label>
        <button type="button" class="btn pri" data-ozwgo="${esc(g.id)}">Поставить</button></div>
      <div class="ozw-prev" id="ozw-prev-${esc(g.id)}">${prev}</div>
      <label class="ozw-prot"><input type="checkbox" data-ozwprot="${esc(g.id)}"${prot?" checked":""}> Не давать акциям Озона опускать цену ниже «без убытка»${e.p0?" ("+ozwR(e.p0)+")":""}</label>
      <small class="muted">Сейчас на Озоне: цена ${ozwR(g.price)}${g.old>g.price?" · зачёркнутая "+ozwR(g.old):""}${g.min>0?" · минимальная "+ozwR(g.min):""}. Озон обновит витрину за несколько минут.</small></div>
    <div class="ozw-sec ozw-ow"><div class="ozw-sh">Чей товар и себестоимость</div>
      <div class="pfchips ozseg ozw-owc">${ozChips([["m","Мой"],["t","Тани"]], e.own?"t":"m", "ozwown")}</div>
      <label class="ozw-cost">Себестоимость 1 шт${e.own?" (Таня)":""}, ₽<input type="text" inputmode="decimal" data-ozwcost="${esc(g.art)}" value="${e.cost==null?"":esc(String(e.cost))}" placeholder="впишите" autocomplete="off"></label></div></div>`; }
function ozwPrev(e, p){ const u=e.unit(p), a=e.acc(p), mg=u!=null?u/p:null;
  return `По ${ozwR(p)}: на р/с <b>${ozwR(a)}</b> с 1 шт${u!=null?` · прибыль <b class="${u<-0.5?"neg":"pos"}">${(u>0.5?"+":"")+ozwR(u).replace("-","−")}</b> · маржа ${ozwPct(mg).replace("-","−")}`:""}${e.p0&&p<e.p0?` <span class="neg">— ниже «без убытка»</span>`:""}`; }
function ozwAgHtml(){ const s=OZAG.s, c=s&&s.cfg, pm=c&&c.pm, auto=c&&c.on&&c.mode==="auto", on=c&&c.on;
  const log=(s&&s.log||[]).filter(x=>x.ok).slice(0,3);
  return `<div class="ozw-ag"><div class="ozw-agh"><b>Помощник следит за ценами</b><small>${!s?"Загружаю…":on?"проверяет каждые 6 часов"+(s.run&&s.run.at?" · последний раз "+esc(ozAgWhen(s.run.at)):""):"выключен"}</small></div>
    <div class="ozw-agl"><span>Поднимает цену, если маржа ниже 15% (до 20%), и ставит минимальную цену «без убытка» — акции Озона не опустят ниже</span><b class="${pm&&pm.on&&on?"pos":""}">${pm&&pm.on&&on?"включено":"выключено"}</b></div>
    <div class="ozw-agl"><span>Убирает товары из акций, где они в минус</span><div class="pfchips ozseg">${ozChips([["adv","Только советует"],["auto","Сам убирает"]], auto?"auto":"adv", "ozwag")}</div></div>
    ${log.length?`<div class="ozw-agg">${log.map(x=>`<small>${esc(ozAgWhen(x.at))} · ${esc(x.name||x.art||"")} — ${x.k==="price"?"цена "+(x.prev?Math.round(x.prev)+" → ":"")+Math.round(x.ap)+" ₽":x.k==="min"?"защита: не ниже "+Math.round(x.ap)+" ₽":x.k==="off"?"убран из акции «"+esc(x.title||"")+"»":"добавлен в акцию «"+esc(x.title||"")+"»"}</small>`).join("")}</div>`:""}</div>`; }
function ozwHtml(hasKey){ if(!hasKey) return `<div class="ozw-empty">Подключите Озон API (кнопка «⋯» сверху) — тогда здесь будут цены, остатки и деньги с каждой штуки.</div>`;
  if(!ozmOk()) return `<div class="ozw-empty">Нужен новый скрипт таблицы (Code.gs ≥ 57) — «Как обновить» в жёлтой плашке сверху.</div>`;
  if(!OZW.L) return `<div class="ozw-empty">${OZW.err?`<span class="ozerr">Не получилось: ${esc(OZW.err)}</span> <button type="button" class="btn sm" data-ozwre>Ещё раз</button>`:`<span class="spin"></span> ${esc(OZW.busy||"Загружаю цены и остатки из Озона…")}`}</div>`;
  const all=ozwItems(), sale=all.filter(ozwInSale), loss=sale.filter(x=>x.e.st==="loss"), low=sale.filter(x=>x.e.st==="low"), noc=sale.filter(x=>x.e.st==="nocost"), plan=ozwPlan(sale);
  const L=ozwSort(ozwFilt(all)), cnt=k=>k==="sale"?sale.length:k==="loss"?loss.length+low.length:k==="out"?all.filter(x=>ozmStock(x.g)<=0).length:k==="nocost"?noc.length:all.length;
  const tn=all.some(x=>x.e.own);
  return `<div class="ozw-top">
    <div class="ozw-tiles"><div class="ozw-t red"><small>Продаются в минус</small><b>${loss.length}</b><span>по текущей цене</span></div><div class="ozw-t amb"><small>Маржа ниже 15%</small><b>${low.length}</b><span>в плюсе, но мало</span></div><div class="ozw-t grn"><small>В плюсе</small><b>${sale.filter(x=>x.e.st==="ok").length}</b><span>маржа от 15%</span></div>${noc.length?`<div class="ozw-t gray" data-ozwf="nocost" role="button" tabindex="0"><small>Нет себестоимости</small><b>${noc.length}</b><span>впишите — посчитаю</span></div>`:""}</div>
    ${plan.length?`<div class="ozw-fix"><div><b>${plan.length} ${plural(plan.length,["товар продаётся","товара продаются","товаров продаются"])} в минус или с маржой ниже 15%</b><small>Можно исправить разом: цена — до маржи 20%, убрать из акций в минус, защита минимальной ценой. Лучше 1–2 продажи в плюс, чем 40 в минус.</small></div><button type="button" class="btn pri" data-ozwfix>Исправить ›</button></div>`:loss.length+low.length?"":`<div class="ozw-okb">Все товары в продаже — в плюсе с маржой от 15%.</div>`}
    ${ozwAgHtml()}</div>
    <div class="ozw-flt"><div class="pfchips ozseg">${ozChips([["sale","В продаже · "+cnt("sale")],["loss","В минус и мало · "+cnt("loss")],["out","Нет в наличии · "+cnt("out")],["all","Все · "+cnt("all")]], OZW.f, "ozwf")}</div>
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
  if(t.closest("[data-ozwre]")){ ozwLoad(true); return true; }
  const f=t.closest("[data-ozwf]"); if(f){ OZW.f=f.dataset.ozwf; ozwPaint(); return true; }
  const w=t.closest("[data-ozww]"); if(w){ OZW.w=w.dataset.ozww; ozwPaint(); return true; }
  if(t.closest("[data-ozwfix]")){ ozwFixOpen(); return true; }
  const ag=t.closest("[data-ozwag]"); if(ag){ const v=ag.dataset.ozwag; (async()=>{ try{ const j=await ozAgApi("agCfg", v==="auto"?{on:1, mode:"auto"}:{on:1, mode:"advise"}); if(j.warn) toast("err","Не включилось", j.warn); else toast("ok", v==="auto"?"Помощник сам убирает товары из акций в минус":"Помощник только советует"); }catch(e){ toast("err","Не сохранилось", e.message); } ozwPaint(); })(); return true; }
  const it=t.closest("[data-ozwid]"), id=it&&it.dataset.ozwid;
  const o=t.closest("[data-ozwo]"); if(o&&!t.closest("input,button:not([data-ozwo])")){ OZW.open=OZW.open===id?"":id; ozwPaint(); if(OZW.open){ const n=$(`#ozw [data-ozwid="${CSS.escape(id)}"]`); if(n) n.scrollIntoView({block:"nearest", behavior:"smooth"}); } return true; }
  const st=t.closest("[data-ozwset]"); if(st&&id){ OZW.np[id]=st.dataset.ozwset; ozwPaint(); return true; }
  const ow=t.closest("[data-ozwown]"); if(ow&&id){ const x=ozwFind(id); if(x){ const on=ow.dataset.ozwown==="t"; if(on!==x.e.own){ ozOwnSet(x.g.art, on); OZW.H=null; ozwCacheSave(); } ozwPaint(); } return true; }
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
  if(t.dataset.ozwcost){ const art=t.dataset.ozwcost, v=String(t.value).replace(/\s/g,"").replace(",","."), P=getPrefs(), own=(P.ozOwn||{})[art]==="t", f=own?"ozTp":"ozCost";
    if(v!==""&&!(+v>=0)){ toast("err","Себестоимость — число"); return; } P[f]=Object.assign({}, P[f]||{}); if(v==="") delete P[f][art]; else P[f][art]=+v; setPrefs(P,true); OZW.H=null; ozwPaint(); if(typeof ozAgTick==="function") ozAgTick(); } });
document.addEventListener("keydown", e=>{ const t=e.target; if(!t||!t.closest||!t.closest("#ozw")) return;
  if((e.key==="Enter"||e.key===" ")&&t.matches("[data-ozwo],[data-ozwf]")){ e.preventDefault(); ozwClick(t); return; }
  if(e.key==="Enter"&&t.dataset.ozwp){ e.preventDefault(); const b=$(`#ozw [data-ozwgo="${CSS.escape(t.dataset.ozwp)}"]`); if(b) b.click(); } });
/* ---- для помощника: экономика по каждому артикулу из кэша цен (и товары Тани тоже) ---- */
function ozwGuard(){ const c=ozwCache(); if(!c||Date.now()-c.at>30*864e5) return {}; const M={};
  Object.entries(c.m).forEach(([art,y])=>{ if(y.ar) return; const e=ozwEcon({art, price:y.p, mkt:y.mk, pFbo:y.pc, pFbs:y.pf, stF:y.st, stR:y.sr, acts:(y.a||[]).map(z=>({aid:z[0], ap:z[1]})), cr:y.cr||null});
    if(e.cost==null||!e.p0) return; const r=1-e.k;
    M[art]={n:y.n||art, c:e.cost, r:Math.round(r*1e4)/1e4, fix:Math.round(e.fx*100)/100, p0:e.p0, pt:null, t:e.own?1:0,
      mh:e.mg==null?null:Math.round(e.mg*1e4)/1e4, rv:y.p>0?y.p:null, R15:e.p15, R20:e.p20, q:e.q30, cm:e.cost, pe:e.pe>0?Math.round(e.pe):null, st:(y.st||0)+(y.sr||0), u:e.u==null?null:Math.round(e.u), net:e.pe>0?Math.round(e.acc(e.pe)):null};
    const tgt=ozTarget(), d=e.k*(1-e.rate); M[art].pt=d>0.05?Math.ceil((e.cost+tgt+e.fx*(1-e.rate))/d):null; });
  return M; }
window.__ozw={OZW, items:()=>ozwItems().map(x=>({id:x.g.id, art:x.g.art, e:Object.assign({}, x.e, {acc:null, unit:null})})), guard:()=>ozwGuard(), load:()=>ozwLoad(true), prefs:o=>{ const p=getPrefs(); Object.assign(p,o); setPrefs(p,true); }, sync30:()=>ozSync(false, [ozAdd(todayISO(),-29), todayISO()], true)};   /* для тестов (dev/test/ozon-prices.py) */

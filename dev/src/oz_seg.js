/* ===== Озон: сколько зарабатываю с маркетплейса (вкладка «Озон», только Даниил; просьба Даниила 24.11.2026) =====
   Данные — начисления Озона по дням, по каждому магазину (ФД, Исток):
   1) «Отчёт по начислениям» из кабинета (Финансы → Начисления → Скачать) — загружается кнопкой, разбирается на сайте; работает и со старым Code.gs;
   2) Seller API (Code.gs ≥ 53, действие `ozon`): ключи магазинов — в свойствах скрипта, сайт сам забирает /v1/finance/accrual/by-day
      по дням (старый /v3/finance/transaction/list Озон отключил 08.09.2026) и разбирает ответ здесь же (`ozParseDay`).
   Хранение — только на этом устройстве: IndexedDB «frudom-ozon» (по магазину и дню — строки [группа, тип, артикул, схема, кол-во, сумма]).
   День из отчёта Excel (s:"x") загрузка по API не перезаписывает — отчёт из кабинета точный.
   Себестоимость за 1 шт (`prefs.ozCost` {артикул: цена}) и ставка налога (`prefs.ozTax`, по умолчанию 8% — АУСН с того, что Озон перечислил на счёт)
   — в личных настройках, на всех устройствах.
   Прибыль = пришло на счёт − налог − закупка (кол-во × себестоимость). Общие расходы магазина (хранение, реклама, кросс-докинг…) в «пришло» уже вычтены;
   по товарам их можно разложить пропорционально продажам (галочка «Разложить общие расходы»). */
const OZ_DEF_ST=[{id:"fd", n:"Frudom / ФД"}];   /* «Исток» закрыт (24.11.2026) — один магазин; ещё один можно добавить в «Подключение» */
const OZ_PER=[["m0","Этот месяц"],["m1","Прошлый месяц"],["d7","7 дней"],["d30","30 дней"],["y","С начала года"],["c","Свои даты"]];
const OZ_SCH=[["all","Все схемы"],["FBO","FBO"],["RFBS","realFBS"]];
const OZ_SORT=[["profit","Больше прибыль"],["loss","Меньше прибыль"],["unit","Прибыль за 1 шт"],["sales","Больше продажи"],["qty","Больше штук"],["name","По названию"]];
const OZU=(()=>{ let u={}; try{ u=JSON.parse(localStorage.getItem("frudom-oz-ui")||"{}")||{}; }catch(e){} return Object.assign({st:"all", sch:"all", per:"m0", a:"", b:"", sort:"profit", q:"", al:false, f:"", ps:"all", pw:"all"}, u); })();
const OZ={d:null, keys:null, kerr:"", busy:"", err:"", raw:null, at:0, ld:null};
const OZ_RFX=/realfbs|rfbs|за доставку от покупателя/i;
const OZ_EN={SaleCommission:"Вознаграждение за продажу", Acquiring:"Эквайринг", LastMile:"Последняя миля", Logistic:"Логистика", Logistics:"Логистика", ReturnLogistic:"Обратная логистика", DirectFlowLogistic:"Логистика", ReturnFlowLogistic:"Обратная логистика", Storage:"Размещение на складе", CrossDocking:"Кросс-докинг", Promotion:"Продвижение и реклама", DefectRate:"Превышение индекса ошибок", Delivery:"Доставка до места выдачи", Packaging:"Упаковка товара"};
/* коды начислений Озона из API (Logistic, RfbsDomesticDelivery…) — по-русски; старые сохранённые дни тоже переводятся при показе */
const OZ_RU={Logistic:"Логистика (доставка со склада до покупателя)", Logistics:"Логистика (доставка со склада до покупателя)", DirectFlowLogistic:"Логистика (доставка со склада до покупателя)",
  RfbsDomesticDelivery:"Доставка realFBS силами партнёров Озона", RfbsClientDeliveryCharge:"Покупатель заплатил за доставку realFBS", RfbsDomesticAgentFee:"Агентский сбор Озона за доставку realFBS",
  LastMile:"Последняя миля (до покупателя)", LastMileCourier:"Курьер до покупателя (последняя миля)", ReturnFlowLogistic:"Обратная логистика (возвраты и невыкупы)", ReturnLogistic:"Обратная логистика (возвраты и невыкупы)",
  DeliveryToHandoverPlaceByOzon:"Доставка Озоном до места сдачи заказа", Delivery:"Доставка до места выдачи", PickUpPointReturnAcceptance:"Приём возврата в пункте выдачи",
  Placements:"Хранение товаров на складе Озона", Placement:"Хранение товаров на складе Озона", Storage:"Хранение товаров на складе Озона", TemporaryPlacementsAgent:"Временное хранение товаров",
  SupplyInbound:"Приёмка поставки на склад Озона", CrossDock:"Кросс-докинг (доставка поставки на склад)", CrossDocking:"Кросс-докинг (доставка поставки на склад)",
  ItemPacking:"Упаковка товара на складе Озона", PackingFee:"Сборка и упаковка заказа", PackageCost:"Упаковочный материал (пакет, коробка)", Packaging:"Упаковка товара",
  AcceleratedReviewCollection:"Ускоренный сбор отзывов", Promotion:"Продвижение и реклама", PremiumSubscription:"Подписка Premium",
  Acquiring:"Эквайринг (приём оплаты от покупателя)", SaleCommission:"Вознаграждение Озона за продажу", Compensation:"Компенсации и корректировки Озона",
  Disposal:"Утилизация товара", DefectFineErrors:"Штраф за ошибки (индекс ошибок)", DefectRate:"Штраф за ошибки (индекс ошибок)"};
const OZ_RUW={rfbs:"realFBS", fbo:"FBO", fbs:"FBS", domestic:"по России", delivery:"доставка", deliver:"доставка", agent:"агент", fee:"сбор", fees:"сборы", charge:"плата", client:"покупатель", customer:"покупатель",
  return:"возврат", returns:"возвраты", flow:"поток", logistic:"логистика", logistics:"логистика", last:"последняя", mile:"миля", courier:"курьер", pick:"", up:"", pickup:"самовывоз", point:"пункт выдачи",
  acceptance:"приёмка", handover:"передача", place:"место", places:"места", by:"", to:"до", ozon:"Озон", placement:"хранение", placements:"хранение", temporary:"временное", supply:"поставка", inbound:"приёмка",
  cross:"кросс", dock:"докинг", item:"товар", items:"товары", packing:"упаковка", package:"упаковка", cost:"стоимость", accelerated:"ускоренный", review:"отзывы", reviews:"отзывы", collection:"сбор",
  promotion:"продвижение", premium:"Premium", subscription:"подписка", acquiring:"эквайринг", sale:"продажа", sales:"продажи", commission:"комиссия", compensation:"компенсация", disposal:"утилизация",
  defect:"брак", fine:"штраф", fines:"штрафы", errors:"ошибки", error:"ошибка", storage:"хранение", service:"услуга", services:"услуги", processing:"обработка", cancellation:"отмена", cancel:"отмена",
  non:"не", redistribution:"перераспределение", booking:"бронирование", surplus:"излишки", expiration:"срок годности", marketplace:"маркетплейс", partner:"партнёр", partners:"партнёры", stars:"звёзды",
  points:"баллы", discount:"скидка", bonus:"бонус", penalty:"штраф", sorting:"сортировка", transfer:"перевод", warehouse:"склад", shipment:"отгрузка", order:"заказ", orders:"заказы", other:"прочее"};
function ozRu(n){ n=String(n||""); if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(n)) return n; if(OZ_RU[n]) return OZ_RU[n];
  const w=n.replace(/_/g," ").replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g,"$1 $2").toLowerCase().split(/\s+/).filter(Boolean);
  const r=w.map(x=>x in OZ_RUW?OZ_RUW[x]:x).filter(Boolean).join(" "); return r? r[0].toUpperCase()+r.slice(1) : n; }
function ozUiSave(){ try{ localStorage.setItem("frudom-oz-ui", JSON.stringify(OZU)); }catch(e){} }
const ozAdd=(iso,n)=>{ const d=new Date(iso+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const ozR=x=>Math.round(+x||0).toLocaleString("ru-RU")+" ₽";
const ozDM=iso=>iso?iso.slice(8)+"."+iso.slice(5,7):"";
const ozPct=(a,b)=>b?Math.round(a/b*100)+"%":"—";
/* ---- хранение на устройстве ---- */
const OZDB={p:null}; let ozSaveT=0;
function ozDb(){ if(OZDB.p) return OZDB.p; OZDB.p=new Promise(ok=>{ try{ const r=indexedDB.open("frudom-ozon",1); r.onupgradeneeded=()=>{ try{ r.result.createObjectStore("kv"); }catch(e){} }; r.onsuccess=()=>ok(r.result); r.onerror=()=>ok(null); }catch(e){ ok(null); } }); return OZDB.p; }
async function ozLoad(){ if(OZ.d) return OZ.d; if(OZ.ld) return OZ.ld;
  OZ.ld=(async()=>{ let v=null; const db=await ozDb();
    if(db) v=await new Promise(ok=>{ try{ const q=db.transaction("kv").objectStore("kv").get("data"); q.onsuccess=()=>ok(q.result||null); q.onerror=()=>ok(null); }catch(e){ ok(null); } });
    if(!v){ try{ v=JSON.parse(localStorage.getItem("frudom-oz-data")||"null"); }catch(e){} }
    OZ.d=Object.assign({v:1, days:{}, names:{}, sku:{}, types:{}}, v||{}); return OZ.d; })();
  return OZ.ld; }
function ozSave(){ clearTimeout(ozSaveT); ozSaveT=setTimeout(async()=>{ const db=await ozDb();
  if(db){ try{ db.transaction("kv","readwrite").objectStore("kv").put(OZ.d,"data"); return; }catch(e){} }
  try{ localStorage.setItem("frudom-oz-data", JSON.stringify(OZ.d)); }catch(e){} }, 250); }
/* ---- личные настройки ---- */
function ozStores(){ const p=getPrefs(); return Array.isArray(p.ozSt)&&p.ozSt.length?p.ozSt:OZ_DEF_ST; }
const ozStName=id=>(ozStores().find(s=>s.id===id)||{}).n||id;
/* товар Тани (мамы) на FBO: ключ строки «артикул~t», её цена за 1 шт — prefs.ozTp, своя себестоимость — prefs.ozCost */
const ozIsT=k=>/~t$/.test(String(k)), ozBase=k=>String(k).replace(/~t$/,"");
function ozCost(k){ const P=getPrefs(), c=((ozIsT(k)?P.ozTp:P.ozCost)||{})[ozBase(k)]; return c==null||c===""||!isFinite(+c)?null:+c; }
function ozCostSet(k, v){ const p=getPrefs(), f=ozIsT(k)?"ozTp":"ozCost", art=ozBase(k); p[f]=Object.assign({}, p[f]||{}); const n=typeof money==="function"?money(v):+v;
  if(v==null||String(v).trim()===""||!isFinite(n)) delete p[f][art]; else p[f][art]=r2(n); setPrefs(p,true); }
const ozOwnT=art=>(getPrefs().ozOwn||{})[art]==="t";
const ozTm=()=>getPrefs().ozTm2==="price"?"price":"net";   /* 25.11.2026 по умолчанию — «сколько вышло за её товар»: Озон перечислил − налог − её доля общих расходов */
const ozTgK=rate=>ozTm()==="net"&&ozTtax()?1-rate:1;   /* общие расходы уменьшают и налог — в режиме «сколько вышло» её доля тоже после налога */   /* как считаем Тане: по её цене за шт / всё, что Озон перечислил за её товар */
const ozTtax=()=>true;   /* 25.11.2026 Даниил: налог с её товара — всегда из её доли (каждый платит свой налог) */
const ozTgen=()=>getPrefs().ozTgen!=="me";              /* общие расходы магазина делятся с Таней по доле выплаты (просьба Даниила 25.11.2026) / «на мне» */                  /* в режиме «всё, что перечислил Озон» — вычесть из её доли налог */
const ozTax=()=>{ const t=getPrefs().ozTax; return t==null||t===""||!isFinite(+t)?8:+t; };
/* ---- период ---- */
function ozRange(){ const t=todayISO(), ym=t.slice(0,7), P=OZU.per;
  if(P==="m1"){ const a=ozAdd(ym+"-01",-1).slice(0,7)+"-01"; return [a, ozAdd(ym+"-01",-1)]; }
  if(P==="d7") return [ozAdd(t,-6), t]; if(P==="d30") return [ozAdd(t,-29), t]; if(P==="y") return [t.slice(0,4)+"-01-01", t];
  if(P==="c" && /^\d{4}-\d\d-\d\d$/.test(OZU.a) && /^\d{4}-\d\d-\d\d$/.test(OZU.b)) return OZU.a<=OZU.b?[OZU.a, OZU.b]:[OZU.b, OZU.a];
  return [ym+"-01", t]; }
const ozPerTxt=()=>{ const [a,b]=ozRange(); return a===b?fd(a):fd(a)+" – "+fd(b); };
const ozSel=()=>OZU.st==="all"||!ozStores().some(s=>s.id===OZU.st)?ozStores().map(s=>s.id):[OZU.st];
/* ---- «Отчёт по начислениям» из кабинета (Excel) ---- */
function ozIso(v){ if(v==null||v==="") return "";
  if(typeof v==="number" && isFinite(v)) return new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5).toISOString().slice(0,10);
  if(v instanceof Date && !isNaN(v)) return v.getFullYear()+"-"+String(v.getMonth()+1).padStart(2,"0")+"-"+String(v.getDate()).padStart(2,"0");
  const s=String(v).trim(); let m=s.match(/^(\d{4})-(\d\d)-(\d\d)/); if(m) return m[1]+"-"+m[2]+"-"+m[3];
  m=s.match(/^(\d\d)\.(\d\d)\.(\d{4})/); if(m) return m[3]+"-"+m[2]+"-"+m[1]; return ""; }
const ozOrd=id=>String(id||"").split("-").slice(0,2).join("-");
function ozAgg(list){ const M=new Map(); list.forEach(x=>{ const k=[x[0],x[1],x[2],x[3]].join("\u0001"), o=M.get(k); if(o){ o[4]+=x[4]; o[5]=r2(o[5]+x[5]); } else M.set(k,[x[0],x[1],x[2],x[3],x[4],r2(x[5])]); });
  return [...M.values()].filter(x=>x[4]||Math.abs(x[5])>=0.005); }
/* .xlsx читаем сами (JSZip + DOMParser): отчёт Озона без строки <?xml … encoding?>, и SheetJS портит в нём русские буквы («=0G8A;5=8O» вместо «начисления») */
async function ozZipSheets(buf){ const z=await EisZip.loadAsync(buf), rd=async n=>{ const f=z.file(n); return f?f.async("string"):null; }, P=new DOMParser(), sst=[];
  const ss=await rd("xl/sharedStrings.xml"); if(ss) [...P.parseFromString(ss,"application/xml").getElementsByTagName("si")].forEach(si=>sst.push([...si.getElementsByTagName("t")].map(t=>t.textContent).join("")));
  const names=Object.keys(z.files).filter(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})), out=[];
  for(const n of names){ const doc=P.parseFromString(await rd(n),"application/xml"), R=[];
    [...doc.getElementsByTagName("row")].forEach((row,ri)=>{ const rn=(+row.getAttribute("r")||ri+1)-1, cells=R[rn]=[];
      [...row.getElementsByTagName("c")].forEach((c,ci)=>{ const ref=c.getAttribute("r")||"", L=(ref.match(/^[A-Z]+/)||[""])[0]; let col=ci; if(L){ col=0; for(const ch of L) col=col*26+ch.charCodeAt(0)-64; col--; }
        const t=c.getAttribute("t")||"", v=c.getElementsByTagName("v")[0], vt=v?v.textContent:"";
        cells[col]=t==="s"?(sst[+vt]||""):t==="inlineStr"?[...c.getElementsByTagName("t")].map(x=>x.textContent).join(""):t==="str"||t==="e"||t==="b"?vt:vt===""?"":(isFinite(+vt)?+vt:vt); }); });
    for(let i=0;i<R.length;i++){ R[i]=R[i]||[]; for(let j=0;j<R[i].length;j++) if(R[i][j]==null) R[i][j]=""; } out.push(R); }
  return out; }
async function ozXlsx(file){ const buf=await file.arrayBuffer(), u8=new Uint8Array(buf.slice(0,2)); let sheets=null;
  if(u8[0]===0x50&&u8[1]===0x4B){ try{ sheets=await ozZipSheets(buf); }catch(e){ sheets=null; } }
  if(!sheets){ const X=await loadXLSX(), wb=X.read(buf, {type:"array"}); sheets=wb.SheetNames.map(n=>X.utils.sheet_to_json(wb.Sheets[n], {header:1, raw:true, defval:""})); }
  let rows=null, hi=-1;
  for(const R of sheets){ const i=R.findIndex(r=>r.some(c=>/тип начисления/i.test(String(c))) && r.some(c=>/сумма итого/i.test(String(c)))); if(i>=0){ rows=R; hi=i; break; } }
  if(!rows) throw new Error("это не «Отчёт по начислениям» Озона: в файле нет колонок «Тип начисления» и «Сумма итого»");
  const H=rows[hi].map(c=>String(c).trim().toLowerCase()), col=n=>H.findIndex(h=>h.startsWith(n));
  const C={id:col("id начисления"), date:col("дата начисления"), grp:col("группа услуг"), type:col("тип начисления"), art:col("артикул"), sku:col("sku"), name:col("название товара"), qty:col("количество"), sch:col("схема работы"), sum:col("сумма итого")};
  if(C.date<0||C.type<0||C.sum<0) throw new Error("в отчёте нет колонок «Дата начисления», «Тип начисления» или «Сумма итого»");
  let per=null; rows.slice(0,hi).forEach(r=>r.forEach(c=>{ const m=String(c).match(/(\d\d\.\d\d\.\d{4})\s*[-–]\s*(\d\d\.\d\d\.\d{4})/); if(m&&!per) per=[ozIso(m[1]), ozIso(m[2])]; }));
  const g=(r,k)=>C[k]>=0?r[C[k]]:"", recs=[], sch={}, names={}, sku={};
  rows.slice(hi+1).forEach(r=>{ const type=String(g(r,"type")).trim(), d=ozIso(g(r,"date")); if(!type||!d) return;
    const s=typeof g(r,"sum")==="number"?g(r,"sum"):money(g(r,"sum")); if(!isFinite(s)) return;
    const art=String(g(r,"art")||"").trim(), sk=String(g(r,"sku")||"").trim(), nm=String(g(r,"name")||"").trim(), sc=String(g(r,"sch")||"").trim().toUpperCase(), id=String(g(r,"id")||"");
    if(art&&nm) names[art]=nm; if(art&&sk) sku[sk]=art;
    if(sc && id) sch[ozOrd(id)]=sc;
    recs.push({d, grp:String(g(r,"grp")||"").trim()||ozGrp(type), type, art, sc, id, q:+g(r,"qty")||0, s}); });
  if(!recs.length) throw new Error("в отчёте нет ни одного начисления");
  const days={}; let tot=0;
  recs.forEach(x=>{ const sc=x.sc||(x.art?sch[ozOrd(x.id)]||"":""); (days[x.d]=days[x.d]||[]).push([x.grp, x.type, x.art, sc, x.type==="Выручка"?x.q:0, x.s]); tot+=x.s; });
  const ds=Object.keys(days).sort(); if(!per) per=[ds[0], ds[ds.length-1]];
  return {per, days, names, sku, n:recs.length, tot:r2(tot)}; }
/* общие данные для всех устройств (Code.gs ≥ 54): файл на Диске; изменённые дни — OZ.d.dirty {магазин:{дата:1}} */
const ozShareOk=()=>(D.srvVer||0)>=54;
function ozDirty(sid,d){ const X=OZ.d.dirty=OZ.d.dirty||{}; (X[sid]=X[sid]||{})[d]=1; }
let ozPushT=0, ozPushing=false;
function ozPush(){ clearTimeout(ozPushT); ozPushT=setTimeout(ozPushNow, 1200); }
async function ozPushNow(){ if(!OZ.d||!ozShareOk()||!online()||ozPushing) return; const X=OZ.d.dirty||{}; if(!Object.keys(X).some(s=>Object.keys(X[s]).length)) return;
  ozPushing=true; const days={}, sent={};
  Object.keys(X).forEach(sid=>{ const D=OZ.d.days[sid]||{}; days[sid]={}; sent[sid]=Object.keys(X[sid]); sent[sid].forEach(d=>{ days[sid][d]=D[d]||null; }); });
  try{ const j=await api({action:"ozon", op:"save", data:JSON.stringify({days, names:OZ.d.names, sku:OZ.d.sku, types:OZ.d.types})});
    if(j&&j.ok){ Object.keys(sent).forEach(sid=>{ sent[sid].forEach(d=>{ if(X[sid]) delete X[sid][d]; }); if(X[sid]&&!Object.keys(X[sid]).length) delete X[sid]; }); ozSave(); OZ.pullAt=0; }
    else { OZ.perr=j&&j.error||"нет ответа"; ozPush(); } }
  catch(e){ OZ.perr=e.message; setTimeout(ozPush, 30e3); }
  ozPushing=false; }
async function ozPull(force){ if(!OZ.d||!ozShareOk()||!online()||OZ.pulling) return; if(!force && Date.now()-(OZ.pullAt||0)<60e3) return;
  OZ.pulling=true; OZ.pullAt=Date.now();
  try{ const j=await api({action:"ozon", op:"data"}); if(j&&j.ok&&j.data){ const S=j.data, X=OZ.d.dirty||{}; let ch=0;
      ["names","sku"].forEach(k=>{ const v=S[k]||{}; Object.keys(v).forEach(x=>{ if(OZ.d[k][x]!==v[x]){ OZ.d[k][x]=v[x]; ch++; } }); });
      Object.keys(S.types||{}).forEach(sid=>{ if(!OZ.d.types[sid]){ OZ.d.types[sid]=S.types[sid]; ch++; } });
      const W=S.wiped||{}, WS=OZ.d.wseen=OZ.d.wseen||{};   /* «Удалить данные магазина» на другом устройстве — убрать и здесь */
      Object.keys(W).forEach(sid=>{ if(WS[sid]===W[sid]) return; WS[sid]=W[sid]; const C=OZ.d.days[sid]||{};
        Object.keys(C).forEach(d=>{ if((+C[d].at||0)<W[sid]){ delete C[d]; if(X[sid]) delete X[sid][d]; ch++; } }); });
      const sids=new Set([...Object.keys(S.days||{}), ...Object.keys(OZ.d.days)]);
      sids.forEach(sid=>{ const I=(S.days||{})[sid]||{}, C=OZ.d.days[sid]=OZ.d.days[sid]||{}, mine=X[sid]||{};
        Object.keys(I).forEach(d=>{ if(mine[d]) return; const x=I[d], e=C[d]; if(!x||!Array.isArray(x.r)) return;
          if(e && e.s==="x" && x.s!=="x") return; if(e && e.s===x.s && (+e.at||0)>=(+x.at||0)) return; C[d]=x; ch++; });
        /* у себя есть, на сервере нет — отправим (данные, загруженные до общего хранения) */
        Object.keys(C).forEach(d=>{ if(!I[d] && !mine[d]){ ozDirty(sid,d); } }); });
      if(ch){ ozSave(); if(curTab==="ozon") ozDraw(); }
      ozPush(); } }
  catch(e){}
  OZ.pulling=false; }
async function ozUpload(file, sid){ await ozLoad(); let R;
  try{ R=await ozXlsx(file); }catch(e){ toast("err","Не получилось прочитать отчёт", e.message); return; }
  const D=OZ.d.days[sid]=OZ.d.days[sid]||{};
  for(let d=R.per[0]; d<=R.per[1]; d=ozAdd(d,1)){ delete D[d]; ozDirty(sid,d); }
  Object.keys(R.days).forEach(d=>{ D[d]={s:"x", at:Date.now(), f:file.name, r:ozAgg(R.days[d])}; ozDirty(sid,d); });
  Object.assign(OZ.d.names, R.names); Object.assign(OZ.d.sku, R.sku); ozSave(); ozPush();
  OZU.st=sid; OZU.per="c"; OZU.a=R.per[0]; OZU.b=R.per[1]; ozUiSave();
  logEv("Данные","Озон: загружен отчёт по начислениям «"+ozStName(sid)+"» за "+fd(R.per[0])+" – "+fd(R.per[1]));
  toast("ok","Отчёт загружен", ozStName(sid)+" · "+fd(R.per[0])+" – "+fd(R.per[1])+" · "+R.n+" "+plural(R.n,["начисление","начисления","начислений"])+" · итого "+fm(R.tot)+" ₽ — сверьте с «Итого» в кабинете.");
  ozDraw(); }
function ozUpAsk(file){ const S=ozStores(); if(S.length===1){ ozUpload(file, S[0].id); return; }
  if(OZU.st!=="all"){ ozUpload(file, OZU.st); return; }
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Озон · отчёт по начислениям</div><h3>Какой это магазин?</h3><div class="dc-sub">${esc(file.name)}</div></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <div class="ozpick">${S.map(s=>`<button type="button" class="btn" data-dc="st:${esc(s.id)}">${esc(s.n)}</button>`).join("")}</div>`, false, a=>{ if(a.startsWith("st:")) ozUpload(file, a.slice(3)); }); }
/* ---- разбор начислений Seller API (/v1/finance/accrual/by-day) ---- */
const ozAmt=v=>v==null?0:typeof v==="number"?v:typeof v==="object"?+(v.amount!=null?v.amount:v.value!=null?v.value:0)||0:+String(v).replace(",",".")||0;
function ozSchN(s){ s=String(s||"").toUpperCase().replace(/[^A-Z]/g,""); if(!s) return ""; if(/REAL|RFBS/.test(s)) return "RFBS"; if(s==="FBS") return "FBS"; if(/FBO/.test(s)) return "FBO"; return s; }
function ozGrp(n){ n=String(n||"").toLowerCase();
  if(/выручк|баллы|программы партн/.test(n)) return "Продажи";
  if(/вознагражд|комисси|commission/.test(n)) return "Вознаграждение Ozon";
  if(/реклам|продвиж|отзыв|трафарет|promotion|premium|подписк/.test(n)) return "Продвижение и реклама";
  if(/эквайр|acquiring|партн[её]р/.test(n)) return "Услуги партнёров";
  if(/размещ|хранени|кросс|cross|storage|fbo|упаковк|поставк|излиш|срок годн|бронир/.test(n)) return "Услуги FBO";
  if(/логист|доставк|миля|магистрал|возврат|обратн|delivery|lastmile|logistic|выдач/.test(n)) return "Услуги доставки";
  if(/штраф|утилиз|индекс|defect|компенсац/.test(n)) return "Другие услуги и штрафы";
  return "Прочие начисления"; }
function ozFees(node, out, pi, dep){ if(!node||typeof node!=="object"||dep>9) return;
  if(Array.isArray(node)){ node.forEach(x=>ozFees(x, out, pi, dep+1)); return; }
  const tid=node.type_id!=null?node.type_id:node.accrual_type_id!=null?node.accrual_type_id:node.fee_type_id;
  if(node.accrued!=null && tid!=null){ out.push({t:String(tid), s:ozAmt(node.accrued), pi, nm:node.type_name||node.name||""}); return; }
  for(const k in node){ if(k==="total_amount"||k==="seller_price"||k==="price") continue; ozFees(node[k], out, pi, dep+1); } }
function ozFindP(o, dep){ if(!o||typeof o!=="object"||dep>6) return null; if(o.sku!=null||o.offer_id) return o;
  for(const k in o){ const r=ozFindP(o[k], (dep||0)+1); if(r) return r; } return null; }
function ozArt(p){ if(!p) return ""; const o=p.offer_id||p.offerId, sk=p.sku!=null?String(p.sku):"", D=OZ.d;
  if(o){ if(sk) D.sku[sk]=String(o); if(p.name) D.names[o]=String(p.name); return String(o); }
  if(sk){ if(p.name) D.names["sku:"+sk]=String(p.name); return "sku:"+sk; } return ""; }
const ozPrice=p=>{ for(const k of ["seller_price","price","sale_price","customer_price","item_price","price_seller"]) if(p&&p[k]!=null&&ozAmt(p[k])) return p[k]; return 0; };
function ozParseDay(L, sid){ const T=Object.assign({}, OZ_EN, OZ.d.types[sid]||{}), out=[], ps={};
  L.forEach(a=>{ const P=a&&a.posting||{}, s=ozSchN(P.delivery_schema||P.schema||a.delivery_schema); if(s&&a.unit_number){ ps[a.unit_number]=s; ps[ozOrd(a.unit_number)]=s; } });
  L.forEach(a=>{ if(!a||typeof a!=="object") return;
    const tot=ozAmt(a.total_amount!=null?a.total_amount:a.amount), P=a.posting||{}, prods=Array.isArray(P.products)?P.products:Array.isArray(a.products)?a.products:[];
    const un=String(a.unit_number||P.posting_number||""), sch=ozSchN(P.delivery_schema||P.schema||a.delivery_schema)||ps[un]||ps[ozOrd(un)]||"";
    const arts=prods.map(ozArt), one=arts[0]||ozArt(ozFindP(a.item||a.item_fees||a, 0)), fees=[];
    prods.forEach((p,i)=>ozFees(p, fees, i, 0));
    const rest=Object.assign({}, a); delete rest.total_amount; delete rest.amount; delete rest.products; if(rest.posting){ rest.posting=Object.assign({}, rest.posting); delete rest.posting.products; } ozFees(rest, fees, -1, 0);
    prods.forEach((p,i)=>{ if(p.commission==null) return; const has=fees.some(f=>f.pi===i && /комисс|вознагр|commission/i.test(T[f.t]||f.nm||f.t)); if(!has) fees.push({t:"SaleCommission", s:-Math.abs(ozAmt(p.commission)), pi:i}); });
    const add=(type, art, q, s)=>out.push([ozGrp(type), type, art||"", art?sch:"", q, s]);
    let fs=0; fees.forEach(f=>{ const nm=ozRu(T[f.t]||f.nm||("Начисление "+f.t)); add(nm, f.pi>=0?arts[f.pi]:one, 0, f.s); fs+=f.s; });
    let left=r2(tot-fs);
    if(prods.length && Math.abs(left)>=0.01){ const w=prods.map(p=>{ const q=+(p.quantity!=null?p.quantity:p.qty!=null?p.qty:1)||1; return {q, v:ozAmt(ozPrice(p))*q}; }), W=w.reduce((s,x)=>s+x.v,0), sg=left<0?-1:1;
      if(W>0 && Math.abs(left)<=W*1.5){   /* есть цена продавца: выручка = цена × кол-во, а остаток (комиссия, которую Озон не расписал отдельной строкой) — отдельно */
        prods.forEach((p,i)=>{ const rv=r2(sg*w[i].v), d=r2(left*w[i].v/W-rv); add("Выручка", arts[i], sg*w[i].q, rv); if(Math.abs(d)>=0.01) add(d<0?"Вознаграждение за продажу (без расшифровки)":"Прочие компенсации Озона", arts[i], 0, d); }); }
      else prods.forEach((p,i)=>add("Выручка", arts[i], sg*w[i].q, r2(W?left*w[i].v/W:left/prods.length)));
      left=0; }
    if(Math.abs(left)>=0.005){ const tid=String(a.type_id!=null?a.type_id:a.accrual_type_id!=null?a.accrual_type_id:""), nm=ozRu(T[tid]||a.type_name||a.name||"")||(String(a.accrued_category||"").toUpperCase()==="NON_ITEM"?"Прочие начисления":"Прочее"); add(nm, one, 0, left); } });
  return ozAgg(out); }
function ozTypesParse(b, M, dep){ if(!b||typeof b!=="object"||dep>6) return;
  if(Array.isArray(b)){ b.forEach(x=>ozTypesParse(x, M, dep+1)); return; }
  const id=b.id!=null?b.id:b.type_id!=null?b.type_id:b.accrual_id, nm=b.name||b.title||b.description||b.type_name;
  if(id!=null && nm && typeof nm==="string") M[String(id)]=nm; for(const k in b) if(b[k]&&typeof b[k]==="object") ozTypesParse(b[k], M, dep+1); }
/* ---- связь с сервером ---- */
const ozSrvOk=()=>(D.srvVer||0)>=53;
async function ozCall(sid, path, bodies){ const j=await api({action:"ozon", op:"call", id:sid, path, bodies}); if(!j||j.ok===false) throw new Error(j&&j.error||"нет ответа"); return j.res||[]; }
/* ключи берём только когда версия скрипта уже известна: раньше вкладка «Озон», открытая сразу при входе,
   спрашивала ключи до ответа таблицы, считала скрипт старым и запоминала «ключей нет» до перезагрузки (26.11.2026) */
/* ключи Озона: всегда спрашиваем таблицу (не по версии скрипта); последний ответ помним на устройстве —
   пока таблица не ответила, ключ считается подключённым, а пустой ответ при запомненном ключе проверяется ещё раз (26.11.2026) */
const OZK_LS="frudom-ozkeys";
function ozKeysMem(){ try{ const v=JSON.parse(localStorage.getItem(OZK_LS)||"null"); return Array.isArray(v)?v:null; }catch(e){ return null; } }
function ozKeysKeep(k){ try{ localStorage.setItem(OZK_LS, JSON.stringify((k||[]).map(x=>({id:x.id, name:x.name||"", cid:x.cid||"", tail:x.tail||""})))); }catch(e){} }
/* ключ подключён к магазину, которого нет в списке магазинов (список поменялся) — магазин возвращается в список, иначе ключ «не виден» */
function ozKeysStores(K){ const S=ozStores(), miss=(K||[]).filter(k=>!S.some(s=>s.id===k.id)); if(!miss.length) return;
  const p=getPrefs(); p.ozSt=S.concat(miss.map(k=>({id:k.id, n:k.name||"Магазин Озон"}))); setPrefs(p,true); }
async function ozKeysLoad(again){ const mem=ozKeysMem();
  if(OZ.keys==null && mem && mem.length){ OZ.keys=mem; OZ.kmem=true; }
  try{ const j=await api({action:"ozon", op:"keys"});
    if(j&&j.ok!==false){ const K=j.keys||[];
      if(!K.length && mem && mem.length && !again){ await new Promise(r=>setTimeout(r,2500)); return ozKeysLoad(true); }
      OZ.keys=K; OZ.kerr=""; OZ.kmem=false; ozKeysKeep(K); ozKeysStores(K); if(j.ver && !D.srvVer && typeof srvVerCheck==="function") srvVerCheck(j.ver); }
    else if(j && /неизвестн|unknown action/i.test(j.error||"") && !(mem&&mem.length)){ OZ.keys=[]; OZ.kerr=""; }
    else OZ.kerr=j&&j.error||"нет ответа"; }
  catch(e){ OZ.kerr=e.message; } }
const ozArr=b=>b?(Array.isArray(b.accruals)?b.accruals:b.result&&Array.isArray(b.result.accruals)?b.result.accruals:Array.isArray(b.result)?b.result:[]):[];
const ozLid=b=>b&&(b.last_id||(b.result&&b.result.last_id))||"";
/* день из Excel, скачанного до конца этого дня, — неполный: его можно обновить из API */
const ozXOld=(d,x)=>x&&x.s==="x"&&(+x.at||0)<Date.parse(ozAdd(d,1)+"T00:00:00+03:00");
async function ozSync(force, rng, quiet){ if(OZ.busy||!online()) return; await ozLoad(); const K=(OZ.keys||[]).filter(k=>ozSel().includes(k.id)); if(!K.length) return;
  if(!rng && OZU.v==="pay") rng=ozPayRng();
  const [a,b]=rng||ozRange(), t=todayISO(), old=ozAdd(t,-3); OZ.busy="Загружаю начисления из Озона…"; OZ.err=""; OZ.quiet=!!quiet; if(!quiet) ozDraw(); else ozBusyTxt();
  try{ for(const k of K){ const DD=OZ.d.days[k.id]=OZ.d.days[k.id]||{};
      if(!OZ.d.types[k.id]){ try{ const R=await ozCall(k.id, "/v1/finance/accrual/types", [{}]); const M={}; if(R[0]&&R[0].code<300) ozTypesParse(R[0].body, M, 0); OZ.d.types[k.id]=M; }catch(e){} }
      const need=[]; for(let d=a; d<=b && d<=t; d=ozAdd(d,1)){ const x=DD[d]; if(x&&x.s==="x"&&!(d>=old&&ozXOld(d,x))) continue; if(!force && x && x.s!=="x" && (d<old || Date.now()-x.at<4*60e3)) continue; need.push(d); }
      for(let i=0;i<need.length;i+=7){ OZ.busy=`Загружаю «${ozStName(k.id)}»: ${Math.min(i+7,need.length)} из ${need.length} ${plural(need.length,["день","дня","дней"])}…`; ozBusyTxt();
        const part=need.slice(i,i+7), acc={}; part.forEach(d=>acc[d]=[]); let bodies=part.map(d=>({date:d})), guard=0;
        while(bodies.length && guard++<40){ const R=await ozCall(k.id, "/v1/finance/accrual/by-day", bodies), next=[];
          R.forEach((r,ix)=>{ const bd=bodies[ix]; if(!r||r.code>=300) throw new Error("Озон ответил "+(r&&r.code)+": "+((r&&r.body&&(r.body.message||r.body.error))||(r&&r.text)||"без пояснения"));
            const L=ozArr(r.body); acc[bd.date].push(...L); if(L.length && (!OZ.raw||OZ.raw.date<bd.date)) OZ.raw={store:k.id, date:bd.date, body:r.body};
            const lid=ozLid(r.body); if(lid && L.length && lid!==bd.last_id) next.push({date:bd.date, last_id:lid}); });
          bodies=next; }
        part.forEach(d=>{ DD[d]={s:"a", at:Date.now(), r:ozParseDay(acc[d], k.id)}; ozDirty(k.id,d); }); ozSave(); }
      await ozNames(k.id); }
    OZ.at=Date.now(); }
  catch(e){ OZ.err=e.message; }
  OZ.busy=""; OZ.quiet=false; ozSave(); ozPush();
  const typing=document.activeElement&&document.activeElement.closest&&document.activeElement.closest("#oz input, #fd-dcard input");
  if(quiet && (curTab!=="ozon" || typing)){ const el=$("#oz-st"); if(el) el.innerHTML=""; ozAutoTxt(); return; }
  ozDraw(); }
/* ---- сам обновляется из Озона раз в 5 минут, пока сайт открыт у Даниила (просьба 25.11.2026) ---- */
const OZ_AUTO=5*60e3;
function ozAutoTxt(){ const el=$("#oz-auto"); if(el) el.textContent=OZ.at?"обновлено в "+new Date(OZ.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}):""; }
/* лист «Озон2» в таблице «Склад Мелитопольская» (Code.gs ≥ 84, 15.12.2026): раз в час, пока сайт открыт у Даниила, он присылает выплаты Озона по неделям и долю Тани —
   скрипт пишет их на вкладку «Озон2 · данные» (X–AF), лист «Озон2» берёт их формулами. Поставки и остатки скрипт берёт из Озона сам. */
async function oz2PayPush(){ try{ if(!me().admin||(D.srvVer||0)<84||!OZ.d||!(OZ.keys||[]).length) return;
    const k="frudom-oz2pay", t=+localStorage.getItem(k)||0; if(Date.now()-t<36e5) return; localStorage.setItem(k, String(Date.now()));
    const used=new Set(), rows=ozPers(Math.max(ozPayN(), 12)).map(per=>{ const x=ozPay(per); if(x.none) return null; const f=x.open?null:ozPayFact(per, x.W, used), pd=x.paid;
      return [per.a, per.b, per.pay, r2(x.W), f?r2(f.s):"", f&&f.d?f.d:"", r2(x.tanya), pd?r2(+pd.s||0):"", pd&&pd.at?String(pd.at).slice(0,10):""]; }).filter(Boolean);
    if(rows.length) await api({action:"ozon", op:"oz2Pay", rows:JSON.stringify(rows)}); }catch(e){} }
async function ozAutoTick(){ try{ if(!me||!me()||!ozCan()||document.hidden||!online()||OZ.busy) return; ozRoPrefs();
    if(!OZ.d){ await ozLoad(); if(!OZ.d) return; }
    if(OZ.keys==null){ await ozKeysLoad(); if(curTab==="ozon") ozDraw(); }
    if(!(OZ.keys||[]).length || Date.now()-OZ.at<OZ_AUTO-5e3) return;
    const t=todayISO(); await ozSync(false, [ozAdd(t,-3), t], true); try{ if(typeof ozwBg==="function") ozwBg(); }catch(e){} ozAgTick(); oz2PayPush(); }catch(e){} }   /* ozAgTick — свежая экономика товаров для помощника (маржа 15–20%), с любой вкладки */
setInterval(ozAutoTick, 60e3);
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) setTimeout(ozAutoTick, 3000); });
async function ozNames(sid){ const DD=OZ.d.days[sid]||{}, need=new Set();
  Object.values(DD).forEach(x=>(x.r||[]).forEach(r=>{ if(String(r[2]).startsWith("sku:") && !OZ.d.sku[r[2].slice(4)]) need.add(r[2].slice(4)); }));
  if(!need.size) return; const L=[...need].slice(0,1000);
  try{ const R=await ozCall(sid, "/v3/product/info/list", [{sku:L.map(Number)}]), b=R[0]&&R[0].body||{}, items=b.items||(b.result&&b.result.items)||[];
    items.forEach(it=>{ const o=it.offer_id; if(!o) return; if(it.name) OZ.d.names[o]=it.name; const S=[it.sku, it.fbo_sku, it.fbs_sku].concat((it.sources||[]).map(s=>s.sku)).filter(x=>x!=null&&x!==0);
      S.forEach(s=>OZ.d.sku[String(s)]=String(o)); }); }catch(e){} }
/* ---- расчёт ---- */
function ozCalc(o){ const [a,b]=o&&o.a?[o.a,o.b]:ozRange(), SCH=o&&o.sch||OZU.sch, S=ozSel(), D0=OZ.d||{days:{},names:{},sku:{}}, rate=ozTax()/100;
  const am=x=>x&&x.startsWith("sku:")&&D0.sku[x.slice(4)]?D0.sku[x.slice(4)]:x, nm=x=>D0.names[x]||(x.startsWith("sku:")?"SKU "+x.slice(4):x);
  const rows=[], cov={}; S.forEach(sid=>{ const DD=D0.days[sid]||{}, c=cov[sid]={n:0, x:0, a:0, days:0};
    for(let d=a; d<=b; d=ozAdd(d,1)){ if(d<=todayISO()) c.days++; const x=DD[d]; if(!x) continue; c.n++; c[x.s==="x"?"x":"a"]++;
      (x.r||[]).forEach(r=>{ const ty=ozRu(r[1]); rows.push({sid, d, grp:ty!==r[1]?ozGrp(ty):r[0], type:ty, raw:r[1], art:am(r[2]), sch:r[3], q:r[4], s:r[5]}); }); } });
  const maj={}; rows.forEach(x=>{ if(x.art&&x.sch&&x.type==="Выручка"){ const m=maj[x.art]=maj[x.art]||{}; m[x.sch]=(m[x.sch]||0)+Math.abs(x.q)+1; } });
  const schOf=x=>x.sch||(maj[x.art]?Object.entries(maj[x.art]).sort((p,q)=>q[1]-p[1])[0][0]:"");
  const pass=x=>SCH==="all"||(SCH==="RFBS"?/FBS/.test(schOf(x)):schOf(x)===SCH);
  const P={}, T={}, byS={}, byD={}, RF=[], OWN={}; let tot=0, un=0; Object.entries(getPrefs().ozOwn||{}).forEach(([k,v])=>{ if(v==="t") OWN[k]=1; });
  rows.forEach(x=>{ const rf=!x.art && (OZ_RFX.test(x.type)||OZ_RFX.test(x.raw||""));   /* доставка realFBS без товара (партнёры Озона, деньги покупателя за доставку) — раскладываем по товарам realFBS */
    if(rf? !(SCH==="all"||SCH==="RFBS") : x.art?!pass(x):SCH!=="all") return;
    if(rf){ RF.push(x); }
    tot+=x.s; byS[x.sid]=(byS[x.sid]||0)+x.s; byD[x.d]=(byD[x.d]||0)+x.s;
    const t=T[x.type]=T[x.type]||{type:x.type, grp:x.grp, s:0, un:0, arts:{}}; t.s+=x.s; if(x.art) t.arts[x.art]=(t.arts[x.art]||0)+x.s; else t.un+=x.s;
    if(rf) return; if(!x.art){ un+=x.s; return; }
    const sc0=schOf(x), key=x.art+((/FBS/.test(sc0)?OWN["R:"+x.art]:OWN[x.art]&&sc0==="FBO")?"~t":"");   /* товар Тани: FBO — ozOwn[артикул], realFBS — ozOwn["R:"+артикул] (03.12.2026) */
    const p=P[key]=P[key]||{key, art:x.art, tanya:key!==x.art, name:nm(x.art), q:0, sales:0, net:0, sch:{}, types:{}, st:{}};
    if(x.type==="Выручка") p.q+=x.q; if(x.grp==="Продажи") p.sales+=x.s; p.net+=x.s; p.types[x.type]=(p.types[x.type]||0)+x.s; p.st[x.sid]=1; const sc=schOf(x); if(sc) p.sch[sc==="FBS"?"RFBS":sc]=1; });
  const rfP=Object.values(P).filter(p=>p.sch.RFBS&&p.sales>0), rfS=rfP.reduce((s,p)=>s+p.sales,0);
  if(RF.length){ if(rfS) RF.forEach(x=>rfP.forEach(p=>{ const v=x.s*p.sales/rfS, k=x.type+" (общая, по доле продаж)"; p.net+=v; p.types[k]=(p.types[k]||0)+v; T[x.type].arts[p.art]=(T[x.type].arts[p.art]||0)+v; T[x.type].un-=v; }));
    else RF.forEach(x=>{ un+=x.s; }); }
  const L=Object.values(P).filter(p=>p.q||Math.abs(p.sales)>=1||Math.abs(p.net)>=1), sales=L.reduce((s,p)=>s+p.sales,0);
  const tm=ozTm(), tt=ozTtax();
  L.forEach(p=>{ const tn=p.tanya&&tm==="net"; p.c=tn?null:ozCost(p.key); p.tc=p.tanya?ozCost(p.key):null; p.miss=!tn && p.c==null && p.q>0; p.cost=tn?p.net*(1-(tt?rate:0)):p.c==null?0:p.c*p.q; p.tax=p.net*rate; p.prof=p.net-p.tax-p.cost;
    p.share=sales&&p.sales>0?un*p.sales/sales:0; p.profA=p.prof+p.share*(1-rate); p.P=OZU.al?p.profA:p.prof; if(tn) p.g=null; else ozGuard(p, rate); });
  const cost=L.reduce((s,p)=>s+p.cost,0), q=L.reduce((s,p)=>s+p.q,0), tax=tot*rate;
  const G=L.filter(p=>p.g&&p.g.st), loss=G.filter(p=>p.g.st==="loss"), low=G.filter(p=>p.g.st==="low");
  const TL=L.filter(p=>p.tanya), tanya=TL.reduce((s,p)=>s+p.cost,0);
  return {a, b, sch:SCH, L, T, tot, un, sales, held:tot-sales, tax, rate, cost, q, prof:tot-tax-cost, miss:L.filter(p=>p.miss), byS, byD, cov, rows:rows.length, loss, low, TL, tanya, costMy:cost-tanya}; }
/* ---- контроль цены продажи (просьба Даниила 24.11.2026: «чтобы не продавать в минус») ----
   По фактическим удержаниям за период: процент от цены (вознаграждение Озона, эквайринг, оплата рекламы за заказ) и деньги за 1 шт
   (логистика, доставка, упаковка…). Тогда на руки за 1 шт = цена × (1 − %) − за шт; прибыль = на руки × (1 − налог) − себестоимость.
   Цена без убытка: прибыль = 0; цена для цели: прибыль = «хочу с 1 шт» (prefs.ozTarget, по умолчанию 50 ₽). */
const ozTarget=()=>{ const t=getPrefs().ozTarget; return t==null||t===""||!isFinite(+t)?50:+t; };
const OZ_PCT=/вознагражд|комисси|commission|эквайр|acquiring|оплатой за заказ/i;
function ozGuard(p, rate){ p.g=null; if(!(p.q>0) || !(p.sales>0)) return;
  let pct=0; Object.entries(p.types).forEach(([t,v])=>{ if(OZ_PCT.test(t)) pct+=v; });
  const r=Math.max(0, -pct/p.sales), fix=-(p.net-p.sales-pct)/p.q+(OZU.al&&p.share?-p.share/p.q:0), price=p.sales/p.q;
  const g=p.g={r, fix, price, net1:p.net/p.q, noCom:r<0.05 && !!p.sch.FBO};
  if(p.c==null || r>=0.95) return;
  g.unit=p.P/p.q;
  if(g.noCom){ g.st=g.unit<0?"loss":g.unit<ozTarget()?"low":"ok"; return; }   /* комиссия не видна (разбор ответа API) — цены не советуем, чтобы не подсказать неверную */
  const need=v=>((p.c+v)/(1-rate)+fix)/(1-r);
  g.p0=Math.ceil(need(0)); g.pt=Math.ceil(need(ozTarget()));
  g.st=price<g.p0-0.5?"loss":price<g.pt-0.5?"low":"ok"; }
const ozPN=v=>v==null?"—":v.toLocaleString("ru-RU");
/* ---- вкладка ---- */
/* Склад (Таня) смотрит вкладку с настройками Даниила: себестоимость, товар Тани, выплаты — берутся у него (Code.gs ≥ 78, op prefs) */
const OZRO={at:0, busy:false};
/* выплаты Озона из банка для Склада (у Склада нет доступа ко всему банку) — Code.gs ≥ 80, op bankOz */
const OZBK={ops:[], at:0};
async function ozBkLoad(){ try{ const j=await api({action:"ozon", op:"bankOz"}); if(j&&j.ok&&Array.isArray(j.ops)){ const was=JSON.stringify(OZBK.ops); OZBK.ops=j.ops; OZBK.at=Date.now(); if(was!==JSON.stringify(j.ops) && curTab==="ozon" && OZ.d) ozDraw(); } }catch(e){} }
async function ozRoPrefs(){ if(!ozViewer()||OZRO.busy||!online()||Date.now()-OZRO.at<60e3) return; OZRO.busy=true; OZRO.at=Date.now();
  ozBkLoad();
  try{ const j=await api({action:"ozon", op:"prefs"}); if(j&&j.ok&&j.prefs&&!(typeof ozSpPend==="function"&&ozSpPend())){ const was=JSON.stringify(window.__ozroP||null); window.__ozroP=j.prefs;
      if(was!==JSON.stringify(j.prefs) && curTab==="ozon" && OZ.d){ ozDraw(); try{ if(typeof ozwPaint==="function") ozwPaint(); }catch(e){} } } }
  catch(e){} OZRO.busy=false; }
const OZ_RO_TXT="Только просмотр — менять в Озоне может только Даниил";
function renderOzon(){ if(!ozCan()) return; const box=$("#oz"); if(!box) return; ozRoPrefs(); if(OZU.v!=="own"&&OZU.v!=="price") OZU.v="pay";
  if(me().admin && typeof bnSync==="function" && typeof BNK==="function" && !BNK().ops.length && !OZ.bnTry){ OZ.bnTry=1; bnSync(true).then(()=>{ if(curTab==="ozon") ozDraw(); }).catch(()=>{}); }
  if(!OZ.d){ box.innerHTML=`<div class="ozbusy"><span class="spin"></span> Загружаю…</div>`; ozLoad().then(()=>{ if(curTab==="ozon") renderOzon(); }); return; }
  ozDraw(true); ozPull();
  if(OZ.keys==null){ ozKeysLoad().then(()=>{ if(curTab!=="ozon") return; ozDraw(); ozSync(false); }); }
  else if(Date.now()-OZ.at>OZ_AUTO) ozSync(false); }
function ozBusyTxt(){ const el=$("#oz-st"); if(el && OZ.busy) el.innerHTML=`<span class="spin"></span> ${esc(OZ.busy)}`; }
function ozChips(list, cur, attr){ return list.map(([v,t])=>`<button type="button" data-${attr}="${esc(v)}" class="${cur===v?"on":""}" aria-pressed="${cur===v}">${esc(t)}</button>`).join(""); }
function ozTile(k, cls, small, big, sub){ return `<div class="oztile ${cls}" data-ozk="${k}" role="button" tabindex="0" title="Подробнее"><i class="pkgo" aria-hidden="true">›</i><small>${small}</small><b>${big}</b>${sub?`<span>${sub}</span>`:""}</div>`; }
function ozDrawOld(force){ const box=$("#oz"); if(!box||!OZ.d) return;
  if(ozmIs(OZU.v) && !force && box.querySelector(`[data-ozmv="${OZU.v}"]`)){ const st=$("#oz-st"); if(st) st.innerHTML=OZ.busy?`<span class="spin"></span> ${esc(OZ.busy)}`:""; return; }   /* раздел управления не перерисовывается от фоновой загрузки */
  const foc=document.activeElement, fk=foc&&foc.dataset&&foc.dataset.ozc, fid=foc&&foc.id;
  const C=ozCalc(), S=ozStores(), keys=OZ.keys||[], hasKey=keys.length>0, any=Object.values(OZ.d.days).some(x=>Object.keys(x).length);
  const covTxt=Object.entries(C.cov).map(([sid,c])=>{ const miss=c.days-c.n; return miss>0&&c.days?`<span class="ozcov warn">${esc(ozStName(sid))}: нет данных за ${miss} ${plural(miss,["день","дня","дней"])}${keys.some(k=>k.id===sid)?"":" — загрузите отчёт"}</span>`:c.n?`<span class="ozcov">${esc(ozStName(sid))}: ${c.x?"отчёт Excel":""}${c.x&&c.a?" + ":""}${c.a?"Озон API":""}</span>`:""; }).join("");
  const st=OZ.busy?`<span class="spin"></span> ${esc(OZ.busy)}`:OZ.err?`<span class="ozerr">Не получилось загрузить из Озона: ${esc(OZ.err)}</span>`:"";
  if(OZU.sch==="all"&&C.TL.length){ const tg=ozParts().tg*ozTgK(C.rate); if(tg){ C.tanya+=tg; C.cost+=tg; C.prof-=tg; } }
  const L=ozList(C), mpct=C.sales?Math.round(C.prof/C.sales*100):0;
  box.innerHTML=`<div class="ozhead"><div><h2>Озон <small>видно только вам</small></h2><small class="muted">Сколько вы зарабатываете с маркетплейса: что пришло от Озона минус налог и закупка товара.</small>
    ${hasKey?`<small class="ozautol"><i aria-hidden="true"></i>Сам обновляется из Озона каждые 5 минут, пока сайт открыт · <span id="oz-auto">${OZ.at?"обновлено в "+new Date(OZ.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}):""}</span></small>`:OZ.keys==null?`<small class="ozautol off">${OZ.kerr?"Не удалось проверить ключ Озона ("+esc(OZ.kerr)+") — попробую ещё раз через минуту":"Проверяю ключ Озона…"}</small>`:`<small class="ozautol off">Подключите Озон API — тогда сайт сам будет забирать данные каждые 5 минут и отчёты загружать не нужно.${OZ.kerr?" Ошибка: "+esc(OZ.kerr):""}</small>`}</div>
    <div class="ozacts">${hasKey?`<button type="button" class="btn sm" data-oz="sync"${OZ.busy?" disabled":""}>Обновить из Озона</button>`:""}<label class="btn sm">Загрузить отчёт Excel<input type="file" id="oz-file" accept=".xlsx,.xls" hidden></label><button type="button" class="btn sm ghost" data-oz="keys">${hasKey?"Подключение":"Подключить Озон API"}</button></div></div>
  <div class="pfchips ozv"><div class="pfchips ozseg ozvseg">${ozChips([["sum","Сводка"],["pay","Выплаты на р/с"]].concat(OZM_V), ozmIs(OZU.v)||OZU.v==="pay"?OZU.v:"sum", "ozv")}</div><button type="button" class="btn sm ghost ozownb" data-oz="own">Товар Тани${ozOwnN()?" · "+ozOwnN():""}</button></div>
  ${OZU.v==="pay"?`<div class="ozst-line" id="oz-st">${st}</div>${ozPayList()}`:ozmIs(OZU.v)?`<div class="ozst-line" id="oz-st">${st}</div>${ozmShell()}`:`<div class="ozbar">
    ${S.length>1?`<div class="pfchips ozseg ozst">${ozChips([["all","Все магазины"]].concat(S.map(s=>[s.id,s.n])), OZU.st, "ozst")}</div>`:""}
    <div class="pfchips ozseg ozper">${ozChips(OZ_PER, OZU.per, "ozper")}</div>
    ${OZU.per==="c"?`<div class="ozdates"><label>с <input type="date" id="oz-a" value="${esc(ozRange()[0])}"></label><label>по <input type="date" id="oz-b" value="${esc(ozRange()[1])}"></label></div>`:""}
    <div class="pfchips ozseg ozschs">${ozChips(OZ_SCH, OZU.sch, "ozsch")}</div>
  </div>
  <div class="ozst-line" id="oz-st">${st}</div>${covTxt?`<div class="ozcovs">${covTxt}</div>`:""}
  ${!any?ozHello(hasKey):`
  ${C.loss.length?`<div class="ozalarm" data-ozk="price" role="button" tabindex="0"><b>В минус продаётся ${C.loss.length} ${plural(C.loss.length,["товар","товара","товаров"])}</b><span>${C.loss.slice(0,3).map(p=>esc(p.name)+(p.g.p0?" — поднять до "+ozPN(p.g.p0)+" ₽":"")).join(" · ")}${C.loss.length>3?"…":""}</span><i aria-hidden="true">›</i></div>`:""}
  <div class="oztiles">
    ${ozTile("sales","", "Продажи", ozR(C.sales), C.q+" шт · "+ozPerTxt())}
    ${ozTile("held","neg", "Удержал Озон", ozR(C.held), ozPct(-C.held, C.sales)+" от продаж · комиссия, логистика, реклама")}
    ${ozTile("tot","ok", "К выплате от Озона", ozR(C.tot), "начислено за период · Озон платит по неделям")}
    ${ozTile("tax","neg", "Налог "+(+C.rate*100).toLocaleString("ru-RU")+"%", ozR(-C.tax), "АУСН с того, что пришло")}
    ${ozTile("cost", C.miss.length?"warn":"neg", C.TL.length?"Закупка и Тане":"Закупка товара", ozR(-C.cost), C.miss.length?"нет "+(C.TL.length?"цены":"себестоимости")+" у "+C.miss.length+" "+plural(C.miss.length,["товара","товаров","товаров"]):C.TL.length?"ваш товар "+fm(C.costMy)+" · Тане "+fm(C.tanya):"количество × себестоимость")}
    ${ozTile("prof", C.prof<0?"bad":"good", "Чистая прибыль", ozR(C.prof), (C.sales?"маржа "+mpct+"% от продаж":"")+(C.miss.length?" · завышена: не у всех товаров есть закупка":""))}
  </div>
  <div class="ozformula">К выплате <b>${fm(C.tot)}</b> − налог <b>${fm(C.tax)}</b> − закупка <b>${fm(C.costMy)}</b>${C.TL.length?` − Тане <b>${fm(C.tanya)}</b>`:""} = <b class="${C.prof<0?"neg":"pos"}">${fm(C.prof)} ₽</b></div>
  ${ozSplit(C)}
  ${C.miss.length?`<div class="ozmiss" data-ozk="miss" role="button" tabindex="0"><b>Впишите себестоимость ${C.miss.length} ${plural(C.miss.length,["товара","товаров","товаров"])}</b><span>${C.miss.slice(0,4).map(p=>esc(p.name)).join(", ")}${C.miss.length>4?"…":""}</span><i aria-hidden="true">›</i></div>`:""}
  ${ozGuardCard(C)}
  <div id="oz-ag">${ozAgHtml()}</div>
  <section class="card ozprods"><div class="ozph"><h3>Товары <small>${L.length}</small></h3>
    <div class="ozpt"><input type="search" id="oz-q" placeholder="Найти товар или артикул" value="${esc(OZU.q)}" autocomplete="off"><select id="oz-sort" data-native aria-label="Порядок">${OZ_SORT.map(([v,t])=>`<option value="${v}"${OZU.sort===v?" selected":""}>${t}</option>`).join("")}</select>
    <label class="ozal" title="Хранение, реклама, кросс-докинг и другие расходы без товара делятся по товарам пропорционально продажам"><input type="checkbox" id="oz-al"${OZU.al?" checked":""}> Разложить общие расходы (${fm(C.un)})</label></div></div>
    ${ozPFilt(C)}${L.length&&(OZU.ps!=="all"||OZU.pw!=="all")?ozPSum(L):""}
    ${ozTable(L, C)}
  </section>
  <section class="card ozexp"><div class="ozph"><h3>Куда ушли деньги <small>удержания Озона за период</small></h3></div>${ozExp(C)}</section>`}`}`;
  ozAgTick(); if(ozmIs(OZU.v)) setTimeout(()=>ozmLoad(OZU.v), 0);
  if(fk){ const el=box.querySelector(`[data-ozc="${CSS.escape(fk)}"]`); if(el){ el.focus(); try{ el.select(); }catch(e){} } } else if(fid && /^oz-/.test(fid)){ const el=document.getElementById(fid); if(el&&el.focus){ el.focus(); if(el.type==="search"){ const v=el.value; el.setSelectionRange(v.length,v.length); } } } }
function ozHello(hasKey){ return `<div class="ozhello"><b>Данных за этот период пока нет</b>
  <div class="ozhw"><div><span>1</span><p><b>Загрузить отчёт из кабинета</b>Озон → Финансы → Начисления → выберите период → «Скачать отчёт» (Excel). Нажмите здесь «Загрузить отчёт Excel» — сайт всё посчитает. Работает сразу.</p></div>
  <div><span>2</span><p><b>Или подключить Озон API — всё будет приходить само</b>${ozSrvOk()?(hasKey?"Ключ подключён — нажмите «Обновить из Озона».":"В кабинете Озона: Настройки → Seller API → «Сгенерировать ключ» (роль «Admin read only»). Нажмите «Подключить Озон API» и вставьте Client-Id и ключ."):"Сначала обновите скрипт таблицы (Code.gs, версия 53) — без него сайт не может обращаться к Озону. Отчёт Excel работает и без этого."}</p></div></div></div>`; }
/* фильтр таблицы «Товары»: схема (FBO / realFBS) и чей товар (мой / Тани) — 26.11.2026, просьба Даниила */
const ozPS=(p,v)=>v==="all"||!!(p.sch&&p.sch[v]);
const ozPW=(p,v)=>v==="all"||(v==="t"?!!p.tanya:!p.tanya);
function ozPFilt(C){ const L=C.L, hasT=L.some(p=>p.tanya)||ozOwnN()>0, ps=OZU.ps||"all", pw=hasT?(OZU.pw||"all"):"all";
  const n=(s,w)=>L.filter(p=>ozPS(p,s)&&ozPW(p,w)).length, ch=(attr,v,t,k)=>`<button type="button" data-${attr}="${v}" class="${(attr==="ozps"?ps:pw)===v?"on":""}" aria-pressed="${(attr==="ozps"?ps:pw)===v}">${t} <small>${k}</small></button>`;
  return `<div class="ozpf"><span class="ozpfl">Схема</span><div class="pfchips ozseg">${ch("ozps","all","Все",n("all",pw))}${ch("ozps","FBO","FBO",n("FBO",pw))}${ch("ozps","RFBS","realFBS",n("RFBS",pw))}</div>
    ${hasT?`<span class="ozpfl">Чьи</span><div class="pfchips ozseg">${ch("ozpw","all","Все",n(ps,"all"))}${ch("ozpw","me","Мои",n(ps,"me"))}${ch("ozpw","t","Тани",n(ps,"t"))}</div>`:""}</div>`; }
function ozList(C){ const q=OZU.q.trim().toLowerCase(), ps=OZU.ps||"all", hasT=C.L.some(p=>p.tanya)||ozOwnN()>0, pw=hasT?(OZU.pw||"all"):"all";
  let L=C.L.filter(p=>(!q||(p.name+" "+p.art).toLowerCase().includes(q))&&ozPS(p,ps)&&ozPW(p,pw));
  const by={profit:(a,b)=>b.P-a.P, loss:(a,b)=>a.P-b.P, unit:(a,b)=>(b.q?b.P/b.q:-1e9)-(a.q?a.P/a.q:-1e9), sales:(a,b)=>b.sales-a.sales, qty:(a,b)=>b.q-a.q, name:(a,b)=>a.name.localeCompare(b.name,"ru")}[OZU.sort]||((a,b)=>b.P-a.P);
  return L.sort(by); }
const ozSchB=p=>Object.keys(p.sch).map(s=>`<em class="ozsb">${s==="RFBS"?"realFBS":esc(s)}</em>`).join("");
/* итог по отобранным товарам */
function ozPSum(L){ const t=L.reduce((a,p)=>(a.q+=p.q,a.net+=p.net,a.P+=(p.P||0),a.m+=p.miss?1:0,a),{q:0,net:0,P:0,m:0});
  return `<div class="ozpsum">Показано ${L.length} ${plural(L.length,["товар","товара","товаров"])} · продано ${ozPN(t.q)} шт · на руки <b>${fm(t.net)}</b> · прибыль <b class="${t.P<0?"neg":""}">${t.m?"≈ ":""}${fm(t.P)}</b>${t.m?` <small>(без закупки: ${t.m})</small>`:""} <button type="button" class="linkbtn" data-ozpclr>Показать все ×</button></div>`; }
function ozTable(L, C){ if(!L.length) return `<div class="pvempty sm"><b>${OZU.q||OZU.ps!=="all"||OZU.pw!=="all"?"Ничего не нашлось":"Продаж за период нет"}</b>${OZU.ps!=="all"||OZU.pw!=="all"?` <button type="button" class="linkbtn" data-ozpclr>Показать все товары</button>`:""}</div>`;
  const u=(v,q)=>q?fm(v/q):"—";
  return `<div class="ozt" role="table"><div class="ozr ozrh" role="row"><span>Товар</span><span class="n">Продано</span><span class="n">Цена</span><span class="n">Удержал Озон, шт</span><span class="n">На руки, шт</span><span class="n">Налог, шт</span><span class="n">Закупка, шт</span><span class="n">Прибыль, шт</span><span class="n">Прибыль</span></div>
  ${L.map(p=>`<div class="ozr${p.P<0?" loss":""}" role="row" data-ozp="${esc(p.key)}" tabindex="0"><span class="ozn"><b>${esc(p.name)}</b><small>${esc(p.art.startsWith("sku:")?"":p.art)}${ozSchB(p)}${ozTB(p)}${OZU.st==="all"&&ozStores().length>1?" · "+Object.keys(p.st).map(s=>esc(ozStName(s))).join(", "):""}</small></span>
    <span class="n" data-l="Продано"><b>${p.q} шт</b></span><span class="n" data-l="Цена">${u(p.sales,p.q)}${p.g&&p.g.p0&&p.g.st!=="ok"?`<small class="ozmin ${p.g.st}" title="${p.g.st==="loss"?"Ниже этой цены — убыток":"Для прибыли "+ozTarget()+" ₽ с 1 шт"}">${p.g.st==="loss"?"без убытка от ":"цель от "}${(p.g.st==="loss"?p.g.p0:p.g.pt).toLocaleString("ru-RU")}</small>`:""}</span><span class="n neg" data-l="Удержал Озон, шт">${u(p.net-p.sales,p.q)}</span><span class="n" data-l="На руки, шт"><b>${u(p.net,p.q)}</b></span><span class="n neg" data-l="Налог, шт">${u(-p.tax,p.q)}</span>
    <span class="n ozci" data-l="${p.tanya?"Тане, шт":"Закупка, шт"}">${p.tanya&&ozTm()==="net"?`<small class="ozta">всё Тане<br>${u(p.cost,p.q)}</small>`:`<input type="text" inputmode="decimal" data-money data-ozc="${esc(p.key)}" value="${p.c==null?"":esc(String(p.c))}" placeholder="${p.q?(p.tanya?"цена Тани":"впишите"):"—"}" aria-label="${p.tanya?"Цена Тани за 1 шт":"Себестоимость 1 шт"}: ${esc(p.name)}" class="${p.miss?"miss":""}">`}</span>
    <span class="n ${p.P<0?"neg":"pos"}" data-l="Прибыль, шт">${p.miss?"?":u(p.P,p.q)}</span><span class="n ${p.P<0?"neg":"pos"}" data-l="Прибыль"><b>${p.miss?"?":fm(p.P)}</b>${OZU.al&&p.share?`<small>общие ${fm(p.share)}</small>`:""}</span></div>`).join("")}</div>`; }
function ozExp(C){ const L=Object.values(C.T).filter(t=>t.grp!=="Продажи"&&Math.abs(t.s)>=0.5).sort((a,b)=>a.s-b.s), max=Math.max(1,...L.map(t=>Math.abs(t.s)));
  if(!L.length) return `<div class="pvempty sm"><b>Удержаний нет</b></div>`;
  const G={}; L.forEach(t=>(G[t.grp]=G[t.grp]||[]).push(t));
  return Object.entries(G).sort((a,b)=>a[1].reduce((s,t)=>s+t.s,0)-b[1].reduce((s,t)=>s+t.s,0)).map(([g,ts])=>`<div class="ozg"><div class="ozgh"><b>${esc(g)}</b><span>${fm(ts.reduce((s,t)=>s+t.s,0))}</span></div>
    ${ts.map(t=>`<div class="ozx" data-ozt="${esc(t.type)}" role="button" tabindex="0"><span>${esc(t.type)}${t.un&&Math.abs(t.un)>=0.5&&Math.abs(t.un-t.s)<0.5?` <em class="ozsb">общий</em>`:""}</span><i style="--w:${Math.round(Math.abs(t.s)/max*100)}%"></i><b class="${t.s<0?"neg":"pos"}">${fm(t.s)}</b><i class="ozgo" aria-hidden="true">›</i></div>`).join("")}</div>`).join(""); }
function ozGuardRow(p){ const g=p.g, up=g.st==="ok"||!g.p0?0:Math.max(0,(g.st==="loss"?g.p0:g.pt)-g.price);
  return `<div class="ozgr ${g.st}" data-ozp="${esc(p.key)}" role="button" tabindex="0"><span class="ozgn"><b>${esc(p.name)}${ozTB(p)}</b><small>${g.st==="loss"?"продаёте в минус: "+fm(g.unit)+" с 1 шт":g.st==="low"?"прибыль "+fm(g.unit)+" с 1 шт — меньше цели":"прибыль "+fm(g.unit)+" с 1 шт"}${g.noCom?" · комиссия Озона в данных не видна — загрузите отчёт Excel, чтобы посчитать нужную цену":""}</small></span>
    <span class="ozgp"><small>сейчас</small><b>${fm(g.price)}</b></span><span class="ozgp"><small>без убытка</small><b class="${g.st==="loss"?"neg":""}">${ozPN(g.p0)}</b></span><span class="ozgp"><small>цель ${ozTarget()} ₽/шт</small><b>${ozPN(g.pt)}</b></span>
    <span class="ozgu">${up?"+"+Math.ceil(up).toLocaleString("ru-RU")+" ₽":g.p0||g.st==="ok"?"✓":"?"}${up&&g.pt&&!g.noCom&&!p.tanya&&ozAgOk()&&(OZ.keys||[]).length&&!/^sku:/.test(p.art)?`<button type="button" class="btn sm ozgset" data-ozag="price" data-art="${esc(ozBase(p.key))}" data-price="${g.pt}" data-name="${esc(p.name)}" title="Поменять цену в кабинете Озона">Поставить ${ozPN(g.pt)} ₽</button>`:""}</span></div>`; }
function ozGuardCard(C){ const bad=C.loss.concat(C.low).sort((a,b)=>a.g.unit-b.g.unit), ok=C.L.filter(p=>p.g&&p.g.st==="ok").length, noc=C.L.filter(p=>p.q>0&&p.c==null).length;
  if(!bad.length && !ok) return "";
  return `<section class="card ozguard${C.loss.length?" bad":bad.length?" warn":" good"}"><div class="ozph"><h3>Контроль цен <small>${C.loss.length?C.loss.length+" в минус":""}${C.loss.length&&C.low.length?" · ":""}${C.low.length?C.low.length+" ниже цели":""}${!bad.length?"всё в порядке":""}</small></h3><button type="button" class="btn sm ghost" data-ozk="price">Все цены и настройка ›</button></div>
    ${bad.length?bad.slice(0,6).map(ozGuardRow).join("")+(bad.length>6?`<button type="button" class="btn sm ghost" data-ozk="price">Ещё ${bad.length-6} ›</button>`:""):`<p class="ozok">Все ${ok} ${plural(ok,["товар","товара","товаров"])} с себестоимостью продаются с прибылью не меньше ${ozTarget()} ₽ с 1 шт.</p>`}
    ${noc?`<p class="muted ozgn">Без себестоимости цену не проверить: ${noc} ${plural(noc,["товар","товара","товаров"])}.</p>`:""}</section>`; }
/* ---- окна подробностей («провалиться и вернуться») ---- */
const ozHead=(kick, h, sub)=>`<div class="dc-head"><div><div class="dc-kicker">${kick}</div><h3>${h}</h3>${sub?`<div class="dc-sub">${sub}</div>`:""}</div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>`;
const ozTB=p=>p.tanya?`<em class="ozsb ozt">Таня</em>`:"";
const ozPr=(p, val, sub)=>`<div class="ozd-r" data-ozp="${esc(p.key||p.art)}" role="button" tabindex="0"><span><b>${esc(p.name)}${ozTB(p)}</b><small>${sub}</small></span><b class="${val<0?"neg":""}">${fm(val)}</b><i aria-hidden="true">›</i></div>`;
function ozDetail(k){ const C=ozCalc(), kick="Озон · "+esc(ozPerTxt())+(OZU.st!=="all"?" · "+esc(ozStName(OZU.st)):""); let h="", sub="", body="";
  if(k==="sales"){ h="Продажи — "+ozR(C.sales); sub="Сумма продаж по вашей цене (что заплатил покупатель + баллы и скидки Озона)"; body=C.L.slice().sort((a,b)=>b.sales-a.sales).map(p=>ozPr(p, p.sales, p.q+" шт · по "+(p.q?fm(p.sales/p.q):"—"))).join(""); }
  else if(k==="held"){ h="Удержал Озон — "+ozR(C.held); sub="Всё, что Озон вычел из продаж. Нажмите на строку — по каким товарам."; body=ozExp(C); }
  else if(k==="gen"){ const G=ozGen(); h="Общие расходы магазина — "+ozR(G.s); sub="Начисления без товара и схемы: хранение, реклама, приёмка поставок, штрафы… Они не относятся ни к FBO-товару, ни к realFBS — поэтому FBO + realFBS не равно всей выплате";
    body=G.L.map(t=>`<div class="ozd-r" data-ozt="${esc(t.type)}" role="button" tabindex="0"><span><b>${esc(t.type)}</b><small>${esc(t.grp)}</small></span><b class="${t.v<0?"neg":""}">${fm(t.v)}</b><i aria-hidden="true">›</i></div>`).join("")+(Math.abs(G.rest)>=0.5?`<div class="ozd-r static"><span><b>Товары без схемы</b><small>Озон не указал, FBO это или realFBS</small></span><b>${fm(G.rest)}</b></div>`:"")||`<div class="pvempty sm"><b>Общих расходов нет</b></div>`; }
  else if(k==="tot"){ h="К выплате от Озона — "+ozR(C.tot); sub="Начисления Озона за период: продажи минус все удержания. Озон перечисляет их раз в неделю — по каждой выплате смотрите «Выплаты на р/с»";
    const S=Object.entries(C.byS), D=Object.entries(C.byD).sort((a,b)=>b[0].localeCompare(a[0])), mx=Math.max(1,...D.map(x=>Math.abs(x[1])));
    body=(S.length>1?`<div class="ozd-h">По магазинам</div>`+S.map(([s,v])=>`<div class="ozd-r" data-ozgo="st:${esc(s)}" role="button" tabindex="0"><span><b>${esc(ozStName(s))}</b><small>показать только этот магазин</small></span><b>${fm(v)}</b><i aria-hidden="true">›</i></div>`).join(""):"")
      +`<div class="ozd-h">По дням</div>`+D.map(([d,v])=>`<div class="ozd-r ozday" data-ozgo="d:${d}" role="button" tabindex="0"><span><b>${fd(d)}</b><i style="--w:${Math.round(Math.abs(v)/mx*100)}%"></i></span><b class="${v<0?"neg":""}">${fm(v)}</b><i aria-hidden="true">›</i></div>`).join(""); }
  else if(k==="tax"){ h="Налог — "+ozR(C.tax); sub="АУСН считается с того, что Озон перечислил на счёт (не с цены продажи)";
    body=`<label class="ozd-tax">Ставка налога, % <input type="text" inputmode="decimal" id="oz-tax" value="${esc(String(ozTax()))}"></label><p class="muted">Сохраняется для вас на всех устройствах. ${fm(C.tot)} × ${(+C.rate*100).toLocaleString("ru-RU")}% = ${fm(C.tax)} ₽</p>`
      +Object.entries(C.byS).map(([s,v])=>`<div class="ozd-r static"><span><b>${esc(ozStName(s))}</b><small>пришло ${fm(v)}</small></span><b>${fm(v*C.rate)}</b></div>`).join(""); }
  else if(k==="cost"||k==="miss"){ const L=C.L.filter(p=>p.q>0&&(k==="cost"||p.miss)).sort((a,b)=>(b.miss-a.miss)||b.cost-a.cost); h=k==="miss"?"Нет себестоимости":"Закупка — "+ozR(C.cost); sub="Впишите, сколько вам стоит 1 шт (закупка + фасовка + упаковка) — сайт запомнит";
    body=L.map(p=>`<div class="ozd-r ozd-c"><span data-ozp="${esc(p.key)}" role="button" tabindex="0"><b>${esc(p.name)}${ozTB(p)}</b><small>${p.q} шт${p.c!=null?" × "+fm(p.c)+" = "+fm(p.cost):""}${p.tanya&&p.c==null&&ozTm()==="net"?" · Тане всё, что перечислил Озон: "+fm(p.cost):""} · на руки ${p.q?fm(p.net/p.q):"—"} за шт</small></span>${p.tanya&&ozTm()==="net"?"":`<input type="text" inputmode="decimal" data-money data-ozc="${esc(p.key)}" value="${p.c==null?"":esc(String(p.c))}" placeholder="${p.tanya?"цена Тани":"₽ за 1 шт"}" class="${p.miss?"miss":""}">`}</div>`).join("")||`<div class="pvempty sm"><b>У всех товаров себестоимость вписана</b></div>`; }
  else if(k==="price"){ const L=C.L.filter(p=>p.g&&p.g.st).sort((a,b)=>({loss:0,low:1,ok:2}[a.g.st]-{loss:0,low:1,ok:2}[b.g.st])||(a.g.unit-b.g.unit));
    h="Контроль цен"; sub="Какой должна быть цена на Озоне, чтобы не уйти в минус и получать "+ozTarget()+" ₽ с 1 шт";
    body=`<label class="ozd-tax">Хочу зарабатывать с 1 шт не меньше, ₽ <input type="text" inputmode="decimal" id="oz-target" value="${esc(String(ozTarget()))}"></label><p class="muted ozgn">Расчёт по удержаниям этого периода: комиссия и эквайринг — процентом от цены, логистика и доставка — за штуку, налог ${(+C.rate*100).toLocaleString("ru-RU")}%. ${OZU.al?"Общие расходы (хранение, реклама) учтены.":"Хранение и реклама магазина не учтены — включите «Разложить общие расходы», чтобы учесть."}</p>`
      +(L.map(p=>ozGuardRow(p)).join("")||`<div class="pvempty sm"><b>Впишите себестоимость товаров — без неё цену не посчитать</b></div>`); }
  else if(k==="prof"){ h="Чистая прибыль — "+ozR(C.prof); sub="По товарам: на руки − налог − закупка"+(OZU.al?" − доля общих расходов":"");
    const L=C.L.slice().sort((a,b)=>b.P-a.P);
    body=L.map(p=>ozPr(p, p.P, p.miss?"нет себестоимости — прибыль завышена":(p.q+" шт · "+(p.q?fm(p.P/p.q):"—")+" за шт"))).join("")
      +(OZU.al||!C.un?"":`<div class="ozd-r" data-ozk2="held" role="button" tabindex="0"><span><b>Общие расходы магазина</b><small>хранение, реклама, кросс-докинг… — без товара, после налога</small></span><b class="neg">${fm(C.un*(1-C.rate))}</b><i aria-hidden="true">›</i></div>`); }
  CARD_RE=()=>ozDetail(k); openCard(ozHead(kick, h, sub)+`<div class="ozd">${body}</div>`, true, ()=>{}); ozDlg(); }
function ozProd(art, R){ const C=ozCalc(R), p=C.L.find(x=>x.key===art)||C.L.find(x=>x.art===art); if(!p){ toast("info","Товара нет в этом периоде"); return; }
  const tn=p.tanya&&ozTm()==="net", fbo=p.tanya||!!p.sch.FBO;
  const u=v=>p.q?fm(v/p.q):"—", T=Object.entries(p.types).sort((a,b)=>b[1]-a[1]);
  const body=`<div class="oztiles sm">${[["Продано",p.q+" шт",""],["Цена за шт",u(p.sales),""],["На руки за шт",u(p.net),"после всех удержаний Озона"],["Прибыль за шт",p.miss?"?":u(p.P),p.miss?"впишите себестоимость":"после налога и закупки"]].map(x=>`<div class="oztile static"><small>${x[0]}</small><b>${x[1]}</b>${x[2]?`<span>${x[2]}</span>`:""}</div>`).join("")}</div>
    ${fbo?`<div class="ozown"><span>Товар на складе FBO</span><div class="pfchips" data-ozowna="${esc(p.art)}">${ozChips([["m","Мой"],["t","Тани"]], p.tanya||ozOwnT(p.art)?"t":"m", "ozown")}</div><small class="muted">${p.tanya?"Продажи со склада FBO — товар Тани: ей "+(tn?"всё, что Озон перечислил за него"+(ozTtax()?" минус налог":""):"по её цене за 1 шт")+". realFBS — ваш.":"Если этот товар на FBO поставила Таня — нажмите «Тани»"}</small></div>`:""}
    ${tn?`<div class="ozd-r static"><span><b>Тане</b><small>всё, что Озон перечислил за товар${ozTtax()?" минус налог":""}</small></span><b>${fm(p.cost)}</b></div>`:`<label class="ozd-tax">${p.tanya?"Цена Тани за 1 шт":"Себестоимость 1 шт"}, ₽ <input type="text" inputmode="decimal" data-money data-ozc="${esc(p.key)}" value="${p.c==null?"":esc(String(p.c))}" placeholder="впишите"></label>`}
    <div class="ozd-h">Из чего сложилось</div>${T.map(([t,v])=>`<div class="ozd-r static"><span><b>${esc(t)}</b><small>${u(v)} за шт</small></span><b class="${v<0?"neg":""}">${fm(v)}</b></div>`).join("")}
    <div class="ozd-r static tot"><span><b>Пришло на руки</b></span><b>${fm(p.net)}</b></div>
    <div class="ozd-r static"><span><b>Налог ${(+C.rate*100).toLocaleString("ru-RU")}%</b></span><b class="neg">${fm(-p.tax)}</b></div>
    <div class="ozd-r static"><span><b>${p.tanya?"Тане":"Закупка"}</b><small>${tn?"всё, что перечислил Озон"+(ozTtax()?" минус налог":""):p.c==null?(p.tanya?"цена Тани не вписана":"себестоимость не вписана"):p.q+" × "+fm(p.c)}</small></span><b class="neg">${fm(-p.cost)}</b></div>
    ${OZU.al&&p.share?`<div class="ozd-r static"><span><b>Доля общих расходов</b><small>пропорционально продажам, после налога</small></span><b class="neg">${fm(p.share*(1-C.rate))}</b></div>`:""}
    <div class="ozd-r static tot"><span><b>Прибыль</b></span><b class="${p.P<0?"neg":"pos"}">${p.miss?"?":fm(p.P)}</b></div>
    ${p.g&&p.g.p0?`<div class="ozd-h">Цена продажи</div><div class="ozd-r static"><span><b>Сейчас продаёте по</b><small>Озон удерживает ${Math.round(p.g.r*100)}% от цены + ${fm(p.g.fix)} за шт</small></span><b>${fm(p.g.price)}</b></div>
      <div class="ozd-r static"><span><b>Цена без убытка</b><small>ниже — каждая продажа в минус</small></span><b class="${p.g.st==="loss"?"neg":""}">${p.g.p0.toLocaleString("ru-RU")} ₽</b></div>
      <div class="ozd-r static"><span><b>Цена для прибыли ${ozTarget()} ₽ с 1 шт</b><small>${p.g.st==="ok"?"уже продаёте не дешевле":"поднять на "+(p.g.pt-p.g.price).toLocaleString("ru-RU",{maximumFractionDigits:0})+" ₽"}</small></span><b>${p.g.pt.toLocaleString("ru-RU")} ₽</b></div>`:""}`;
  const pt=R?(R.a===R.b?fd(R.a):fd(R.a)+" – "+fd(R.b)):ozPerTxt();
  CARD_RE=()=>ozProd(p.tanya===ozOwnT(p.art)?p.key:(ozOwnT(p.art)?p.art+"~t":p.art), R); openCard(ozHead("Озон · товар · "+esc(pt), esc(p.name), esc(p.art.startsWith("sku:")?"":"Артикул "+p.art)+" "+ozSchB(p)+ozTB(p))+`<div class="ozd"${R?` data-ozr="${R.a}_${R.b}"`:""}>${body}</div>`, true, ()=>{}); ozDlg(); }
function ozType(type){ let C=ozCalc(); if(!C.T[type]) C=ozCalc({sch:"all"}); const t=C.T[type]; if(!t){ toast("info","За этот период таких начислений нет"); return; }
  const L=Object.entries(t.arts).map(([a,v])=>({p:C.L.find(x=>x.key===a)||C.L.find(x=>x.art===a)||{art:a, key:a, name:(OZ.d.names[a]||a), q:0}, v})).sort((a,b)=>a.v-b.v);
  const body=(Math.abs(t.un)>=0.5?`<div class="ozd-r static"><span><b>Без товара — на весь магазин</b><small>${t.grp==="Услуги FBO"?"хранение и операции на складах Озона":"начислено магазину целиком"}</small></span><b class="${t.un<0?"neg":""}">${fm(t.un)}</b></div>`:"")+L.map(x=>ozPr(x.p, x.v, x.p.q?x.p.q+" шт · "+fm(x.v/x.p.q)+" за шт":"")).join("");
  CARD_RE=()=>ozType(type); openCard(ozHead("Озон · "+esc(t.grp)+" · "+esc(ozPerTxt()), esc(type)+" — "+fm(t.s)+" ₽", "По каким товарам")+`<div class="ozd">${body}</div>`, true, ()=>{}); ozDlg(); }
function ozDlg(){ const d=$("#fd-dcard"); if(!d||d._oz) return; d._oz=1;
  d.addEventListener("click", e=>{ const ag=e.target.closest("[data-ozag]"); if(ag){ ozAgClick(ag); return; } const p=e.target.closest("[data-ozp]"); if(p && !e.target.closest("input")){ const r=p.closest("[data-ozr]"), rr=r&&r.dataset.ozr.split("_"); ozProd(p.dataset.ozp, rr?{a:rr[0], b:rr[1]}:undefined); return; }
    if(ozDlgClick(e, d)) return;
    const t=e.target.closest("[data-ozt]"); if(t){ ozType(t.dataset.ozt); return; }
    const k=e.target.closest("[data-ozk2]"); if(k){ ozDetail(k.dataset.ozk2); return; }
    const g=e.target.closest("[data-ozgo]"); if(g){ const v=g.dataset.ozgo; navReset(); try{ d.close(); }catch(x){} if(v.startsWith("st:")) OZU.st=v.slice(3); else { OZU.per="c"; OZU.a=OZU.b=v.slice(2); } ozUiSave(); ozDraw(); return; } });
  d.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.matches("[role=button]")){ e.preventDefault(); e.target.click(); } });
  const tg=d.querySelector("#oz-target"); if(tg) tg.addEventListener("change", ()=>{ const v=String(tg.value).replace(",",".").replace(/\s/g,"").trim(), p=getPrefs(); if(v===""||!isFinite(+v)||+v<0){ toast("err","Впишите сумму, например 50"); return; } p.ozTarget=+v; setPrefs(p,true); ozDraw(); ozDetail("price"); });
  const tx=d.querySelector("#oz-tax"); if(tx) tx.addEventListener("change", ()=>{ const v=String(tx.value).replace(",",".").trim(), p=getPrefs(); if(v===""||!isFinite(+v)||+v<0||+v>50){ toast("err","Ставка — число от 0 до 50"); return; } p.ozTax=+v; setPrefs(p,true); ozDraw(); toast("ok","Ставка налога: "+(+v)+"%"); }); }
/* ---- подключение Seller API ---- */
async function ozKeysOpen(){ if(OZ.keys==null||OZ.kmem){ await ozKeysLoad(); ozDraw(); }
  const K=OZ.keys||[], S0=ozStores(), S=S0.concat(K.filter(k=>!S0.some(s=>s.id===k.id)).map(k=>({id:k.id, n:k.name||k.id}))), ok=ozSrvOk()||(OZ.keys!=null&&!OZ.kmem&&!!K.length)||OZ.keys==null, unk=OZ.keys==null;
  const body=!ok?`<div class="ozhello"><b>Нужно обновить скрипт таблицы</b><p class="muted">Сайт обращается к Озону через скрипт таблицы (Code.gs версии 53 и новее). Пока его нет, работает загрузка отчёта Excel.</p><button type="button" class="btn sm" id="srvOldHow">Как обновить</button></div>`
    :`<p class="muted ozkh">Кабинет Озона → Настройки → Seller API → «Сгенерировать ключ», роль <b>Admin</b> — чтобы помощник мог включать и выключать акции и менять цены по вашей кнопке (с ролью <b>Admin read only</b> работает только подсчёт). Скопируйте Client-Id и ключ. Ключ хранится в настройках скрипта таблицы, сайт видит только 4 последних знака.</p>`
    +S.map(s=>{ const k=K.find(x=>x.id===s.id); return `<div class="ozk" data-ozks="${esc(s.id)}"><div class="ozkh2"><input type="text" class="ozkn" value="${esc(s.n)}" aria-label="Название магазина" autocomplete="off"><span class="${k?"ok":unk?"warn":"muted"}">${k?"подключён · Client-Id "+esc(k.cid)+" · ключ …"+esc(k.tail):unk?"не удалось проверить"+(OZ.kerr?" ("+esc(OZ.kerr)+")":"")+" — закройте окно и откройте ещё раз":"не подключён"}</span></div>
      <div class="ozkf"><input type="text" class="ozkc" inputmode="numeric" placeholder="Client-Id" value="${k?esc(k.cid):""}" autocomplete="off"><input type="text" class="ozkk ozsec" placeholder="${k?"новый Api-Key (если меняете)":"Api-Key"}" autocomplete="off" spellcheck="false"><button type="button" class="btn sm pri" data-ozkey="save">${k?"Заменить":"Подключить"}</button>${k?`<button type="button" class="btn sm ghost" data-ozkey="del">Отключить</button>`:""}</div>
      <div class="ozkd"><button type="button" class="btn sm ghost" data-ozkey="wipe">Удалить загруженные данные магазина</button></div></div>`; }).join("")
    +`<button type="button" class="btn sm ghost" data-ozkey="add">+ Ещё магазин</button>${OZ.raw?`<p class="muted ozkh">Если суммы не сходятся с кабинетом — <button type="button" class="btn sm ghost" data-ozkey="raw">скачайте ответ Озона за ${fd(OZ.raw.date)}</button> и пришлите его Claude.</p>`:""}`;
  CARD_RE=null; openCard(ozHead("Озон", "Подключение магазинов", "Начисления будут приходить сами — каждый раз, когда вы открываете вкладку"), true, ()=>{});
  const d=$("#fd-dcard"); if(!d) return; d.insertAdjacentHTML("beforeend", `<div class="ozd ozkeys">${body}</div>`);
  const how=d.querySelector("#srvOldHow"); if(how) how.onclick=()=>{ try{ d.close(); }catch(e){} const b=$("#srvOld button, #srvOld [data-how]"); if(b) b.click(); else toast("info","Как обновить скрипт","Откройте в GitHub файл dev/Code.template.gs → «Copy raw file» → вставьте в Apps Script вместо Code.gs → «Развернуть» → «Новая версия»."); };
  d.addEventListener("change", e=>{ if(!e.target.matches(".ozkn")) return; const id=e.target.closest("[data-ozks]").dataset.ozks, v=e.target.value.trim(); if(!v) return; const p=getPrefs(); p.ozSt=ozStores().map(s=>s.id===id?{id, n:v}:s); setPrefs(p,true); ozDraw(); });
  d.addEventListener("click", async e=>{ const b=e.target.closest("[data-ozkey]"); if(!b) return; const a=b.dataset.ozkey, box=b.closest("[data-ozks]"), id=box&&box.dataset.ozks;
    if(a==="add"){ const p=getPrefs(), L=ozStores().slice(); L.push({id:"s"+Date.now().toString(36), n:"Магазин "+(L.length+1)}); p.ozSt=L; setPrefs(p,true); ozKeysOpen(); ozDraw(); return; }
    if(a==="raw"){ const bl=new Blob([JSON.stringify(OZ.raw,null,1)],{type:"application/json"}), u=URL.createObjectURL(bl), x=document.createElement("a"); x.href=u; x.download="ozon-"+OZ.raw.store+"-"+OZ.raw.date+".json"; document.body.appendChild(x); x.click(); x.remove(); setTimeout(()=>URL.revokeObjectURL(u),2000); return; }
    if(a==="wipe"){ if(!armed(b,"Точно удалить? Нажмите ещё раз")) return; delete OZ.d.days[id]; if(OZ.d.dirty) delete OZ.d.dirty[id]; ozSave(); if(ozShareOk()) api({action:"ozon", op:"wipe", id}).then(j=>{ if(j&&j.ok&&j.wat){ (OZ.d.wseen=OZ.d.wseen||{})[id]=j.wat; ozSave(); } }).catch(()=>{}); toast("ok","Данные «"+ozStName(id)+"» удалены"+(ozShareOk()?" на всех устройствах":" с этого устройства")); ozDraw(); return; }
    if(a==="del"){ if(!armed(b,"Точно отключить?")) return; try{ const j=await api({action:"ozon", op:"del", id}); if(!j||j.ok===false) throw new Error(j&&j.error||"нет ответа"); OZ.keys=j.keys||[]; logEv("Данные","Озон: отключён ключ «"+ozStName(id)+"»"); ozKeysOpen(); ozDraw(); }catch(x){ toast("err","Не получилось", x.message); } return; }
    if(a==="save"){ const c=box.querySelector(".ozkc").value.trim(), k=box.querySelector(".ozkk").value.trim(); if(!c||!k){ toast("err","Впишите Client-Id и Api-Key"); return; }
      b.disabled=true; b.textContent="Проверяю…";
      try{ const j=await api({action:"ozon", op:"key", id, name:ozStName(id), clientId:c, apiKey:k}); if(!j||j.ok===false) throw new Error(j&&j.error||"нет ответа");
        OZ.keys=j.keys||[]; logEv("Данные","Озон: подключён ключ «"+ozStName(id)+"»"); toast("ok","Озон подключён", ozStName(id)+" — загружаю начисления…"); try{ d.close(); }catch(x){} delete OZ.d.types[id]; OZ.at=0; ozDraw(); ozSync(false); }
      catch(x){ b.disabled=false; b.textContent="Подключить"; toast("err","Не получилось подключить", x.message); } } }); }
/* ---- из чего сложилась выплата: FBO (ваш и Тани) + realFBS + общие расходы магазина (просьба Даниила 25.11.2026: «Пришло на счёт как будто не сходится») ---- */
function ozParts(R){ const A=ozCalc(Object.assign({}, R||{}, {sch:"all"})), F=ozCalc(Object.assign({}, R||{}, {sch:"FBO"})), RF=ozCalc(Object.assign({}, R||{}, {sch:"RFBS"}));
  const ftF=F.TL.reduce((s,p)=>s+p.net,0), ftR=RF.TL.reduce((s,p)=>s+p.net,0), ft=ftF+ftR, fm=F.tot-ftF, rf=RF.tot-ftR, gen=A.tot-F.tot-RF.tot, base=ft+fm+rf, tk=ozTgen()&&ft>0&&base>0?ft/base:0;
  /* 15.12.2026: хранение, реклама и поставки (приёмка, кросс-докинг) — не по доле выплаты, а на того, чей товар (Code.gs ≥ 82: хранение, ≥ 83: реклама и поставки) */
  const [ra,rb]=R&&R.a?[R.a,R.b]:ozRange(), own=getPrefs().ozOwn||{}, S={st:0, ad:0, sp:0};
  Object.values(A.T).forEach(t=>{ const k=OZ_STRX.test(t.type)?"st":OZ_ADRX.test(t.type)?"ad":OZ_SPRX.test(t.type)?"sp":""; if(k) S[k]+=t.un||0; });
  const need=tk>0&&(Math.abs(S.st)+Math.abs(S.ad)+Math.abs(S.sp))>=0.5, pl=need?ozPlFor(ra,rb):null, kk=ra+"|"+rb;
  const shr=m=>{ if(!m||m.err||m.none||!(m.tot>0)) return null; return Object.keys(m.arts||{}).reduce((s,a)=>s+(own[a]==="t"?+m.arts[a]||0:0),0)/m.tot; };
  const K={st:pl&&!pl.err&&pl.tot>0?shr({arts:pl.arts, tot:pl.tot}):null, ad:pl&&pl.v?shr(pl.ad):null, sp:pl&&pl.v?shr(pl.sp):null};
  const OWN=[]; let rest=gen, byOwn=0, adShare=0;
  [["st","Хранение на складе Озона","по отчёту Озона о размещении"],["ad","Реклама","по расходу рекламных кампаний её товаров"],["sp","Приёмка и кросс-докинг поставок","по штукам её товара в поставках"]].forEach(([k,lab,how])=>{
    if(Math.abs(S[k])<0.5) return; if(K[k]==null) return;
    /* 20.12.2026 (проверка Даниила): реклама «Оплата за заказ: все товары» в Performance API без товаров (pl.ad.lost) — её нельзя делить по мелким кампаниям «Оплата за клик»
       (16–29.11 вся «Оплата за заказ» ушла на Таню по бонусной кампании урюка). По товару — только та часть начислений, что больше «без товаров»; остальное — по доле выплаты. */
    let fr=1; if(k==="ad"&&pl.ad&&+pl.ad.lost>0){ const tot=Math.abs(S[k]), lost=Math.min(tot, +pl.ad.lost); fr=tot>0?(tot-lost)/tot:0; adShare=lost; if(fr<0.005) return; }
    const all=S[k]*fr, t=all*K[k]; OWN.push({k, lab, how, all, t, pk:K[k], fr}); rest-=all; byOwn+=t; });
  const why=[]; if(need){ if(!pl){ if(OZPL.err[kk]) why.push("Озон не ответил: "+OZPL.err[kk]); }
    else { if(Math.abs(S.st)>=0.5&&K.st==null) why.push("хранение — "+(pl.err||"нет отчёта о размещении"));
      if(adShare) why.push("реклама «Оплата за заказ: все товары» ("+adShare.toLocaleString("ru-RU",{minimumFractionDigits:2,maximumFractionDigits:2})+" ₽) — Озон не делит её по товарам");
      if(Math.abs(S.ad)>=0.5&&K.ad==null) why.push("реклама — "+(!pl.v?"обновите Code.gs":pl.ad&&pl.ad.none?"не подключён ключ рекламы (Performance API)":pl.ad&&pl.ad.err?pl.ad.err:"Озон не показал товары кампаний"));
      if(Math.abs(S.sp)>=0.5&&K.sp==null) why.push("поставки — "+(!pl.v?"обновите Code.gs":pl.sp&&pl.sp.err?pl.sp.err:"за эти дни нет заявок на поставку")); } }
  const tg=rest*tk+byOwn, stO=OWN.find(o=>o.k==="st");
  return {A, F, RF, ft, ftF, ftR, fm, rf, gen, tk, tg, S, adAll:adShare, st:S.st, stT:OWN.length?(stO?stO.t:0):null, OWN, rest, pl, plWhy:why.join("; "),
    plWait:need&&(!pl||(pl&&!pl.v&&ozPlOk2()))&&(OZPL.busy===kk||OZPL.q.indexOf(kk)>=0), plErr:!OWN.length&&need?why.join("; "):"", TL:F.TL.concat(RF.TL), tanyaG:F.tanya+RF.tanya}; }
const OZ_ADRX=/реклам|продвиж|оплата за клик|трафарет|вывод в топ|promotion/i;   /* не «Ускоренный сбор отзывов» — он по доле */
const OZ_SPRX=/кросс[- ]?док|приёмка постав|приемка постав|crossdock|supplyinbound/i;
const OZ_STRX=/^хранение товаров на складе|^размещение (товаров )?на склад/i;   /* API — «Хранение товаров на складе Озона», отчёт Excel — «Размещение на складе» */
const OZPL=(()=>{ let d={}; try{ d=JSON.parse(localStorage.getItem("frudom-ozpl")||"{}")||{}; }catch(e){} return {d, busy:"", q:[], at:{}, err:{}}; })();
const ozPlOk=()=>(D.srvVer||0)>=82; window.__ozpl=OZPL;
function ozPlSave(){ try{ localStorage.setItem("frudom-ozpl", JSON.stringify(OZPL.d)); }catch(e){} }
const ozPlOk2=()=>(D.srvVer||0)>=83;
function ozPlFor(a,b){ const k=a+"|"+b, c=OZPL.d[k]; if(!c||(!c.v&&ozPlOk2())||(!c.fin&&Date.now()-c.at>6*36e5)) ozPlQ(k); return c||null; }
function ozPlQ(k){ if(!ozPlOk()||!online()||OZPL.busy===k||OZPL.q.indexOf(k)>=0) return; if(OZPL.at[k]&&Date.now()-OZPL.at[k]<(OZPL.err[k]?15:6)*60e3) return; OZPL.q.push(k); setTimeout(ozPlRun, 0); }
async function ozPlRun(){ if(OZPL.busy||!OZPL.q.length) return; const k=OZPL.q.shift(), [a,b]=k.split("|"); OZPL.busy=k; OZPL.at[k]=Date.now();
  try{ const j=await apiFetch(API_URL, {method:"POST", tmo:180000, body:JSON.stringify({key:pass(), user:curUser(), action:"ozon", op:"placement", from:a, to:b})}); if(j.pl){ OZPL.d[k]=j.pl; ozPlSave(); delete OZPL.err[k]; } }
  catch(e){ OZPL.err[k]=e.message; }
  OZPL.busy=""; try{ if(!OZPL.err[k]){ ozDraw(); const d=$("#fd-dcard"); if(d&&d.open&&typeof d._re==="function") d._re(); } }catch(e){}
  if(OZPL.q.length) setTimeout(ozPlRun, 400); }
/* подпись к «доле общих расходов»: как посчитано хранение */
function ozTgSub(X){ const pk=ozPN(Math.round(X.tk*1000)/10)+"%", O=X.OWN||[];
  if(O.length) return "по товарам: "+O.map(o=>o.lab.toLowerCase()+" — "+fm(-o.t)+" ₽").join(", ")+"; остальное — "+pk+" по доле выплаты"+(X.plWhy?" ("+X.plWhy+")":"");
  return "её товар — "+pk+" выплаты"+(X.plWait?" · хранение, рекламу и поставки по товарам уточняю у Озона…":X.plErr?" (по доле: "+X.plErr+")":""); }
function ozTgLab(X){ const pk=ozPN(Math.round(X.tk*1000)/10)+"%", O=X.OWN||[]; return O.length?O.map(o=>({st:"хранение",ad:"реклама",sp:"поставки"})[o.k]).join(", ")+" — по её товару, остальное "+pk:pk; }
function ozGen(R){ const X=ozParts(R), L=Object.values(X.A.T).filter(t=>Math.abs(t.un)>=0.5 && !OZ_RFX.test(t.type)).map(t=>({type:t.type, grp:t.grp, v:t.un})).sort((a,b)=>a.v-b.v);
  return {s:X.gen, L, rest:X.gen-L.reduce((s,t)=>s+t.v,0)}; }
function ozSplit(C){ const X=ozParts(), one=OZU.sch!=="all", c=(cls, attr, lab, v, sub)=>`<div class="ozspc ${cls}" ${attr} role="button" tabindex="0"><small>${lab}</small><b>${fm(v)}</b>${sub?`<span>${sub}</span>`:""}</div>`;
  return `<div class="ozsplit"><div class="ozsph">${one?"Вы смотрите одну схему. Весь магазин за период":"Из чего сложилась сумма к выплате"} — <b>${fm(X.A.tot)} ₽</b></div><div class="ozsp">
    ${c(OZU.sch==="FBO"?"on":"", 'data-ozsch="FBO"', "FBO · ваш товар", X.fm, "")}
    ${X.TL.length||ozOwnN()?c("t", 'data-oz="own"', "FBO · товар Тани", X.ft, X.TL.length?"Тане "+fm(X.tanyaG+X.tg):"")+"":""}
    ${c(OZU.sch==="RFBS"?"on":"", 'data-ozsch="RFBS"', "realFBS · ваш товар", X.rf, "")}
    ${c("neg", 'data-ozk="gen"', "Общие расходы магазина", X.gen, "хранение, реклама, приёмка…")}
  </div>${one?`<small>Общие расходы магазина не относятся ни к одной схеме, поэтому при выборе FBO или realFBS их не видно. FBO + realFBS + общие = вся сумма.</small>`:""}</div>`; }
/* ---- выплаты на р/с: Озон платит за неделю пн–вс (на стыке месяцев неделя делится), примерно через 30 дней после понедельника ---- */
const OZ_INN="7704217370";
function ozMon(iso){ const d=new Date(iso+"T00:00:00Z"); return ozAdd(iso, -((d.getUTCDay()+6)%7)); }
function ozPers(n){ const out=[]; let m=ozMon(todayISO());
  while(out.length<n){ const e=ozAdd(m,6);
    if(m.slice(0,7)!==e.slice(0,7)){ const f=e.slice(0,7)+"-01"; out.push({a:f, b:e, m}); out.push({a:m, b:ozAdd(f,-1), m}); } else out.push({a:m, b:e, m});
    m=ozAdd(m,-7); }
  return out.slice(0,n).map(p=>Object.assign(p, {k:p.a+"_"+p.b, pay:ozAdd(p.m,30)})); }
const ozPayN=()=>Math.max(8, +OZU.pn||8);
function ozPayRng(){ const L=ozPers(ozPayN()); return [L[L.length-1].a, todayISO()]; }
const ozPerName=p=>{ const M=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"], da=+p.a.slice(8), db=+p.b.slice(8), ma=+p.a.slice(5,7)-1, mb=+p.b.slice(5,7)-1;
  return (p.a===p.b?da+" "+M[ma]:ma===mb?da+"–"+db+" "+M[mb]:da+" "+M[ma]+" – "+db+" "+M[mb]); };
const ozPrefK=(f,k)=>{ const v=(getPrefs()[f]||{})[k]; return v==null||v===""?null:v; };
function ozPrefSet(f,k,v){ const p=getPrefs(); p[f]=Object.assign({}, p[f]||{}); if(v==null||v==="") delete p[f][k]; else p[f][k]=v; setPrefs(p,true); }
function ozBankOps(){ try{ return (ozViewer()? OZBK.ops.slice() : typeof BNK==="function"?(BNK().ops||[]).concat(BNK().hist||[]):[]).filter(o=>!/перевод\s+собственных/i.test(o.purpose||"") && (String(o.payerInn||"").replace(/\D/g,"")===OZ_INN || /интернет решени|ozon|озон/i.test(o.payerName||"") || (typeof bnIsOz==="function" && bnIsOz(o)))); }catch(e){ return []; } }
function ozPayFact(per, W, used){ const f=ozPrefK("ozPf", per.k); if(f!=null) return {s:+f, d:ozPrefK("ozPfD", per.k)||per.pay, by:"вы отметили"};
  const L=ozBankOps().filter(o=>!used.has(o) && Math.abs(new Date(String(o.date).slice(0,10))-new Date(per.pay))<=8*864e5).sort((x,y)=>Math.abs(+x.sum-W)-Math.abs(+y.sum-W));
  const o=L[0]; if(!o || Math.abs(+o.sum-W)>Math.max(5, Math.abs(W)*0.03)) return null; used.add(o); return {s:+o.sum, d:String(o.date).slice(0,10), by:"банк"}; }
/* закупка по выплате (просьба Даниила 25.11.2026): FBO — цена за 1 шт по каждому товару; realFBS — одной суммой или по каждому товару.
   Своя цена в выплате — prefs.ozPz {выплата: {"F:артикул"|"R:артикул": ₽}}; пусто — себестоимость с вкладки (prefs.ozCost). Способ realFBS — prefs.ozRfm {выплата: "sum"|"items"} */
const ozZ=k=>(getPrefs().ozPz||{})[k]||{};
function ozZL(k, s, L){ const Z=ozZ(k); return L.map(p=>{ const key=p.key||p.art, v=Z[s+":"+key], own=v!=null&&v!==""&&isFinite(+v), c=own?+v:ozCost(key);
  return {p, key, c, own, sum:c==null?0:c*p.q, miss:c==null&&p.q>0}; }); }
function ozPay(per){ const X=ozParts(per), A=X.A, rate=A.rate, tax=A.tot*rate, my=X.F.L.filter(p=>!p.tanya), rfz=ozPrefK("ozRfz", per.k);
  const myL=ozZL(per.k, "F", my), rfL=ozZL(per.k, "R", X.RF.L.filter(p=>!p.tanya)), rfm=ozPrefK("ozRfm", per.k)||(rfz!=null?"sum":"items");
  const myCost=myL.reduce((s,z)=>s+z.sum,0), myMiss=myL.filter(z=>z.miss).map(z=>z.p), rfAuto=rfL.reduce((s,z)=>s+z.sum,0), rfMiss=rfL.filter(z=>z.miss).map(z=>z.p);
  const rfCost=rfm==="sum"&&rfz!=null?+rfz:rfAuto, approx=myMiss.length>0||(rfm==="sum"?rfz==null&&X.RF.L.length>0:rfMiss.length>0);
  const tg=X.tg*ozTgK(rate), tanyaG=X.tanyaG, tanya=tanyaG+tg, tMiss=X.TL.filter(p=>p.miss), c=A.cov[Object.keys(A.cov)[0]]||{days:0,n:0};
  const x={per, X, W:A.tot, tax, tanya, tanyaG, tg, tMiss, myCost, myMiss, myL, rfL, rfm, approx, rfz:rfz!=null?+rfz:null, rfAuto, rfMiss, rfCost, net:A.tot-tanya-tax-myCost-rfCost, miss:c.days-c.n, none:!c.n, sold:A.q,
    paid:ozPrefK("ozTpd", per.k), open:per.b>=todayISO()};
  x.sc=ozSch(x); return x; }
/* чистыми по схемам (просьба Даниила 25.11.2026: «сколько заработал на realFBS чистыми»):
   схема = что Озон перечислил за её товары − налог − закупка; общие расходы магазина (ваша часть, без доли Тани) делятся между FBO и realFBS по доле в выплате */
function ozSch(x){ const X=x.X, rate=X.A.rate, my=X.gen-X.tg, wf=Math.max(0, X.fm), wr=Math.max(0, X.rf), w=wf+wr, kf=w>0?wf/w:(X.rf?0:1), kr=w>0?wr/w:(X.rf?1:0);
  const one=(inn, cost, k, miss)=>{ const g=my*k, n0=inn*(1-rate)-cost; return {inn, tax:inn*rate, cost, k, g, gTax:g*rate, n0, net:n0+g*(1-rate), miss}; };
  const F=one(X.fm, x.myCost, kf, x.myMiss.length>0), R=one(X.rf, x.rfCost, kr, x.rfm==="sum"?x.rfz==null&&X.RF.L.length>0:x.rfMiss.length>0);
  return {F, R, rest:x.net-F.net-R.net}; }
/* сколько товаров без закупки в выплате (realFBS одной суммой — 1) */
const ozZkN=x=>x.myMiss.length+(x.rfm==="sum"?(x.rfz==null&&x.X.RF.L.length?1:0):x.rfMiss.length);
function ozPayList(){ const n=ozPayN(), P=ozPers(n), used=new Set(), t=todayISO(), hasT=ozOwnN()>0;
  const rows=P.map(per=>{ const x=ozPay(per); x.fact=x.open?null:ozPayFact(per, x.W, used); return x; });
  const wait=rows.filter(x=>!x.open&&!x.none&&x.per.pay>=t), wsum=wait.reduce((s,x)=>s+x.W,0), tOwe=rows.filter(x=>!x.open&&x.tanya>0.5&&!x.paid);
  return `<div class="ozpayh"><p class="muted">Озон перечисляет деньги раз в неделю: за продажи с понедельника по воскресенье (на стыке месяцев неделя делится на две выплаты), примерно через месяц. Нажмите на выплату — увидите, за какие товары эти деньги, сколько отдать Тане и сколько остаётся вам.</p>
    <div class="oztiles"><div class="oztile static ok"><small>Ещё придёт</small><b>${ozR(wsum)}</b><span>${wait.length} ${plural(wait.length,["выплата","выплаты","выплат"])}</span></div>
    ${hasT?`<div class="oztile static${tOwe.length?" warn":""}"><small>Отдать Тане</small><b>${ozR(tOwe.reduce((s,x)=>s+x.tanya,0))}</b><span>${tOwe.length?"по "+tOwe.length+" "+plural(tOwe.length,["выплате","выплатам","выплатам"])+" · отмечайте «Отдал Тане»":"всё отдано"}</span></div>`:`<div class="oztile" data-oz="own" role="button" tabindex="0"><small>Товар Тани</small><b>не отмечен</b><span>отметьте её товары на FBO ›</span></div>`}
    <div class="oztile static"><small>Ставка налога</small><b>${(+ozTax()).toLocaleString("ru-RU")}%</b><span>с каждой выплаты</span></div></div></div>
  ${(()=>{ const zr=rows.filter(x=>!x.none&&x.approx); if(!zr.length) return ""; const f=zr.find(x=>!x.open)||zr[0];
    return `<div class="ozzkbar"><span><b>Заполните закупку</b> — в ${zr.length} ${plural(zr.length,["выплате","выплатах","выплатах"])} она вписана не вся, поэтому «Вам чистыми» там примерное (≈).</span><button type="button" class="btn sm" data-ozzk="${f.per.k}">Заполнить ›</button></div>`; })()}
  <div class="ozpays">${rows.map(x=>{ const p=x.per, sh=d=>fd(d).slice(0,5), st=x.none?["none","Нет данных"]:x.open?["now","Неделя идёт"]:x.fact?["got","Пришла "+(x.fact.d?sh(x.fact.d):"")]:p.pay>t?["wait","Ожидается ≈ "+sh(p.pay)]:p.pay===t?["wait","Придёт сегодня"]:["past","≈ "+sh(p.pay)+" · сверьте с р/с"];
      const per=`<span>${ozPerName(p)}</span>`, appr=x.approx?"≈ ":"";
      if(x.none) return `<div class="ozpay none" data-ozpay="${p.k}" role="button" tabindex="0"><div class="ozpy1">${per}<b>—</b></div><div class="ozpy2"><em class="ozps">${x.open?"Неделя идёт":"≈ "+sh(p.pay)}</em></div></div>`;
      const tt=x.tanya>0.5||x.tMiss.length;
      return `<div class="ozpay ${st[0]}" data-ozpay="${p.k}" role="button" tabindex="0"><div class="ozpy1">${per}<b>${fm(x.W)} ₽</b></div>
        <div class="ozpy2"><em class="ozps ${st[0]}">${st[1]}</em>${x.miss>0&&!x.open?`<em class="ozps warn">нет ${x.miss} ${plural(x.miss,["дня","дней","дней"])}</em>`:""}${ozPfRec(p.k)?`<em class="ozps ozinpf" title="Записано в «Прибыль» → «Расходы и доходы»">в прибыли ✓</em>`:""}${x.approx?`<em class="ozps ozzkb" data-ozzk="${p.k}" role="button" tabindex="0" title="Без закупки «Вам чистыми» — примерно">Заполните закупку${ozZkN(x)?" · "+ozZkN(x):""}</em>`:""}</div>
        <div class="ozpy3"><div class="me"><small>Вам чистыми</small><b class="${x.net<0?"neg":""}">${appr}${fm(x.net)}</b>${x.X.RF.L.length?`<small class="ozpyrf">из них realFBS <b class="${x.sc.R.net<0?"neg":""}">${x.sc.R.miss?"≈ ":""}${fm(x.sc.R.net)}</b></small>`:""}</div>${tt?`<div class="t${x.paid?" paid":""}"><small>Тане${x.paid?" · <i>отдал ✓</i>":""}</small><b>${x.tMiss.length?"? ":""}${fm(x.tanya)}</b></div>`:"<div></div>"}</div></div>`; }).join("")}</div>
  <button type="button" class="btn sm ghost" data-oz="paymore">Показать ещё 8 выплат</button>`; }
/* секция окна выплаты: заголовок + итог справа + короткая подсказка */
const ozSec=(id, title, tot, inner, hint, cls)=>`<div class="ozbx${cls?" "+cls:""}" id="ozs-${id}"><div class="ozsh"><b>${title}</b>${tot!=null?`<b class="${tot<0?"neg":""}">${fm(tot)}</b>`:""}</div>${hint?`<p class="ozsn">${hint}</p>`:""}${inner}</div>`;
function ozPayCardOld(k){ const per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!per){ toast("info","Выплата не найдена"); return; }
  const x=ozPay(per), X=x.X, A=X.A, R={a:per.a, b:per.b}, rate=A.rate, tr=(+rate*100).toLocaleString("ru-RU")+"%";
  const fact=x.open?null:ozPayFact(per, x.W, new Set()), my=X.F.L.filter(p=>!p.tanya), tm=ozTm(), G=ozGen(R), zak=x.myCost+x.rfCost, sumq=L=>L.reduce((s,p)=>s+p.q,0);
  const line=(lab, sub, v, cls)=>`<div class="ozd-r static${cls?" "+cls:""}"><span><b>${lab}</b>${sub?`<small>${sub}</small>`:""}</span><b class="${v<0?"neg":""}">${fm(v)}</b></div>`;
  const pq=p=>p.q?p.q+" шт · на руки "+fm(p.net/p.q)+" за шт":"без продаж — возвраты и корректировки";
  const pr=(L, cap)=>L.length?`<div class="ozsub">${cap}</div>`+L.slice().sort((a,b)=>b.net-a.net).map(p=>ozPr(p, p.net, pq(p))).join(""):"";
  const tile=(go, cls, cap, v, sub)=>`<div class="oztile ${cls}" data-ozjump="${go}" role="button" tabindex="0" title="Подробнее"><small>${cap}</small><b class="${v<0&&go==="me"?"neg":""}">${v}</b><span>${sub}</span></div>`;
  const src=[[X.TL.length||Math.abs(X.ft)>=0.5, "FBO · товар Тани", sumq(X.TL), X.ft], [my.length||Math.abs(X.fm)>=0.5, "FBO · ваш товар", sumq(my), X.fm], [X.RF.L.length||Math.abs(X.rf)>=0.5, "realFBS · ваш товар", X.RF.q, X.rf]].filter(r=>r[0]).map(r=>line(r[1], r[2]+" шт", r[3])).join("");
  const warn=`${x.open?`<div class="ozwarn">Неделя ещё не закончилась — сумма будет расти до воскресенья.</div>`:""}${x.miss>0&&!x.open?`<div class="ozwarn">Нет данных Озона за ${x.miss} ${plural(x.miss,["день","дня","дней"])} этого периода — сумма может быть меньше настоящей. Нажмите «Обновить из Озона» на вкладке.</div>`:""}`;
  const hero=`<div class="oztiles ozflow">
      ${tile("src", "", "Выплата", fm(x.W), x.open?"неделя идёт":fact?"пришла "+(fact.d?fd(fact.d):""):"≈ "+fd(per.pay))}
      ${tile("tanya", "op"+(x.tanya>0.5&&!x.paid?" warn":""), "Тане", fm(x.tanya), x.paid?"отдал ✓":X.TL.length?"ещё не отдал":"её товара нет")}
      ${tile("money", "op", "Налог "+tr, fm(x.tax), "со всей выплаты")}
      ${tile("zak", "op"+(x.approx?" warn":""), "Закупка", fm(zak), x.approx?"вписана не вся":"вписана")}
      ${tile("sch", "me "+(x.net<0?"bad":"good"), "Вам чистыми", (x.approx?"≈ ":"")+fm(x.net), x.approx?"примерно — не вся закупка вписана":"после Тани, налога и закупки")}</div>`;
  const sSrc=ozSec("src", "Из чего сложилась выплата", x.W, `${src}
    <div class="ozd-r" data-ozgenr role="button" tabindex="0"><span><b>Общие расходы магазина</b><small>${G.L.slice(0,3).map(t=>esc(t.type)).join(", ")||"хранение, реклама…"} · нажмите — все</small></span><b class="${X.gen<0?"neg":""}">${fm(X.gen)}</b><i aria-hidden="true">⌄</i></div>
    <div class="ozgenl" hidden>${G.L.map(t=>line(esc(t.type), esc(t.grp), t.v)).join("")}</div>
    ${fact&&Math.abs(fact.s-x.W)>=1?`<div class="ozwarn">На р/с пришло ${fm(fact.s)} ₽ (${fact.by}) — на ${fm(fact.s-x.W)} ₽ ${fact.s>x.W?"больше":"меньше"}, чем начислено за эти дни. Обычно это удержание или доплата Озона из другого периода.</div>`:""}`);
  const sT=ozSec("tanya", "Расчёт с Таней", X.TL.length?x.tanya:null, X.TL.length?X.TL.map(p=>tm==="net"?ozTRow(p, X, x.tg):`<div class="ozd-r ozd-c"><span data-ozp="${esc(p.key)}" role="button" tabindex="0"><b>${esc(p.name)}</b><small>${p.q} шт${p.c!=null?" × "+fm(p.c)+" = "+fm(p.cost):" · впишите её цену за 1 шт"}</small></span><input type="text" inputmode="decimal" data-money data-ozc="${esc(p.key)}" value="${p.c==null?"":esc(String(p.c))}" placeholder="её цена" class="${p.miss?"miss":""}"></div>`).join("")
      +(Math.abs(x.tg)>=0.5?line("Её товар", tm==="net"?"Озон перечислил"+(ozTtax()?" − налог":""):"по её цене", x.tanyaG)+line("Доля общих расходов магазина", ozTgSub(X)+(tm==="net"&&ozTtax()?", после налога":""), x.tg):"")
      +line("Отдать Тане", "", x.tanya, "tot")
      +`<div class="ozpaid">${x.paid?`<span class="ok">✓ Отдал Тане ${fm(+x.paid.s||x.tanya)} ₽ · ${fd(String(x.paid.at||"").slice(0,10))}</span><button type="button" class="btn sm ghost" data-ozpaid="off">Снять отметку</button>`:`<button type="button" class="btn sm pri" data-ozpaid="on"${x.open?" disabled title=\"Неделя ещё идёт\"":""}>Отдал Тане ${fm(x.tanya)} ₽</button>`}<button type="button" class="btn sm ghost" data-oztpdf><svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:5px"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>Отчёт для Тани (PDF)</button><button type="button" class="btn sm ghost" data-oztcopy><svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:5px"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>Скопировать кратко</button><button type="button" class="btn sm ghost" data-oz="own">Как считать ›</button></div>`
      :`<p class="ozsn">В этой выплате нет продаж товара Тани со склада FBO. <button type="button" class="btn sm ghost" data-oz="own">Отметить товар Тани ›</button></p>`,
    X.TL.length?(tm==="net"?"Сколько на самом деле вышло за её товар после комиссий Озона"+(ozTtax()?", налога":"")+" и её доли общих расходов.":"По её цене за 1 шт"+(Math.abs(X.tg)>=0.5?", минус её доля общих расходов.":".")):"");
  const pfv=ozPrefK("ozPf", per.k);
  const sMe=ozSec("money", "Ваши деньги", x.net, `${line("Выплата", "", x.W)}${x.tanya?line("− Тане", "", -x.tanya):""}${line("− Налог "+tr, "со всей выплаты", -x.tax)}
    ${line("− Закупка FBO", x.myMiss.length?"не вписана у "+x.myMiss.length+" "+plural(x.myMiss.length,["товара","товаров","товаров"]):"", -x.myCost)}
    ${X.RF.L.length||x.rfz!=null?line("− Закупка realFBS", x.rfm==="sum"?(x.rfz==null?"сумма не вписана — пока по себестоимости":"одной суммой"):x.rfMiss.length?"не вписана у "+x.rfMiss.length+" "+plural(x.rfMiss.length,["товара","товаров","товаров"]):"", -x.rfCost):""}
    ${line("Вам чистыми", "", x.net, "tot")}
    ${x.open?"":`<label class="ozfact"><span><b>Пришло на р/с фактически</b><small>необязательно — для сверки с банком</small></span><input type="text" inputmode="decimal" data-money id="oz-pf" value="${pfv==null?"":esc(String(pfv))}" placeholder="${fact&&fact.by==="банк"?fm(fact.s):"0,00"}"></label>`}${ozPfHtml(per, x)}`);
  const nP=X.TL.length+my.length+X.RF.L.length;
  const sP=nP?`<details class="ozbx ozfold" id="ozs-prod"><summary class="ozsh"><b>За какие товары эти деньги</b><span>${nP} ${plural(nP,["товар","товара","товаров"])}</span></summary>${pr(X.TL, "FBO · товар Тани")}${pr(my, "FBO · ваш товар")}${pr(X.RF.L, "realFBS")}</details>`:"";
  const body=`${warn}${hero}<p class="ozhint">Нажмите на число — покажу, из чего оно сложилось.</p>${sSrc}${sT}${ozZBlock(per, x)}${ozSchBlock(x)}${sMe}${sP}`;
  CARD_RE=()=>ozPayCard(k); openCard(ozHead("Озон · выплата на р/с", fm(x.W)+" ₽ за "+ozPerName(per), x.open?"неделя ещё идёт":(fact?"пришла "+(fact.d?fd(fact.d):""):"Озон перечислит ≈ "+fd(per.pay)))+`<div class="ozd ozpc" data-ozr="${per.a}_${per.b}" data-ozpk="${per.k}">${body}</div>`, true, ()=>{}); ozDlg();
  const d=$("#fd-dcard"); if(d){ d._ozpk=k; } }
/* блок «Чистыми по схемам» в окне выплаты */
function ozSchBlock(x){ const S=x.sc, rate=x.X.A.rate, pc=v=>ozPN(Math.round(v*1000)/10)+"%", tr=(+rate*100).toLocaleString("ru-RU")+"%";
  const ln=(lab, v, cls)=>`<div class="ozsr${cls?" "+cls:""}"><span>${lab}</span><b class="${v<0?"neg":""}">${fm(v)}</b></div>`;
  const card=(id, name, s, q)=>`<div class="ozsc ${s.net<0?"bad":"good"}" data-ozsc="${id}"><div class="ozsch"><small>${name}</small><b class="${s.net<0?"neg":""}">${s.miss?"≈ ":""}${fm(s.net)}</b><span>чистыми${s.miss?" · не вся закупка вписана":""}</span></div>
    ${ln("Озон перечислил"+(q!=null?" · "+q+" шт":""), s.inn)}${ln("− Налог "+tr, -s.tax)}${ln("− Закупка", -s.cost)}${ln("Чистыми до общих расходов", s.n0, "sub")}
    ${Math.abs(s.g)>=0.5?ln("− Доля общих расходов ("+pc(s.k)+")"+(rate?" после налога":""), s.g*(1-rate))+ln("Чистыми", s.net, "tot"):""}</div>`;
  if(!x.X.RF.L.length && !x.X.F.L.some(p=>!p.tanya) && Math.abs(x.X.rf)<0.5) return "";
  return ozSec("sch", "Чистыми по схемам", null, `<div class="ozscs">${x.myL.length||Math.abs(x.X.fm)>=0.5||Math.abs(S.F.net)>=0.5?card("F", "FBO · ваш товар", S.F, x.myL.reduce((s,z)=>s+z.p.q,0)):""}${x.X.RF.L.length||Math.abs(x.X.rf)>=0.5||Math.abs(S.R.net)>=0.5?card("R", "realFBS", S.R, x.X.RF.q):""}</div>
    ${Math.abs(S.rest)>=0.5?`<p class="ozsn">Ещё ${fm(S.rest)} ₽ — разница по товару Тани (её цена отличается от того, что перечислил Озон).</p>`:""}`,
    "Общие расходы магазина делятся между схемами по тому, сколько каждая принесла в выплату"+(x.X.tg?"; доля Тани — уже у неё":"")+". FBO + realFBS = «Вам чистыми»."); }
/* раздел «Закупка» в окне выплаты: FBO — по каждому товару, realFBS — одной суммой или по товарам */
function ozZRow(s, z){ const p=z.p;
  return `<div class="ozd-r ozd-c ozz"><span data-ozp="${esc(z.key)}" role="button" tabindex="0"><b>${esc(p.name)}</b><small>${p.q} шт${z.c!=null?" × "+fm(z.c)+" = "+fm(z.sum)+(z.own?"":" · себестоимость с вкладки"):" · впишите цену за 1 шт"}</small></span>
    <input type="text" inputmode="decimal" data-money data-ozz="${s}:${esc(z.key)}" value="${z.c==null?"":esc(String(z.c))}" placeholder="за 1 шт" aria-label="Закупка за 1 шт: ${esc(p.name)}" class="${z.miss?"miss":""}"></div>`; }
function ozZBlock(per, x){ const X=x.X, hd=(t, v)=>`<div class="ozsub"><span>${t}</span><span>${fm(v)}</span></div>`;
  return ozSec("zak", "Закупка", x.myCost+x.rfCost, `${hd("FBO · ваш товар", x.myCost)}
    ${x.myL.length?x.myL.slice().sort((a,b)=>b.p.q-a.p.q).map(z=>ozZRow("F", z)).join(""):`<p class="ozsn">Продаж вашего товара со склада FBO в этой выплате нет.</p>`}
    <div class="ozsub"><span>realFBS</span><span class="pfchips ozrfm">${ozChips([["sum","Одной суммой"],["items","По каждому товару"]], x.rfm, "ozrfm")}</span><span>${fm(x.rfCost)}</span></div>
    ${x.rfm==="sum"?`<label class="ozfact ozrfz"><span><b>Закупка realFBS за ${ozPerName(per)}</b><small>${x.rfz==null?"пусто — считаю по себестоимости"+(x.rfAuto?": "+fm(x.rfAuto)+" ₽":""):"сколько всего потратили за эти дни"}</small></span><input type="text" inputmode="decimal" data-money id="oz-rfz" value="${x.rfz==null?"":esc(String(x.rfz))}" placeholder="${x.rfAuto?fm(x.rfAuto):"0,00"}"></label>`
      :x.rfL.length?x.rfL.slice().sort((a,b)=>b.p.q-a.p.q).map(z=>ozZRow("R", z)).join(""):`<p class="ozsn">Продаж realFBS в этой выплате нет.</p>`}`,
    "Цена закупки за 1 шт в этой выплате. Пусто — берётся себестоимость с вкладки «Озон»."); }
/* ---- отчёт для Тани в PDF (просьба Даниила 25.11.2026: «скачать отчёт для Тани, где всё разложено понятно») ---- */
function ozTRep(x){ const X=x.X, per=x.per, rate=X.A.rate, tr=(+rate*100).toLocaleString("ru-RU")+"%", tm=ozTm(), G=ozGen({a:per.a, b:per.b}), M=["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
  const yr=per.b.slice(0,4), pk=ozPN(Math.round(X.tk*1000)/10)+"%", q=X.TL.reduce((s,p)=>s+p.q,0), dd=d=>{ const t=String(d||"").slice(0,10); return t?+t.slice(8)+" "+M[+t.slice(5,7)-1]+" "+t.slice(0,4):""; };
  const fact=x.open?null:ozPayFact(per, x.W, new Set()), sg=v=>`<b style="color:${v<0?"#B04A3E":"#1F2A27"}">${fm(v)}</b>`;
  const row=(a, b, st)=>`<div data-b style="display:flex;justify-content:space-between;gap:16px;padding:7px 0;border-top:1px solid #E7E4DE;${st||""}"><span>${a}</span>${b}</div>`;
  const h2=t=>`<div style="font-weight:700;font-size:16px;line-height:1.3;margin:26px 0 8px;color:#5A2E52">${t}</div>`;
  const items=X.TL.slice().sort((a,b)=>b.net-a.net).map(p=>{ const sh=X.ft>0?x.tg*p.net/X.ft:0, tot=tm==="net"?p.cost+sh:p.cost, u=p.q?tot/p.q:0, d=p.tc!=null&&p.q?u-p.tc:null;
    const T=Object.entries(p.types||{}).filter(([,v])=>Math.abs(v)>=0.005).sort((a,b)=>b[1]-a[1]);
    return `<div data-b style="border:1px solid #E2DED7;border-radius:12px;padding:14px 16px;margin:0 0 12px">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline"><b style="font-size:15px">${esc(p.name)}</b><span style="color:#6B706C;white-space:nowrap">${esc(ozBase(p.key))}</span></div>
      <div style="color:#6B706C;margin:2px 0 8px">Продано: <b style="color:#1F2A27">${p.q} шт</b>${p.q&&p.sales?` · покупатели заплатили в среднем ${fm(p.sales/p.q)} ₽ за 1 шт`:""}</div>
      <div style="font-size:12.5px;color:#6B706C;margin:6px 0 2px">Что начислил и удержал Озон:</div>
      ${T.map(([t,v])=>row(esc(t)+(p.q?` <span style="color:#8A8F8B">· ${fm(v/p.q)} за 1 шт</span>`:""), sg(v), "font-size:13px;padding:4px 0")).join("")}
      ${row("<b>Озон перечислил за этот товар</b>", sg(p.net), "border-top:1.5px solid #CFCAC1")}
      ${tm==="net"?row("− Налог "+tr, sg(-p.net*rate))+(Math.abs(sh)>=0.005?row("− Доля общих расходов магазина", sg(sh)):""):row(`По цене Тани: ${p.q} шт × ${p.c!=null?fm(p.c):"—"} ₽`, sg(tot))}
      ${row("<b>Тане за этот товар</b>", `<b style="font-size:16px;color:#2F6B4F">${fm(tot)} ₽</b>`, "border-top:1.5px solid #CFCAC1")}
      ${p.q?`<div style="color:#6B706C;font-size:12.5px;margin-top:4px">За 1 шт вышло <b style="color:#1F2A27">${fm(u)} ₽</b>${d!=null?` · себестоимость ${fm(p.tc)} ₽ → <b style="color:${d<0?"#B04A3E":"#2F6B4F"}">${d<0?"":"+"}${fm(d)} ₽ за 1 шт</b>`:""}</div>`:""}</div>`; }).join("");
  /* 20.12.2026 просьба Даниила: в отчёте подробно — из чего складывается доля общих расходов: каждая строка Озона, как делится, сколько на Таню */
  const gen=Math.abs(x.tg)>=0.005?ozTRepGen(x, G, row, h2, sg, pk, tr):"";
  const sum=tm==="net"?`${row("Озон перечислил за товар Тани", sg(x.X.ft))}${row("− Налог "+tr+" (каждый платит свой налог)", sg(-X.ft*rate))}${Math.abs(x.tg)>=0.005?row("− Доля общих расходов магазина ("+ozTgLab(X)+")", sg(x.tg)):""}`
    :`${row("Товар Тани по её цене", sg(x.tanyaG))}${Math.abs(x.tg)>=0.005?row("− Доля общих расходов магазина ("+ozTgLab(X)+")", sg(x.tg)):""}`;
  return `<div class="oztr" style="width:794px;box-sizing:border-box;padding:44px 48px 40px;background:#fff;color:#1F2A27;font:13.5px/1.45 'Golos Text',system-ui,sans-serif">
    <div data-b style="display:flex;justify-content:space-between;gap:20px;align-items:flex-start">
      <div><div style="font-size:12px;color:#8A5A80;font-weight:700;letter-spacing:.6px;text-transform:uppercase">Озон · отчёт по товару Тани</div>
        <div style="font-size:24px;font-weight:700;margin-top:6px">Продажи за ${ozPerName(per)} ${yr}</div>
        <div style="color:#6B706C;margin-top:4px">Магазин «${esc(ozStName(ozSel()[0]||"")||"Фруктовый Дом")}» · склад Озона (FBO)</div></div>
      <div style="text-align:right;color:#6B706C;font-size:12.5px;white-space:nowrap">Подготовлено ${dd(todayISO())}<br>${per.cust?(x.open?"период ещё идёт":"период выбран вручную"):x.open?"неделя ещё идёт":fact?"Озон перечислил "+dd(fact.d||per.pay):"Озон перечислит ≈ "+dd(per.pay)}</div></div>
    <div data-b style="display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:12px;margin:24px 0 6px">
      <div style="background:#EAF4EE;border-radius:14px;padding:14px 16px"><div style="color:#4A6B5A;font-size:12.5px">Тане к выплате</div><div style="font-size:28px;font-weight:700;color:#2F6B4F;margin-top:2px">${fm(x.tanya)} ₽</div><div style="color:#4A6B5A;font-size:12.5px">${per.cust?"за выбранные дни":x.paid?"✓ отдано "+dd(String(x.paid.at||"").slice(0,10)):"ещё не отдано"}</div></div>
      <div style="background:#F5F3EF;border-radius:14px;padding:14px 16px"><div style="color:#6B706C;font-size:12.5px">Продано товара Тани</div><div style="font-size:22px;font-weight:700;margin-top:4px">${q} шт</div><div style="color:#6B706C;font-size:12.5px">${X.TL.length} ${plural(X.TL.length,["товар","товара","товаров"])}</div></div>
      <div style="background:#F5F3EF;border-radius:14px;padding:14px 16px"><div style="color:#6B706C;font-size:12.5px">Вся выплата Озона</div><div style="font-size:22px;font-weight:700;margin-top:4px">${fm(x.W)} ₽</div><div style="color:#6B706C;font-size:12.5px">за все товары магазина</div></div></div>${ozTRepProf(x)}
    ${h2("Как посчитано")}${sum}${row("<b>Тане к выплате</b>", `<b style="font-size:18px;color:#2F6B4F">${fm(x.tanya)} ₽</b>`, "border-top:2px solid #1F2A27;padding-top:9px")}
    ${h2("По каждому товару")}${items}${gen}
    <div data-b style="margin-top:26px;padding-top:12px;border-top:1px solid #E7E4DE;color:#8A8F8B;font-size:11.5px">Суммы — из начислений Озона за ${ozPerName(per)} ${yr}. Озон платит за неделю с понедельника по воскресенье, примерно через месяц${per.cust?" — деньги за эти дни приходят несколькими выплатами":""}. Плюсы — начислено, минусы — удержано Озоном.</div></div>`; }
function ozTRepGen(x, G, row, h2, sg, pk, tr){ const X=x.X, rate=X.A.rate, k92=ozTgK(rate), O=X.OWN||[], tk=X.tk, pc=v=>ozPN(Math.round(v*1000)/10)+"%";
  const kind=t=>OZ_STRX.test(t)?"st":OZ_ADRX.test(t)?"ad":OZ_SPRX.test(t)?"sp":"";
  const th=`<div data-b style="display:grid;grid-template-columns:1fr 104px 150px 104px;gap:10px;padding:6px 0;border-bottom:1.5px solid #CFCAC1;color:#6B706C;font-size:11.5px;font-weight:600"><span>Расход Озона за ${x.per.cust?"период":"неделю"}</span><span style="text-align:right">Всего, ₽</span><span>Как делится</span><span style="text-align:right">На Таню, ₽</span></div>`;
  const tr4=(a, v, how, t, st)=>`<div data-b style="display:grid;grid-template-columns:1fr 104px 150px 104px;gap:10px;padding:6px 0;border-bottom:1px solid #E7E4DE;font-size:12.5px;${st||""}"><span>${a}</span><span style="text-align:right">${sg(v)}</span><span style="color:#4A504C">${how}</span><span style="text-align:right">${sg(t)}</span></div>`;
  const L=G.L.slice(); if(Math.abs(G.rest)>=0.5) L.push({type:"Прочие мелкие начисления", v:G.rest});
  let sum=0; const rows=L.map(t=>{ const o=O.find(z=>z.k===kind(t.type)); let part, how;
    if(o){ part=t.v*o.fr*o.pk+t.v*(1-o.fr)*tk;
      how=o.fr<0.995?`часть по её товару (${pc(o.pk)}), остальное по доле ${pk}`:o.pk>=0.9995?"целиком — её товар":o.pk<=0.0005?"не её товар — 0":`по её товару — ${pc(o.pk)}`; }
    else { part=t.v*tk; how=`по доле выплаты — ${pk}`; }
    sum+=part; return tr4(esc(t.type), t.v, how, part); }).join("");
  const ownTxt=O.map(o=>{ const w={st:"Хранение на складе Озона — по отчёту Озона о размещении: сколько места занимал товар Тани",ad:"Реклама — по расходу рекламных кампаний, где Озон показал товары",sp:"Приёмка и кросс-докинг поставок — по штукам её товара в заявках на поставку за эти дни"}[o.k];
    return `<li style="margin:2px 0">${w}: за её товар — <b>${pc(o.pk)}</b>${o.fr<0.995?` (только ${fm(-o.all)} ₽, остальное — по доле выплаты)`:""}.</li>`; }).join("");
  return `${h2("Из чего состоит доля общих расходов")}
    <div data-b style="color:#4A504C;margin-bottom:8px">Общие расходы — это то, что Озон удержал с магазина, не привязав к проданному товару: реклама, хранение, поставки, отзывы, штрафы, подписки. Каждая строка делится одним из двух способов:</div>
    <ul data-b style="margin:0 0 8px 18px;padding:0;color:#4A504C">
      <li style="margin:2px 0"><b>По доле выплаты.</b> Товар Тани принёс <b>${fm(X.ft)} ₽</b> из <b>${fm(X.ft+X.fm+X.rf)} ₽</b>, которые Озон перечислил за все товары магазина: ${fm(X.ft)} ÷ ${fm(X.ft+X.fm+X.rf)} = <b>${pk}</b>. Столько процентов такой строки — на Таню.</li>
      ${ownTxt}</ul>
    ${X.plWhy?`<div data-b style="color:#6B706C;font-size:12.5px;margin-bottom:8px">По доле выплаты оставлено: ${esc(X.plWhy)}.</div>`:""}
    ${th}${rows}
    ${tr4("<b>Итого</b>", X.gen, "", sum, "border-bottom:1.5px solid #CFCAC1")}
    ${k92<1?row(`Расход уменьшает налог ${tr}, поэтому из её денег вычитается ${fm(-sum)} × ${ozPN(Math.round(k92*100)/100)} (100% − ${tr})`, sg(sum*k92)):""}
    ${row("<b>Доля Тани в общих расходах</b>", `<b style="color:#B04A3E">${fm(x.tg)} ₽</b>`, "border-top:1.5px solid #CFCAC1")}
    <div data-b style="color:#6B706C;font-size:12px;margin-top:4px">На каждый товар Тани эта сумма делится пропорционально тому, сколько Озон за него перечислил (строка «Доля общих расходов магазина» в карточке товара выше).</div>`; }
/* «Вам чистыми» → «Прибыль» → «Расходы и доходы» (02.12.2026): доход категории «Озон», id записи oz-<выплата> — одна запись на выплату, видна на всех устройствах */
const OZ_PFCAT={id:"c-ozon", n:"Озон", i:"cart", h:215, k:"inc"};
const ozPfId=k=>"oz-"+k, ozPfRec=k=>(D.pother||[]).find(x=>x.id===ozPfId(k));
function ozPfDate(per, x){ if(x.open) return per.b; const f=ozPayFact(per, x.W, new Set()); return (f&&f.d)?String(f.d).slice(0,10):per.pay; }
function ozPfHtml(per, x){ const r=ozPfRec(per.k), v=r2(x.net), sv=r?r2(+r.sum||0)*(r.kind===PO_INC?1:-1):0, diff=r&&Math.abs(sv-v)>=0.01;
  if(r) return `<div class="ozpfr${diff?" diff":""}"><div class="ozpft"><b>✓ В прибыли — доход «Озон» ${fm(sv)} ₽</b><small>${diff?`сейчас «Вам чистыми» — ${fm(v)} ₽ (закупку или выплату поменяли)`:"«Прибыль» → «Расходы и доходы», запись от "+fd(r.date)}</small></div>
    <div class="ozpfa">${diff?`<button type="button" class="btn sm pri" data-ozpfb="upd">Обновить на ${fm(v)} ₽</button>`:""}<button type="button" class="btn sm ghost" data-ozpfb="go">Открыть в «Прибыли» ›</button><button type="button" class="btn sm ghost danger" data-ozpfb="del">Убрать</button></div></div>`;
  const no=x.open||Math.abs(v)<0.01;
  return `<div class="ozpfr"><div class="ozpft"><b>Добавить в «Прибыль»</b><small>${x.open?"неделя ещё идёт — добавить можно, когда она закончится":`запишется доходом «Озон» на ${fd(ozPfDate(per,x))} в «Расходы и доходы»${x.approx?" · закупка вписана не вся — сумма примерная":""}`}</small></div>
    <div class="ozpfa"><button type="button" class="btn sm pri" data-ozpfb="add"${no?" disabled":""}>+ Добавить в прибыль · ${fm(v)} ₽</button></div></div>`; }
function ozPfCat(){ if(!pvCatOk()) return null; const L=pvCats(); let c=L.find(z=>z.id===OZ_PFCAT.id); if(!c){ c=Object.assign({},OZ_PFCAT); const i=L.findIndex(z=>z.id==="c-mp"); L.splice(i<0?L.length:i+1, 0, c); pvCatsSave(L); } return c; }
async function ozPfAct(k, a, btn){ const per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!per) return; const x=ozPay(per), yr=per.b.slice(0,4);
  if(!pfLoaded){ if(btn){ btn.disabled=true; btn.textContent="Загружаю «Прибыль»…"; } try{ await loadProfit(true); }catch(e){} if(!pfLoaded){ toast("err","Не получилось загрузить «Прибыль»","Проверьте связь и попробуйте ещё раз"); ozPayCard(k); return; } }
  const old=ozPfRec(k);
  if(a==="go"){ if(!old) return; const d=$("#fd-dcard"); if(d&&d.open) d.close(); tabBackFrom("Озон", ()=>{ const f=PV(); f.v="fin"; f.m=String(old.date||todayISO()).slice(0,7); f.fday=""; if(f.fk&&f.fk!=="inc") f.fk=""; if(f.fcat&&f.fcat!==old.cat) f.fcat=""; saveLocal(); goTab("profit"); try{ pvDraw(); }catch(e){} setTimeout(()=>{ const r=ozPfRec(k); if(r) pvItemOpen(r); }, 60); }); return; }
  if(a==="del"){ if(!old) return; if(!armed(btn,"Точно убрать? Нажмите ещё раз")) return; D.pother=(D.pother||[]).filter(z=>z!==old); dirty("pother", old.id, true);
    logEv("Прибыль", "Озон: убран доход "+fm(+old.sum||0)+" ₽ за выплату "+ozPerName(per)+" "+yr); toast("ok","Убрано из «Прибыли»"); ozPayCard(k); ozDraw(); return; }
  const v=r2(x.net); if(Math.abs(v)<0.01){ toast("info","«Вам чистыми» — 0 ₽, добавлять нечего"); return; }
  const c=ozPfCat(), r=old||{id:ozPfId(k), by:curUser()||"", at:new Date().toISOString()};
  r.kind=v<0?PO_EXP:PO_INC; r.sum=String(Math.abs(v)); r.date=ozPfDate(per, x); r.supplierId="";
  r.note="Озон: выплата за "+ozPerName(per)+" "+yr+" — вам чистыми";
  if(c && v>0){ r.cat=c.id; r.catName=c.n; } else if(pvCatOk()){ r.cat=""; r.catName=""; }
  if(old){ r.upd=new Date().toISOString(); r.updBy=curUser()||""; } else (D.pother=D.pother||[]).push(r);
  dirty("pother", r.id);
  logEv("Прибыль", "Озон: "+(old?"обновлён":"добавлен")+" доход "+fm(v)+" ₽ за выплату "+ozPerName(per)+" "+yr);
  toast("ok", old?"Сумма в «Прибыли» обновлена":"Добавлено в «Прибыль»", fm(v)+" ₽ — «Расходы и доходы», "+fd(r.date));
  ozPayCard(k); ozDraw(); }
/* краткий отчёт для Тани — текстом в буфер (02.12.2026) */
function ozTShort(x){ const X=x.X, per=x.per, rate=X.A.rate, tr=(+rate*100).toLocaleString("ru-RU")+"%", tm=ozTm(), yr=per.b.slice(0,4), r=v=>fm(v)+" ₽";
  const L=["Озон · товар Тани за "+ozPerName(per)+" "+yr, ""];
  X.TL.slice().sort((a,b)=>b.net-a.net).forEach(p=>{ const sh=X.ft>0?x.tg*p.net/X.ft:0, tot=tm==="net"?p.cost+sh:p.cost, u=p.q?tot/p.q:0;
    L.push("• "+p.name+" — "+p.q+" шт: Тане "+r(tot)+(p.q?" ("+r(u)+" за 1 шт"+(p.tc!=null?", закупка "+r(p.tc)+(tm==="net"?" → прибыль "+(u-p.tc<0?"−":"+")+r(Math.abs(u-p.tc))+" за 1 шт":""):"")+")":"")); });
  L.push("");
  if(tm==="net"){ L.push("Озон перечислил за товар Тани: "+r(X.ft)); L.push("− налог "+tr+": "+r(Math.abs(X.ft*rate))); }
  else L.push("Товар Тани по её цене: "+r(x.tanyaG));
  if(Math.abs(x.tg)>=0.005) L.push((x.tg<0?"− ":"+ ")+((x.X.OWN||[]).length?"общие расходы ("+ozTgLab(x.X)+"): ":"доля общих расходов магазина: ")+r(Math.abs(x.tg)));
  L.push("Тане к выплате: "+r(x.tanya));
  const PR=ozTProf(x), pk=PR.filter(z=>z.pr!=null), pm=PR.filter(z=>z.pr==null&&z.p.q>0);
  if(tm==="net"&&pk.length) L.push("Прибыль Тани после закупки: "+(ozTProfSum(PR)<0?"−":"")+r(Math.abs(ozTProfSum(PR)))+(pm.length?" (без "+pm.length+" "+plural(pm.length,["товара","товаров","товаров"])+" — закупка не вписана)":""));
  if(per.cust){ L.push(x.open?"Период ещё идёт":"Период выбран вручную"); return L.join("\n"); }
  const fact=x.open?null:ozPayFact(per, x.W, new Set());
  L.push(x.paid?"Отдано "+fd(String(x.paid.at||"").slice(0,10)):x.open?"Неделя ещё идёт":"Озон перечисл"+(fact?"ил "+fd(fact.d||per.pay):"ит ≈ "+fd(per.pay)));
  return L.join("\n"); }
function ozTCopy(k, btn){ const per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!per) return; ozTCopyX(ozPay(per), btn); }
function ozTCopyX(x, btn){ if(!x.X.TL.length){ toast("info", x.per.cust?"За эти дни товар Тани не продавался":"В этой выплате нет товара Тани"); return; }
  if(x.X.plWait){ toast("warn","Уточняю у Озона хранение, рекламу и поставки по товарам", "через минуту нажмите ещё раз — тогда они будут посчитаны по её товару"); return; }
  const t=ozTShort(x), ok=()=>{ toast("ok","Краткий отчёт скопирован","Вставьте его в сообщение Тане"); if(btn){ btn.classList.add("ok"); setTimeout(()=>btn.classList.remove("ok"),1200); } },
    old=()=>{ const ta=document.createElement("textarea"); ta.value=t; ta.style.cssText="position:fixed;left:-9999px"; (btn&&btn.closest("dialog")||document.body).appendChild(ta); ta.select(); try{ document.execCommand("copy"); ok(); }catch(e){ toast("err","Не получилось скопировать",""); } ta.remove(); };
  window.__ozTShort=t;
  try{ if(navigator.clipboard&&window.isSecureContext){ navigator.clipboard.writeText(t).then(ok, old); return; } }catch(e){} old(); }
async function ozTPdf(k, btn){ const per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!per) return; return ozTPdfX(ozPay(per), btn); }
async function ozTPdfX(x, btn){ const per=x.per; if(!x.X.TL.length){ toast("info", per.cust?"За эти дни товар Тани не продавался":"В этой выплате нет товара Тани"); return; }
  if(x.X.plWait){ toast("warn","Уточняю у Озона хранение, рекламу и поставки по товарам", "через минуту нажмите ещё раз — тогда они будут посчитаны по её товару"); return; }
  const txt=btn&&btn.innerHTML; if(btn){ btn.disabled=true; btn.textContent="Готовлю PDF…"; }
  const box=document.createElement("div"); box.style.cssText="position:absolute;left:-20000px;top:0;pointer-events:none";
  try{ await pdfLibs(); box.innerHTML=ozTRep(x); $("#fd-app").appendChild(box); const root=box.firstElementChild; try{ await document.fonts.ready; }catch(e){}
    const top=root.getBoundingClientRect().top, H=root.offsetHeight, W=root.offsetWidth, brk=[...root.querySelectorAll("[data-b]")].map(e=>Math.round(e.getBoundingClientRect().bottom-top)).filter(v=>v>0).sort((a,b)=>a-b);
    const skip=el=>{ if(el===root || el.contains(root) || root.contains(el)) return false; const t=el.tagName; return !(t==="HEAD"||t==="STYLE"||t==="LINK"||t==="META"||t==="TITLE"||(el.closest&&el.closest("head"))); };
    const cv=await window.html2canvas(root,{scale:2, backgroundColor:"#ffffff", logging:false, ignoreElements:skip}), sc=cv.width/W;
    const pdf=new window.jspdf.jsPDF({orientation:"p", unit:"mm", format:"a4", compress:true}), mm=210/W, TOP=12, BOT=10;
    let y=0, n=0; while(y<H-2){ const room=(297-(n?TOP:0)-BOT)/mm; let end=Math.min(H, y+room); if(end<H){ const c=brk.filter(b=>b>y+40&&b<=end); if(c.length) end=c[c.length-1]; }
      const pc=document.createElement("canvas"); pc.width=cv.width; pc.height=Math.ceil((end-y)*sc); const g=pc.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,pc.width,pc.height); g.drawImage(cv,0,Math.round(y*sc),cv.width,pc.height,0,0,cv.width,pc.height);
      if(n) pdf.addPage("a4","p"); pdf.addImage(pc.toDataURL("image/jpeg",0.92),"JPEG",0,n?TOP:0,210,(end-y)*mm); y=end; n++; }
    if(n>1) for(let i=1;i<=n;i++){ pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(150); pdf.text(i+" / "+n, 200, 292, {align:"right"}); }
    const name="Отчёт для Тани — Озон "+ozPerName(per)+" "+per.b.slice(0,4); pdf.save(fileSafe(name)+".pdf");
    logEv("Прибыль", "Озон: скачан отчёт для Тани за "+ozPerName(per)+" ("+fm(x.tanya)+" ₽)"); toast("ok","Отчёт для Тани скачан", fileSafe(name)+".pdf");
  }catch(e){ toast("err","Не получилось сделать PDF", e.message||String(e)); }
  finally{ box.remove(); if(btn){ btn.disabled=false; btn.innerHTML=txt; } } }
window.__ozTRep=k=>{ const per=ozPers(30).find(p=>p.k===k); return per?ozTRep(ozPay(per)):""; };   /* для тестов */
/* ---- отчёт для Тани за любой период + прибыль после закупки (просьба Даниила 14.12.2026: «выбрать период вручную и скачать отчёт для Тани», как в таблице из чата) ----
   Тане за товар = Озон перечислил − налог − её доля общих расходов (как в выплате); прибыль = Тане − закупка (себестоимость Тани из «Чьих товаров», prefs.ozTp) */
function ozTProf(x){ const X=x.X, tm=ozTm();
  return X.TL.slice().sort((a,b)=>b.net-a.net).map(p=>{ const sh=X.ft>0?x.tg*p.net/X.ft:0, tot=tm==="net"?p.cost+sh:p.cost, c=p.tc, pr=tm==="net"&&c!=null&&p.q>0?tot-c*p.q:null;
    return {p, sh, tot, u:p.q>0?tot/p.q:null, c, pr, pu:pr!=null?pr/p.q:null}; }); }
const ozTProfSum=R=>R.reduce((s,z)=>s+(z.pr||0),0);
function ozTRepProf(x){ if(ozTm()!=="net") return ""; const R=ozTProf(x).filter(z=>z.p.q>0); if(!R.length||!R.some(z=>z.c!=null)) return "";
  const c=v=>`<b style="color:${v<0?"#B04A3E":"#2F6B4F"}">${v<0?"−":"+"}${fm(Math.abs(v))}</b>`, th="padding:6px 6px;text-align:right;font-weight:600;color:#6B706C;font-size:11.5px;border-bottom:1.5px solid #CFCAC1", td="padding:6px 6px;text-align:right;border-top:1px solid #E7E4DE;white-space:nowrap";
  const S=ozTProfSum(R), miss=R.filter(z=>z.c==null).length, q=R.reduce((s,z)=>s+z.p.q,0), buy=R.reduce((s,z)=>s+(z.c!=null?z.c*z.p.q:0),0), tot=R.reduce((s,z)=>s+z.tot,0);
  return `<div data-b style="font-weight:700;font-size:16px;line-height:1.3;margin:22px 0 8px;color:#5A2E52">Прибыль Тани по товарам</div>
  <div data-b style="color:#4A504C;margin-bottom:6px">«Тане за 1 шт» — после комиссий и доставки Озона, налога и её доли общих расходов. Прибыль = Тане − закупка.</div>
  <table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr data-b><th style="${th};text-align:left">Товар</th><th style="${th}">Шт</th><th style="${th}">Тане за 1 шт</th><th style="${th}">Закупка за 1 шт</th><th style="${th}">Прибыль с 1 шт</th><th style="${th}">Прибыль всего</th></tr></thead><tbody>
  ${R.map(z=>`<tr data-b><td style="${td};text-align:left;white-space:normal">${z.pr!=null&&z.pr<0?"🔴 ":""}${esc(z.p.name)}</td><td style="${td}">${z.p.q}</td><td style="${td}">${fm(z.u)}</td><td style="${td}">${z.c!=null?fm(z.c):"не вписана"}</td><td style="${td}">${z.pu!=null?c(z.pu):"—"}</td><td style="${td}">${z.pr!=null?c(z.pr):"—"}</td></tr>`).join("")}
  <tr data-b><td style="${td};text-align:left;border-top:2px solid #1F2A27"><b>Итого</b></td><td style="${td};border-top:2px solid #1F2A27"><b>${q}</b></td><td style="${td};border-top:2px solid #1F2A27"><b>${fm(tot)}</b></td><td style="${td};border-top:2px solid #1F2A27"><b>${fm(buy)}</b></td><td style="${td};border-top:2px solid #1F2A27"></td><td style="${td};border-top:2px solid #1F2A27">${c(S)}</td></tr></tbody></table>
  ${miss?`<div data-b style="color:#B04A3E;font-size:12px;margin-top:6px">У ${miss} ${plural(miss,["товара","товаров","товаров"])} не вписана закупка — их прибыль не посчитана.</div>`:""}`; }
const OZTP={mode:"m0", a:"", b:""};
function ozTPRange(){ const t=todayISO(), m0=t.slice(0,8)+"01";
  if(OZTP.mode==="m1"){ const e=ozAdd(m0,-1); return [e.slice(0,8)+"01", e]; }
  if(OZTP.mode==="d30") return [ozAdd(t,-29), t];
  if(OZTP.mode==="c"){ let a=OZTP.a||m0, b=OZTP.b||t; if(b<a){ const z=a; a=b; b=z; } return [a,b]; }
  return [m0, t]; }
const ozTPer=(a,b)=>({a, b, k:"c:"+a+"_"+b, m:ozMon(a), pay:ozAdd(ozMon(b),30), cust:1});
function ozTPOpen(){ if(!OZ.d){ toast("info","Данные Озона ещё загружаются"); return; }
  const [a,b]=ozTPRange(), per=ozTPer(a,b), x=ozPay(per), X=x.X, tm=ozTm(), R=ozTProf(x).filter(z=>z.p.q>0||Math.abs(z.tot)>=0.5), net=tm==="net";
  const q=R.reduce((s,z)=>s+(z.p.q>0?z.p.q:0),0), S=ozTProfSum(R), miss=R.filter(z=>z.c==null&&z.p.q>0).length, sg=v=>(v<0?"−":"+")+fm(Math.abs(v));
  const tile=(cls, cap, v, sub)=>`<div class="oztile static ${cls}"><small>${cap}</small><b>${v}</b><span>${sub}</span></div>`;
  const rows=R.map(z=>`<div class="oztpr${z.pr!=null&&z.pr<0?" neg":""}"><span class="oztpn"><b>${esc(z.p.name)}</b><small>${z.p.q} шт · Тане ${z.u!=null?fm(z.u)+" ₽ за 1 шт":fm(z.tot)+" ₽"}${z.pu!=null?` · прибыль <em>${sg(z.pu)} ₽</em> с 1 шт`:""}</small></span>
    <label class="ozorc"><span>закупка</span><input type="text" inputmode="decimal" data-money data-ozc="${esc(z.p.art)}~t" value="${z.c==null?"":esc(String(z.c))}" placeholder="за 1 шт" class="${z.c==null&&z.p.q>0?"miss":""}" aria-label="Закупка Тани за 1 шт: ${esc(z.p.name)}"></label>
    <b class="oztpv${z.pr!=null&&z.pr<0?" neg":""}">${z.pr!=null?sg(z.pr):"—"}</b></div>`).join("");
  const warn=(x.none?`<div class="ozwarn">За эти дни нет данных Озона — нажмите «Обновить» на вкладке «Озон».</div>`:x.miss>0?`<div class="ozwarn">Нет данных Озона за ${x.miss} ${plural(x.miss,["день","дня","дней"])} этого периода — нажмите «Обновить» на вкладке «Озон».</div>`:"")
    +(x.open&&!x.none?`<div class="ozsn">Период ещё идёт — суммы будут расти.</div>`:"");
  const body=`<div class="ozd oztpd">
    <div class="pfchips oztpc">${ozChips([["m0","Этот месяц"],["m1","Прошлый месяц"],["d30","30 дней"],["c","Свой период"]], OZTP.mode, "oztpm")}</div>
    <div class="oztpdt"><label><span>С</span><input type="date" id="oz-tpa" value="${a}" max="${todayISO()}"></label><label><span>По</span><input type="date" id="oz-tpb" value="${b}" max="${todayISO()}"></label></div>
    ${warn}
    <div class="oztiles ozmt">${tile("t", "Тане к выплате", fm(x.tanya)+" ₽", "после комиссий, налога и её доли общих расходов")}${tile("", "Продано её товара", q+" шт", R.length+" "+plural(R.length,["товар","товара","товаров"]))}${net?tile(S<0?"warn":"ok", "Прибыль Тани", (miss?"≈ ":"")+sg(S)+" ₽", miss?"у "+miss+" "+plural(miss,["товара","товаров","товаров"])+" нет закупки":"после закупки"):""}</div>
    ${R.length?`<div class="oztpl"><div class="oztph"><span>Товар</span><span>Закупка за 1 шт</span><span>Прибыль всего</span></div>${rows}</div>`:`<p class="ozprn">За эти дни товар Тани не продавался.</p>`}
    ${net?"":`<p class="ozsn">Сейчас Тане считается по её цене за 1 шт — прибыль не считается. Поменять: «Чьи товары» → «Как считать Тане».</p>`}
    <div class="ozpaid"><button type="button" class="btn sm pri" data-oztpp${R.length?"":" disabled"}>Скачать PDF для Тани</button><button type="button" class="btn sm ghost" data-oztpk${R.length?"":" disabled"}>Скопировать кратко</button></div>
    <p class="ozsn">Закупку можно поправить прямо здесь — она же сохранится в «Чьих товарах». Общие расходы магазина (реклама, отзывы, штрафы, доставка поставок) делятся по доле выплаты, как в выплатах.</p></div>`;
  CARD_RE=()=>ozTPOpen();
  openCard(ozHead("Озон · отчёт для Тани", "Тане "+fm(x.tanya)+" ₽ за "+ozPerName(per)+" "+b.slice(0,4), "FBO и realFBS · её товары")+body, true, ()=>{});
  const d=$("#fd-dcard"); if(!d) return; ozDlg();
  d.addEventListener("click", e=>{ const t=e.target; if(!d.querySelector(".oztpd")) return;
    const m=t.closest("[data-oztpm]"); if(m){ OZTP.mode=m.dataset.oztpm; if(OZTP.mode==="c"&&!OZTP.a){ OZTP.a=a; OZTP.b=b; } ozTPOpen(); return; }
    const pp=t.closest("[data-oztpp]"); if(pp){ ozTPdfX(x, pp); return; }
    const pk=t.closest("[data-oztpk]"); if(pk){ ozTCopyX(x, pk); return; } });
  d.addEventListener("change", e=>{ const t=e.target; if(!d.querySelector(".oztpd")) return;
    if(t.id==="oz-tpa"||t.id==="oz-tpb"){ if(!t.value) return; let na=d.querySelector("#oz-tpa").value||a, nb=d.querySelector("#oz-tpb").value||b;
      if(nb<na){ if(t.id==="oz-tpa") nb=na; else na=nb; } OZTP.mode="c"; OZTP.a=na; OZTP.b=nb; ozTPOpen(); return; }
    if(t.matches("input[data-ozc]")) setTimeout(()=>{ if(d.isConnected&&d.open) ozTPOpen(); }, 40); }); }
window.__ozTPOpen=ozTPOpen; window.__ozTPRep=(a,b)=>ozTRep(ozPay(ozTPer(a,b)));   /* для тестов */

/* строка товара Тани в выплате: сколько вышло за 1 шт после всех расходов — и сравнение с её себестоимостью */
function ozTRow(p, X, tg){ const sh=X.ft>0?tg*p.net/X.ft:0, tot=p.cost+sh, u=p.q?tot/p.q:0, d=p.tc!=null&&p.q?u-p.tc:null;
  return `<div class="ozd-r ozd-c ozt1"><span data-ozp="${esc(p.key)}" role="button" tabindex="0"><b>${esc(p.name)}</b><small>${p.q} шт · за 1 шт вышло <b>${fm(u)}</b>${p.tc!=null?` · себестоимость ${fm(p.tc)} → <b class="${d<0?"neg":"pos"}">${d<0?"":"+"}${fm(d)}</b>`:""}</small>
    <small class="muted">Озон перечислил ${fm(p.net)}${ozTtax()?" − налог "+fm(p.net*X.A.rate):""}${Math.abs(sh)>=0.01?" − доля общих "+fm(-sh):""}</small></span><b>${fm(tot)}</b></div>`; }
/* ---- товар Тани: какие товары на FBO её и как с ней считаться ---- */
const ozOwnN=()=>Object.values(getPrefs().ozOwn||{}).filter(v=>v==="t").length;
function ozOwnOpenOld(){ const M={}, D0=OZ.d||{days:{}}, nm=x=>(D0.names||{})[x]||(x.startsWith("sku:")?"SKU "+x.slice(4):x), am=x=>x&&x.startsWith("sku:")&&(D0.sku||{})[x.slice(4)]?D0.sku[x.slice(4)]:x;
  Object.values(D0.days).forEach(DD=>Object.values(DD).forEach(x=>(x.r||[]).forEach(r=>{ if(r[3]==="FBO" && r[2] && r[1]==="Выручка"){ const a=am(r[2]); M[a]=(M[a]||0)+(+r[4]||0); } })));
  Object.keys(getPrefs().ozOwn||{}).forEach(a=>{ if(!(a in M)) M[a]=0; });
  const L=Object.keys(M).sort((a,b)=>(ozOwnT(b)-ozOwnT(a))||nm(a).localeCompare(nm(b),"ru")), tm=ozTm();
  const body=`<p class="muted ozkh">Отметьте товары, которые Таня поставила на склад FBO. Продажи этих товаров со склада FBO — её, со склада realFBS — ваши. По каждой выплате сайт посчитает, сколько отдать Тане.</p>
    <div class="ozd-h">Сколько отдавать Тане</div>
    <div class="pfchips">${ozChips([["net","Сколько вышло за её товар"],["price","По её цене за 1 шт"]], tm, "oztm")}</div>
    <p class="muted ozgn">${tm==="price"?"Тане — продано штук × её цена за 1 шт (как в её таблице поставок). Разница между тем, что перечислил Озон, и её ценой — ваша.":"Тане — сколько на самом деле вышло за её товар: Озон перечислил за него (после комиссии и логистики) минус её доля общих расходов магазина"+(ozTtax()?" и налог":"")+". Продалось дороже её себестоимости — она получает больше, в убыток — меньше. Себестоимость ниже нужна только для сравнения."}</p>
    ${tm==="net"?`<p class="muted ozgn">Налог ${(+ozTax()).toLocaleString("ru-RU")}% с её товара вычитается из её доли всегда — свой налог каждый платит сам.</p>`:""}
    <div class="ozd-h">Общие расходы магазина</div>
    <div class="pfchips">${ozChips([["split","Делить с Таней по доле выплаты"],["me","Все на мне"]], ozTgen()?"split":"me", "oztg")}</div>
    <p class="muted ozgn">${ozTgen()?"Хранение, реклама, приёмка и другие расходы без товара делятся пропорционально: какую часть выплаты принёс товар Тани, такую часть общих расходов она и несёт. Например, её товар — 25% выплаты, общие расходы 4 000 ₽ → с Тани 1 000 ₽.":"Хранение, реклама, приёмка и другие расходы без товара считаются вашими."}</p>
    <div class="ozd-h">Товары, которые продавались со склада FBO</div>
    ${L.map(a=>{ const t=ozOwnT(a); return `<div class="ozd-r static ozown-r${t?" on":""}"><span><b>${esc(nm(a))}</b><small>${esc(a.startsWith("sku:")?"":a)} · продано на FBO ${M[a]} шт за загруженные дни</small></span>
      <div class="pfchips" data-ozowna="${esc(a)}">${ozChips([["m","Мой"],["t","Тани"]], t?"t":"m", "ozown")}</div>${t?`<input type="text" inputmode="decimal" data-money data-ozc="${esc(a)}~t" value="${ozCost(a+"~t")==null?"":esc(String(ozCost(a+"~t")))}" placeholder="${tm==="price"?"её цена":"себест."}" aria-label="${tm==="price"?"Цена Тани за 1 шт":"Себестоимость Тани за 1 шт"}" class="${tm==="price"&&ozCost(a+"~t")==null?"miss":""}">`:""}</div>`; }).join("")||`<div class="pvempty sm"><b>Продаж со склада FBO пока нет в загруженных данных</b></div>`}`;
  CARD_RE=()=>ozOwnOpen(); openCard(ozHead("Озон", "Товар Тани", "Её товар на складе FBO и расчёт с ней по каждой выплате")+`<div class="ozd">${body}</div>`, true, ()=>{}); ozDlg(); }
function ozOwnSet(art, t){ const p=getPrefs(); p.ozOwn=Object.assign({}, p.ozOwn||{}); if(t) p.ozOwn[art]="t"; else delete p.ozOwn[art]; setPrefs(p,true);
  const R=/^R:/.test(art), a=art.replace(/^R:/,""); logEv("Прибыль", "Озон: «"+((OZ.d.names||{})[a]||a)+"» на "+(R?"realFBS":"FBO")+" — "+(t?"товар Тани":"мой товар")); ozDraw(); }
function ozDlgClick(e, d){ const t=e.target;
  const ow=t.closest("[data-ozown]"); if(ow){ const box=ow.closest("[data-ozowna]"), a=box&&box.dataset.ozowna; if(!a) return true;
    if((ow.dataset.ozown==="t")===ozOwnT(a)) return true; ozOwnSet(a, ow.dataset.ozown==="t"); if(d._re) d._re(); return true; }
  const tg=t.closest("[data-oztg]"); if(tg){ const p=getPrefs(); if(tg.dataset.oztg==="me") p.ozTgen="me"; else delete p.ozTgen; setPrefs(p,true); ozDraw(); if(d._re) d._re(); return true; }
  const tm=t.closest("[data-oztm]"); if(tm){ const p=getPrefs(); p.ozTm2=tm.dataset.oztm; setPrefs(p,true); ozDraw(); if(d._re) d._re(); return true; }
  const rm=t.closest("[data-ozrfm]"); if(rm){ const k=d._ozpk; if(!k) return true; ozPrefSet("ozRfm", k, rm.dataset.ozrfm); ozDraw(); ozPayCard(k); return true; }
  const go=t.closest("[data-ozjump]"); if(go){ const sc=d.querySelector("#ozs-"+go.dataset.ozjump); if(sc){ if(sc.tagName==="DETAILS") sc.open=true; sc.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth", block:"start"}); sc.classList.remove("ozflash"); void sc.offsetWidth; sc.classList.add("ozflash"); } return true; }
  if(t.closest("[data-ozgenr]")){ const l=d.querySelector(".ozgenl"); if(l) l.hidden=!l.hidden; return true; }
  const pd=t.closest("[data-ozpaid]"); if(pd){ const k=d._ozpk; if(!k) return true; const per=ozPers(ozPayN()+12).find(p=>p.k===k), x=per&&ozPay(per);
    if(pd.dataset.ozpaid==="off"){ if(!armed(pd,"Точно снять? Нажмите ещё раз")) return true; ozPrefSet("ozTpd", k, null); }
    else { ozPrefSet("ozTpd", k, {s:r2(x.tanya), at:new Date().toISOString(), by:curUser()}); logEv("Прибыль", "Озон: отдал Тане "+fm(x.tanya)+" ₽ за выплату "+ozPerName(per)); toast("ok","Отмечено: отдали Тане "+fm(x.tanya)+" ₽"); }
    ozDraw(); ozPayCard(k); return true; }
  const tp=t.closest("[data-oztpdf]"); if(tp){ if(d._ozpk) ozTPdf(d._ozpk, tp); return true; }
  const pfb=t.closest("[data-ozpfb]"); if(pfb){ if(d._ozpk) ozPfAct(d._ozpk, pfb.dataset.ozpfb, pfb); return true; }
  if(t.closest("[data-oztcopy]")){ if(d._ozpk) ozTCopy(d._ozpk, t.closest("[data-oztcopy]")); return true; }
  const o=t.closest('[data-oz="own"]'); if(o){ ozOwnOpen(); return true; }
  return false; }
document.addEventListener("change", e=>{ const t=e.target, d=$("#fd-dcard"); if(!d||!d.contains(t)) return;
  if(t.id==="oz-rfz"||t.id==="oz-pf"){ const k=d._ozpk; if(!k) return; const v=String(t.value).trim(), n=typeof money==="function"?money(v):+v;
    if(v!==""&&!isFinite(n)){ toast("err","Впишите сумму числом"); return; } ozPrefSet(t.id==="oz-rfz"?"ozRfz":"ozPf", k, v===""?null:r2(n)); ozDraw(); ozPayCard(k); }
  if(t.matches("input[data-ozz]")){ const k=d._ozpk; if(!k) return; const id=t.dataset.ozz, art=id.slice(2), v=String(t.value).trim(), n=typeof money==="function"?money(v):+v;
    if(v!==""&&!(isFinite(n)&&n>=0)){ toast("err","Впишите цену числом"); return; }
    const p=getPrefs(), Z=Object.assign({}, (p.ozPz||{})[k]||{}), was=Z[id]!=null&&Z[id]!==""?+Z[id]:ozCost(art), nw=v===""?null:r2(n);
    if(nw===was && !(nw==null&&Z[id]!=null)) return;
    if(nw==null) delete Z[id]; else Z[id]=nw; p.ozPz=Object.assign({}, p.ozPz||{}); if(Object.keys(Z).length) p.ozPz[k]=Z; else delete p.ozPz[k]; setPrefs(p,true);
    if(nw!=null && ozCost(art)==null) ozCostSet(art, nw);   /* у товара ещё нет себестоимости — пусть будет и на вкладке */
    setTimeout(()=>{ const a=document.activeElement, nx=a&&a.dataset&&a.dataset.ozz; ozDraw(); ozPayCard(k); if(nx){ const e=$("#fd-dcard").querySelector(`input[data-ozz="${CSS.escape(nx)}"]`); if(e){ e.focus(); try{ e.select(); }catch(x){} } } }, 0); return; }
  if(t.id==="oz-ttax"){ const p=getPrefs(); p.ozTtax=t.checked?1:0; setPrefs(p,true); ozDraw(); if(d._re) d._re(); } });
/* ---- события вкладки ---- */
(function(){ const box=document.getElementById("oz"); if(!box) return;
  box.addEventListener("click", e=>{ const t=e.target;
    if(ozMainClick(t)) return;
    const s=t.closest("[data-ozst]"); if(s){ OZU.st=s.dataset.ozst; ozUiSave(); ozDraw(); ozSync(false); return; }
    const pe=t.closest("[data-ozper]"); if(pe){ OZU.per=pe.dataset.ozper; if(OZU.per==="c"&&!OZU.a){ const r=ozRange(); OZU.a=r[0]; OZU.b=r[1]; } ozUiSave(); ozDraw(); ozSync(false); return; }
    const fps=t.closest("[data-ozps]"); if(fps){ OZU.ps=fps.dataset.ozps; ozUiSave(); ozDraw(); return; }
    const fpw=t.closest("[data-ozpw]"); if(fpw){ OZU.pw=fpw.dataset.ozpw; ozUiSave(); ozDraw(); return; }
    if(t.closest("[data-ozpclr]")){ OZU.ps="all"; OZU.pw="all"; ozUiSave(); ozDraw(); return; }
    const sc=t.closest("[data-ozsch]"); if(sc){ OZU.sch=OZU.sch===sc.dataset.ozsch&&sc.matches(".ozspc")?"all":sc.dataset.ozsch; ozUiSave(); ozDraw(); return; }
    const vv=t.closest("[data-ozv]"); if(vv){ OZU.v=vv.dataset.ozv; ozUiSave(); if(ozmIs(OZU.v)){ ozmOpen(); ozDraw(true); return; } ozDraw(); ozSync(false); if(OZU.v==="pay" && me().admin && typeof bnSync==="function" && !BNK().ops.length) bnSync(true).then(()=>{ if(curTab==="ozon") ozDraw(); }).catch(()=>{}); return; }
    const ag=t.closest("[data-ozag]"); if(ag){ ozAgClick(ag); return; }
    const zk=t.closest("[data-ozzk]"); if(zk){ ozPayCard(zk.dataset.ozzk); setTimeout(()=>{ const b=$("#fd-dcard #ozs-zak"); if(!b) return; b.scrollIntoView({behavior:"smooth", block:"start"}); b.classList.remove("ozflash"); void b.offsetWidth; b.classList.add("ozflash");
      const i=[...b.querySelectorAll("input[data-ozz], #oz-rfz")].find(e=>!e.value); if(i) i.focus({preventScroll:true}); }, 380); return; }
    const py=t.closest("[data-ozpay]"); if(py){ ozPayCard(py.dataset.ozpay); return; }
    const k=t.closest("[data-ozk]"); if(k){ ozDetail(k.dataset.ozk); return; }
    const ty=t.closest("[data-ozt]"); if(ty){ ozType(ty.dataset.ozt); return; }
    const p=t.closest("[data-ozp]"); if(p && !t.closest("input")){ ozProd(p.dataset.ozp); return; }
    const a=t.closest("[data-oz]"); if(a){ const v=a.dataset.oz; if(v==="sync") ozSync(true); if(v==="keys") ozKeysOpen(); if(v==="own") ozOwnOpen(); if(v==="paymore"){ OZU.pn=ozPayN()+8; ozUiSave(); ozDraw(); ozSync(false); } } });
  box.addEventListener("keydown", e=>{ if(e.key==="Enter" && e.target.matches("[role=button],[data-ozp]") && !e.target.matches("input")){ e.preventDefault(); e.target.click(); } });
  let qT=0; box.addEventListener("input", e=>{ if(e.target.id==="oz-q"){ OZU.q=e.target.value; clearTimeout(qT); qT=setTimeout(()=>{ ozUiSave(); ozDraw(); }, 200); } });
  box.addEventListener("change", e=>{ const t=e.target;
    if(t.id==="oz-file"){ const f=t.files&&t.files[0]; t.value=""; if(f) ozUpAsk(f); return; }
    if(t.id==="oz-sort"){ OZU.sort=t.value; ozUiSave(); ozDraw(); return; }
    if(t.id==="oz-al"){ OZU.al=t.checked; ozUiSave(); ozDraw(); return; }
    if(t.id==="oz-a"||t.id==="oz-b"){ OZU[t.id==="oz-a"?"a":"b"]=t.value; ozUiSave(); ozDraw(); ozSync(false); } }); })();
/* себестоимость — и во вкладке, и в окнах: сохраняется при уходе из поля, Enter — к следующему товару */
document.addEventListener("change", e=>{ const t=e.target; if(!t.matches||!t.matches("input[data-ozc]")) return; const art=t.dataset.ozc, old=ozCost(art);
  ozCostSet(art, t.value); const nw=ozCost(art); if(old===nw) return;
  setTimeout(()=>{ ozDraw(); const d=$("#fd-dcard"); if(d && d.contains(t)){ d.querySelectorAll(`input[data-ozc]`).forEach(x=>{ if(x.dataset.ozc===art) x.classList.toggle("miss", nw==null); }); } }, 0); });
document.addEventListener("keydown", e=>{ const t=e.target; if(e.key!=="Enter"||!t.matches||!t.matches("input[data-ozc],input[data-ozz]")) return; e.preventDefault();
  const L=[...(t.closest("dialog")||document.getElementById("oz")).querySelectorAll(t.matches("[data-ozz]")?"input[data-ozz]":"input[data-ozc]")], i=L.indexOf(t); (L[i+1]||t).focus(); if(!L[i+1]) t.blur(); });
/* ---- Озон-помощник (Code.gs ≥ 55, просьба Даниила 25.11.2026): раз в 6 часов сам проверяет акции ----
   Сайт считает экономику товара (себестоимость, % и деньги Озона за 1 шт, налог) и отправляет скрипту (agGuard),
   скрипт по расписанию сравнивает цены акций и советует / сам выходит из убыточных акций и входит в выгодные. */
const ozAgOk=()=>(D.srvVer||0)>=55;
const OZAG={s:null, at:0, busy:"", err:"", gAt:0, gSig:"", t:0};
async function ozAgApi(op, extra){ const j=await api(Object.assign({action:"ozon", op}, extra||{})); if(!j||j.ok===false) throw new Error(j&&j.error||"нет ответа"); if(j.cfg){ OZAG.s=j; OZAG.at=Date.now(); OZAG.err=""; } return j; }
async function ozAgLoad(force){ if(!ozAgOk()||!online()||!(OZ.keys||[]).length) return; if(!force&&Date.now()-OZAG.at<120e3) return; OZAG.at=Date.now();
  try{ await ozAgApi("agStatus"); }catch(e){ OZAG.err=e.message; } ozAgPaint(); }
function ozAgGuard(){ const t=todayISO(), C=ozCalc({a:ozAdd(t,-29), b:t, sch:"all"}), M={};
  C.L.forEach(p=>{ const g=p.g; if(!g||g.p0==null||g.noCom||p.tanya) return; const a=ozBase(p.key); if(!a||/^sku:/.test(a)) return;
    const x={n:p.name, c:p.c, r:Math.round(g.r*1e4)/1e4, fix:Math.round(g.fix*100)/100, p0:g.p0, pt:g.pt, t:ozOwnT(a)?1:0};
    if(!M[a]||x.p0>M[a].p0) M[a]=x; });
  /* маржа 15–20% (10.12.2026, просьба Даниила): по каждому артикулу (и товару Тани — по её себестоимости) за 30 дней —
     выручка с 1 шт (как засчитал Озон), всё, что Озон забрал за товар, + доля общих расходов магазина; mh — маржа сейчас,
     R15/R20 — выручка с 1 шт, при которой маржа 15% / 20%. Скрипт сам поднимает цену на Озоне пропорционально (ozPmRun_). */
  const rate=C.rate, shr={};
  C.L.forEach(p=>{ const a=ozBase(p.key), c=p.tanya?p.tc:p.c; if(!a||/^sku:/.test(a)||c==null||!(c>0)||!(p.q>=3)||!(p.sales>0)) return;
    let pct=0; Object.entries(p.types||{}).forEach(([t,v])=>{ if(OZ_PCT.test(t)) pct+=v; });
    const r=Math.max(0, -pct/p.sales), rv=p.sales/p.q, fix=-(p.net-p.sales-pct)/p.q+(p.share?-p.share/p.q:0);
    const prof=(rv*(1-r)-fix)*(1-rate)-c, mh=prof/rv, den=m=>(1-r)*(1-rate)-m, Rm=m=>den(m)>0.05?Math.ceil((c+fix*(1-rate))/den(m)):null;
    const y={mh:Math.round(mh*1e4)/1e4, rv:Math.round(rv*100)/100, R15:Rm(0.15), R20:Rm(0.2), q:p.q, cm:c, t:p.tanya||ozOwnT(a)?1:0};
    if(shr[a]&&shr[a].mh<=y.mh) return; shr[a]=y;
    const x=M[a]||(M[a]={n:p.name, c, r:Math.round(r*1e4)/1e4, fix:0, p0:null, pt:null, t:y.t}); Object.assign(x, {mh:y.mh, rv:y.rv, R15:y.R15, R20:y.R20, q:y.q, cm:y.cm}); });
  /* 13.12.2026: если загружены цены Озона («Цены и остатки») — экономика с комиссией Озона и реальной ценой продажи, и для товаров Тани тоже (ozwGuard) */
  try{ if(typeof ozwGuard==="function") Object.assign(M, ozwGuard()); }catch(e){}
  /* 14.12.2026: товары realFBS — маржа 25–30% по закупке из «ДАНЯ» (ozwRfGuard) */
  let rf=null; try{ if(typeof ozwRfGuard==="function"){ const R=ozwRfGuard(); Object.assign(M, R.M); rf=R.meta||{why:R.why}; } }catch(e){ rf={why:String(e&&e.message||e)}; }
  return {M, rate, rf}; }
async function ozAgGuardPush(){ if(!ozAgOk()||!OZ.d||!online()||!(OZ.keys||[]).length) return; if(!OZRF.busy&&(!OZRF.rows||Date.now()-OZRF.at>3600e3)){ try{ await ozRfLoad(true); }catch(e){} } const G=ozAgGuard(); if(!Object.keys(G.M).length) return;
  const sig=JSON.stringify([G.M, G.rate, ozTarget(), G.rf&&G.rf.why]); if(sig===OZAG.gSig && Date.now()-OZAG.gAt<6*3600e3) return; if(Date.now()-OZAG.gAt<60e3) return;
  OZAG.gAt=Date.now(); try{ await api({action:"ozon", op:"agGuard", items:JSON.stringify(G.M), rate:G.rate, target:ozTarget(), rf:JSON.stringify(G.rf||null)}); OZAG.gSig=sig; }catch(e){} }
function ozAgTick(){ clearTimeout(OZAG.t); OZAG.t=setTimeout(()=>{ ozAgGuardPush().then(()=>ozAgLoad(false)); }, 2500); }
const ozAgWhen=iso=>{ if(!iso) return ""; const d=new Date(iso), t=todayISO(), di=d.toLocaleDateString("sv-SE"), hm=d.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
  return (di===t?"сегодня":di===ozAdd(t,-1)?"вчера":di===ozAdd(t,1)?"завтра":d.toLocaleDateString("ru-RU",{day:"numeric",month:"short"}))+" в "+hm; };
const ozAgMode=c=>!c||!c.on?["off","Выключен"]:c.mode==="auto"?["auto","Сам включает и выключает акции"]:["adv","Только советует"];
function ozAgProp(x){ const off=x.k==="off";
  return `<div class="ozagp ${off?"off":"on"}"><i class="ozagk" aria-hidden="true">${off?"−":"+"}</i><span class="ozagt"><b>${esc(x.name)}</b><small>${off?"Убрать из акции":"Добавить в акцию"} «${esc(x.title)}» · ${esc(x.why)}${x.man?`<em> · ${esc(x.man)}</em>`:""}</small></span>
    <span class="ozagb">${x.man?"":`<button type="button" class="btn sm pri" data-ozag="do" data-id="${esc(x.id)}">${off?"Убрать":"Добавить"}</button>`}<button type="button" class="btn sm ghost" data-ozag="skip" data-id="${esc(x.id)}" title="Не предлагать 2 недели">Не надо</button></span></div>`; }
function ozAgLogRow(m){ const can=m.ok&&!m.undone&&!m.undo&&Date.now()-Date.parse(m.at)<7*864e5, what=m.k==="price"?"Цена "+ozPN(m.ap)+" ₽"+(m.prev?" (была "+ozPN(m.prev)+")":""):m.k==="on"?"Добавлен в акцию «"+m.title+"»":"Убран из акции «"+m.title+"»";
  return `<div class="ozagl${m.ok?"":" bad"}${m.undone?" und":""}"><span><b>${esc(m.name||m.art)}</b><small>${m.undo?"Отмена · ":""}${esc(what)} · ${esc(ozAgWhen(m.at))} · ${esc(m.by==="помощник"?"помощник сам":m.by||"")}${m.ok?"":" · не получилось: "+esc(m.err)}${m.undone?" · отменено":""}</small></span>${can?`<button type="button" class="btn sm ghost" data-ozag="undo" data-id="${esc(m.lid)}">Отменить</button>`:""}</div>`; }
function ozAgHtml(){ if(!(OZ.keys||[]).length) return "";
  if(!ozAgOk()) return `<section class="card ozag"><div class="ozph"><h3>Помощник по Озону</h3></div><p class="muted">Помощник раз в 6 часов проверяет акции и сам выходит из убыточных. Для него нужно обновить скрипт таблицы (Code.gs версии 55).</p></section>`;
  const S=OZAG.s; if(!S) return `<section class="card ozag"><div class="ozph"><h3>Помощник по Озону</h3></div><p class="muted">${OZAG.err?"Не получилось узнать, что с помощником: "+esc(OZAG.err):`<span class="spin"></span> Загружаю…`}</p></section>`;
  const c=S.cfg||{}, md=ozAgMode(c), r=S.run, P=S.props||[], L=(S.log||[]).slice(0,3), nx=c.on&&S.trig&&r?new Date(Date.parse(r.at)+6*3600e3).toISOString():"";
  return `<section class="card ozag ${md[0]}"><div class="ozph"><h3>Помощник по Озону <em class="ozagm ${md[0]}">${md[1]}</em></h3>
      <span class="ozaga"><button type="button" class="btn sm" data-ozag="run"${OZAG.busy?" disabled":""}>${OZAG.busy?`<span class="spin"></span> ${esc(OZAG.busy)}`:"Проверить сейчас"}</button><button type="button" class="btn sm ghost" data-ozag="set">Настройки</button></span></div>
    <p class="ozags">${r?`Проверял ${esc(ozAgWhen(r.at))}: акций ${r.acts}, предложений ${r.n}${r.done?", сделал сам "+r.done:""}`:"Ещё ни разу не проверял"}${nx?` · следующая проверка ≈ ${esc(ozAgWhen(nx))}`:c.on&&S.trig===false?` · <b class="neg">расписание не стоит</b>`:""}${S.guard?` · себестоимость ${S.guard.n} ${plural(S.guard.n,["товара","товаров","товаров"])}`:""}</p>
    ${r&&r.err?`<p class="ozagw bad">Не получилось проверить: ${esc(r.err)}</p>`:""}${r&&r.note?`<p class="ozagw">${esc(r.note)}</p>`:""}
    ${!c.on?`<p class="muted ozagi">Помощник выключен. В «Настройки» включите «Только советует» — первую неделю он будет только предлагать, а вы решаете.</p>`:""}
    ${P.length?`<div class="ozagh">Предлагаю <small>${P.length}</small></div>${P.slice(0,5).map(ozAgProp).join("")}${P.length>5?`<button type="button" class="btn sm ghost" data-ozag="all">Все предложения (${P.length}) ›</button>`:""}`:r&&!r.err?`<p class="ozok">По акциям всё в порядке — менять нечего.</p>`:""}
    ${L.length?`<div class="ozagh">Сделано <button type="button" class="btn sm ghost" data-ozag="log">Вся история ›</button></div>${L.map(ozAgLogRow).join("")}`:""}</section>`; }
function ozAgPaint(){ const el=$("#oz-ag"); if(el) el.innerHTML=ozAgHtml(); const d=$("#fd-dcard"); if(d&&d.open&&d._ozagRe&&d.querySelector(".ozagset,.ozagw2")) d._ozagRe(); }
function ozAgSet(){ const S=OZAG.s||{}, c=S.cfg||{}, md=ozAgMode(c)[0];
  const body=`<div class="ozd ozagset"><p>Каждые 6 часов помощник сам (даже когда сайт закрыт) смотрит все акции магазина и сравнивает цену по акции с вашей себестоимостью и расходами Озона:</p>
    <ul><li><b>Убрать из акции</b> — если по цене акции товар продаётся в минус.</li><li><b>Добавить в акцию</b> — если даже по максимальной цене акции прибыль не меньше вашей цели (${ozTarget()} ₽ с 1 шт).</li></ul>
    <p class="muted">Товар без себестоимости помощник не трогает. Товар Тани и акции, где Озон просит выделить остаток, — только советует. Каждое действие записывается в «События», его можно отменить.</p>
    <div class="ozd-h">Как работать</div><div class="pfchips">${ozChips([["off","Выключен"],["adv","Только советует"],["auto","Сам включает и выключает"]], md, "ozagmode")}</div>
    <label class="ozd-tax">Не больше изменений за одну проверку <input type="text" inputmode="numeric" id="oz-agmax" value="${esc(String(c.max||10))}"></label>
    <p class="muted">Советуем первую неделю «Только советует»: посмотрите, что он предлагает, и нажимайте «Убрать / Добавить» сами. Цель прибыли с 1 шт меняется в «Контроль цен → Все цены и настройка».</p>
    ${c.on&&S.trig===false?`<p class="ozagw bad">Расписание не стоит — выключите и включите помощника ещё раз. Если не поможет: Apps Script → функция authorize → «Выполнить» → «Разрешить».</p>`:""}</div>`;
  CARD_RE=()=>ozAgSet(); openCard(ozHead("Озон", "Помощник по акциям", "Проверка каждые 6 часов"), true, ()=>{}); const d=$("#fd-dcard"); if(!d) return; d.insertAdjacentHTML("beforeend", body); d._ozagRe=d._re=()=>ozAgSet(); ozDlg();
  const mx=d.querySelector("#oz-agmax"); if(mx) mx.addEventListener("change", async()=>{ const v=Math.round(+String(mx.value).replace(/\s/g,"")); if(!(v>=1&&v<=50)){ toast("err","Число от 1 до 50"); return; } try{ await ozAgApi("agCfg", {max:v}); toast("ok","Сохранено: не больше "+v+" изменений за проверку"); ozAgPaint(); }catch(e){ toast("err","Не сохранилось", e.message); } }); }
function ozAgWin(kind){ const S=OZAG.s||{}, P=S.props||[], L=S.log||[];
  const body=kind==="log"?(L.length?L.map(ozAgLogRow).join(""):`<div class="pvempty sm"><b>Помощник ещё ничего не менял</b></div>`):P.map(ozAgProp).join("")||`<div class="pvempty sm"><b>Предложений нет</b></div>`;
  CARD_RE=()=>ozAgWin(kind); openCard(ozHead("Озон · помощник", kind==="log"?"Что сделано":"Предлагаю — "+P.length, kind==="log"?"Последние 80 действий: акции и цены. Отменить можно в течение 7 дней":"Нажмите «Убрать / Добавить» — помощник сделает это в кабинете Озона"), true, ()=>{});
  const d=$("#fd-dcard"); if(!d) return; d.insertAdjacentHTML("beforeend", `<div class="ozd ozagw2">${body}</div>`); d._ozagRe=d._re=()=>ozAgWin(kind); ozDlg(); }
async function ozAgClick(b){ const a=b.dataset.ozag, id=b.dataset.id;
  if(a==="set"){ ozAgSet(); return; } if(a==="all"||a==="log"){ ozAgWin(a); return; }
  if(OZAG.busy){ toast("info","Помощник занят — подождите"); return; }
  const go=async(lab, op, extra, ok)=>{ OZAG.busy=lab; ozAgPaint(); try{ const j=await ozAgApi(op, extra); if(ok) ok(j); }catch(e){ toast("err","Не получилось", e.message); } finally{ OZAG.busy=""; ozAgPaint(); } };
  if(a==="run"){ await ozAgGuardPush(); go("Проверяю акции…", "agRun", {}, j=>{ const r=j.last||{}; if(r.err) toast("err","Помощник не смог проверить", r.err); else toast("ok","Проверено", "Акций "+r.acts+", предложений "+r.n+(r.done?", сделано "+r.done:"")); }); return; }
  if(a==="skip"){ go("Сохраняю…", "agSkip", {pid:id, days:14}, ()=>toast("ok","Не буду предлагать это 2 недели")); return; }
  if(a==="do"){ const x=((OZAG.s||{}).props||[]).find(y=>y.id===id); if(!x) return; if(!armed(b, x.k==="off"?"Убрать? Ещё раз":"Добавить? Ещё раз")) return;
    go("Меняю в Озоне…", "agDo", {ids:id}, j=>{ const m=(j.made||[])[0]; if(m&&m.ok) toast("ok", m.k==="off"?"Убран из акции":"Добавлен в акцию", m.name+" · «"+m.title+"»", {action:{label:"Отменить", fn:()=>ozAgClick(Object.assign(document.createElement("b"),{dataset:{ozag:"undo2", id:m.lid}}))}}); else toast("err","Озон не принял", m?m.err:"нет ответа"); }); return; }
  if(a==="undo"||a==="undo2"){ if(a==="undo"&&!armed(b,"Точно отменить?")) return;
    go("Отменяю…", "agUndo", {lid:id}, j=>{ const m=(j.made||[])[0]; if(m&&m.ok) toast("ok","Отменено", m.name); else toast("err","Не получилось отменить", m?m.err:""); }); return; }
  if(a==="price"){ const art=b.dataset.art, pr=+b.dataset.price, nm=b.dataset.name||art; if(!armed(b,"Поставить "+fm(pr)+" ₽ на Озоне? Ещё раз")) return;
    go("Меняю цену…", "agPrice", {art, price:pr, name:nm}, j=>{ const m=(j.made||[])[0]; if(m&&m.ok) toast("ok","Цена на Озоне: "+fm(pr)+" ₽", nm+(m.prev?" · была "+fm(m.prev)+" ₽":"")+". Озон обновляет цену на витрине до нескольких минут.", {action:{label:"Вернуть", fn:()=>ozAgClick(Object.assign(document.createElement("b"),{dataset:{ozag:"undo2", id:m.lid}}))}}); else toast("err","Озон не принял цену", m?m.err:""); }); return; } }
document.addEventListener("click", async e=>{ const m=e.target.closest&&e.target.closest("[data-ozagmode]"); if(!m) return; const v=m.dataset.ozagmode;
  try{ const j=await ozAgApi("agCfg", v==="off"?{on:0}:{on:1, mode:v==="auto"?"auto":"advise"}); if(j.warn) toast("err","Помощник не включился", j.warn); else toast("ok","Помощник: "+ozAgMode(j.cfg)[1]); ozAgPaint(); }catch(x){ toast("err","Не сохранилось", x.message); } });
window.__oz={pull:f=>ozPull(f), ru:ozRu, pers:n=>ozPers(n), pay:k=>{ const p=ozPers(30).find(x=>x.k===k); return p&&ozPay(p); }, prefs:()=>getPrefs(), setPref:(k,v)=>{ const p=getPrefs(); p[k]=v; setPrefs(p,true); }, OZ, OZU, calc:()=>ozCalc(), auto:()=>ozAutoTick(), ag:OZAG, agGuard:()=>ozAgGuard(), agPush:()=>{ OZAG.gAt=0; OZAG.gSig=""; return ozAgGuardPush(); }, agLoad:()=>ozAgLoad(true), cost:(k,v)=>ozCostSet(k,v), stores:()=>ozStores().map(s=>s.id), setSt:a=>{ const p=getPrefs(); p.ozSt=a; setPrefs(p,true); }};   /* для тестов (dev/test/ozon.py) */
/* ===== вкладка «Озон» заново (03.12.2026, просьба Даниила): только фактические выплаты на р/с — за что они, сколько ваше и сколько Танино.
   Сводка, товары, заказы, чаты, акции и т. д. со страницы убраны (код остался, но не показывается). Озон-помощник по акциям работает как раньше — в фоне.
   Факт выплаты: платёж от Озона в банке (ИНН 7704217370) или отметка «Пришло» — prefs.ozPf {выплата: сумма}, prefs.ozPfD {выплата: дата}. ===== */
const OZ_MN=["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
const OZ_MNP=["январе","феврале","марте","апреле","мае","июне","июле","августе","сентябре","октябре","ноябре","декабре"];
const ozPm=()=>{ const t=todayISO().slice(0,7), v=OZU.pm; return /^\d{4}-\d\d$/.test(v||"")&&v<=t?v:t; };
function ozPmShift(d){ const [y,m]=ozPm().split("-").map(Number), dt=new Date(Date.UTC(y,m-1+d,1)); OZU.pm=dt.toISOString().slice(0,7); }
function ozNeedN(pm){ const a=ozAdd(pm+"-01",-10); let n=8; while(n<240 && ozPers(n)[n-1].pay>=a) n+=4; return n; }
const ozDm=d=>{ const M=["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"]; return +d.slice(8,10)+" "+M[+d.slice(5,7)-1]; };
function ozRows(){ const n=ozNeedN(ozPm()); if((+OZU.pn||0)<n) OZU.pn=n;
  const used=new Set(), t=todayISO();
  return ozPers(ozPayN()).map(per=>{ const x=ozPay(per); x.fact=x.open?null:ozPayFact(per, x.W, used);
    x.when=x.fact?String(x.fact.d||per.pay).slice(0,10):per.pay;
    x.st=x.open?"now":x.fact?"got":x.none?"none":per.pay>t?"wait":"ask";
    x.base=x.fact?x.fact.s:x.W; x.mine=x.base-x.tanya; return x; }); }
function ozRow(x){ const p=x.per, tt=x.tanya>0.5||x.tMiss.length>0, b=Math.max(x.base,0.01), tp=Math.min(1, Math.max(0, x.tanya/b));
  const lab={got:"пришла"+(x.fact&&x.fact.by==="банк"?" · банк":""), wait:"ожидается", ask:"должна была прийти", now:"неделя идёт"}[x.st]||"";
  return `<div class="ozpr ${x.st}" data-ozpay="${p.k}" role="button" tabindex="0">
    <div class="ozpr-d"><b>${x.st==="now"?"—":(x.st==="got"?"":"≈ ")+ozDm(x.when)}</b><small>${lab}</small></div>
    <div class="ozpr-m"><div class="ozpr-a"><b>${x.st==="got"?"":"≈ "}${fm(x.base)} ₽</b><small>за продажи ${ozPerName(p)}</small></div>
      ${tt?`<div class="ozpr-bar" aria-hidden="true"><i style="width:${((1-tp)*100).toFixed(1)}%"></i><em style="width:${(tp*100).toFixed(1)}%"></em></div>`:""}
      <div class="ozpr-s"><span class="me">Ваши <b class="${x.mine<0?"neg":""}">${fm(x.mine)}</b></span>${tt?`<span class="t${x.paid?" paid":""}">Тане <b>${x.tMiss.length?"? ":""}${fm(x.tanya)}</b>${x.paid?" · отдал ✓":""}</span>`:""}</div></div>
    ${x.st==="ask"?`<button type="button" class="btn sm pri ozpr-ok" data-ozpfok="${p.k}" title="Отметить, что на р/с пришло ${fm(x.W)} ₽">Пришло</button>`:`<i class="ozpr-go" aria-hidden="true">›</i>`}</div>`; }
function ozMain(){ const R=ozRows(), pm=ozPm(), t=todayISO(), cur=pm===t.slice(0,7), m=+pm.slice(5,7)-1, rate=ozTax()/100;
  const hasT=ozOwnN()>0||R.some(x=>x.X.TL.length);
  const got=R.filter(x=>x.st==="got"&&x.when.slice(0,7)===pm).sort((a,b)=>b.when.localeCompare(a.when));
  const ask=R.filter(x=>x.st==="ask"), wait=R.filter(x=>x.st==="wait"||x.st==="now").sort((a,b)=>a.per.pay.localeCompare(b.per.pay));
  const S=got.reduce((a,x)=>(a.s+=x.base, a.t+=x.tanya, a.m+=x.mine, a.left+=x.paid?0:x.tanya, a),{s:0,t:0,m:0,left:0});
  const tile=(cls, cap, v, sub)=>`<div class="oztile static ${cls}"><small>${cap}</small><b>${v}</b><span>${sub}</span></div>`;
  const sec=(title, tot, rows, empty)=>`<section class="ozprs"><div class="ozprh"><b>${title}</b>${tot!=null?`<span>${tot}</span>`:""}</div>${rows.length?rows.map(ozRow).join(""):`<p class="ozprn">${empty}</p>`}</section>`;
  return `${hasT?`<div class="oztpe"><button type="button" class="btn sm" data-oztpo>Отчёт для Тани за период ›</button></div>`:""}<div class="ozmn"><button type="button" class="btn sm ghost" data-ozpm="-1" aria-label="Предыдущий месяц">‹</button><b>${OZ_MN[m]} ${pm.slice(0,4)}</b><button type="button" class="btn sm ghost" data-ozpm="1" aria-label="Следующий месяц"${cur?" disabled":""}>›</button></div>
  <div class="oztiles ozmt">
    ${tile("ok", "Пришло на р/с в "+OZ_MNP[m], ozR(S.s), got.length?got.length+" "+plural(got.length,["выплата","выплаты","выплат"]):"выплат пока нет")}
    ${tile("", "Из них ваши", ozR(S.m), "налог "+(+ozTax()).toLocaleString("ru-RU")+"% со всей суммы ≈ "+fm(S.s*rate)+" ₽ — платите вы")}
    ${hasT?tile("t"+(S.left>0.5?" warn":""), "Из них Танины", ozR(S.t), !got.length?"выплат пока нет":S.t<0.5?"её товар не продавался":S.left>0.5?"ещё не отдали "+fm(S.left)+" ₽":"всё отдано ✓"):`<div class="oztile" data-oz="own" role="button" tabindex="0"><small>Танины</small><b>—</b><span>отметьте её товары ›</span></div>`}
  </div>
  ${ask.length?`<div class="ozask"><span><b>Пришли ли эти деньги?</b> ${ask.length} ${plural(ask.length,["выплата уже должна была прийти","выплаты уже должны были прийти","выплат уже должны были прийти"])} на р/с. Нажмите «Пришло» — или откройте выплату и впишите, сколько пришло на самом деле.</span>${ask.length>1?`<button type="button" class="btn sm" data-ozpfall>Все пришли, как начислено</button>`:""}</div>
    ${sec("Ждут отметки", null, ask, "")}`:""}
  ${cur&&wait.length?sec("Ещё придут", "≈ "+fm(wait.reduce((s,x)=>s+x.W,0))+" ₽", wait, ""):""}
  ${sec("Пришли в "+OZ_MNP[m], got.length?fm(S.s)+" ₽":null, got, "В этом месяце пришедших выплат пока нет.")}
  <p class="ozprf">Озон платит раз в неделю — за продажи с понедельника по воскресенье, примерно через месяц. Нажмите на выплату: за какие товары эти деньги и как они делятся между вами и Таней.</p>`; }
function ozDraw(){ const box=$("#oz"); if(!box||!OZ.d) return; if(OZU.v!=="own"&&OZU.v!=="sup"&&OZU.v!=="price"&&OZU.v!=="rf"&&OZU.v!=="hist") OZU.v="pay"; const hv=OZU.v==="hist"; const rfv=OZU.v==="rf", own=OZU.v==="own", sup=OZU.v==="sup", prc=OZU.v==="price", ae=document.activeElement, fq=ae&&ae.id==="oz-oq", fc=ae&&box.contains(ae)&&ae.dataset&&ae.dataset.ozc;
  const S=ozStores(), keys=OZ.keys||[], hasKey=keys.length>0, any=Object.values(OZ.d.days).some(x=>Object.keys(x).length);
  const st=OZ.busy?`<span class="spin"></span> ${esc(OZ.busy)}`:OZ.err?`<span class="ozerr">Не получилось загрузить из Озона: ${esc(OZ.err)}</span>`:"";
  box.innerHTML=`<div class="ozhead"><div><h2>Озон <small>выплаты на р/с · ${ozViewer()?"общее с Даниилом":"видно вам и Тане (Склад)"}</small></h2><small class="muted">Сколько Озон перечислил на счёт, за какие товары и сколько из этого ваше, а сколько Танино.</small>
    ${hasKey?`<small class="ozautol"><i aria-hidden="true"></i>Сам обновляется из Озона каждые 5 минут · <span id="oz-auto">${OZ.at?"обновлено в "+new Date(OZ.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}):""}</span></small>`:OZ.keys==null?`<small class="ozautol off">${OZ.kerr?"Не удалось проверить ключ Озона ("+esc(OZ.kerr)+") — попробую ещё раз через минуту":"Проверяю ключ Озона…"}</small>`:`<small class="ozautol off">Подключите Озон API — тогда данные будут приходить сами.${OZ.kerr?" Ошибка: "+esc(OZ.kerr):""}</small>`}</div>
    <div class="ozacts">${hasKey?`<button type="button" class="btn sm" data-oz="sync"${OZ.busy?" disabled":""}>Обновить</button>`:""}<details class="ozmore"><summary class="btn sm ghost" aria-label="Ещё">⋯</summary><div><label class="btn sm ghost">Загрузить отчёт Excel<input type="file" id="oz-file" accept=".xlsx,.xls" hidden></label><button type="button" class="btn sm ghost" data-oz="keys">${hasKey?"Подключение Озона":"Подключить Озон API"}</button></div></details></div></div>
  ${S.length>1?`<div class="pfchips ozseg ozst">${ozChips([["all","Все магазины"]].concat(S.map(s=>[s.id,s.n])), OZU.st, "ozst")}</div>`:""}
  <div class="pfchips ozseg ozv2">${ozChips([["pay","Выплаты на р/с"],["rf","realFBS · заработок"],["price","Цены и остатки"],["own","Чьи товары"+(ozOwnN()?" · Тани "+ozOwnN():"")],["sup","Поставки"],["hist","История"]], OZU.v, "ozv2")}</div>
  <div class="ozst-line" id="oz-st">${st}</div>
  ${hv?ozHistPage():rfv?ozRfPage():prc?ozwPage(hasKey):sup?ozSupPage(hasKey):own?ozOwnPage():any?ozMain():ozHello(hasKey)}`;
  if(own){ ozOqApply(); if(fq){ const q=$("#oz-oq"); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    if(fc){ const i=[...box.querySelectorAll("input[data-ozc]")].find(x=>x.dataset.ozc===fc); if(i){ i.focus(); try{ i.select(); }catch(e){} } } }
  if(sup) ozSupAuto();
  if(typeof ozwBg==="function") ozwBg();
  ozAgTick(); }
function ozPfMark(k, s, d, quiet){ ozPrefSet("ozPf", k, r2(s)); ozPrefSet("ozPfD", k, d);
  const per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!quiet) logEv("Прибыль", "Озон: пришла выплата за "+(per?ozPerName(per):k)+" — "+fm(s)+" ₽ ("+fd(d)+")"); }
function ozMainClick(t){
  if(OZU.v==="rf" && ozRfClick(t)) return true;
  if(OZU.v==="hist" && ozHistClick(t)) return true;
  if(t.closest("[data-oztpo]")){ ozTPOpen(); return true; }
  const v2=t.closest("[data-ozv2]"); if(v2){ OZU.v=v2.dataset.ozv2; ozUiSave(); ozDraw(); if(OZU.v==="pay") ozSync(false); return true; }
  if(ozSupClick(t)) return true;
  if(typeof ozwClick==="function" && ozwClick(t)) return true;
  const ow=t.closest("[data-ozownk] [data-ozown]"); if(ow){ const k=ow.closest("[data-ozownk]").dataset.ozownk, on=ow.dataset.ozown==="t"; if(on!==((getPrefs().ozOwn||{})[k]==="t")) ozOwnSet(k, on); return true; }
  const tm=t.closest("[data-oztm]"); if(tm){ const p=getPrefs(); p.ozTm2=tm.dataset.oztm; setPrefs(p,true); ozDraw(); return true; }
  const tg=t.closest("[data-oztg]"); if(tg){ const p=getPrefs(); if(tg.dataset.oztg==="me") p.ozTgen="me"; else delete p.ozTgen; setPrefs(p,true); ozDraw(); return true; }
  const pm=t.closest("[data-ozpm]"); if(pm){ ozPmShift(+pm.dataset.ozpm); ozUiSave(); ozDraw(); ozSync(false); return true; }
  const ok=t.closest("[data-ozpfok]"); if(ok){ const k=ok.dataset.ozpfok, per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!per) return true; const x=ozPay(per);
    ozPfMark(k, x.W, per.pay); ozDraw(); toast("ok", "Отмечено: пришло "+fm(x.W)+" ₽", "Сумма другая — откройте выплату и исправьте"); return true; }
  const all=t.closest("[data-ozpfall]"); if(all){ if(!armed(all, "Точно все? Нажмите ещё раз")) return true;
    const L=ozRows().filter(x=>x.st==="ask"); L.forEach(x=>ozPfMark(x.per.k, x.W, x.per.pay, true));
    logEv("Прибыль", "Озон: отмечено "+L.length+" "+plural(L.length,["выплата","выплаты","выплат"])+" как пришедшие (как начислено)"); ozDraw(); toast("ok", "Отмечено "+L.length+" "+plural(L.length,["выплата","выплаты","выплат"])); return true; }
  return false; }
function ozPayCard(k){ const per=ozPers(ozPayN()+12).find(p=>p.k===k); if(!per){ toast("info","Выплата не найдена"); return; }
  const x=ozPay(per), X=x.X, A=X.A, rate=A.rate, tr=(+rate*100).toLocaleString("ru-RU")+"%", t=todayISO(), tm=ozTm();
  const fact=x.open?null:ozPayFact(per, x.W, new Set()), base=fact?fact.s:x.W, mine=base-x.tanya, diff=fact?fact.s-x.W:0, hasT=X.TL.length>0;
  const my=X.F.L.filter(p=>!p.tanya).concat(X.RF.L.filter(p=>!p.tanya)), G=ozGen({a:per.a, b:per.b}), myQ=my.reduce((s,p)=>s+(p.q>0?p.q:0),0), myCost=my.reduce((s,p)=>s+(p.cost||0),0), myMiss=my.filter(p=>p.miss).length;
  const line=(lab, sub, v, cls)=>`<div class="ozd-r static${cls?" "+cls:""}"><span><b>${lab}</b>${sub?`<small>${sub}</small>`:""}</span><b class="${v<0?"neg":""}">${fm(v)}</b></div>`;
  const pq=p=>(p.q?p.q+" шт · на руки "+fm(p.net/p.q)+" за шт":"возвраты и корректировки")+(p.sch&&p.sch.RFBS&&!p.sch.FBO?" · realFBS":p.sch&&p.sch.FBO?" · FBO":"");
  const prs=L=>L.slice().sort((a,b)=>b.net-a.net).map(p=>ozPr(p, p.net, pq(p))).join("");
  const tile=(cls, cap, v, sub)=>`<div class="oztile static ${cls}"><small>${cap}</small><b>${v}</b><span>${sub}</span></div>`;
  const warn=x.open?`<div class="ozwarn">Неделя ещё не закончилась — сумма будет расти до воскресенья. Озон перечислит ≈ ${fd(per.pay)}.</div>`:x.miss>0?`<div class="ozwarn">Нет данных Озона за ${x.miss} ${plural(x.miss,["день","дня","дней"])} этого периода — нажмите «Обновить» на вкладке.</div>`:"";
  const hero=`<div class="oztiles ozmt">
    ${tile("ok", fact?"Пришло на р/с":"Ещё не пришло", (fact?"":"≈ ")+fm(base)+" ₽", fact?fd(fact.d)+" · "+fact.by:x.open?"неделя идёт":"ожидается ≈ "+fd(per.pay))}
    ${tile("", "Ваши", fm(mine)+" ₽", "налог "+tr+" ≈ "+fm(base*rate)+" ₽ — платите вы")}
    ${tile("t"+(x.tanya>0.5&&!x.paid?" warn":""), "Тане", (x.tMiss.length?"? ":"")+fm(x.tanya)+" ₽", !hasT?"её товар не продавался":x.paid?"отдал ✓":"ещё не отдал")}</div>`;
  const pfIn=fact?r2(fact.s):r2(x.W);
  const form=`<div class="ozpff"${fact?" hidden":""}><label><span>Когда пришло</span><input type="date" id="oz-pfd" value="${esc(fact?fact.d:(per.pay<=t?per.pay:t))}"></label><label><span>Сколько пришло</span><input type="text" inputmode="decimal" data-money id="oz-pf2" value="${esc(fm(pfIn))}"></label><button type="button" class="btn sm pri" data-ozpfs>Сохранить</button></div>`;
  const sFact=ozSec("fact", "Пришло на р/с", fact?fact.s:null, x.open?`<p class="ozsn">Отметить можно, когда неделя закончится и Озон перечислит деньги.</p>`
    :(fact?`<div class="ozfok"><span>✓ ${fm(fact.s)} ₽ · ${fd(fact.d)} · ${fact.by}</span><span><button type="button" class="btn sm ghost" data-ozpfe>Изменить</button>${fact.by!=="банк"?`<button type="button" class="btn sm ghost" data-ozpfx>Убрать</button>`:""}</span></div>`:"")+form
      +`<p class="ozsn">Озон начислил за эти дни ${fm(x.W)} ₽ — обычно на р/с приходит столько же.</p>`);
  const tRows=hasT?(tm==="net"?X.TL.map(p=>ozTRow(p, X, x.tg)).join(""):X.TL.map(p=>line(esc(p.name), p.q+" шт"+(p.c!=null?" × "+fm(p.c):" · цена не вписана"), p.cost)).join("")+(Math.abs(x.tg)>=0.5?line("Доля общих расходов магазина", ozTgSub(X), x.tg):"")):"";
  const sSplit=ozSec("split", "Чьи это деньги", null, `${line(fact?"Пришло на р/с":"Придёт на р/с ≈", "", base)}
    ${hasT?line("− Тане", tm==="net"?"сколько вышло за её товар после комиссий Озона, налога и её доли общих расходов":"по её цене за 1 шт", -x.tanya):""}
    ${line("Ваши", "", mine, "tot")}
    ${myCost>0?`<div class="ozmyc">${line("− Налог "+tr+" со всей выплаты", "", -base*rate)}${line("− Закупка вашего товара", myMiss?"по себестоимости · у "+myMiss+" "+plural(myMiss,["товара","товаров","товаров"])+" не вписана — «Чьи товары»":"по себестоимости из «Чьих товаров», "+myQ+" шт", -myCost)}${line(myMiss?"≈ Останется вам":"Останется вам", "после налога и закупки", mine-base*rate-myCost, "tot")}</div>`:""}
    ${Math.abs(diff)>=1?`<div class="ozwarn">Пришло на ${fm(Math.abs(diff))} ₽ ${diff>0?"больше":"меньше"}, чем Озон начислил за эти дни (${fm(x.W)} ₽). Обычно это удержание или доплата из другого периода — разница отнесена к вашим.</div>`:""}
    ${hasT?`<details class="ozfold ozti"><summary>Как посчитано Тане · ${X.TL.length} ${plural(X.TL.length,["товар","товара","товаров"])}</summary>${tRows}${tm==="net"&&Math.abs(x.tg)>=0.5?`<p class="ozsn">Доля общих расходов магазина: ${esc(ozTgSub(X))}.</p>`:""}${line("Тане", "", x.tanya, "tot")}</details>
    <div class="ozpaid">${x.paid?`<span class="ok">✓ Отдал Тане ${fm(+x.paid.s||x.tanya)} ₽ · ${fd(String(x.paid.at||"").slice(0,10))}</span><button type="button" class="btn sm ghost" data-ozpaid="off">Снять отметку</button>`:`<button type="button" class="btn sm pri" data-ozpaid="on"${x.open?" disabled title=\"Неделя ещё идёт\"":""}>Отдал Тане ${fm(x.tanya)} ₽</button>`}<button type="button" class="btn sm ghost" data-oztpdf>Отчёт для Тани (PDF)</button><button type="button" class="btn sm ghost" data-oztcopy>Скопировать кратко</button><button type="button" class="btn sm ghost" data-oz="own">Как считать ›</button></div>`
    :`<p class="ozsn">В этой выплате нет товара Тани — все деньги ваши. <button type="button" class="linkbtn" data-oz="own">Отметить товар Тани ›</button></p>`}`,
    "Налог "+tr+" считается со всей суммы, которая пришла на р/с, и платите его вы — поэтому он уже внутри «Ваших».");
  const nMy=my.length, sFor=ozSec("for", "За что эти деньги", x.W, `
    ${nMy||Math.abs(X.fm+X.rf)>=0.5?`<div class="ozsub"><span>Ваш товар${nMy?" · "+nMy:""}</span><span>${fm(X.fm+X.rf)}</span></div>${prs(my)}`:""}
    ${hasT||Math.abs(X.ft)>=0.5?`<div class="ozsub"><span>Товар Тани · ${X.TL.length}</span><span>${fm(X.ft)}</span></div>${prs(X.TL)}`:""}
    ${Math.abs(X.gen)>=0.5?`<div class="ozd-r" data-ozgenr role="button" tabindex="0"><span><b>Общие расходы магазина</b><small>${G.L.slice(0,3).map(t=>esc(t.type)).join(", ")||"хранение, реклама…"} · нажмите — все</small></span><b class="${X.gen<0?"neg":""}">${fm(X.gen)}</b><i aria-hidden="true">⌄</i></div>
    <div class="ozgenl" hidden>${G.L.map(t=>line(esc(t.type), esc(t.grp), t.v)).join("")}</div>`:""}
    ${line("Озон начислил за "+ozPerName(per), "продажи минус комиссия, логистика и другие удержания", x.W, "tot")}`,
    "Нажмите на товар — увидите, что по нему начислил и удержал Озон.");
  CARD_RE=()=>ozPayCard(k);
  openCard(ozHead("Озон · выплата на р/с", (fact?"":"≈ ")+fm(base)+" ₽ за "+ozPerName(per), fact?"пришла "+fd(fact.d):x.open?"неделя ещё идёт":"Озон перечислит ≈ "+fd(per.pay))+`<div class="ozd ozpc ozpc2" data-ozr="${per.a}_${per.b}" data-ozpk="${per.k}">${warn}${hero}${sFact}${sSplit}${sFor}</div>`, true, ()=>{}); ozDlg();
  const d=$("#fd-dcard"); if(d){ d._ozpk=k; if(!d._ozpf){ d._ozpf=1; d.addEventListener("click", e=>ozPfClick(e, d), true); } } }
function ozPfClick(e, d){ const t=e.target, k=d._ozpk; if(!k) return;
  if(t.closest("[data-ozpfe]")){ e.stopPropagation(); const f=d.querySelector(".ozpff"); if(f){ f.hidden=!f.hidden; if(!f.hidden){ const i=f.querySelector("#oz-pf2"); if(i){ i.focus(); try{ i.select(); }catch(x){} } } } return; }
  const xb=t.closest("[data-ozpfx]"); if(xb){ e.stopPropagation(); if(!armed(xb, "Убрать? Ещё раз")) return; ozPrefSet("ozPf", k, null); ozPrefSet("ozPfD", k, null); ozDraw(); ozPayCard(k); toast("ok","Отметка «пришло» убрана"); return; }
  if(t.closest("[data-ozpfs]")){ e.stopPropagation(); const sv=d.querySelector("#oz-pf2").value, dv=d.querySelector("#oz-pfd").value, n=typeof money==="function"?money(sv):+String(sv).replace(/\s/g,"").replace(",",".");
    if(!String(sv).trim()||!isFinite(n)){ toast("err","Впишите, сколько пришло, — числом"); return; }
    if(!/^\d{4}-\d\d-\d\d$/.test(dv)){ toast("err","Укажите дату, когда пришло"); return; }
    ozPfMark(k, n, dv); ozDraw(); ozPayCard(k); toast("ok","Сохранено: пришло "+fm(n)+" ₽"); } }
document.addEventListener("keydown", e=>{ const t=e.target; if(e.key!=="Enter"||!t.matches||!t.matches("#fd-dcard #oz-pf2, #fd-dcard #oz-pfd")) return; e.preventDefault(); const b=$("#fd-dcard [data-ozpfs]"); if(b) b.click(); });
/* ===== раздел «Чьи товары» (03.12.2026, просьба Даниила): все товары, что продавались, FBO и realFBS отдельно — у каждого «Мой / Тани» ===== */
function ozOwnOpen(){ const d=$("#fd-dcard"); if(d&&d.open){ try{ navReset(); }catch(e){} try{ d.close(); }catch(e){} } OZU.v="own"; ozUiSave(); if(curTab!=="ozon") goTab("ozon"); else ozDraw(); try{ window.scrollTo({top:0, behavior:"smooth"}); }catch(e){} }
function ozOwnData(){ const D0=OZ.d||{days:{}}, am=x=>x&&x.startsWith("sku:")&&(D0.sku||{})[x.slice(4)]?D0.sku[x.slice(4)]:x, M={F:{}, R:{}};
  Object.values(D0.days||{}).forEach(DD=>Object.entries(DD||{}).forEach(([d,x])=>((x&&x.r)||[]).forEach(r=>{ if(!r[2]||r[1]!=="Выручка") return; const g=r[3]==="FBO"?"F":/FBS/.test(r[3]||"")?"R":""; if(!g) return;
    const a=am(r[2]), o=M[g][a]=M[g][a]||{a, q:0, s:0, last:""}; o.q+=+r[4]||0; o.s+=+r[5]||0; if(d>o.last) o.last=d; })));
  Object.keys(getPrefs().ozOwn||{}).forEach(k=>{ const g=/^R:/.test(k)?"R":"F", a=k.replace(/^R:/,""); if(!M[g][a]) M[g][a]={a, q:0, s:0, last:""}; });
  return M; }
function ozOwnPage(){ const M=ozOwnData(), D0=OZ.d||{}, nm=x=>(D0.names||{})[x]||(x.startsWith("sku:")?"SKU "+x.slice(4):x), O=getPrefs().ozOwn||{}, tm=ozTm();
  const row=(g, o)=>{ const k=(g==="R"?"R:":"")+o.a, t=O[k]==="t", c=ozCost(o.a+"~t"), cm=ozCost(o.a);
    return `<div class="ozor${t?" on":""}" data-n="${esc((nm(o.a)+" "+o.a).toLowerCase())}"><span class="ozorn"><b>${esc(nm(o.a))}</b><small>${esc(o.a.startsWith("sku:")?"":o.a)}${o.q?(o.a.startsWith("sku:")?"":" · ")+"продано "+ozPN(o.q)+" шт":""}${o.last?" · последняя продажа "+fd(o.last).slice(0,5):""}</small></span>
      ${t?`<label class="ozorc"><span>${tm==="price"?"её цена":"себест. Тани"}</span><input type="text" inputmode="decimal" data-money data-ozc="${esc(o.a)}~t" value="${c==null?"":esc(String(c))}" placeholder="за 1 шт" aria-label="${tm==="price"?"Цена Тани за 1 шт":"Себестоимость Тани за 1 шт"}: ${esc(nm(o.a))}" class="${tm==="price"&&c==null?"miss":""}"></label>`
        :`<label class="ozorc"><span>себест.</span><input type="text" inputmode="decimal" data-money data-ozc="${esc(o.a)}" value="${cm==null?"":esc(String(cm))}" placeholder="за 1 шт" aria-label="Ваша себестоимость за 1 шт: ${esc(nm(o.a))}"></label>`}
      <div class="pfchips ozseg ozorw" data-ozownk="${esc(k)}">${ozChips([["m","Мой"],["t","Тани"]], t?"t":"m", "ozown")}</div></div>`; };
  const grp=(g, title, sub)=>{ const L=Object.values(M[g]).sort((x,y)=>(y.q-x.q)||nm(x.a).localeCompare(nm(y.a),"ru")), nt=L.filter(o=>O[(g==="R"?"R:":"")+o.a]==="t").length;
    return `<section class="ozog"><div class="ozogh"><div><b>${title}</b><small>${sub}</small></div><span>${L.length} ${plural(L.length,["товар","товара","товаров"])}${nt?` · <em>Тани ${nt}</em>`:""}</span></div>
      ${L.length?L.map(o=>row(g, o)).join(""):`<p class="ozprn">В загруженных данных продаж ${g==="F"?"со склада FBO":"realFBS"} нет.</p>`}<p class="ozprn ozoe" hidden>Ничего не нашлось.</p></section>`; };
  return `<p class="ozprf ozoi">Отметьте, чей товар, и впишите себестоимость за 1 шт. Деньги за товар Тани идут ей — то, что Озон перечислил за него, минус налог и её доля общих расходов. Всё остальное — ваше: по вашей себестоимости в каждой выплате видно, сколько останется после закупки и налога. Enter — к следующему товару.</p>
  ${ozOwnN()?`<div class="oztpe"><button type="button" class="btn sm" data-oztpo>Отчёт для Тани за период ›</button></div>`:""}
  <div class="ozot"><input type="search" id="oz-oq" placeholder="Найти товар или артикул" value="${esc(OZU.oq||"")}" autocomplete="off">
    <details class="ozoset"><summary class="btn sm ghost">Как считать Тане</summary><div>
      <div class="ozd-h">Сколько отдавать Тане</div><div class="pfchips">${ozChips([["net","Сколько вышло за её товар"],["price","По её цене за 1 шт"]], tm, "oztm")}</div>
      <p class="muted ozgn">${tm==="price"?"Тане — продано штук × её цена за 1 шт. Разница с тем, что перечислил Озон, — ваша.":"Тане — Озон перечислил за её товар (после комиссии и логистики) минус налог "+(+ozTax()).toLocaleString("ru-RU")+"% и её доля общих расходов. Себестоимость — только для сравнения."}</p>
      <div class="ozd-h">Общие расходы магазина</div><div class="pfchips">${ozChips([["split","Делить с Таней по доле выплаты"],["me","Все на мне"]], ozTgen()?"split":"me", "oztg")}</div>
      <p class="muted ozgn">${ozTgen()?"Хранение, реклама и другие расходы без товара делятся по доле: товар Тани принёс 25% выплаты — 25% общих расходов на ней.":"Хранение, реклама и другие расходы без товара — ваши."}</p></div></details></div>
  ${grp("F", "FBO", "со склада Озона")}
  ${grp("R", "realFBS", "со своего склада, доставка Озоном")}`; }
function ozOqApply(){ const q=(OZU.oq||"").trim().toLowerCase(); document.querySelectorAll("#oz .ozog").forEach(g=>{ let n=0; g.querySelectorAll(".ozor").forEach(r=>{ const ok=!q||r.dataset.n.includes(q); r.hidden=!ok; if(ok) n++; }); const e=g.querySelector(".ozoe"); if(e) e.hidden=!(q&&!n&&g.querySelector(".ozor")); }); }
document.addEventListener("input", e=>{ if(e.target&&e.target.id==="oz-oq"){ OZU.oq=e.target.value; ozUiSave(); ozOqApply(); } });
/* ===== раздел «Поставки» (03.12.2026, просьба Даниила): когда были поставки на склады Озона (FBO), что заявлено и что принято по факту, когда.
   Seller API (через ozmApi, Code.gs ≥ 57): /v3/supply-order/list → /v3/supply-order/get (по 50) → /v1/supply-order/bundle (состав = заявлено)
   → /v1/supply-order/act/product/get (акт приёмки: declared/fact/approved по SKU, брак) → /v1/supply-order/act/summary/get (дата акта).
   Хранится на устройстве (frudom-oz-sup); завершённые поставки с актом второй раз не запрашиваются. ===== */
const OZS_ST={DATA_FILLING:"Заполняется", READY_TO_SUPPLY:"Готова к отгрузке", ACCEPTED_AT_SUPPLY_WAREHOUSE:"Принята на точке отгрузки", IN_TRANSIT:"В пути",
  ACCEPTANCE_AT_STORAGE_WAREHOUSE:"Приёмка на складе", REPORTS_CONFIRMATION_AWAITING:"Согласование акта", REPORT_REJECTED:"Спор по акту", COMPLETED:"Завершена",
  REJECTED_AT_SUPPLY_WAREHOUSE:"Отказано в приёмке", CANCELLED:"Отменена", OVERDUE:"Просрочена"};
const OZS_END=["COMPLETED","CANCELLED","REJECTED_AT_SUPPLY_WAREHOUSE","OVERDUE"], OZS_ACT=["ACCEPTANCE_AT_STORAGE_WAREHOUSE","REPORTS_CONFIRMATION_AWAITING","REPORT_REJECTED","COMPLETED"];
const OZS=(()=>{ let s=null; try{ s=JSON.parse(localStorage.getItem("frudom-oz-sup")||"null"); }catch(e){} return Object.assign({at:0, orders:[], f:"all", open:{}}, s||{}, {busy:"", err:"", warn:"", p:{k:"m", m:todayISO().slice(0,7)}}); })();
/* период «Поставок» (10.12.2026, просьба Даниила): после загрузки страницы — текущий месяц; состав и акты Озон отдаёт только по поставкам периода — меньше запросов */
const OZS_PK=[["m","Месяц"],["3m","3 месяца"],["y","Год"],["all","Всё время"],["c","Свои даты"]];
function ozsMsk(x){ const d=new Date(x); return isNaN(d)?"":new Date(d.getTime()+3*36e5).toISOString().slice(0,10); }
function ozsDay(o){ return ozsMsk((o.slot&&o.slot.from)||o.created)||ozsMsk(o.created); }
function ozsRng(){ const P=OZS.p, t=todayISO(), last=m=>{ const [y,mm]=m.split("-").map(Number); return new Date(Date.UTC(y,mm,0)).toISOString().slice(0,10); };
  if(P.k==="m") return [P.m+"-01", last(P.m)];
  if(P.k==="3m"){ const [y,m]=t.split("-").map(Number); return [new Date(Date.UTC(y,m-3,1)).toISOString().slice(0,10), last(t.slice(0,7))]; }
  if(P.k==="y") return [t.slice(0,4)+"-01-01", t.slice(0,4)+"-12-31"];
  if(P.k==="c") return [P.a||"0000-01-01", P.b||"9999-12-31"];
  return null; }
function ozsIn(o){ const r=ozsRng(); if(!r) return true; const d=ozsDay(o); return !d||(d>=r[0]&&d<=r[1]); }
function ozsPerLab(){ const P=OZS.p, f=x=>x.split("-").reverse().join(".");
  return P.k==="m"?OZ_MN[+P.m.slice(5,7)-1]+" "+P.m.slice(0,4):P.k==="3m"?"последние 3 месяца":P.k==="y"?todayISO().slice(0,4)+" год":P.k==="all"?"всё время":(P.a?"с "+f(P.a):"")+(P.b?" по "+f(P.b):"")||"свои даты"; }
function ozsNeed(O){ const B=[], A=[]; O.filter(ozsIn).forEach(o=>o.sup.forEach(s=>{ if(!s.items&&s.bundle) B.push(s); if(!s.act&&OZS_ACT.includes(s.state)) A.push(s); })); return {B, A}; }
function ozSupSave(){ try{ localStorage.setItem("frudom-oz-sup", JSON.stringify({at:OZS.at, orders:OZS.orders, f:OZS.f})); }catch(e){} }
async function ozSupMany(path, bodies){ const out=bodies.map(()=>null), N=10; let todo=bodies.map((b,i)=>i);
  for(let round=0; round<3 && todo.length; round++){ const again=[];
    if(round){ const msg=OZS.busy; for(let w=20; w>0; w--){ OZS.busy="Озон просит подождать — продолжу через "+w+" с…"; ozSupPaint(); await new Promise(r=>setTimeout(r,1000)); } OZS.busy=msg; ozSupPaint(); }
    for(let i=0;i<todo.length;i+=N){ const part=todo.slice(i,i+N); let R=[];
      try{ R=await ozmApi(path, null, {bodies:part.map(k=>bodies[k]), all:true}); }catch(e){ if(round===2&&!OZS.warn) OZS.warn=e.message||String(e); again.push(...part); continue; }
      part.forEach((k,j)=>{ const r=R[j]; if(r&&r.code===200) out[k]=r.body||{}; else if(r&&r.code===429) again.push(k); else if(r&&!OZS.warn) OZS.warn=ozmErrTxt(r, path); }); }
    todo=again; }
  if(todo.length&&!OZS.warn) OZS.warn="Слишком много запросов — Озон просит подождать минуту. Нажмите «Обновить» чуть позже.";
  return out; }
async function ozSupLoad(){ if(OZS.busy) return; OZS.busy="Загружаю заявки на поставку…"; OZS.err=""; OZS.warn=""; ozSupPaint();
  try{
    const ids=[]; let last="";
    for(let i=0;i<3;i++){ const r=await ozmApi("/v3/supply-order/list", {filter:{states:Object.keys(OZS_ST)}, last_id:last, limit:100, sort_by:"ORDER_CREATION", sort_dir:"DESC"});
      (r.order_ids||[]).forEach(x=>ids.push(x)); if(!r.last_id||(r.order_ids||[]).length<100) break; last=r.last_id; }
    OZS.busy="Загружаю "+ids.length+" "+plural(ids.length,["заявку","заявки","заявок"])+"…"; ozSupPaint();
    const orders=[]; if(ids.length) (await ozmMany("/v3/supply-order/get", ozmChunk(ids,50).map(b=>({order_ids:b})))).forEach(g=>(g.orders||[]).forEach(o=>orders.push(o)));
    const old={}; (OZS.orders||[]).forEach(o=>(o.sup||[]).forEach(s=>{ old[s.id]=s; }));
    const O=orders.map(o=>({id:String(o.order_id), num:o.order_number||String(o.order_id), created:o.created_date||"", state:o.state||"", stAt:o.state_updated_date||"",
      slot:(o.timeslot&&o.timeslot.timeslot)||{}, drop:(o.dropoff_warehouse||{}).name||"",
      sup:(o.supplies||[]).map(s=>{ const id=String(s.supply_id||""), p=old[id]||{}; return {id, state:s.state||o.state||"", wh:(s.storage_warehouse||{}).name||"", bundle:s.bundle_id||"",
        items:p.bundle===(s.bundle_id||"")?p.items||null:null, act:p.act&&p.act.fin?p.act:null, actAt:p.actAt||"", actOk:p.actOk}; })}));
    OZS.orders=O; await ozSupFill(O);
    OZS.at=Date.now(); ozSupSave();
  }catch(e){ OZS.err=e.message||String(e); }
  OZS.busy=""; ozSupPaint(); }
async function ozSupFill(O){ const N=ozsNeed(O), needB=N.B;
    if(needB.length){ OZS.busy="Загружаю состав поставок…"; ozSupPaint();
      (await ozSupMany("/v1/supply-order/bundle", needB.map(s=>({bundle_ids:[s.bundle], limit:100, last_id:"", sort_field:"SKU", is_asc:true})))).forEach((r,i)=>{ if(r) needB[i].items=(r.items||[]).map(x=>({sku:String(x.sku||""), art:x.offer_id||x.contractor_item_code||"", name:x.name||"", q:+x.quantity||0})); }); }
    const needA=N.A;
    if(needA.length){ OZS.busy="Загружаю акты приёмки…"; ozSupPaint();
      (await ozSupMany("/v1/supply-order/act/product/get", needA.map(s=>({supply_id:+s.id})))).forEach((r,i)=>{ if(!r) return; const s=needA[i], it={};
        (r.supply_acts||[]).forEach(a=>(a.items||[]).forEach(x=>{ const si=x.sku_info||{}, k=String(si.sku||""); const e=it[k]=it[k]||{sku:k, art:si.offer_id||"", name:si.name||"", d:0, f:0};
          e.d=Math.max(e.d, +x.declared_quantity||0); e.f=Math.max(e.f, +x.fact_quantity||0); }));
        s.act={items:it, def:(r.skus_defects||[]).map(d=>({sku:String(d.sku||""), why:(d.defect_reasons||[]).join(", ")})), unid:(r.supply_acts||[]).reduce((m,a)=>Math.max(m, +a.unidentified_quantity||0), 0), n:(r.supply_acts||[]).length, fin:s.state==="COMPLETED"&&(r.supply_acts||[]).length>0}; }); }
    const needS=O.filter(o=>ozsIn(o)&&o.sup.some(s=>s.act&&s.act.n&&!s.actAt));
    if(needS.length) (await ozSupMany("/v1/supply-order/act/summary/get", needS.map(o=>({order_id:+o.id})))).forEach((r,i)=>{ if(!r) return; const o=needS[i];
      (r.supplies_acts||[]).forEach(sa=>{ const s=o.sup.find(x=>x.id===String(sa.supply_id)); if(!s) return; const ds=(sa.supply_acts||[]).map(a=>a.created_date).filter(Boolean).sort(); if(ds.length) s.actAt=ds[0]; s.actOk=!!sa.is_agreement_completed; }); }); }
/* сменили период — догрузить состав и акты только недостающих поставок этого периода */
async function ozSupMore(){ if(OZS.busy||!(OZ.keys||[]).length) return; const N=ozsNeed(OZS.orders||[]); if(!N.B.length&&!N.A.length) return;
  OZS.busy="Загружаю поставки за "+ozsPerLab()+"…"; OZS.warn=""; ozSupPaint();
  try{ await ozSupFill(OZS.orders); ozSupSave(); }catch(e){ OZS.err=e.message||String(e); }
  OZS.busy=""; ozSupPaint(); }
function ozSupAuto(){ if((OZ.keys||[]).length && !OZS.busy && !OZS.err && Date.now()-(OZS.at||0)>30*60e3) ozSupLoad(); }
function ozSupPaint(){ const b=$("#ozsup"); if(b) b.innerHTML=ozSupHtml((OZ.keys||[]).length>0); }
const ozsDt=(x, t)=>{ if(!x) return ""; const d=new Date(x); if(isNaN(d)) return ""; const o={day:"numeric", month:"short", timeZone:"Europe/Moscow"}; if(d.getUTCFullYear()!==new Date().getUTCFullYear()) o.year="numeric";
  return d.toLocaleDateString("ru-RU", o).replace(" г.","")+(t?", "+d.toLocaleTimeString("ru-RU",{hour:"2-digit", minute:"2-digit", timeZone:"Europe/Moscow"}):""); };
function ozsRows(o){ const M={}; o.sup.forEach(s=>{ (s.items||[]).forEach(x=>{ const e=M[x.sku]=M[x.sku]||{sku:x.sku, art:x.art, name:x.name, d:0, f:null}; e.d+=x.q; });
    if(s.act) Object.values(s.act.items).forEach(x=>{ const e=M[x.sku]=M[x.sku]||{sku:x.sku, art:x.art, name:x.name, d:x.d, f:null}; if(!e.art) e.art=x.art; if(!e.name) e.name=x.name; e.f=(e.f||0)+x.f; }); });
  const L=Object.values(M), act=o.sup.some(s=>s.act&&s.act.n); if(act) L.forEach(e=>{ if(e.f==null) e.f=0; });
  return {L:L.sort((a,b)=>b.d-a.d||String(a.name).localeCompare(String(b.name),"ru")), act, d:L.reduce((s,e)=>s+e.d,0), f:act?L.reduce((s,e)=>s+(e.f||0),0):null}; }
function ozsDiff(d, f){ const x=f-d; return x===0?`<span class="ozsd ok">✓ всё принято</span>`:x<0?`<span class="ozsd neg">недостача ${-x} шт</span>`:`<span class="ozsd pos">излишек ${x} шт</span>`; }
function ozsCard(o){ const R=ozsRows(o), st=o.state, open=!!OZS.open[o.id], whs=[...new Set(o.sup.map(s=>s.wh).filter(Boolean))].join(", ")||o.drop, own=getPrefs().ozOwn||{};
  const actAt=o.sup.map(s=>s.actAt).filter(Boolean).sort()[0]||"", defs=o.sup.flatMap(s=>s.act?s.act.def:[]), unid=o.sup.reduce((m,s)=>m+(s.act?s.act.unid||0:0),0);
  const cls=st==="COMPLETED"?"svok":OZS_END.includes(st)?"svoff":st==="REPORT_REJECTED"?"svbad":"svgo", slot=o.slot&&o.slot.from?ozsDt(o.slot.from, true)+(o.slot.to?"–"+new Date(o.slot.to).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Moscow"}):""):"не выбрано";
  const cell=(cap, v, sub)=>`<div><small>${cap}</small><b>${v}</b>${sub?`<span>${sub}</span>`:""}</div>`;
  return `<div class="ozsv ${cls}${open?" open":""}" data-ozsupo="${esc(o.id)}" role="button" tabindex="0" aria-expanded="${open}">
    <div class="ozsv-h"><div><b>Заявка № ${esc(o.num)}</b><small>${esc(whs||"склад не указан")}${o.created?" · создана "+ozsDt(o.created):""}</small></div><span class="ozsps">${esc(OZS_ST[st]||st)}</span></div>
    <div class="ozsv-m">${cell("Привезти на склад", slot, "")}${cell("Заявлено", R.d?R.d+" шт":"—", R.L.length?R.L.length+" "+plural(R.L.length,["товар","товара","товаров"]):"")}
      ${cell("Принято по факту", R.f==null?"—":R.f+" шт", R.f==null?(OZS_ACT.includes(st)?"акта пока нет":"после приёмки"):ozsDiff(R.d, R.f))}
      ${cell("Приёмка", actAt?ozsDt(actAt):st==="COMPLETED"&&o.stAt?ozsDt(o.stAt):"—", actAt?(o.sup.every(s=>!s.act||s.actOk)?"акт согласован":"акт ждёт согласования"):"")}</div>
    ${open?`<div class="ozsv-d">${o.sup.length===1&&!OZS_END.includes(st)?`<div class="ozsv-bx"><button type="button" class="btn sm pri" data-ozbx="${esc(o.id)}">Коробки и этикетки ›</button><small>раскладка по коробкам, сверка с заявкой, срок годности, этикетки с названием товара</small></div>`:""}${R.L.length?`<div class="ozsq"><div class="ozsq-h"><span>Товар</span><span>Заявлено</span><span>Принято</span><span>Разница</span></div>
      ${R.L.map(e=>{ const x=e.f==null?null:e.f-e.d, t=own[e.art]==="t"; return `<div class="ozsq-r${x?x<0?" neg":" pos":""}"><span><b>${esc(e.name||"SKU "+e.sku)}</b><small>${esc(e.art||"")}${t?` <em class="ozsq-t">Таня</em>`:""}</small></span><span>${e.d} шт</span><span>${e.f==null?"—":e.f+" шт"}</span><span>${x==null?"":x===0?"✓":(x>0?"+":"−")+Math.abs(x)}</span></div>`; }).join("")}</div>`:`<p class="ozprn">Состав поставки Озон пока не отдал.</p>`}
      ${defs.length?`<p class="ozsn neg">Брак: ${defs.map(d=>esc((R.L.find(e=>e.sku===d.sku)||{}).name||"SKU "+d.sku)+(d.why?" — "+esc(d.why):"")).join("; ")}</p>`:""}
      ${unid?`<p class="ozsn">Неопознанные излишки: ${unid} шт</p>`:""}
      <p class="ozsn">Поставк${o.sup.length>1?"и":"а"} ${o.sup.map(s=>"№ "+esc(s.id)).join(", ")}${o.stAt?" · статус изменён "+ozsDt(o.stAt, true):""}</p></div>`:""}</div>`; }
function ozSupHtml(hasKey){
  if(!hasKey) return `<div class="pvempty"><b>Нужен ключ Озона</b><span>Поставки приходят из Озона по API — подключите ключ в «⋯» → «Подключить Озон API».</span></div>`;
  const all=OZS.orders||[], O=all.filter(ozsIn).sort((a,b)=>String((b.slot&&b.slot.from)||b.created).localeCompare(String((a.slot&&a.slot.from)||a.created))), now=Date.now();
  const info=O.map(o=>({o, R:ozsRows(o)})), act=info.filter(x=>!OZS_END.includes(x.o.state)), diff=info.filter(x=>x.R.f!=null&&x.R.f!==x.R.d), done=info.filter(x=>x.o.state==="COMPLETED");
  const F={all:info, act, diff, done}[OZS.f]||info, short=diff.reduce((s,x)=>s+Math.min(0,x.R.f-x.R.d),0);
  const tile=(f, cap, v, sub)=>`<div class="oztile${OZS.f===f?" on":""}" data-ozsupf="${f}" role="button" tabindex="0"><small>${cap}</small><b>${v}</b><span>${sub}</span></div>`;
  const P=OZS.p, cur=P.k==="m"&&P.m===todayISO().slice(0,7);
  const per=`<div class="ozsper"><div class="ozseg" role="group" aria-label="Период">${ozChips(OZS_PK, P.k, "ozsupk")}</div>
    ${P.k==="m"?`<div class="ozmn"><button type="button" class="btn sm ghost" data-ozsupm="-1" aria-label="Предыдущий месяц">‹</button><b>${ozsPerLab()}</b><button type="button" class="btn sm ghost" data-ozsupm="1" aria-label="Следующий месяц"${cur?" disabled":""}>›</button></div>`
    :P.k==="c"?`<div class="ozsdt"><label>с <input type="date" id="ozs-a" value="${esc(P.a||"")}"></label><label>по <input type="date" id="ozs-b" value="${esc(P.b||"")}"></label></div>`
    :`<b class="ozsplab">${esc(ozsPerLab())}</b>`}</div>`;
  return `<div class="ozsuph"><p class="ozprf">Поставки на склады Озона (FBO): когда привезти, сколько заявили и сколько Озон принял по акту.</p>
    <span class="ozsupr"><button type="button" class="btn sm pri" data-ozns>+ Новая поставка</button>${OZS.busy?`<span class="spin"></span> ${esc(OZS.busy)}`:OZS.at?"обновлено "+ozsDt(new Date(OZS.at).toISOString(), true):""}<button type="button" class="btn sm" data-ozsupr${OZS.busy?" disabled":""}>Обновить</button></span></div>
  ${OZS.err?`<div class="ozwarn">Не получилось загрузить поставки: ${esc(OZS.err)}</div>`:""}${OZS.warn?`<div class="ozwarn">Часть данных Озон не отдал: ${esc(OZS.warn)}</div>`:""}
  ${per}
  ${O.length?`<div class="oztiles ozst4">${tile("all","Все заявки",info.length,OZS.p.k==="c"?"за выбранные даты":OZS.p.k==="all"?"за всё время":"за "+ozsPerLab())}${tile("act","Едут и на приёмке",act.length,act.length?"ещё не завершены":"нет")}${tile("diff","Расхождения",diff.length,diff.length?(short?"недостача "+(-short)+" шт":"есть излишки"):"всё сходится")}${tile("done","Завершены",done.length,"акт подписан")}</div>
  <div class="ozsps-l">${F.length?F.map(x=>ozsCard(x.o)).join(""):`<p class="ozprn">Таких поставок нет.</p>`}</div>`
  :OZS.busy?"":`<div class="pvempty"><b>${all.length?"За "+esc(ozsPerLab())+" поставок нет":"Поставок пока нет"}</b><span>${all.length?"Выберите другой период — всего заявок: "+all.length+".":OZS.at?"Озон не вернул ни одной заявки на поставку.":"Нажмите «Обновить»."}</span></div>`}`; }
function ozSupPage(hasKey){ return `<div id="ozsup">${ozSupHtml(hasKey)}</div>`; }
function ozSupClick(t){
  const bx=t.closest("[data-ozbx]"); if(bx){ ozbOpen(bx.dataset.ozbx); return true; }
  if(t.closest("[data-ozns]")){ onsOpen(); return true; }
  if(t.closest("[data-ozsupr]")){ OZS.err=""; ozSupLoad(); return true; }
  const k=t.closest("[data-ozsupk]"); if(k){ const v=k.dataset.ozsupk; OZS.p=v==="m"?{k:"m", m:todayISO().slice(0,7)}:v==="c"?{k:"c", a:(ozsRng()||[])[0]||"", b:(ozsRng()||[])[1]||""}:{k:v}; if(OZS.p.k==="c"&&OZS.p.a.startsWith("0000")) OZS.p.a=""; if(OZS.p.k==="c"&&OZS.p.b.startsWith("9999")) OZS.p.b=""; ozSupPaint(); ozSupMore(); return true; }
  const mm=t.closest("[data-ozsupm]"); if(mm){ const [y,m]=OZS.p.m.split("-").map(Number); OZS.p={k:"m", m:new Date(Date.UTC(y,m-1+(+mm.dataset.ozsupm),1)).toISOString().slice(0,7)}; ozSupPaint(); ozSupMore(); return true; }
  const f=t.closest("[data-ozsupf]"); if(f){ OZS.f=OZS.f===f.dataset.ozsupf?"all":f.dataset.ozsupf; ozSupSave(); ozSupPaint(); return true; }
  const o=t.closest("[data-ozsupo]"); if(o){ if(t.closest(".ozsv-d")) return true; const id=o.dataset.ozsupo; OZS.open[id]=!OZS.open[id]; ozSupPaint(); return true; }
  return false; }
document.addEventListener("change", e=>{ const t=e.target; if(!t||(t.id!=="ozs-a"&&t.id!=="ozs-b")) return; let a=$("#ozs-a").value, b=$("#ozs-b").value; if(a&&b&&a>b){ if(t.id==="ozs-a") b=a; else a=b; } OZS.p={k:"c", a, b}; ozSupPaint(); ozSupMore(); });
document.addEventListener("keydown", e=>{ const t=e.target; if((e.key==="Enter"||e.key===" ")&&t&&t.matches&&t.matches("#oz [data-ozsupo],#oz [data-ozsupf]")){ e.preventDefault(); ozSupClick(t); const n=document.querySelector(`#oz [data-ozsupo="${t.dataset.ozsupo}"]`); if(n) n.focus(); } });

/* ---- Озон → «realFBS: заработок» (14.12.2026, просьба Даниила: «сколько я заработал на realFBS») ----
   Продажи — начисления Озона по realFBS за период: только ваши товары (товар Тани на realFBS — её), с доставкой realFBS (OZ_RFX).
   Закупка — не по товарам, а одной суммой за день: строки с пометкой «Озон» в таблице «Склад Мелитопольская», вкладка «ДАНЯ»
   (дата — в колонке A только у первой строки дня, пометка в колонке D; пустая пометка = как у строки выше в тот же день).
   Сервер: ozon op:"rfz" (Code.gs ≥ 74) читает вкладку как текст. Строку можно исключить — prefs.ozRfx {ключ: 1}. */
const OZRF={rows:null, at:0, err:"", busy:false, name:"", tab:"", open:{}, auto:0, sync:""};
const OZRF_LS="frudom-ozrfz", OZRF_RX=/(^|[^а-яё])озон/i;
try{ const c=JSON.parse(localStorage.getItem(OZRF_LS)||"null"); if(c&&Array.isArray(c.rows)){ OZRF.rows=c.rows; OZRF.at=c.at||0; OZRF.name=c.name||""; OZRF.tab=c.tab||""; } }catch(e){}
function ozRfDate(s){ const m=String(s||"").trim().match(/^(\d{1,2})\.(\d{1,2})\.?(\d{4})$/); if(!m) return null;
  const d=+m[1], mo=+m[2]; if(d<1||d>31||mo<1||mo>12) return null; return m[3]+"-"+String(mo).padStart(2,"0")+"-"+String(d).padStart(2,"0"); }
function ozRfSum(s){ const t=String(s||"").replace(/[\s ]/g,""); if(!t) return null;
  const m=t.match(/^(-?\d+(?:[.,]\d+)?)(₽|р|руб)?\.?$/i); if(!m) return null; if(!m[2] && /шт|кг/i.test(t)) return null; return +m[1].replace(",","."); }
const ozRfKey=r=>r.d+"|"+r.n.toLowerCase().replace(/\s+/g," ")+"|"+r.s;
/* строки «Озон» из вкладки: [{d, n, s, note, fix, k, off}] */
function ozRfRows(){ const R=OZRF.rows||[], out=[], X=getPrefs().ozRfx||{}; let d=null, note="", prev=null, seen={};
  R.forEach((row, i)=>{ if(!i) return; const A=String(row[0]||"").trim(), B=String(row[1]||"").trim(), C=row[2], D=String(row[3]||"").trim();
    if(!A&&!B&&!String(C||"").trim()&&!D){ note=""; return; }
    let fix="";
    if(A){ const di=ozRfDate(A); if(!di){ note=""; d=null; return; }
      if(prev && di<ozAdd(prev,-20)){ fix=A; d=prev; } else { d=di; prev=di; } note=""; }
    if(!d) return;
    if(D) note=D;
    const s=ozRfSum(C); if(!B||s==null) return;
    const oz=OZRF_RX.test(note)||OZRF_RX.test(B); if(!oz || s<=0 || /выплат/i.test(B)) return;
    const r={d, n:B, s:r2(s), note:D||note, fix, inh:!D&&!OZRF_RX.test(B)}; const k0=ozRfKey(r); seen[k0]=(seen[k0]||0)+1; r.k=k0+(seen[k0]>1?"#"+seen[k0]:""); r.off=!!X[r.k]; out.push(r); });
  return out; }
async function ozRfLoad(force){ if(OZRF.busy) return; if(!force && OZRF.at && Date.now()-OZRF.at<5*60e3) return;
  if(!online()){ OZRF.err="нет интернета"; return; }
  OZRF.busy=true; OZRF.err=""; ozRfPaint();
  try{ const j=await api({action:"ozon", op:"rfz"});
    if(!j||j.ok===false){ const e=j&&j.error||"нет ответа"; OZRF.err=/неизвестное действие/.test(e)?"old":e; }
    else { OZRF.rows=j.rows||[]; OZRF.at=Date.now(); OZRF.name=j.name||""; OZRF.tab=j.tab||"";
      try{ localStorage.setItem(OZRF_LS, JSON.stringify({rows:OZRF.rows, at:OZRF.at, name:OZRF.name, tab:OZRF.tab})); }catch(e){} } }
  catch(e){ OZRF.err=String(e&&e.message||e); }
  OZRF.busy=false; ozRfPaint(); }
function ozRfPaint(){ if(OZU.v!=="rf") return; const el=document.getElementById("ozrf"); if(!el) return; el.outerHTML=ozRfPage(true); }
/* период: по умолчанию текущий месяц */
function ozRfR(){ const t=todayISO(); return OZU.rfa&&OZU.rfb?{a:OZU.rfa, b:OZU.rfb}:{a:t.slice(0,8)+"01", b:t}; }
let OZRF_REG=false;
function ozRfReg(){ if(OZRF_REG||typeof rpgReg!=="function") return; OZRF_REG=true;
  rpgReg("ozrf", { get:()=>ozRfR(), set:(a,b)=>{ if(a==="all"){ a="2026-07-01"; b=todayISO(); } OZU.rfa=a; OZU.rfb=b; ozUiSave(); ozDraw(); },
    arrows:true, dots:()=>new Set(ozRfRows().map(r=>r.d)) }); }
/* продажи realFBS (ваши) за день / период */
function ozRfSales(a,b){ const X=ozParts({a,b}), RFL=X.RF.L.filter(p=>!p.tanya), rev=RFL.reduce((s,p)=>s+p.sales,0), q=RFL.reduce((s,p)=>s+(p.q||0),0);
  return {X, rf:X.rf, rev, ded:X.rf-rev, q, n:RFL.length}; }
function ozRfCalc(a,b){ const S=ozRfSales(a,b), X=S.X, rate=X.A.rate, rows=ozRfRows().filter(r=>r.d>=a&&r.d<=b), on=rows.filter(r=>!r.off), Z=on.reduce((s,r)=>s+r.s,0);
  const my=X.gen-X.tg, wf=Math.max(0,X.fm), wr=Math.max(0,X.rf), w=wf+wr, kr=w>0?wr/w:(X.rf?1:0), g=my*kr;
  const tax=S.rf*rate, n0=S.rf-tax-Z, net=n0+g*(1-rate);
  return Object.assign(S, {rate, rows, Z, tax, n0, g, kr, net, days:new Set(on.map(r=>r.d)).size}); }
function ozRfPage(inner){ ozRfReg(); const t=todayISO(), R=ozRfR(), a=R.a, b=R.b>t?t:R.b, sg=v=>(v<0?"−":"+")+fm(Math.abs(v))+" ₽";
  if(!inner && !OZRF.busy && (!OZRF.at || Date.now()-OZRF.at>5*60e3)) setTimeout(()=>ozRfLoad(), 0);
  const c=ozRfCalc(a,b), old=OZRF.err==="old";
  const cov=(()=>{ try{ const C=ozCalc({a,b,sch:"RFBS"}).cov||{}; return Object.values(C).reduce((s,x)=>s+Math.max(0,(x.days||0)-(x.n||0)),0); }catch(e){ return 0; } })();
  if(cov>0 && (OZ.keys||[]).length && OZRF.sync!==a+"_"+b && typeof ozSync==="function"){ OZRF.sync=a+"_"+b; setTimeout(()=>ozSync(false,[a,b],true).then(()=>ozRfPaint()).catch(()=>{}),0); }
  const tile=(cls,cap,v,sub)=>`<div class="oztile static ${cls}"><small>${cap}</small><b>${v}</b><span>${sub}</span></div>`;
  const byD={}; c.rows.forEach(r=>{ const x=byD[r.d]=byD[r.d]||{d:r.d, z:0, rows:[]}; x.rows.push(r); if(!r.off) x.z+=r.s; });
  for(let d=a; d<=b; d=ozAdd(d,1)){ const s=ozRfSales(d,d); if(Math.abs(s.rf)>=0.5||byD[d]){ const x=byD[d]=byD[d]||{d, z:0, rows:[]}; x.rf=s.rf; x.q=s.q; } }
  const days=Object.values(byD).sort((p,q)=>p.d<q.d?1:-1);
  const wd=d=>new Date(d+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric", month:"long", weekday:"short"});
  const dayHtml=x=>{ const op=!!OZRF.open[x.d], diff=(x.rf||0)-x.z;
    return `<div class="ozrfd${op?" op":""}"><button type="button" class="ozrfh" data-ozrfd="${x.d}" aria-expanded="${op}"><span class="ozrfdt">${esc(wd(x.d))}${x.d===t?" · сегодня":""}</span>
      <span class="ozrfv"><small>закупка</small><b>${x.z?fm(x.z)+" ₽":"—"}</b></span><span class="ozrfv"><small>Озон за продажи${x.q?" · "+x.q+" шт":""}</small><b>${x.rf!=null&&Math.abs(x.rf)>=0.5?fm(x.rf)+" ₽":"—"}</b></span>
      <span class="ozrfv"><small>разница</small><b class="${diff<0?"neg":"pos"}">${sg(diff)}</b></span><i aria-hidden="true">${x.rows.length?"⌄":""}</i></button>
      ${op&&x.rows.length?`<div class="ozrfl">${x.rows.map(r=>`<label class="ozrfr${r.off?" off":""}"><input type="checkbox" data-ozrfx="${esc(r.k)}"${r.off?"":" checked"}><span>${esc(r.n)}${r.inh?` <small>пометка «${esc(r.note)}» — со строки выше</small>`:""}${r.fix?` <small>в таблице дата «${esc(r.fix)}» — похоже на опечатку, взял день выше</small>`:""}</span><b>${fm(r.s)} ₽</b></label>`).join("")}
        <small class="muted">Снимите галочку, если строка — не закупка для realFBS. Это запомнится.</small></div>`:""}</div>`; };
  const src=OZRF.name?`«${esc(OZRF.name)}», вкладка «${esc(OZRF.tab||"ДАНЯ")}»`:"«Склад Мелитопольская», вкладка «ДАНЯ»";
  const st=OZRF.busy?`<span class="spin"></span> Читаю закупку из таблицы…`:old?`<span class="ozerr">Чтобы брать закупку из таблицы, обновите Code.gs (скрипт таблицы «Документы ФД») — шаги в сообщении Claude.</span>`:OZRF.err?`<span class="ozerr">Не удалось прочитать таблицу: ${esc(OZRF.err)}</span>`:OZRF.at?`<span class="muted">Закупка из ${src} · обновлено в ${new Date(OZRF.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})}</span>`:"";
  return `<div id="ozrf" class="ozrf">
    <div class="ozrfbar">${rpgBar("ozrf")}<button type="button" class="btn sm ghost" data-ozrf="load"${OZRF.busy?" disabled":""}>Обновить закупку</button></div>
    <div class="ozrfst">${st}</div>
    ${cov>0?`<div class="ozwarn">Нет данных Озона за ${cov} ${plural(cov,["день","дня","дней"])} этого периода — ${(OZ.keys||[]).length?"загружаю":"загрузите отчёт по начислениям (⋯ вверху)"}.</div>`:""}
    <div class="oztiles ozrft">
      ${tile("", "Озон перечислил за realFBS", fm(c.rf)+" ₽", (c.q?c.q+" шт · ":"")+"за товары "+fm(c.rev)+" ₽, удержания и доставка "+sg(c.ded))}
      ${tile("", "Закупка", fm(c.Z)+" ₽", c.rows.length?c.days+" "+plural(c.days,["день","дня","дней"])+" из таблицы":"в таблице за эти дни нет строк «Озон»")}
      ${tile("", "Налог "+Math.round(c.rate*100)+"%", "−"+fm(c.tax)+" ₽", "с того, что перечислил Озон")}
      ${tile(c.n0<0?"warn":"ok", "Заработали", sg(c.n0), "Озон перечислил − закупка − налог"+(c.Z>0?" · на 1 ₽ закупки "+(c.n0/c.Z>=0?"+":"−")+Math.abs(c.n0/c.Z).toFixed(2).replace(".",",")+" ₽":""))}
      ${tile(c.net<0?"warn":"ok", "С долей общих расходов", sg(c.net), "реклама, отзывы, штрафы магазина: "+sg(c.g*(1-c.rate))+" ("+Math.round(c.kr*100)+"% по доле realFBS)")}
    </div>
    ${ozRfAgLine()}
    <p class="ozsn">Закупка — по дню покупки, деньги Озона — по дню, когда он засчитал продажу (обычно через 1–3 дня). Поэтому по отдельным дням разница скачет — смотрите за месяц или неделю. Товар Тани на realFBS сюда не входит.</p>
    ${days.length?`<div class="ozrfds">${days.map(dayHtml).join("")}</div>`:`<p class="ozprn">За эти дни нет ни продаж realFBS, ни закупки «Озон».</p>`}
  </div>`; }
/* строка о помощнике: держит маржу realFBS 25–30% (что прислал сайт последний раз) */
function ozRfAgLine(){ if(!OZAG.s&&!OZRF.agTry&&typeof ozAgLoad==="function"){ OZRF.agTry=1; setTimeout(()=>ozAgLoad(true).then(()=>ozRfPaint()).catch(()=>{}),0); }
  const g=OZAG.s&&OZAG.s.guard, rf=g&&g.rf, on=OZAG.s&&OZAG.s.cfg&&OZAG.s.cfg.on&&OZAG.s.cfg.pm&&OZAG.s.cfg.pm.on;
  const txt=!OZAG.s?"Загружаю…":!rf?"сайт ещё не посчитал — нужно загрузить закупку и цены Озона":rf.why?"не считаю: "+esc(rf.why):`маржа по ценам сейчас <b class="${rf.mg!=null&&rf.mg<rf.lo?"neg":"pos"}">${rf.mg==null?"—":(Math.round(rf.mg*1000)/10).toLocaleString("ru-RU")+"%"}</b> (закупка за 30 дней — ${Math.round((rf.rho||0)*100)}% от продаж)`;
  return `<div class="ozrfag"><b>Помощник держит маржу realFBS не ниже 25% — поднимает цену до 30%${on?"":" · сейчас выключен"}</b><small>${txt}. Проверяет каждые 6 часов, каждое изменение — в «Событиях». Подробнее — «Цены и остатки».</small></div>`; }
function ozRfClick(t){ const l=t.closest("[data-ozrf]"); if(l){ ozRfLoad(true); return true; }
  const d=t.closest("[data-ozrfd]"); if(d){ const k=d.dataset.ozrfd; OZRF.open[k]=!OZRF.open[k]; ozRfPaint(); return true; }
  return false; }
document.addEventListener("change", e=>{ const i=e.target; if(!i.matches||!i.matches("input[data-ozrfx]")) return; ozPrefSet("ozRfx", i.dataset.ozrfx, i.checked?null:1); setTimeout(ozRfPaint, 0); });
window.__ozRf={rows:ozRfRows, calc:ozRfCalc, load:ozRfLoad};

/* ===== «История» Озона (15.12.2026, просьба Даниила): кто что поменял — пользователи и помощник; у действий помощника — «Отменить» (Code.gs ≥ 81) ===== */
const OZH={items:null, at:0, busy:false, err:"", who:"all", kind:"all", q:"", n:100, conf:""};
const OZH_K=[["all","Всё"],["price","Цены"],["act","Акции"],["cost","Себестоимость и чей товар"],["ad","Реклама"],["other","Другое"]];
function ozHistKind(x){ const t=x.text||"", k=x.kind||"";
  if(k==="price"||k==="down"||k==="min") return "price"; if(k==="on"||k==="off") return "act"; if(k==="adoff") return "ad";
  if(k==="price"||k==="down"||k==="min"||/цен[уаы]|Защита от минуса|минимальн/i.test(t)) return "price";
  if(k==="on"||k==="off"||/акци/i.test(t)) return "act";
  if(k==="adoff"||/реклам/i.test(t)) return "ad";
  if(/Себестоимость|товар Тани|ваш товар|продаётся:|Отдал Тане|Как считать Тане|Общие расходы магазина/i.test(t)) return "cost";
  return "other"; }
const ozHistWho=w=>w==="Озон-помощник"?"Помощник":w==="Склад"?"Таня (Склад)":w;
async function ozHistLoad(force){ if(OZH.busy) return; if(!force&&OZH.items&&Date.now()-OZH.at<60e3) return;
  if((D.srvVer||0)&&(D.srvVer||0)<81){ OZH.err="Нужен новый скрипт таблицы (Code.gs 81) — «Как обновить» в жёлтой плашке сверху"; ozHistPaint(); return; }
  OZH.busy=true; ozHistPaint();
  try{ const j=await api({action:"ozon", op:"hist"}); if(!j||j.ok===false) throw new Error(j&&j.error||"нет ответа"); OZH.items=j.items||[]; OZH.run=j.run||null; OZH.at=Date.now(); OZH.err=""; }
  catch(e){ OZH.err=/неизвестн|unknown/i.test(e.message)?"Нужен новый скрипт таблицы (Code.gs 81)":e.message; }
  OZH.busy=false; ozHistPaint(); }
function ozHistRows(){ const q=OZH.q.trim().toLowerCase().replace(/ё/g,"е");
  return (OZH.items||[]).filter(x=>(OZH.who==="all"||(OZH.who==="bot"?x.who==="Озон-помощник":x.who===OZH.who))&&(OZH.kind==="all"||ozHistKind(x)===OZH.kind)&&(!q||(x.text+" "+x.who).toLowerCase().replace(/ё/g,"е").indexOf(q)>=0)); }
function ozHistDay(at){ const m=String(at).match(/(\d{2})\.(\d{2})\.(\d{4})/); if(!m) return ""; const iso=m[3]+"-"+m[2]+"-"+m[1], t=todayISO();
  return (iso===t?"Сегодня · ":iso===ozAdd(t,-1)?"Вчера · ":"")+new Date(iso+"T12:00:00").toLocaleDateString("ru-RU",{weekday:"long", day:"numeric", month:"long"}); }
function ozHistHtml(){
  if(OZH.err&&!OZH.items) return `<div class="ozw-empty"><span class="ozerr">${esc(OZH.err)}</span> <button type="button" class="btn sm" data-ozh="re">Ещё раз</button></div>`;
  if(!OZH.items) return `<div class="ozw-empty"><span class="spin"></span> Загружаю историю…</div>`;
  const all=OZH.items, who=[...new Set(all.map(x=>x.who))].filter(w=>w!=="Озон-помощник"), L=ozHistRows(), V=L.slice(0,OZH.n);
  let day="", rows="";
  V.forEach(x=>{ const d=ozHistDay(x.at); if(d!==day){ day=d; rows+=`<div class="ozh-day">${esc(d)}</div>`; }
    const bot=x.who==="Озон-помощник", k=ozHistKind(x), tm=(String(x.at).match(/\d{2}:\d{2}/)||[""])[0];
    rows+=`<div class="ozh-r${bot?" bot":""}${x.undone?" und":""}"><span class="ozh-t">${esc(tm)}</span><span class="ozh-av" style="--h:${bot?210:evHue(x.who)}">${bot?"П":esc((x.who||"?").slice(0,1))}</span>
      <div class="ozh-b"><b>${esc(ozHistWho(x.who))}</b> <em class="ozh-k k-${k}">${esc((OZH_K.find(z=>z[0]===k)||["",""])[1].split(" ")[0])}</em><div class="ozh-tx">${esc(x.text)}</div>
      ${x.undone?`<small class="ozh-u">отменено${x.undone.by?" · "+esc(x.undone.by):""}</small>`:x.can?`<button type="button" class="btn sm ghost ozh-x${OZH.conf===x.lid?" warn":""}" data-ozhu="${esc(x.lid)}">${OZH.conf===x.lid?"Точно отменить?":"Отменить"}</button>`:""}</div></div>`; });
  const wc=[["all","Все"],["bot","Помощник"]].concat(who.map(w=>[w, ozHistWho(w)]));
  return `<div class="ozh-top"><div><b>История Озона</b><small>Кто что менял: цены, акции, себестоимость, чей товар — и что сделал помощник. Действия помощника можно отменить 7 дней.</small></div><button type="button" class="btn sm ghost" data-ozh="re"${OZH.busy?" disabled":""}>${OZH.busy?`<span class="spin"></span> Обновляю`:"Обновить"}</button></div>
    <div class="ozh-flt"><div class="pfchips ozseg">${ozChips(wc, OZH.who, "ozhw")}</div><div class="pfchips ozseg">${ozChips(OZH_K, OZH.kind, "ozhk")}</div><input type="search" id="ozh-q" placeholder="Найти товар, артикул или слово" value="${esc(OZH.q)}" autocomplete="off"></div>
    <small class="muted ozh-meta">${L.length} ${plural(L.length,["запись","записи","записей"])}${OZH.err?` · <span class="ozerr">${esc(OZH.err)}</span>`:""}</small>
    <div class="ozh-list">${rows||`<div class="ozw-empty">Ничего не нашлось.</div>`}</div>
    ${L.length>V.length?`<button type="button" class="btn sm ghost ozh-more" data-ozh="more">Показать ещё ${Math.min(100,L.length-V.length)}</button>`:""}`; }
function ozHistPage(){ if(!OZH.items&&!OZH.busy) setTimeout(()=>ozHistLoad(true),0); else setTimeout(()=>ozHistLoad(false),0); return `<div id="ozh">${ozHistHtml()}</div>`; }
function ozHistPaint(){ const el=$("#ozh"); if(!el) return; const ae=document.activeElement, fq=ae&&ae.id==="ozh-q"; el.innerHTML=ozHistHtml();
  if(fq){ const q=$("#ozh-q"); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
}
document.addEventListener("input", e=>{ if(e.target&&e.target.id==="ozh-q"){ OZH.q=e.target.value; OZH.n=100; ozHistPaint(); } });
function ozHistClick(t){
  const b=t.closest("[data-ozh]"); if(b){ const k=b.dataset.ozh; if(k==="re") ozHistLoad(true); if(k==="more"){ OZH.n+=100; ozHistPaint(); } return true; }
  const w=t.closest("[data-ozhw]"); if(w){ OZH.who=w.dataset.ozhw; OZH.n=100; ozHistPaint(); return true; }
  const k=t.closest("[data-ozhk]"); if(k){ OZH.kind=k.dataset.ozhk; OZH.n=100; ozHistPaint(); return true; }
  const u=t.closest("[data-ozhu]"); if(u){ const lid=u.dataset.ozhu; if(OZH.conf!==lid){ OZH.conf=lid; ozHistPaint(); setTimeout(()=>{ if(OZH.conf===lid){ OZH.conf=""; ozHistPaint(); } }, 5000); return true; }
    OZH.conf=""; u.disabled=true; u.innerHTML=`<span class="spin"></span> Отменяю`;
    ozAgApi("agUndo",{lid}).then(j=>{ const m=(j.made||[])[0]; toast(m&&m.ok?"ok":"err", m&&m.ok?"Отменено":"Не получилось отменить", m&&!m.ok?m.err:""); return ozHistLoad(true); }).catch(e=>{ toast("err","Не получилось отменить", e.message); ozHistPaint(); });
    return true; }
  return false; }
window.__ozh={OZH, load:()=>ozHistLoad(true), kind:ozHistKind};

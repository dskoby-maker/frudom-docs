/* ================= информационный лист к партии (просьба Даниила, 22.12.2026) =================
   Сейчас только ООО «Вектор» (список ИНН в infOn). Лист как в образце Даниила: номер накладной, дата поставки, товары и масса — из документа,
   «Дата среза» — вручную (dr.cut, хранится вместе с накладной). Печать и подпись ИП стоят всегда, галочка «С печатью и подписью» не нужна.
   Где: строка «Инфолист» в блоке «Сформировать» и кнопка в окне накладной. Не видят Гриша и Склад — как и печать на счёте (signAllowed).
   infOn — без внешних констант: вызывается из renderBranch ещё до этого места файла. */
function infOn(cid){ return signAllowed() && ["7107137160"].includes(String((cus(cid)||{}).inn||"").trim()); }
/* «свежей капусты, перца и лука»; незнакомый или не свежий товар — «продукции» */
function infWhat(names){
  const M=[[/^капуст/,"капусты","f"],[/^(перец|перц)/,"перца","m"],[/^лук/,"лука","m"],[/^чеснок/,"чеснока","m"],[/^картоф/,"картофеля","m"],[/^морков/,"моркови","f"],[/^св[её]кл/,"свёклы","f"],
    [/^огур/,"огурцов","p"],[/^(томат|помидор)/,"томатов","p"],[/^кабач/,"кабачков","p"],[/^баклажан/,"баклажанов","p"],[/^яблок/,"яблок","p"],[/^тыкв/,"тыквы","f"]], out=[];
  for(const n of names){ const t=String(n||"").trim().toLowerCase(); const m=/квашен|сол[её]н|марин|суш[её]н|замор|консерв|молот|горош/.test(t)?null:M.find(x=>x[0].test(t)); if(!m) return "продукции"; if(!out.includes(m)) out.push(m); }
  if(!out.length) return "продукции"; const w=out.map(m=>m[1]);
  return {f:"свежей ",m:"свежего ",p:"свежих "}[out[0][2]]+(w.length>1?w.slice(0,-1).join(", ")+" и "+w[w.length-1]:w[0]); }
/* масса: килограммы, другие единицы — отдельно */
function infMass(k){ const o=new Map(); k.lines.forEach(l=>{ const u=l.unit||"шт"; o.set(u,(o.get(u)||0)+l.qty); });
  return [...o].sort((a,b)=>(b[0]==="кг")-(a[0]==="кг")).map(([u,q])=>fq(Math.round(q*1000)/1000).replace(/\s/g,"")+" "+u).join(", "); }
function infSig(k){ const s=sup(k.dr.supplierId)||{}; return signAllowed() && (s.stamp||s.sign) ? {stamp:s.stamp||"", sign:s.sign||""} : null; }
function docInfo(k){
  const d=k.dr, s=k.s, sg=infSig(k), names=[...new Set(k.lines.map(l=>l.name))], ctry=[...new Set(k.lines.map(l=>l.country?COUNTRIES[l.country]:"").filter(Boolean))], adr="г. Москва ул. Мелитопольская д1к2с2";
  const p=(a,b)=>`<div class="ip"><b>${a}</b>${b?" "+esc(b):""}</div>`, cut=d.cut||"";
  return `<div class="doc doc-inf"><h2>Информационный лист к партии ${esc(infWhat(names))}</h2>
  ${p("Наименование продукта:", names.join(", "))}${p("Урожай:", (cut||d.date||"").slice(0,4)+" г.")}${p("Дата среза:", fd(cut))}${p("Страна происхождения:", ctry.join(", ")||"Россия")}
  ${p("Изготовитель:", s.name)}${p("Адрес:", adr)}${p("Поставщик:", s.name)}${p("Адрес поставщика:", adr)}
  ${p("Дата поставки:", d.date?fdw(d.date).replace(/г\.$/,"года"):"")}${p("Накладная №", d.number)}
  ${p("Условия хранения:", "при t +8…+11 °C и отн. влажн. 85–95 %")}<div class="ip">Допускается реализация при температуре до +25 °C до потери продукцией органолептических свойств.</div>
  ${p("Соответствует требованиям ТР ТС 021/2011")}<div class="ip">«О безопасности пищевой продукции».</div>${p("Срок реализации:", "не более 30 суток")}${p("ГОСТ 33494-2015. ГОСТ 34325-2017")}
  <div class="inf-end">${p("Масса нетто:", infMass(k))}${sg&&sg.sign?`<img class="inf-sg" src="${sg.sign}" alt="">`:""}${sg&&sg.stamp?`<img class="inf-st" src="${sg.stamp}" alt="">`:""}</div></div>`; }
/* проверка даты среза: "" — всё хорошо */
function infBad(cut, date){ if(!/^\d{4}-\d\d-\d\d$/.test(cut||"")) return "Укажите дату среза — она печатается в инфолисте."; if(date && cut>date) return "Дата среза ("+fd(cut)+") позже даты поставки ("+fd(date)+"). Проверьте дату."; return ""; }
function infHint(cut, date){ if(!cut || !date || infBad(cut,date)) return ""; const n=Math.round((Date.parse(date)-Date.parse(cut))/864e5); return n>30 ? "От среза до поставки "+n+" "+plural(n,["день","дня","дней"])+", а в листе срок реализации 30 суток" : ""; }
function infNoSign(sid){ const s=sup(sid)||{}; if(!(s.stamp&&s.sign)) toast("warn","Нет печати или подписи","У «"+(s.name||"поставщика")+"» во вкладке «Поставщики» загружено не всё — инфолист будет без них."); }
/* форма «Новый документ» */
function infSync(){ const w=$("#d-infw"); if(!w) return; const dr=D.draft, on=infOn(dr.customerId)&&!dr.qtyOnly; w.hidden=!on; if(!on) return; const i=$("#d-cut"); if(i.value!==(dr.cut||"")) i.value=dr.cut||""; $("#d-infh").textContent=infHint(dr.cut, dr.date); }
["input","change"].forEach(ev=>$("#d-cut").addEventListener(ev, e=>{ D.draft.cut=e.target.value; saveLocal(); infSync(); }));
$("#d-date").addEventListener("input", ()=>infSync());
$("#tab-doc").addEventListener("click", e=>{ if(!e.target.closest("#d-inf")) return; const dr=D.draft, bad=infBad(dr.cut, dr.date); if(!bad){ infNoSign(dr.supplierId); return; }
  e.preventDefault(); e.stopPropagation(); toast("warn","Проверьте дату среза",bad); $("#d-cut").focus(); }, true);
/* сохранённая накладная: окно с датой среза */
function infOpen(id){ const j=D.journal.find(x=>x.id===id); if(!j||!j.snap) return; const k=calc(j.snap.dr, j.snap), cut=j.snap.dr.cut||"";
  openCard(`<div class="dc-head"><div><div class="dc-kicker">Накладная № ${esc(j.number)} · ${fd(j.date)}</div><h3>Информационный лист</h3></div><button class="dc-x" data-dc="close" aria-label="Закрыть">×</button></div>
    <dl class="dc-info"><div><dt>Товары</dt><dd>${esc(k.lines.map(l=>l.name).join(", "))}</dd></div><div><dt>Масса нетто</dt><dd>${esc(infMass(k))}</dd></div></dl>
    <label class="f inf-f">Дата среза<input type="date" id="inf-cut" value="${esc(cut)}"></label><p class="muted" id="inf-msg" role="status">${esc(infHint(cut, j.date))}</p>
    <div class="dc-acts"><button type="button" class="btn" data-infgo="view">Открыть и напечатать</button><button type="button" class="btn pri" data-infgo="pdf">Скачать PDF с печатью</button></div>`, false, ()=>{});
  const d=document.getElementById("fd-dcard"), i=d.querySelector("#inf-cut"), msg=d.querySelector("#inf-msg");
  ["input","change"].forEach(ev=>i.addEventListener(ev, ()=>{ msg.textContent=infHint(i.value, j.date); }));
  d.addEventListener("click", async e=>{ const b=e.target.closest("[data-infgo]"); if(!b) return; const v=i.value, bad=infBad(v, j.date); if(bad){ msg.textContent=bad; i.focus(); return; }
    const x=D.journal.find(y=>y.id===id); if(!x) return;   /* запись могла обновиться из таблицы, пока окно открыто */
    if(x.snap.dr.cut!==v){ x.snap.dr.cut=v; x.updated=new Date().toISOString(); dirty("journal", id); saveLocal(); }
    infNoSign(x.supplierId); const kk=calc(x.snap.dr, x.snap);
    if(b.dataset.infgo==="view"){ d.querySelector('[data-dc="close"]').click(); setTimeout(()=>showPreview("info", kk), 260); return; }
    const t=b.textContent; b.disabled=true; b.textContent="Готовлю PDF…";
    try{ await comboPdf(["info"], kk); toast("ok","Инфолист скачан","Накладная № "+x.number+" от "+fd(x.date)+" — файл в «Загрузках»."); }
    catch(er){ toast("err","Не получилось сделать PDF", er.message+". Нажмите «Открыть и напечатать»."); }
    finally{ b.disabled=false; b.textContent=t; } }); }

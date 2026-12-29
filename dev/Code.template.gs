/**
 * Хранилище для генератора документов «Фруктовый Дом» (1c.frudom.ru).
 * Данные лежат в этой Google Таблице на листах:
 * Поставщики, Заказчики, Товары, Цены, СТЕ, Контракты, Журнал и др.
 *
 * ПОЛЬЗОВАТЕЛИ И ПАРОЛИ — НЕ ЗДЕСЬ, а в отдельном файле «Пароли» этого же проекта Apps Script
 * (слева «Файлы» → «Пароли.gs»). Поэтому этот файл можно целиком заменять новой версией —
 * пароли не потеряются. Шаблон файла паролей: dev/Passwords.template.gs в GitHub.
 */
const CODE_VER = 92;      // версия скрипта: сайт сравнивает её со своей и просит обновить Code.gs, если скрипт старый
const MAX_EVENTS = 3000;   // сколько последних событий хранить на листе «События»

const S = {
  suppliers: { title: 'Поставщики', key: 'id', cols: [
    ['name','Наименование'],['fio','ФИО'],['inn','ИНН'],['kpp','КПП'],['ogrn','ОГРНИП/ОГРН'],['ogrnDate','Дата ОГРНИП'],
    ['address','Адрес'],['phone','Телефон'],['bank','Банк'],['bik','БИК'],['rs','Р/с'],['ks','К/с'],
    ['vat','НДС'],['next','След. номер'],['accountant','Гл. бухгалтер'],['id','ID (не менять)'],['edo','ID участника ЭДО (Диадок)'],['stamp','Печать (картинка, заполняется с сайта)'],['sign','Подпись (картинка, заполняется с сайта)'],['eisLogin','Логин ЕИС подписанта']]},
  customers: { title: 'Заказчики', key: 'id', cols: [
    ['name','Наименование'],['inn','ИНН'],['kpp','КПП'],['address','Юр. адрес'],['ship','Адрес доставки'],
    ['contract','Основание'],['ikz','ИКЗ'],['acct','Тип счёта'],['bank','Банк'],['bik','БИК'],['rs','Р/с / казн. счёт'],['ks','К/с / ЕКС'],
    ['id','ID (не менять)'],['branches','Обособленные подразделения (заполняется с сайта)'],['edo','ID участника ЭДО (Диадок)'],['points','Контакты точек доставки (заполняется с сайта)'],['t12c','Страна в ТОРГ-12 (1 = да)'],['nums','Нумерация: продолжить с № (заполняется с сайта)'],['signs','Подписи поставщика: 3 = во всех графах'],['vat','НДС в документах (10+ = 10% сверху цены)'],['plist','Цены из моего прайса (1 = да)'],['short','Короткое название (только на сайте)'],['gov','Документы отправляем: eis — ЕИС, pp — Портал поставщиков (заполняется с сайта)']]},
  products: { title: 'Товары', key: 'id', cols: [
    ['name','Наименование'],['code','Код'],['unit','Ед.'],['country','Страна (код)'],['price','Базовая цена'],['id','ID (не менять)'],['packs','Вес упаковки (заполняется с сайта)'],['aliases','Другие названия в заявках (заполняется с сайта)'],['cat','ID категории (не менять)'],['catName','Категория (заполняется с сайта)'],['grp','Связан с товаром (ID основного, заполняется с сайта)'],['art','Артикул (присваивается сам)'],['artOwn','Свой номер артикула (служебный, не менять)'],['lbl','Данные для наклейки (заполняется с сайта)']]},
  invoices: { title: 'Счета на оплату', key: 'id', cols: [
    ['date','Дата'],['number','№'],['supplierName','Поставщик'],['customerName','Заказчик'],['place','Подразделение / точка'],['period','Период'],['sum','Сумма'],
    ['id','ID (не менять)'],['supplierId','ID поставщика'],['customerId','ID заказчика'],['data','Данные счёта (не редактировать)'],['updated','Изменён']]},
  bankops: { title: 'Поступления (банк)', key: 'id', cols: [
    ['date','Дата'],['supplierName','ИП'],['sum','Сумма'],['payerName','Плательщик'],['payerInn','ИНН плательщика'],['purpose','Назначение платежа'],['statusName','Статус'],['docsText','Разнесено по накладным'],
    ['id','ID операции (не менять)'],['supplierId','ID поставщика'],['account','Счёт'],['status','Код статуса'],['docs','Накладные (не редактировать)'],['by','Кто разнёс'],['at','Когда'],['opId','ID операции банка']]},
  cats: { title: 'Категории товаров', key: 'id', cols: [
    ['name','Категория'],['order','Порядок'],['color','Цвет'],['id','ID (не менять)'],['parent','Входит в категорию (ID, заполняется с сайта)']]},
  prices: { title: 'Цены', key: null, cols: [
    ['customerName','Заказчик'],['productName','Товар'],['price','Цена'],['customerId','ID заказчика'],['productId','ID товара']]},
  specs: { title: 'СТЕ', key: null, cols: [
    ['customerName','Заказчик'],['productName','Товар'],['spec','ID позиции спецификации (СПГЗ)'],['ste','ID СТЕ'],['art','Артикул оферты'],
    ['customerId','ID заказчика'],['productId','ID товара']]},
  contracts: { title: 'Контракты', key: 'id', cols: [
    ['customerName','Заказчик'],['supplierName','Поставщик (исполнитель)'],['basis','Основание (номер и дата)'],['ikz','ИКЗ'],
    ['maxSum','Цена контракта'],['dateTo','Действует до'],['id','ID (не менять)'],['customerId','ID заказчика'],['supplierId','ID поставщика'],['eis','Сопоставление ЕИС (заполняется с сайта)'],['akt','Шаблон месячного акта (заполняется с сайта)'],['url','Ссылка на договор'],['spec','Товары и характеристики по договору (заполняется с сайта)'],['short','Короткое название (только на сайте)'],['pre','Отгружено до сайта, ₽ (заполняется с сайта)']]},
  costs: { title: 'Закупочные цены', key: 'id', cols: [
    ['productName','Товар'],['price','Закупочная цена'],['from','Действует с'],['customerName','Только для заказчика'],['note','Примечание'],
    ['id','ID (не менять)'],['productId','ID товара'],['customerId','ID заказчика']]},
  doccosts: { title: 'Себестоимость накладных', key: 'id', cols: [
    ['number','№'],['date','Дата'],['customerName','Заказчик'],['expense','Прочие расходы'],['note','Примечание'],
    ['id','ID документа'],['lines','Закупочные цены строк (не редактировать)'],['paid','Оплачено']]},
  psettings: { title: 'Налоги для прибыли', key: 'id', cols: [
    ['name','Поставщик'],['tax','Налог, % от выручки'],['id','ID поставщика']]},
  pother: { title: 'Прочие доходы и расходы', key: 'id', cols: [
    ['date','Дата'],['kind','Тип'],['sum','Сумма'],['note','На что / откуда'],['supplierName','Поставщик'],['id','ID (не менять)'],['supplierId','ID поставщика'],['by','Кто добавил'],['cat','ID категории'],['catName','Категория'],['at','Когда добавлено (с сайта)'],['upd','Когда изменено (с сайта)'],['updBy','Кто изменил']]},
  debts: { title: 'Долги', key: 'id', cols: [
    ['date','Дата'],['side','Сторона'],['name','Кто'],['sum','Сумма'],['paid','Погашено'],['due','Вернуть до'],['note','Заметка'],
    ['closed','Закрыт'],['id','ID (не менять)'],['pays','Погашения (не редактировать)'],['by','Кто добавил']]},
  mboard: { title: 'Доска денег', key: 'id', cols: [
    ['title','Доска'],['ord','Порядок'],['arch','Закрыта'],['upd','Изменено'],['by','Кто менял'],['id','ID (не менять)'],['data','Шаги и заметки (не редактировать)']]},
  credits: { title: 'Кредиты', key: 'id', cols: [
    ['title','Кредит'],['kind','Вид'],['bank','Банк'],['own','Чей'],['debt','Долг сейчас'],['next','Ближайший платёж'],['nsum','Сумма платежа'],['arch','Закрыт'],['ord','Порядок'],['upd','Изменено'],['by','Кто менял'],['id','ID (не менять)'],['data','Настройки и операции (не редактировать)']]},
  /* «Прибыль» → «Деньги» (Code.gs ≥ 87, 17.12.2026): остатки на всех счетах. Счета Т-Бизнеса (ID «tb-<номер счёта>») обновляет скрипт (bank op:'bal' и ночной смотритель),
     остальные (Озон Банк, личные карты) — вписываются на сайте. data — JSON {h:[[дата, остаток]]} — остаток на конец каждого дня, когда он был известен */
  money: { title: 'Деньги на счетах', key: 'id', cols: [
    ['title','Счёт'],['bank','Банк'],['own','Чей'],['sup','ID поставщика (ИП)'],['kind','Откуда остаток'],['bal','Остаток'],['cur','Валюта'],['at','Остаток на (время)'],['acc','Номер счёта'],['arch','Скрыт'],['ord','Порядок'],['upd','Изменено'],['by','Кто менял'],['id','ID (не менять)'],['data','История остатков (не редактировать)']]},
  purchases: { title: 'Закупки', key: 'id', cols: [
    ['date','Дата закупки'],['points','Точки'],['total','Потрачено'],['status','Статус'],['text','Сообщения закупщика'],['updated','Изменено'],['id','ID (не менять)'],['state','Выбор накладных (не редактировать)']]},
  daytasks: { title: 'Задачи на день', key: 'id', cols: [
    ['date','Дата'],['customerName','Заказчик'],['text','Задача'],['done','Выполнено'],['by','Кто добавил'],['created','Добавлено'],['doneBy','Кто выполнил'],['doneAt','Когда выполнено'],['id','ID'],['customerId','ID заказчика'],['seen','Кто видел'],['addr','Точка доставки'],['docs','Документы (нужны / сделаны)'],['docsAt','Документы — когда отмечено'],['docsBy','Документы — кто отметил'],['docsRef','Документы — ID накладных'],['drv','Водитель'],['hist','История правок текста (заполняется с сайта)']]},
  taskphotos: { title: 'Фото задач', key: 'id', cols: [
    ['taskId','ID задачи'],['by','Кто добавил'],['created','Добавлено'],['file','Файл на Google Диске'],['w','Ширина'],['h','Высота'],['id','ID'],['thumb','Миниатюра (не редактировать)']]},
  uprefs: { title: 'Настройки пользователей', key: 'id', cols: [
    ['id','Пользователь'],['data','Настройки (JSON, не редактировать)'],['updated','Изменено']]},
  events: { title: 'События', key: null, cols: [
    ['at','Время'],['user','Пользователь'],['action','Действие'],['text','Описание'],['docId','ID документа']]},
  /* склад: см. раздел «СКЛАД» ниже. Пишется только действием stock */
  sunits: { title: 'Склад: единицы', key: 'id', cols: [['name','Единица'],['by','Кто добавил'],['at','Когда'],['id','ID (не менять)'],['op','Операция']]},
  sitems: { title: 'Склад: товары', key: 'id', cols: [
    ['name','Товар на складе'],['alt','Другие названия'],['unit','Основная единица'],['note','Комментарий к товару'],['linkNames','Позиции в документах'],['id','ID (не менять)'],['links','ID позиций (не редактировать)'],['by','Кто добавил'],['at','Когда'],['op','Операция'],['def','Брать со склада по умолчанию (s = да)'],['defC','Только для заказчиков (ID)'],['pack','Вес 1 шт, кг (вписан руками)']]},
  sbatches: { title: 'Склад: партии', key: 'id', cols: [
    ['itemName','Товар'],['name','Партия'],['date','Дата приёмки'],['qty','Количество'],['unit','Ед.'],['price','Закупочная цена за ед.'],['supplier','Поставщик'],['docRef','Входящий документ'],['exp','Годен до'],['kind','Вид'],['id','ID (не менять)'],['itemId','ID товара'],['parent','Из партии'],['by','Кто'],['at','Когда'],['op','Операция'],['cancel','Приход отменён'],['pack','Вес 1 шт (фасовка)'],['box','Штук в коробке']]},
  smoves: { title: 'Склад: движения', key: 'id', cols: [
    ['at','Когда'],['by','Кто'],['typeName','Операция'],['itemName','Товар'],['qty','Количество'],['unit','Ед.'],['cost','Себестоимость за ед.'],['price','Цена продажи за ед.'],['doc','Документ'],['party','Контрагент'],['reason','Причина'],['id','ID (не менять)'],['type','Код операции'],['itemId','ID товара'],['batchId','ID партии'],['docId','ID документа'],['lineId','ID строки'],['op','Операция']]},
  sres: { title: 'Склад: резервы', key: 'id', cols: [
    ['doc','Документ'],['itemName','Товар'],['qty','Количество'],['unit','Ед.'],['id','ID (не менять)'],['docId','ID документа'],['lineId','ID строки'],['itemId','ID товара'],['batchId','ID партии'],['at','Когда'],['op','Операция']]},
  sfiles: { title: 'Склад: декларации', key: 'id', cols: [
    ['name','Файл'],['itemName','Товар'],['batchName','Партия'],['by','Кто'],['at','Когда'],['mime','Тип'],['size','Размер'],['id','ID (не менять)'],['itemId','ID товара'],['batchId','ID партии'],['file','ID файла на Диске'],['op','Операция'],['goods','Что в декларации'],['num','№ декларации'],['validTo','Действует до'],['maker','Изготовитель'],['note','Комментарий'],['items','Товары склада (ID)'],['prods','Позиции документов (ID)']]},
  sacts: { title: 'Склад: инвентаризация', key: 'id', cols: [['at','Когда'],['by','Кто'],['diff','Расхождений'],['rows','Строки акта (не редактировать)'],['id','ID (не менять)'],['op','Операция']]},
  slog: { title: 'Склад: история', key: 'id', cols: [
    ['at','Когда'],['by','Кто'],['action','Действие'],['object','Объект'],['before','Было'],['after','Стало'],['reason','Причина'],['id','ID'],['docId','ID документа'],['batchId','ID партии'],['itemId','ID товара'],['op','Операция']]},
  sops: { title: 'Склад: операции (служебный)', key: 'id', cols: [['id','ID запроса'],['at','Когда'],['by','Кто'],['kind','Операция'],['status','Статус'],['data','Данные (не редактировать)']]},
  mail: { title: 'Почта', key: 'id', cols: [
    ['date','Дата'],['box','Ящик'],['fromName','От кого'],['from','Адрес отправителя'],['to','Кому'],['subject','Тема'],['snippet','Начало письма'],['attsText','Вложения'],
    ['read','Прочитано'],['ans','Ответили'],['dir','Папка'],['id','ID (не менять)'],['acc','ID ящика'],['uid','UID'],['msgid','Message-ID'],['refs','References'],['inrep','In-Reply-To'],
    ['cc','Копия'],['replyTo','Ответ на адрес'],['atts','Вложения (не редактировать)'],['body','Файл письма на Диске'],['order','Заявка (не редактировать)'],['by','Кто'],['at','Когда']]},
  mailtags: { title: 'Почта: отправители', key: 'id', cols: [
    ['id','Адрес отправителя'],['kind','Кто это (cus — заказчик, no — не заказчик, spam — спам)'],['customerName','Заказчик'],['customerId','ID заказчика'],['by','Кто отметил'],['at','Когда']]},
  vprices: { title: 'Цены поставщиков', key: 'id', cols: [
    ['date','Дата прайса'],['vendor','Поставщик'],['name','Товар как в прайсе'],['unit','Ед.'],['price','Цена'],['productName','Товар на сайте'],
    ['id','ID (не менять)'],['listId','ID прайса'],['productId','ID товара'],['note','Примечание'],['by','Кто загрузил'],['at','Когда']]},
  drafts: { title: 'Черновики', key: 'id', cols: [
    ['updated','Изменён'],['kind','Вид'],['title','Что'],['sum','Сумма'],['byName','Кто начал'],['lastBy','Кто изменил последним'],['created','Создан'],
    ['id','ID (не менять)'],['data','Данные черновика (не редактировать)']]},
  cakts: { title: 'Акты заказчиков', key: 'id', cols: [
    ['customerName','Заказчик'],['name','Файл'],['month','За месяц'],['by','Кто загрузил'],['at','Когда'],['mime','Тип'],['size','Размер'],['id','ID (не менять)'],['customerId','ID заказчика'],['file','ID файла на Диске']]},
  journal: { title: 'Журнал', key: 'id', cols: [
    ['date','Дата'],['number','Номер'],['supplierName','Поставщик'],['customerName','Заказчик'],['sum','Сумма'],
    ['updated','Изменён'],['id','ID'],['supplierId','ID поставщика'],['customerId','ID заказчика'],['snap','Данные документа (не редактировать)']]}
};

/* ДОСТУП К GOOGLE ДИСКУ (для фото задач и «Моего прайса»).
 * Один раз: вверху выберите функцию «authorize» → «Выполнить» → «Предоставить доступ» → ваш аккаунт →
 * «Дополнительно» → «Перейти к проекту» → «Разрешить». Потом «Развернуть» → «Управление развёртываниями» → карандаш → «Новая версия». */
function authorize() {
  DriveApp.getRootFolder().getName();
  UrlFetchApp.fetch('https://generativelanguage.googleapis.com/', { muteHttpExceptions: true });   // доступ в интернет — для чтения сканов заявок (Gemini)
  ScriptApp.getOAuthToken();   // декларации Word/Excel → PDF через Google Диск
  ScriptApp.getProjectTriggers();   // расписание: Озон-помощник каждые 6 часов, ночной смотритель
  const f = photoFolder_();
  Logger.log('Доступ к Диску есть. Папка для фото: ' + f.getName());
  return 'ok';
}

/* ---------- резервные копии всей таблицы на Google Диске ----------
   Каждую ночь (триггер «backupNightly», ставится один раз) и при первом заходе на сайт за сутки (backupTick) —
   копия всей таблицы в папку «Документы ФД — резервные копии». Хранятся 30 последних + по одной за каждый из 12 месяцев. */
const BK_DAYS = 30, BK_MONTHS = 12;
function bkFolder_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('bkFolder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  const f = DriveApp.createFolder('Документы ФД — резервные копии'); pr.setProperty('bkFolder', f.getId()); return f;
}
function backupMake_(why) {
  const ss = SpreadsheetApp.getActive(), tz = Session.getScriptTimeZone() || 'Europe/Moscow', now = new Date();
  const name = 'Документы ФД — копия ' + Utilities.formatDate(now, tz, 'yyyy-MM-dd HH-mm') + (why ? ' (' + why + ')' : '');
  const f = DriveApp.getFileById(ss.getId()).makeCopy(name, bkFolder_());
  PropertiesService.getScriptProperties().setProperty('bkLast', now.toISOString());
  try { bkPrune_(); } catch (x) {}
  return f;
}
function bkList_() { const out = [], it = bkFolder_().getFiles(); while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) out.push(f); } return out.sort((a, b) => b.getDateCreated() - a.getDateCreated()); }
function bkPrune_() {
  const L = bkList_(), keep = {}, months = {}; L.slice(0, BK_DAYS).forEach(f => keep[f.getId()] = 1);
  L.forEach(f => { const m = Utilities.formatDate(f.getDateCreated(), 'UTC', 'yyyy-MM'); if (!months[m] && Object.keys(months).length < BK_MONTHS) { months[m] = 1; keep[f.getId()] = 1; } });
  L.forEach(f => { if (!keep[f.getId()]) f.setTrashed(true); });   /* в корзине Диска ещё 30 дней */
}
/* для ночного триггера: «Триггеры» → функция backupNightly → «Время» → «Таймер на день» → 3–4 ночи */
function backupNightly() { PropertiesService.getScriptProperties().setProperty('bkNight', new Date().toISOString()); backupMake_('ночная'); }
function backup_(p, me) {
  const pr = PropertiesService.getScriptProperties(), last = pr.getProperty('bkLast') || '';
  if (p.action === 'backupTick') {   /* кто бы ни зашёл: если копии не было больше 20 часов — сделать */
    if (last && Date.now() - Date.parse(last) < 20 * 3600000) return { ok: true, last: last };
    /* стоит ночной триггер (была ночная копия за 30 часов) — днём копию не делаем: она занимала таблицу у всех («Google Таблица не ответила за 45 секунд») */
    const night = pr.getProperty('bkNight') || ''; if (night && Date.now() - Date.parse(night) < 30 * 3600000) return { ok: true, last: last };
    /* без общей блокировки: копия только читает таблицу; от двух копий сразу — отметка «делаю» на 10 минут */
    const run = +(pr.getProperty('bkRun') || 0); if (Date.now() - run < 600000) return { ok: true, last: last, busy: true };
    pr.setProperty('bkRun', String(Date.now()));
    try { backupMake_('автоматическая'); return { ok: true, last: pr.getProperty('bkLast'), made: true }; } finally { pr.deleteProperty('bkRun'); }
  }
  if (!me.admin) return { ok: false, error: 'forbidden' };
  if (p.action === 'backupNow') { const f = backupMake_('вручную, ' + me.name); log_(me, [{ action: 'Данные', text: 'Сделана резервная копия таблицы: ' + f.getName() }]); }
  return { ok: true, last: pr.getProperty('bkLast') || '', folder: bkFolder_().getUrl(),
    list: bkList_().map(f => ({ id: f.getId(), name: f.getName(), at: f.getDateCreated().toISOString(), size: f.getSize(), url: f.getUrl() })) };
}

/* скан/фото заявки → Gemini (Google) переписывает её в JSON; товары и цены потом подбирает сам сайт.
   Ключ — в свойствах скрипта GEMINI_KEY (вставляется на сайте админом), в репозитории его нет. */
const AI_PROMPT_ = [
  'Это заявка заказчика на поставку продуктов (скан или фото). Перепиши её в JSON строго по тому, что написано, ничего не придумывай.',
  'Формат: {"customer":"заказчик как написано","inn":"ИНН заказчика или пусто","contract":"номер и дата договора/контракта как написано","request":"номер и дата заявки",',
  '"date":"дата ПОСТАВКИ в виде ДД.ММ.ГГГГ (не дата заявки и не дата договора; если не указана — пусто)","address":"адрес поставки (если адресов несколько — первый)","supplier":"поставщик, если указан",',
  '"columns":["названия колонок количества, если их несколько, например Бюджет, ОМС, Внебюджет; иначе пустой список"],',
  '"items":[{"name":"наименование товара как написано","unit":"единица (кг, шт, уп...)","price":цена за единицу числом или null,',
  '"qty":количество числом (если колонок количества несколько — итого) или null,"qtys":{"название колонки":количество числом} или null,',
  '"qty_text":"количество как написано, если это не число в кг/шт (например 2 кор, 1 уп)","unsure":true если плохо видно, исправлено от руки или сомневаешься,',
  '"address":"адрес поставки ЭТОЙ строки — если в заявке несколько адресов (отдельные блоки или таблицы «Адрес поставки: …», колонка адреса), иначе пусто"}]}',
  'Правила: строку «Итого» и «Итого по адресу» не включай; адрес пиши без телефона и контактов, одинаково для всех строк одного блока; строки с нулевым или пустым количеством не включай; десятичные числа с точкой; если значение исправлено от руки — бери исправленное и ставь unsure:true.'
].join('\n');
/* накладная поставщика (приход на склад) */
const AI_PROMPT_IN_ = [
  'Это накладная (чек, счёт, ТОРГ-12, УПД) от поставщика на купленные продукты — скан или фото. Перепиши её в JSON строго по тому, что написано, ничего не придумывай.',
  'Формат: {"supplier":"продавец/поставщик как написано (ИП, ООО…)","number":"номер документа","date":"дата документа ДД.ММ.ГГГГ","total":итоговая сумма числом или null,',
  '"items":[{"name":"наименование как написано","unit":"единица (кг, шт, уп…)","qty":количество числом,"price":цена за единицу числом или null,"sum":сумма строки числом или null,"unsure":true если плохо видно или исправлено от руки}]}',
  'Правила: строки «Итого», «Всего», «НДС» не включай; «Мест» — это не количество; десятичные числа с точкой; пробелы и апострофы в числах убери (2\'500.00 → 2500).'
].join('\n');
/* прайс-лист другого поставщика (Code.gs ≥ 39) — коротко, массивами, чтобы влезали длинные прайсы */
const AI_PROMPT_PRICE_ = [
  'Это прайс-лист поставщика продуктов (фрукты, овощи, сухофрукты, бакалея и т. п.) — файл, скан или фото. Перепиши товары и цены в JSON строго по тексту, ничего не придумывай.',
  'Формат: {"supplier":"название поставщика как написано (если есть)","date":"дата прайса ДД.ММ.ГГГГ или пусто","items":[["наименование как написано","единица (кг, шт, уп, ящ…)",цена за единицу числом,"раздел прайса"]]}',
  'Правила: каждая позиция — массив из четырёх значений; четвёртое — заголовок раздела прайса, под которым стоит строка, как написан («Овощи свежие», «Консервация»), нет разделов — пустая строка; если цен несколько (опт/розница, нал/безнал) — бери самую первую оптовую; без цены не включай; заголовки разделов, «Итого» и пустые строки отдельными позициями не включай; десятичные числа с точкой; пробелы в числах убери; страну/сорт/калибр оставь в названии.'
].join('\n');
/* категории товаров (Code.gs ≥ 48): сайт присылает свои категории и пронумерованный список товаров, ИИ раскладывает */
const AI_PROMPT_CAT_ = [
  'Разложи товары продуктового поставщика (фрукты, овощи, сухофрукты, бакалея, консервы и т. п.) по категориям сайта. На входе — список категорий сайта и пронумерованный список товаров, у некоторых в скобках раздел прайса.',
  'Ответь только JSON: {"c":[[номер товара,"название категории"]]} — по одной паре на каждый товар, ни одного не пропускай.',
  'Правила: бери категорию из списка сайта, название — точно как в списке; консервы, маринады, соленья, оливки, джемы в банках — консервы/соленья; всё замороженное — замороженная продукция; крупы, мука, макароны, сахар, соль, специи, масло, соусы — бакалея, если нет более подходящей; орехи и сухофрукты — свои категории, если они есть в списке. Если ни одна категория из списка не подходит по смыслу — предложи одну новую короткую категорию по-русски (например «Напитки», «Молочная продукция») и дай её всем похожим товарам; новых категорий не больше пяти. Если товар совсем непонятный — пустая строка.'
].join('\n');
/* декларация о соответствии / сертификат */
const AI_PROMPT_DECL_ = [
  'Это декларация о соответствии ЕАЭС (или сертификат) на пищевую продукцию — скан или фото. Перепиши в JSON строго по тексту, ничего не придумывай.',
  'Формат: {"number":"регистрационный номер декларации как написано (например ЕАЭС N RU Д-RU.РА01.В.12345/24)","validTo":"срок действия «по» или «до» в виде ДД.ММ.ГГГГ или пусто",',
  '"maker":"изготовитель (кратко, как написано)","applicant":"заявитель (кратко)","goods":["каждый вид продукции отдельно, коротко и в именительном падеже, например Огурцы свежие, Томаты свежие"]}',
  'Правила: в goods только сами продукты, без ГОСТ, ТР ТС и кодов ТН ВЭД; если перечислено через запятую — разбей на отдельные строки.'
].join('\n');
/* Настройки ИИ — свойство скрипта AI_CFG (JSON), меняет Даниил на сайте: «Данные» → «ИИ».
   model / fallback — модели Gemini; extra — дополнительные указания к каждой инструкции; off — что выключено;
   who — кто может пользоваться (all / nodriver / office); maxMb — размер файла; limit — запросов в день (0 — без лимита). */
const AI_KINDS_ = { order: 'Заявки заказчиков', in: 'Накладные прихода на склад', decl: 'Декларации', price: 'Прайсы поставщиков', cat: 'Категории товаров' };
const AI_DEF_ = { model: 'gemini-flash-latest', fallback: 'gemini-3.8-flash', who: 'all', maxMb: 13, limit: 0 };
function aiPrompt_(k) { return k === 'in' ? AI_PROMPT_IN_ : k === 'decl' ? AI_PROMPT_DECL_ : k === 'price' ? AI_PROMPT_PRICE_ : k === 'cat' ? AI_PROMPT_CAT_ : AI_PROMPT_; }
function aiCfgGet_() {
  const pr = PropertiesService.getScriptProperties(); let c = {};
  try { c = JSON.parse(pr.getProperty('AI_CFG') || '{}') || {}; } catch (e) { c = {}; }
  const o = { model: String(c.model || pr.getProperty('GEMINI_MODEL') || AI_DEF_.model), fallback: c.fallback === undefined ? AI_DEF_.fallback : String(c.fallback || ''),
    cf: c.cf !== false, who: /^(all|nodriver|office)$/.test(c.who) ? c.who : AI_DEF_.who, maxMb: Math.min(13, Math.max(1, +c.maxMb || AI_DEF_.maxMb)), limit: Math.max(0, Math.floor(+c.limit || 0)), extra: {}, off: {} };
  Object.keys(AI_KINDS_).forEach(k => { o.extra[k] = String((c.extra || {})[k] || ''); o.off[k] = !!(c.off || {})[k]; });
  return o;
}
function aiDay_() { const tz = Session.getScriptTimeZone() || 'Europe/Moscow'; return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'); }
function aiStatGet_() { let s = {}; try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty('AI_STAT') || '{}') || {}; } catch (e) { s = {}; }
  const d = aiDay_(); if (s.d !== d) { s.d = d; s.n = 0; s.tok = 0; s.err = 0; } if (s.m !== d.slice(0, 7)) { s.m = d.slice(0, 7); s.mn = 0; s.mtok = 0; } s.log = s.log || []; return s; }
function aiStatAdd_(e) {   // счётчики и последние 20 запросов; если таблица занята — просто не считаем этот раз
  const lock = LockService.getScriptLock(); if (!lock.tryLock(3000)) return;
  try { const s = aiStatGet_(); if (!e.x) { s.n++; s.mn++; s.tok += e.t || 0; s.mtok += e.t || 0; if (!e.ok) s.err++; }   // x — отказ на нашей стороне, в Google не ходили
    s.log.unshift(e); s.log = s.log.slice(0, 20); PropertiesService.getScriptProperties().setProperty('AI_STAT', JSON.stringify(s)); } finally { lock.releaseLock(); }
}
/* Два ИИ: модель «claude-…» — Claude (Anthropic, ключ CLAUDE_KEY), остальные — Google Gemini (ключ GEMINI_KEY). */
const AI_CLAUDE_DEF_ = ['claude-sonnet-5-5', 'claude-haiku-5-5'];
/* «Сначала Claude» (Code.gs ≥ 63, настройка cf, по умолчанию включена): если вставлен ключ Claude, каждый вид чтения сначала идёт в Claude
   (тратятся ежемесячные кредиты подписки Max), а модели из настроек — запасные. Голосовые, видео и фото HEIC Claude не берёт — они сразу в Gemini. */
const AI_CLAUDE_KIND_ = { order: 'claude-sonnet-5-5', in: 'claude-sonnet-5-5', decl: 'claude-sonnet-5-5', price: 'claude-sonnet-5-5', cat: 'claude-haiku-5-5' };
function aiClaudeCan_(mime, data, txt) { return !!txt || mime === 'application/pdf' || /^text\//.test(mime) || /^image\/(jpeg|png|webp|gif)$/.test(mime) && String(data || '').length <= 6.9e6; }
function aiModels_(c, kind, mime, data, txt) {
  let m = [c.model].concat(c.fallback && c.fallback !== c.model ? [c.fallback] : []);
  if (c.cf && PropertiesService.getScriptProperties().getProperty('CLAUDE_KEY')) {
    const cm = AI_CLAUDE_KIND_[kind] || AI_CLAUDE_DEF_[0];
    m = aiClaudeCan_(mime, data, txt) ? [cm].concat(m.filter(x => x !== cm)) : m.filter(x => aiProv_(x) !== 'claude');
    if (!m.length) m = [cm];
  }
  return m;
}
function aiProv_(m) { return /^claude/i.test(String(m || '')) ? 'claude' : 'gemini'; }
function aiKeyName_(prov) { return prov === 'claude' ? 'CLAUDE_KEY' : 'GEMINI_KEY'; }
function aiJson_(t) { t = String(t || '').trim().replace(/^```(json)?\s*/i, '').replace(/```\s*$/, '').trim();   // Claude иногда оборачивает JSON в ```
  const a = t.indexOf('{'), b = t.lastIndexOf('}'); return a >= 0 && b > a && (a > 0 || b < t.length - 1) ? t.slice(a, b + 1) : t; }
/* один запрос к одной модели; req = {prompt, mime?, data?, json?}; key — если проверяем ключ до сохранения */
function aiOne_(model, req, key) {
  const prov = aiProv_(model); key = key || PropertiesService.getScriptProperties().getProperty(aiKeyName_(prov));
  if (!key) return { ok: false, model: model, prov: prov, code: 0, error: prov === 'claude' ? 'не вставлен ключ Claude — «Данные» → «ИИ»' : 'nokey' };
  let url, o;
  if (prov === 'claude') {
    const c = [];
    if (req.data) {
      if (req.mime === 'application/pdf') c.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: req.data } });
      else if (/^image\/(jpeg|png|webp|gif)$/.test(req.mime)) { if (req.data.length > 6.9e6) return { ok: false, model: model, prov: prov, code: 400, error: 'Claude читает фото до 5 МБ — уменьшите фото или выберите Gemini' }; c.push({ type: 'image', source: { type: 'base64', media_type: req.mime, data: req.data } }); }
      else if (/^(audio|video)\//.test(req.mime)) return { ok: false, model: model, prov: prov, code: 400, error: 'Claude не слушает голосовые и не смотрит видео — для них нужна модель Gemini' };
      else if (/^text\//.test(req.mime)) c.push({ type: 'text', text: 'Содержимое файла:\n' + Utilities.newBlob(Utilities.base64Decode(req.data)).getDataAsString() });
      else return { ok: false, model: model, prov: prov, code: 400, error: 'Claude не читает фото HEIC — сохраните как JPG или выберите Gemini' };
    }
    c.push({ type: 'text', text: req.prompt + (req.json ? '\nОтветь только JSON, без пояснений и без ```.' : '') });
    url = 'https://api.anthropic.com/v1/messages';
    o = { method: 'post', contentType: 'application/json', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, payload: JSON.stringify({ model: model, max_tokens: 16000, messages: [{ role: 'user', content: c }] }), muteHttpExceptions: true };
  } else {
    const parts = req.data ? [{ inline_data: { mime_type: req.mime, data: req.data } }] : [];
    parts.push({ text: req.prompt });
    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
    o = { method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, payload: JSON.stringify({ contents: [{ parts: parts }], generationConfig: req.json ? { temperature: 0, responseMimeType: 'application/json' } : { temperature: 0 } }), muteHttpExceptions: true };
  }
  const r = UrlFetchApp.fetch(url, o), code = r.getResponseCode(), t = r.getContentText();
  if (code === 200) { let j; try { j = JSON.parse(t); } catch (x) { return { ok: false, model: model, prov: prov, code: 200, error: 'ИИ вернул непонятный ответ' }; }
    const txt = prov === 'claude' ? (j.content || []).map(x => x.text || '').join('') : ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(x => x.text || '').join('');
    if (!txt) return { ok: false, model: model, prov: prov, code: 200, error: 'ИИ не смог прочитать файл' };
    const u = j.usage || {}, tok = prov === 'claude' ? (u.input_tokens || 0) + (u.output_tokens || 0) : (j.usageMetadata || {}).totalTokenCount || 0;
    return { ok: true, text: req.json ? aiJson_(txt) : txt, model: model, tokens: tok, usage: prov === 'claude' ? u : null }; }
  const nm = prov === 'claude' ? 'Claude' : 'Gemini';
  let e = nm + ' не ответил (' + code + ' ' + t.slice(0, 150) + ')';
  if (code === 404) e = 'модель «' + model + '» не найдена — выберите другую в «Данные» → «ИИ»';
  else if (prov === 'claude' && /credit balance/i.test(t)) e = 'на балансе Claude закончились деньги — пополните на console.anthropic.com';
  else if (code === 429) e = prov === 'claude' ? 'Claude: слишком много запросов — попробуйте через минуту' : 'исчерпан лимит Gemini на сегодня/минуту — попробуйте позже';
  else if (code === 401 || code === 403 || code === 400 && /key|API_KEY|permission/i.test(t)) e = prov === 'claude' ? 'ключ Claude не подходит — «Данные» → «ИИ»' : 'badkey';
  else if (code >= 500) e = nm + ' перегружен — попробуйте позже';
  return { ok: false, model: model, prov: prov, code: code, error: e };
}
function aiTxtErr_(e) { return e === 'nokey' ? 'не вставлен ключ Gemini' : e === 'badkey' ? 'ключ Gemini не подходит' : e; }
/* основная модель, при сбое — запасная (если она есть) */
function aiCall_(models, req) {
  const errs = [];
  for (let i = 0; i < models.length; i++) {
    const r = aiOne_(models[i], req); if (r.ok) return r; errs.push(r);
    if (r.code === 401 || r.code === 403) continue;   // чужой ключ не мешает попробовать другой ИИ
  }
  if (errs.every(r => r.error === errs[0].error)) return { ok: false, error: errs[0].error, model: errs[0].model };   // одна и та же причина (например, нет ключа) — без повтора
  return { ok: false, model: errs[0].model, error: errs.map(r => r.model + ': ' + aiTxtErr_(r.error)).join('; ') };
}
function aiRead_(p, me) {
  const c = aiCfgGet_(), kind = AI_KINDS_[p.kind] ? p.kind : 'order';
  const no = m => { aiStatAdd_({ at: new Date().toISOString(), u: me ? me.name : '', k: kind, m: '', ok: false, e: m.slice(0, 120), t: 0, ms: 0, x: 1 }); return { ok: false, error: m }; };
  if (c.off[kind]) return no('чтение через ИИ («' + AI_KINDS_[kind] + '») выключено в настройках: «Данные» → «ИИ»');
  if (me && !me.admin && (c.who === 'office' && me.role !== 'manager' || c.who === 'nodriver' && lim_(me))) return no('Даниил выключил для вас чтение через ИИ');
  if (c.limit && aiStatGet_().n >= c.limit) return no('дневной лимит запросов к ИИ (' + c.limit + ') исчерпан — его можно поменять в «Данные» → «ИИ»');
  const mime = String(p.mime || ''), data = String(p.data || ''), txt = String(p.text || '').slice(0, 40000);   /* text — заявка текстом письма (вкладка «Почта», Code.gs ≥ 30) */
  if (!txt && !/^(application\/pdf|image\/(jpeg|png|webp|heic|heif|gif)|audio\/[\w.+-]+|video\/[\w.+-]+|text\/(plain|csv|html|xml|rtf))$/.test(mime)) return { ok: false, error: 'такой файл ИИ не читает — нужен PDF, фото, текст, голосовое или видео' };   /* Code.gs ≥ 34: голосовые, видео и текст (Gemini) */
  if (data.length > c.maxMb * 1.37e6) return { ok: false, error: 'файл больше ' + c.maxMb + ' МБ — для ИИ слишком большой' };
  const prompt = aiPrompt_(kind) + (c.extra[kind].trim() ? '\nДополнительные указания владельца (соблюдай, но формат JSON не меняй): ' + c.extra[kind].trim() : '');
  const models = aiModels_(c, kind, mime, data, txt), t0 = Date.now();
  const r = aiCall_(models, txt ? { prompt: prompt + (kind === 'cat' ? '\n\n' : p.src === 'file' ? '\n\n' + (kind === 'price' ? 'Прайс' : 'Заявка') + ' — содержимое файла «' + String(p.fname || '').slice(0, 120) + '», сайт перевёл его в текст (таблицы — через табуляцию). Текст файла:\n' : '\n\nЗаявка пришла текстом письма (файла нет). Текст письма:\n') + txt, json: true } : { prompt: prompt, mime: mime, data: data, json: true });
  aiStatAdd_({ at: new Date().toISOString(), u: me ? me.name : '', k: kind, m: r.model || models[0], ok: !!r.ok, e: r.ok ? '' : String(r.error).slice(0, 120), t: r.tokens || 0, ms: Date.now() - t0 });
  return r;
}
/* «Помощник» (Code.gs ≥ 38): один шаг разговора с Claude. Сайт присылает историю (msgs), описание инструментов (tools) и инструкцию (system);
   если Claude просит данные (tool_use) — сайт сам ищет их в своих данных и присылает следующий шаг с tool_result. Ключ — CLAUDE_KEY. */
/* сколько потрачено на «Помощника»: доллары по ценам Anthropic за 1 млн токенов (вход / выход), по месяцам и за сегодня; свойство AI_CHAT_USE */
const AI_PRICE_ = { 'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-opus-5-5': [4, 20], 'claude-haiku-5-5': [0.1, 0.5], 'claude-fable-5-2': [8, 40] };
function aiChatUse_(model, u, q) {
  const pr = PropertiesService.getScriptProperties(); let s = {}; try { s = JSON.parse(pr.getProperty('AI_CHAT_USE') || '{}') || {}; } catch (e) { s = {}; }
  const d = aiDay_(), m = d.slice(0, 7); if (s.m !== m) { s.m = m; s.usd = 0; s.n = 0; s.tin = 0; s.tout = 0; } if (s.d !== d) { s.d = d; s.dusd = 0; s.dn = 0; }
  if (model && u) { const P = AI_PRICE_[model] || [2, 10], inp = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * 0.1; let usd = (inp * P[0] + (u.output_tokens || 0) * P[1]) / 1e6;
    usd += (((u.server_tool_use || {}).web_search_requests) || 0) * 0.01;   // поиск в интернете — $10 за 1000 запросов
    s.usd = (+s.usd || 0) + usd; s.dusd = (+s.dusd || 0) + usd; s.tin = (s.tin || 0) + (u.input_tokens || 0); s.tout = (s.tout || 0) + (u.output_tokens || 0); if (q) { s.n = (s.n || 0) + 1; s.dn = (s.dn || 0) + 1; }
    s.all = (+s.all || 0) + usd; pr.setProperty('AI_CHAT_USE', JSON.stringify(s)); }
  return { m: s.m, usd: Math.round((+s.usd || 0) * 10000) / 10000, n: s.n || 0, dusd: Math.round((+s.dusd || 0) * 10000) / 10000, dn: s.dn || 0, all: Math.round((+s.all || 0) * 100) / 100 };
}
function aiChat_(p, me) {
  if (!me.admin) return { ok: false, error: 'forbidden' };
  if (p.op === 'use') return { ok: true, use: aiChatUse_() };
  const key = PropertiesService.getScriptProperties().getProperty('CLAUDE_KEY');
  if (!key) return { ok: false, error: 'nokey' };
  let msgs, tools; try { msgs = JSON.parse(p.msgs || '[]'); tools = JSON.parse(p.tools || '[]'); } catch (e) { return { ok: false, error: 'bad request' }; }
  if (!Array.isArray(msgs) || !msgs.length) return { ok: false, error: 'bad request' };
  const model = /^claude-[\w.\-]+$/.test(String(p.model || '')) ? String(p.model) : AI_CLAUDE_DEF_[0], t0 = Date.now();
  // «Умный» режим (Code.gs ≥ 66): размышления (think — сколько токенов на обдумывание), кэш инструкции и инструментов — повторные шаги в 10 раз дешевле
  const think = Math.max(0, Math.min(24000, Math.floor(+p.think || 0)));
  const body = { model: model, max_tokens: think ? think + 8000 : 8000, system: [{ type: 'text', text: String(p.system || '').slice(0, 150000), cache_control: { type: 'ephemeral' } }], messages: msgs };
  if (Array.isArray(tools) && tools.length) { body.tools = tools; const lt = tools[tools.length - 1]; if (lt && typeof lt === 'object' && !lt.type) lt.cache_control = { type: 'ephemeral' }; }
  if (think >= 1024) body.thinking = { type: 'enabled', budget_tokens: think };
  const call = b => UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, payload: JSON.stringify(b), muteHttpExceptions: true });
  let r = call(body);
  if (r.getResponseCode() === 400 && body.thinking && /thinking|budget/i.test(r.getContentText()) && !/signature/i.test(r.getContentText())) { delete body.thinking; body.max_tokens = 8000; r = call(body); }   // модель без размышлений — спрашиваем без них
  const code = r.getResponseCode(), t = r.getContentText();
  if (code === 200) { let j; try { j = JSON.parse(t); } catch (x) { return { ok: false, error: 'Claude вернул непонятный ответ' }; }
    const u = j.usage || {}, tok = (u.input_tokens || 0) + (u.output_tokens || 0), fin = j.stop_reason !== 'tool_use' && j.stop_reason !== 'pause_turn', use = aiChatUse_(model, u, fin);
    if (fin) aiStatAdd_({ at: new Date().toISOString(), u: me.name, k: 'chat', m: model, ok: true, e: '', t: tok, ms: Date.now() - t0 });
    return { ok: true, content: j.content || [], stop: j.stop_reason || '', model: model, tokens: tok, use: use }; }
  let e = 'Claude не ответил (' + code + ' ' + t.slice(0, 150) + ')';
  if (code === 404) e = 'модель «' + model + '» не найдена';
  else if (/credit balance/i.test(t)) e = 'на балансе Claude закончились деньги — пополните на console.anthropic.com';
  else if (code === 401) e = 'badkey';
  else if (code === 429 || code === 529) e = 'Claude сейчас перегружен — спросите ещё раз через минуту';
  aiStatAdd_({ at: new Date().toISOString(), u: me.name, k: 'chat', m: model, ok: false, e: e.slice(0, 120), t: 0, ms: Date.now() - t0 });
  return { ok: false, error: e };
}
function aiCfg_(p, me) {
  if (!me.admin) return { ok: false, error: 'forbidden' };
  const pr = PropertiesService.getScriptProperties(), op = String(p.op || 'get'), keyOk = k => /^[\w.\-]{20,}$/.test(k);
  if (op === 'set') {
    const c = p.cfg || {}, o = {}, okModel = m => /^[\w.\-]{1,80}$/.test(m);
    o.model = String(c.model || '').trim().replace(/^models\//, ''); if (!okModel(o.model)) return { ok: false, error: 'неверное название основной модели' };
    if (!pr.getProperty(aiKeyName_(aiProv_(o.model))) && !(c.cf !== false && pr.getProperty('CLAUDE_KEY'))) return { ok: false, error: 'сначала вставьте ключ ' + (aiProv_(o.model) === 'claude' ? 'Claude' : 'Gemini') + ' для основной модели' };
    o.fallback = String(c.fallback || '').trim().replace(/^models\//, ''); if (o.fallback && !okModel(o.fallback)) return { ok: false, error: 'неверное название запасной модели' };
    o.cf = c.cf !== false; o.who = /^(all|nodriver|office)$/.test(c.who) ? c.who : 'all'; o.maxMb = Math.min(13, Math.max(1, +c.maxMb || 13)); o.limit = Math.max(0, Math.min(100000, Math.floor(+c.limit || 0)));
    o.extra = {}; o.off = {}; Object.keys(AI_KINDS_).forEach(k => { o.extra[k] = String((c.extra || {})[k] || '').slice(0, 2000); o.off[k] = !!(c.off || {})[k]; });
    pr.setProperty('AI_CFG', JSON.stringify(o)); pr.deleteProperty('GEMINI_MODEL');
  }
  const prov = p.prov === 'claude' ? 'claude' : 'gemini', pn = prov === 'claude' ? 'Claude' : 'Gemini';
  if (op === 'key') { const k = String(p.gkey || '').trim(); if (!keyOk(k)) return { ok: false, error: 'это не похоже на ключ ' + pn }; pr.setProperty(aiKeyName_(prov), k); }
  if (op === 'delKey') pr.deleteProperty(aiKeyName_(prov));
  if (op === 'reset') pr.deleteProperty('AI_CFG');
  if (op === 'resetStat') pr.deleteProperty('AI_STAT');
  if (op === 'test') {   // короткий запрос без файла: подходит ли ключ и отвечает ли модель этого ИИ
    const k = String(p.gkey || '').trim(); if (k && !keyOk(k)) return { ok: false, error: 'это не похоже на ключ ' + pn };
    const cm = aiCfgGet_(), m = String(p.model || '').trim().replace(/^models\//, '') || ([cm.model, cm.fallback].find(x => x && aiProv_(x) === prov) || (prov === 'claude' ? AI_CLAUDE_DEF_[1] : AI_DEF_.model));
    if (aiProv_(m) !== prov) return { ok: false, error: 'модель «' + m + '» не от ' + pn };
    const t0 = Date.now(), r = aiOne_(m, { prompt: 'Ответь одним словом: работает' }, k);
    return r.ok ? { ok: true, model: r.model, ms: Date.now() - t0, text: String(r.text).trim().slice(0, 60) } : { ok: false, error: r.error };
  }
  if (op === 'models') {   // модели обоих ИИ, у которых есть ключ
    const out = [], errs = [];
    ['gemini', 'claude'].forEach(pv => {
      const k = (pv === prov && String(p.gkey || '').trim()) || pr.getProperty(aiKeyName_(pv)); if (!k) return;
      const r = pv === 'claude' ? UrlFetchApp.fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01' }, muteHttpExceptions: true })
        : UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': k }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) { errs.push((pv === 'claude' ? 'Claude' : 'Gemini') + ': ' + (/^(400|401|403)$/.test(String(r.getResponseCode())) ? 'ключ не подходит' : 'не ответил (' + r.getResponseCode() + ')')); return; }
      let j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) { }
      if (pv === 'claude') (j.data || []).forEach(x => { if (/^claude/.test(x.id || '')) out.push({ id: x.id, name: x.display_name || '', prov: 'claude' }); });
      else (j.models || []).filter(x => (x.supportedGenerationMethods || []).indexOf('generateContent') >= 0 && /gemini/i.test(x.name || ''))
        .forEach(x => out.push({ id: String(x.name).replace(/^models\//, ''), name: x.displayName || '', prov: 'gemini' }));
    });
    if (!out.length && errs.length) return { ok: false, error: errs.join('; ') };
    return { ok: true, models: out, warn: errs.join('; ') };
  }
  const key = pr.getProperty('GEMINI_KEY') || '', ck = pr.getProperty('CLAUDE_KEY') || '', s = aiStatGet_();
  return { ok: true, hasKey: !!key, mask: key ? '…' + key.slice(-4) : '', cKey: !!ck, cMask: ck ? '…' + ck.slice(-4) : '', claudeDef: AI_CLAUDE_DEF_, claudeKind: AI_CLAUDE_KIND_, cfg: aiCfgGet_(), def: AI_DEF_, kinds: AI_KINDS_,
    prompts: { order: AI_PROMPT_, in: AI_PROMPT_IN_, decl: AI_PROMPT_DECL_, price: AI_PROMPT_PRICE_, cat: AI_PROMPT_CAT_ }, stat: { d: s.d, n: s.n, tok: s.tok, err: s.err, m: s.m, mn: s.mn, mtok: s.mtok }, log: s.log };
}

function doGet(e)  { return out_(handle_(Object.assign({}, e && e.parameter))); }
function doPost(e) { let p = {}; try { p = JSON.parse(e.postData.contents); } catch (x) {} return out_(handle_(p)); }
function out_(o)   { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* кто вошёл: имя + пароль; старые версии страницы присылают только пароль администратора */
function auth_(p) {
  const name = String(p.user || ''), key = String(p.key || '');
  const mk = n => ({ name: n, role: USERS[n].role, admin: USERS[n].role === 'admin', docs: USERS[n].docs === true, oz: USERS[n].role !== 'admin' && (USERS[n].oz === true || OZ_VIEW_.indexOf(n) >= 0) });
  if (name) { const u = USERS[name]; return (u && key === u.pass) ? mk(name) : null; }
  for (const n in USERS) if (USERS[n].role === 'admin' && key === USERS[n].pass) return mk(n);
  return null;
}

/* сотрудник склада (staff): новый документ — только по ценам прайса; существующий — меняется только количество */
/* staff без docs:true — ограниченный (только цены прайса и количество); staff с docs:true редактирует документы полностью */
function lim_(me) { return me.role === 'staff' && !me.docs; }

/* ---------- черновики документов (вкладки «Новый документ» и «Заявка») ----------
   Строка = незаконченный документ: накладная из формы, документы из файлов или заявка. Сохраняет сайт сам (через 1–2 с после правки).
   Водитель (staff без docs) видит и меняет только свои; остальные — все. Последняя запись побеждает. Старше 90 дней — удаляются при записи. */
/* личные настройки пишутся целиком с разных устройств — «Мои задачи» сливаем, чтобы старое устройство их не стёрло
   (у задачи u — время правки, удаление — отметка tdel {id: время}); то же правило, что tkMerge на сайте */
/* новый сайт (метка _ozs) меняет настройки Озона только через ozon/prefsSet — при сохранении всех настроек берём Озон из таблицы */
function prefsOzKeep_(oldS, newS) {
  let a, b; try { a = JSON.parse(newS || '{}') || {}; b = JSON.parse(oldS || '{}') || {}; } catch (e) { return newS; }
  if (!a._ozs) return newS;
  Object.keys(a).forEach(k => { if (/^oz/.test(k)) delete a[k]; }); Object.keys(b).forEach(k => { if (/^oz/.test(k)) a[k] = b[k]; });
  return JSON.stringify(a).slice(0, 45000);
}
function prefsMerge_(oldS, newS) {
  let a, b; try { a = JSON.parse(newS || '{}') || {}; b = JSON.parse(oldS || '{}') || {}; } catch (e) { return String(newS || '').slice(0, 45000); }
  const del = Object.assign({}, b.tdel || {}); Object.keys(a.tdel || {}).forEach(k => { if (!(del[k] >= a.tdel[k])) del[k] = a.tdel[k]; });
  const lim = Date.now() - 90 * 864e5; Object.keys(del).forEach(k => { if (del[k] < lim) delete del[k]; });
  const A = Array.isArray(a.tasks) ? a.tasks : [], B = Array.isArray(b.tasks) ? b.tasks : [], m = {}, ord = [];
  B.forEach(x => { if (x && x.id) m[x.id] = x; });
  A.forEach(x => { if (!x || !x.id) return; const y = m[x.id]; if (!y || (+x.u || 0) >= (+y.u || 0)) m[x.id] = x; });
  B.filter(x => x && x.id && !A.some(y => y && y.id === x.id)).forEach(x => ord.push(x.id)); A.forEach(x => { if (x && x.id && ord.indexOf(x.id) < 0) ord.push(x.id); });
  a.tasks = ord.map(id => m[id]).filter(x => x && !((del[x.id] || 0) > (+x.u || 0))); a.tdel = del;
  return JSON.stringify(a).slice(0, 45000);
}
/* «Цены поставщиков» (Code.gs ≥ 39): прайсы других поставщиков — строка на позицию, прайс = listId. Только admin и manager.
   op: list / put {rows} (дописать или заменить по id) / del {listId}. На закупку и прибыль не влияет — только для сравнения цен. */
function vprices_(p, me) {
  if (me.role === 'staff') return { ok: false, error: 'forbidden' };
  const op = String(p.op || 'list');
  if (op === 'list') return { ok: true, rows: read_('vprices') };
  if (op !== 'put' && op !== 'del') return { ok: false, error: 'unknown op' };
  let rows; try { rows = op === 'put' ? JSON.parse(p.rows || '[]') : []; } catch (e) { return { ok: false, error: 'bad request' }; }
  if (op === 'put' && (!Array.isArray(rows) || !rows.length || rows.length > 3000)) return { ok: false, error: 'bad rows' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    let cur = read_('vprices');
    if (op === 'del') { const lid = String(p.listId || ''); if (!lid) return { ok: false, error: 'bad id' }; const n = cur.length, gone = cur.filter(r => r.listId === lid);
      cur = cur.filter(r => r.listId !== lid); if (cur.length !== n) { write_('vprices', cur); log_(me, [{ action: 'Цены поставщиков', text: 'Удалён прайс ' + (gone[0] ? gone[0].vendor + ' от ' + gone[0].date : lid) + ' (' + gone.length + ' поз.)' }]); } return { ok: true, n: n - cur.length }; }
    const pn = {}, now = new Date().toISOString(), idx = {}; read_('products').forEach(x => pn[x.id] = x.name);
    cur.forEach((r, i) => idx[r.id] = i);
    rows.forEach(r => { const id = String(r.id || ''); if (!/^[\w:\-]{3,80}$/.test(id)) return;
      const o = { id: id, listId: String(r.listId || '').slice(0, 80), date: String(r.date || '').slice(0, 10), vendor: String(r.vendor || '').slice(0, 120), name: String(r.name || '').slice(0, 300),
        unit: String(r.unit || '').slice(0, 20), price: String(r.price == null ? '' : r.price).slice(0, 20), productId: String(r.productId || '').slice(0, 80), productName: pn[r.productId] || '',
        note: String(r.note || '').slice(0, 300), by: me.name, at: now };
      if (idx[id] != null) cur[idx[id]] = o; else { idx[id] = cur.length; cur.push(o); } });
    write_('vprices', cur);
    const f = rows[0] || {}; log_(me, [{ action: 'Цены поставщиков', text: 'Прайс ' + (f.vendor || '') + ' от ' + (f.date || '') + ': ' + rows.length + ' поз.' }]);
    return { ok: true, n: rows.length };
  } finally { lock.releaseLock(); }
}
function drafts_(p, me) {
  const op = String(p.op || 'list'), all = !lim_(me), mine = r => r.byName === me.name;
  if (op === 'list') return { ok: true, list: read_('drafts').filter(r => all || mine(r)) };
  if (op !== 'put' && op !== 'del') return { ok: false, error: 'unknown op' };
  const id = String(p.id || (p.row && p.row.id) || '');
  if (!/^[\w:\-]{3,80}$/.test(id)) return { ok: false, error: 'bad id' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    let rows = read_('drafts'); const i = rows.findIndex(r => r.id === id), cur = i >= 0 ? rows[i] : null;
    if (cur && !all && !mine(cur)) return { ok: false, error: 'forbidden' };
    if (op === 'del') { if (i >= 0) { rows.splice(i, 1); write_('drafts', rows); } return { ok: true }; }
    const r = p.row || {}, data = String(r.data || '');
    if (data.length > 49000) return { ok: false, error: 'big' };
    const now = new Date().toISOString(), old = new Date(Date.now() - 90 * 864e5).toISOString();
    const o = { id: id, kind: String(r.kind || '').slice(0, 20), title: String(r.title || '').slice(0, 300), sum: String(r.sum || '').slice(0, 20),
      byName: cur ? cur.byName : me.name, created: cur ? cur.created : now, lastBy: me.name, updated: now, data: data };
    if (i >= 0) rows[i] = o; else rows.push(o);
    rows = rows.filter(x => x.id === id || String(x.updated || '') >= old);
    write_('drafts', rows); return { ok: true, row: o };
  } finally { lock.releaseLock(); }
}

function staffOk_(e) {
  let ns; try { ns = JSON.parse(e.snap || '{}'); } catch (x) { return false; }
  if (!ns || !ns.dr) return false;
  const old = read_('journal').find(r => r.id === e.id), nm = ns.meta || {};
  if (old) {
    let os; try { os = JSON.parse(old.snap || '{}'); } catch (x) { return false; }
    const om = os.meta || {}, a = os.dr || {}, b = ns.dr;
    if (String(om.arch || '') !== String(nm.arch || '') || om.batch !== nm.batch) return false;
    if (JSON.stringify(os.s) !== JSON.stringify(ns.s) || JSON.stringify(os.c) !== JSON.stringify(ns.c)) return false;
    if (['supplierId', 'customerId', 'branchId', 'contractId', 'number', 'date', 'basis', 'ship'].some(k => String(a[k] || '') !== String(b[k] || ''))) return false;
    const la = a.lines || [], lb = b.lines || [];
    if (la.length !== lb.length) return false;
    for (let i = 0; i < la.length; i++) if (String(la[i].productId) !== String(lb[i].productId) || String(la[i].name || '') !== String(lb[i].name || '') || Math.abs((+la[i].price || 0) - (+lb[i].price || 0)) > 0.0001) return false;
    return String(old.number) === String(e.number) && String(old.date) === String(e.date);
  }
  if (nm.arch) return false;
  const pm = {}; read_('prices').forEach(r => pm[r.customerId + '|' + r.productId] = +String(r.price).replace(/[\s\u00a0]/g, '').replace(',', '.'));
  return (ns.dr.lines || []).filter(l => +l.qty > 0).every(l => { const v = pm[ns.dr.customerId + '|' + l.productId]; return v != null && Math.abs(v - (+l.price || 0)) < 0.006; });
}

// Optional private EIS template, filled only in the owner's delivered Code.gs.
// Never commit a real contract template to the public repository.
const EIS_INITIAL = null;
function seedEis_() {
  if (!EIS_INITIAL) return;
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('eis_initial_v1')) return;
  const c=read_('contracts').find(r=>r.id===EIS_INITIAL.id && r.customerId===EIS_INITIAL.customerId && r.supplierId===EIS_INITIAL.supplierId);
  if(!c) return;
  if(!c.eis)upsertList_('contracts',{upsert:[Object.assign({},c,{eis:JSON.stringify(EIS_INITIAL.config)})]});
  props.setProperty('eis_initial_v1','1');
}
/* ===================== БАНК: поступления из Т-Бизнеса (T-API, только чтение выписки) =====================
   Токены — свойство скрипта TB_KEYS = {ID поставщика: {k: токен, acc: [счета], last: время, err: ''}}; сайт видит только последние 4 знака.
   Операции «приход» пишутся на лист «Поступления (банк)» один раз (по ID операции), дальше статус меняет только сайт (op: 'set'). */
const TB_URL = 'https://business.tbank.ru/openapi';
function tbKeys_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('TB_KEYS') || '{}') || {}; } catch (e) { return {}; } }
function tbKeysSet_(o) { PropertiesService.getScriptProperties().setProperty('TB_KEYS', JSON.stringify(o)); }
/* посредник в России (Яндекс Облако, dev/tbank-proxy/index.js): Google до Т-Бизнеса не достаёт — «Ошибка SSL». Свойство TB_PROXY = {url, key} */
function tbProxy_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('TB_PROXY') || 'null'); } catch (e) { return null; } }
function tbViaProxy_(px, path, token) {
  const r = UrlFetchApp.fetch(px.url, { method: 'post', contentType: 'application/json', headers: { 'X-Proxy-Key': px.key }, payload: JSON.stringify({ path, token: token || '' }), muteHttpExceptions: true });
  const c = r.getResponseCode(), t = r.getContentText(); let j = {}; try { j = JSON.parse(t) || {}; } catch (e) { j = {}; }
  if (c === 403) throw new Error('посредник не принял секрет — проверьте, что секрет на сайте совпадает с переменной SECRET в Яндекс Облаке');
  if (c === 404) throw new Error('посредник не найден по ссылке — проверьте ссылку и что функция «публичная»');
  if (c >= 300) throw new Error('посредник: ' + (j.error || ('ответ ' + c + ' ' + t.slice(0, 150))));
  return { code: +j.code || 0, text: String(j.body || ''), ping: j.proxy };
}
function tbGet_(path, token) {
  const px = tbProxy_(); let code, t;
  if (px && px.url) { const r = tbViaProxy_(px, path, token); code = r.code; t = r.text; }
  else {
    const o = { method: 'get', headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' }, muteHttpExceptions: true };
    let r;
    try { r = UrlFetchApp.fetch(TB_URL + path, o); }
    catch (e) {   /* у банка сертификат Минцифры — если Google ему не доверяет, повторяем без проверки сертификата (запрос только на чтение) */
      if (!/ssl|certif|сертиф|handshake/i.test(String(e))) throw e;
      o.validateHttpsCertificates = false;
      try { r = UrlFetchApp.fetch(TB_URL + path, o); } catch (e2) { throw new Error('Google не может соединиться с Т-Бизнесом (' + String(e2.message || e2).slice(0, 80) + ') — нужен посредник в России: «Подключение банка» → «Посредник»'); } }
    code = r.getResponseCode(); t = r.getContentText();
  }
  if (code === 401 || code === 403) throw new Error('банк не принял токен (' + code + '): проверьте, что токен действующий и в нём включён доступ «Счета и выписки», без ограничения по IP');
  if (code === 429) throw new Error('банк просит подождать (слишком много запросов) — попробуйте через минуту');
  if (code >= 300 || !code) throw new Error('ответ банка ' + code + ': ' + t.slice(0, 200));
  try { return JSON.parse(t); } catch (e) { throw new Error('банк ответил не JSON'); }
}
function tbAccounts_(token) {
  const j = tbGet_('/api/v4/bank-accounts', token), L = Array.isArray(j) ? j : (j.accounts || j.items || []);
  return L.filter(a => a && /^\d{20}$/.test(String(a.accountNumber || '')) && (!a.currency || String(a.currency) === '643' || String(a.currency) === 'RUB'))
    .map(a => String(a.accountNumber));
}
function tbOps_(token, acc, fromIso) {
  const out = []; let cursor = '', guard = 0;
  do {
    const q = '/api/v1/statement?accountNumber=' + acc + '&from=' + encodeURIComponent(fromIso) + '&operationStatus=Transaction&limit=1000' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const j = tbGet_(q, token); (j.operations || []).forEach(o => out.push(o)); cursor = j.nextCursor || '';
  } while (cursor && ++guard < 30);
  return out;
}
function tbRow_(o, sid, acc, sn) {
  const cp = o.counterParty || o.payer || {}, amt = o.accountAmount != null ? o.accountAmount : o.operationAmount != null ? o.operationAmount : o.rubleAmount;
  const dt = String(o.operationDate || o.date || ''), d = dt ? Utilities.formatDate(new Date(dt), 'Europe/Moscow', 'yyyy-MM-dd') : '';
  return { id: 'tb-' + String(o.operationId), opId: String(o.operationId), date: d, supplierId: sid, supplierName: sn[sid] || '', account: acc, sum: String(Math.round((+amt || 0) * 100) / 100),
    payerName: String(cp.name || ''), payerInn: String(cp.inn || ''), purpose: String(o.payPurpose || o.paymentPurpose || o.description || ''), status: 'new', statusName: 'Новое', docs: '', docsText: '', by: '', at: '' };
}
/* комиссия за банковскую гарантию среди списаний (Code.gs ≥ 89, 22.12.2026): в назначении — гарантия / БГ и слово об оплате.
   Не берём: переводы себе, залоги («обеспечительный платёж»), возвраты, выплаты по требованию / регрессу, «гарантийный срок / ремонт» */
function tbBg_(o, sid) {
  if (String(o.typeOfOperation || '') !== 'Debit' || o.operationId == null) return null;
  const t = String(o.payPurpose || o.paymentPurpose || o.description || '');
  if (!/гаранти(?:я|и|ю|й|ям|ях|ей|ями)(?![а-яё])|(?:^|[^а-яёa-z])БГ(?![а-яёa-z])/i.test(t)) return null;
  if (!/комисси|вознагражд|оплат|плат[аеыу](?![а-яё])|выдач|выпуск|предоставлен|оформлен/i.test(t)) return null;
  if (/возврат|возмещен|регресс|требовани|обеспечительн|собственных\s+(?:денежных\s+)?средств|между\s+своими/i.test(t)) return null;
  const r = tbRow_(o, sid, '', {}); r.sum = Math.abs(+r.sum || 0); if (!(r.sum > 0) || !r.date) return null;
  return { id: r.opId, date: r.date, sum: r.sum, sid: sid, name: r.payerName, purpose: r.purpose.slice(0, 300) };
}
/* услуги банка среди списаний (Code.gs ≥ 92, 29.12.2026): обслуживание счёта, пакеты, оповещения, комиссии за переводы.
   Скрипт отдаёт только кандидатов — списания самого банка (категория комиссии, ИНН Т-Банка или без получателя); что из них расход, решает сайт (bf_seg.js) */
function tbFee_(o, sid) {
  if (String(o.typeOfOperation || '') !== 'Debit' || o.operationId == null || tbBg_(o, sid)) return null;
  const x = tbDeb_(o, sid), own = x.inn === '7710140679' || /т-?банк|тинькофф/i.test(x.name);
  if (!(x.sum > 0) || !x.date || !(own || !x.inn || /fee|commis|tarif|service/i.test(x.cat))) return null;
  return x;
}
function tbDeb_(o, sid) { const r = tbRow_(o, sid, '', {}), rc = o.receiver || {};
  return { id: r.opId, date: r.date, sum: Math.abs(+r.sum || 0), sid: sid, name: r.payerName || String(rc.name || ''), inn: r.payerInn || String(rc.inn || ''), cat: String(o.category || ''), purpose: r.purpose.slice(0, 300) }; }
function bankBg_(from, all) {
  const keys = tbKeys_(), bg = [], fee = [], deb = [], errs = {};
  Object.keys(keys).forEach(sid => { const K = keys[sid]; if (!K || !K.k) return;
    try { (K.acc && K.acc.length ? K.acc : tbAccounts_(K.k)).forEach(acc => tbOps_(K.k, acc, from + 'T00:00:00+03:00').forEach(o => { const x = tbBg_(o, sid), f = tbFee_(o, sid); if (x) bg.push(x); if (f) fee.push(f); if (all && String(o.typeOfOperation || '') === 'Debit') deb.push(tbDeb_(o, sid)); })); }
    catch (e) { errs[sid] = String(e.message || e).slice(0, 300); } });
  return { bg, fee, errs, deb };
}
function bankSync_(sids) {
  const keys = tbKeys_(), sn = nameMap_('suppliers'), got = [], errs = {}, bg = [], fee = [];
  Object.keys(keys).filter(sid => !sids || sids.indexOf(sid) >= 0).forEach(sid => {
    const K = keys[sid]; if (!K || !K.k) return;
    try {
      if (!K.acc || !K.acc.length) K.acc = tbAccounts_(K.k);
      const from = K.last ? new Date(new Date(K.last).getTime() - 5 * 864e5) : new Date(Date.now() - 45 * 864e5), now = new Date().toISOString();
      K.acc.forEach(acc => tbOps_(K.k, acc, from.toISOString()).forEach(o => { const b = tbBg_(o, sid), f = tbFee_(o, sid); if (b) bg.push(b); if (f) fee.push(f);
        if (String(o.typeOfOperation || '') !== 'Credit' || o.operationId == null) return; got.push(tbRow_(o, sid, acc, sn)); }));
      K.last = now; K.err = '';
    } catch (e) { K.err = String(e.message || e).slice(0, 300); errs[sid] = K.err; }
  });
  tbKeysSet_(keys);
  let added = 0;
  if (got.length) {
    const lock = LockService.getScriptLock(); lock.waitLock(25000);
    try { const have = {}; read_('bankops').forEach(r => have[r.id] = 1); const add = got.filter(r => !have[r.id] && (have[r.id] = 1));
      if (add.length) { upsertList_('bankops', { upsert: add }); added = add.length; } } finally { lock.releaseLock(); }
  }
  return { added, errs, bg, fee };
}
/* выписка за прошлые месяцы — для лимита АУСН (Code.gs ≥ 73). Берёт приходы с from (по умолчанию 1 января) до первого дня, который уже есть на листе;
   пишет их со статусом «hist»: в «Поступлениях» их не видно и по накладным они не разносятся — только для подсчёта дохода за год. */
function bankHist_(sid, fromIso) {
  const keys = tbKeys_(), K = keys[sid], sn = nameMap_('suppliers');
  if (!K || !K.k) throw new Error('у этого ИП не подключён банк');
  if (!K.acc || !K.acc.length) K.acc = tbAccounts_(K.k);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(fromIso) ? fromIso : (new Date().getFullYear() + '-01-01');
  const have = {}; let first = '';
  read_('bankops').forEach(r => { have[r.id] = 1; if (r.supplierId === sid && r.status !== 'hist' && !/^man-/.test(String(r.id)) && r.date && (!first || r.date < first)) first = r.date; });
  const to = first || Utilities.formatDate(new Date(), 'Europe/Moscow', 'yyyy-MM-dd'), got = [];
  if (to > from) K.acc.forEach(acc => {
    const L = [];
    try { tbOpsTo_(K.k, acc, from + 'T00:00:00+03:00', to + 'T23:59:59+03:00').forEach(o => L.push(o)); }
    catch (e) { if (!/ответ банка 4\d\d/.test(String(e.message))) throw e; tbOps_(K.k, acc, from + 'T00:00:00+03:00').forEach(o => L.push(o)); }
    L.forEach(o => { if (String(o.typeOfOperation || '') !== 'Credit' || o.operationId == null) return; const r = tbRow_(o, sid, acc, sn);
      if (!r.date || r.date < from || r.date > to || have[r.id]) return; have[r.id] = 1; r.status = 'hist'; r.statusName = 'До подключения банка (только для лимита АУСН)'; got.push(r); });
  });
  if (got.length) { const lock = LockService.getScriptLock(); lock.waitLock(25000); try { upsertList_('bankops', { upsert: got }); } finally { lock.releaseLock(); } }
  const k2 = tbKeys_(); if (k2[sid]) { if (!k2[sid].hist || from < k2[sid].hist) k2[sid].hist = from; k2[sid].acc = K.acc; tbKeysSet_(k2); }
  return { added: got.length, from: from, to: to };
}
function tbOpsTo_(token, acc, fromIso, toIso) {
  const out = []; let cursor = '', guard = 0;
  do {
    const q = '/api/v1/statement?accountNumber=' + acc + '&from=' + encodeURIComponent(fromIso) + '&to=' + encodeURIComponent(toIso) + '&operationStatus=Transaction&limit=1000' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const j = tbGet_(q, token); (j.operations || []).forEach(o => out.push(o)); cursor = j.nextCursor || '';
  } while (cursor && ++guard < 60);
  return out;
}
function bankProxyView_() { const x = tbProxy_(); return x && x.url ? { url: x.url, tail: String(x.key || '').slice(-4) } : null; }
function bankKeysView_() { const keys = tbKeys_(), sn = nameMap_('suppliers');
  return Object.keys(keys).map(sid => ({ supplierId: sid, name: sn[sid] || '', tail: String(keys[sid].k || '').slice(-4), acc: (keys[sid].acc || []).map(a => '…' + a.slice(-4)), last: keys[sid].last || '', err: keys[sid].err || '', hist: keys[sid].hist || '' })); }
/* ===== OZON (вкладка «Озон» на сайте, Code.gs ≥ 53) — только Даниил =====
   Ключи магазинов — свойство скрипта OZON_KEYS = {ID магазина: {n: название, c: Client-Id, k: Api-Key}}; сайт видит только последние 4 знака ключа.
   Скрипт только пересылает запросы в Seller API (белый список путей, только чтение) и отдаёт ответ как есть —
   разбирает и считает прибыль сайт: так разбор можно поправить без обновления скрипта. В таблицу ничего не пишется. */
const OZ_URL = 'https://api-seller.ozon.ru';
const OZ_PATHS = ['/v1/finance/accrual/by-day', '/v1/finance/accrual/types', '/v1/finance/accrual/postings', '/v3/product/info/list', '/v1/finance/cash-flow-statement/list', '/v3/finance/transaction/list', '/v3/finance/transaction/totals'];
/* ключи хранятся в двух местах: свойство OZON_KEYS и запасная копия OZON_KEYS_BAK (Code.gs ≥ 56) —
   если основное пропало или испортилось, ключ берётся из копии и сразу восстанавливается; удаляет ключ только кнопка «Отключить» */
function ozKeysRd_(name) { try { const v = PropertiesService.getScriptProperties().getProperty(name); if (!v) return null; const o = JSON.parse(v); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
function ozKeys_() { const a = ozKeysRd_('OZON_KEYS'), b = ozKeysRd_('OZON_KEYS_BAK');
  if (a && Object.keys(a).length) { if (!b || JSON.stringify(a) !== JSON.stringify(b)) { try { PropertiesService.getScriptProperties().setProperty('OZON_KEYS_BAK', JSON.stringify(a)); } catch (e) {} } return a; }
  if (b && Object.keys(b).length) { try { PropertiesService.getScriptProperties().setProperty('OZON_KEYS', JSON.stringify(b)); } catch (e) {} return b; }
  return a || {}; }
function ozKeysSet_(o) { const pr = PropertiesService.getScriptProperties(), v = JSON.stringify(o || {});
  pr.setProperty('OZON_KEYS', v); pr.setProperty('OZON_KEYS_BAK', v); }
function ozView_() { const k = ozKeys_(); return Object.keys(k).map(id => ({ id: id, name: k[id].n || '', cid: k[id].c || '', tail: String(k[id].k || '').slice(-4) })); }
function ozOpt_(K, body) { return { method: 'post', contentType: 'application/json', headers: { 'Client-Id': String(K.c), 'Api-Key': String(K.k) }, payload: JSON.stringify(body || {}), muteHttpExceptions: true }; }
function ozRes_(r) { const c = r.getResponseCode(), t = r.getContentText(); let j = null; try { j = JSON.parse(t); } catch (e) { j = null; } return { code: c, body: j, text: j ? '' : String(t).slice(0, 300) }; }
/* данные Озона общие для всех устройств: один JSON-файл на Диске (папка «Документы ФД — Озон», id файла — свойство OZ_FILE) */
function ozFolder_() { const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('ozFolder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder('Документы ФД — Озон'); pr.setProperty('ozFolder', f.getId()); return f; }
function ozDataGet_() { const id = PropertiesService.getScriptProperties().getProperty('OZ_FILE'); if (!id) return null;
  try { return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); } catch (e) { return null; } }
function ozDataPut_(o) { const pr = PropertiesService.getScriptProperties(), old = pr.getProperty('OZ_FILE');
  const f = ozFolder_().createFile(Utilities.newBlob(JSON.stringify(o), 'application/json', 'ozon-data.json'));
  pr.setProperty('OZ_FILE', f.getId()); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } }
/* ===== Хранение по товарам (Code.gs ≥ 82, 15.12.2026, просьба Даниила: «16 935 ₽ за хранение — это мой изюм малаяр, нечестно делить на Таню») =====
   Озон отдаёт «Отчёт о стоимости размещения по товарам» за даты: строка = день × товар × склад, «Начисленная стоимость размещения».
   Скрипт заказывает отчёт (/v1/report/placement/by-products/create), ждёт его (/v1/report/info), читает файл (Excel → Google Таблица → строки)
   и отдаёт сайту сумму по артикулам. Сайт начисляет хранение на того, чей товар лежал. Кэш — ozon-placement.json в папке «Документы ФД — Озон»:
   прошедшие недели — навсегда, свежие (до позавчера) — 6 часов. */
function ozPlGet_() { const id = PropertiesService.getScriptProperties().getProperty('OZ_PL_FILE'); if (!id) return {};
  try { return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')) || {}; } catch (e) { return {}; } }
function ozPlPut_(o) { const pr = PropertiesService.getScriptProperties(), old = pr.getProperty('OZ_PL_FILE');
  const f = ozFolder_().createFile(Utilities.newBlob(JSON.stringify(o), 'application/json', 'ozon-placement.json'));
  pr.setProperty('OZ_PL_FILE', f.getId()); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } }
/* файл отчёта → строки таблицы (Excel превращается в Google Таблицу, читается и удаляется) */
function ozPlRows_(url) {
  const tmp = DriveApp.createFile(UrlFetchApp.fetch(url).getBlob().setName('ozon-placement.xlsx')); let cid = '';
  try { const cp = JSON.parse(UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + tmp.getId() + '/copy', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: JSON.stringify({ name: 'ozon-placement', mimeType: 'application/vnd.google-apps.spreadsheet' }) }).getContentText());
    cid = cp.id; const out = []; SpreadsheetApp.openById(cid).getSheets().forEach(sh => { sh.getDataRange().getDisplayValues().forEach(r => out.push(r)); }); return out; }
  finally { try { tmp.setTrashed(true); } catch (e) {} if (cid) { try { DriveApp.getFileById(cid).setTrashed(true); } catch (e) {} } } }
/* 15.12.2026: реклама и поставки тоже на того, чей товар (просьба Даниила). Реклама — Performance API: расход кампании за период делится поровну между её товарами;
   поставки (приёмка, кросс-докинг) — штуки в заявках на поставку FBO с датой таймслота за 3 дня до начала периода … конец периода. Возвращают {arts:{артикул: доля}, tot} или {none} / {err}. */
const OZ_SP_ST_ = ['DATA_FILLING', 'READY_TO_SUPPLY', 'ACCEPTED_AT_SUPPLY_WAREHOUSE', 'IN_TRANSIT', 'ACCEPTANCE_AT_STORAGE_WAREHOUSE', 'REPORTS_CONFIRMATION_AWAITING', 'REPORT_REJECTED', 'COMPLETED', 'REJECTED_AT_SUPPLY_WAREHOUSE', 'OVERDUE', 'CANCELLED'];
function ozSkuArts_(K, skus) { const out = {}, L = []; skus = skus.filter(Boolean).map(String); for (let i = 0; i < skus.length; i += 200) L.push(skus.slice(i, i + 200)); if (!L.length) return out;
  UrlFetchApp.fetchAll(L.map(ch => Object.assign({ url: OZ_URL + '/v3/product/info/list' }, ozOpt_(K, { sku: ch })))).forEach(r => { const j = ozRes_(r);
    ((j.body && (j.body.items || (j.body.result && j.body.result.items))) || []).forEach(it => { const art = String(it.offer_id || ''); if (!art) return;
      [it.sku, it.fbo_sku, it.fbs_sku].concat((it.sources || []).map(x => x.sku)).forEach(x => { if (x != null && x !== '' && +x) out[String(x)] = art; }); }); });
  return out; }
function ozAdArts_(K, a, b) {
  if (!ozPerfKey_()) return { none: 1 };
  const L = ozPerfReq_('get', '/api/client/campaign'); if (L.code !== 200 || !L.body) return { err: 'кампании: ' + ozAgErr_(L, '/api/client/campaign') };
  const D = ozPerfReq_('get', '/api/client/statistics/daily/json?dateFrom=' + a + '&dateTo=' + b);
  if (D.code !== 200 || !D.body) return { err: 'статистика рекламы: ' + ozAgErr_(D, '/api/client/statistics/daily/json') };
  const sp = {}; (D.body.rows || D.body.list || []).forEach(r => { const id = String(r.id != null ? r.id : r.campaignId); sp[id] = (sp[id] || 0) + ozPerfN_(r.moneySpent != null ? r.moneySpent : r.expense); });
  const ids = Object.keys(sp).filter(id => sp[id] > 0); if (!ids.length) return { arts: {}, tot: 0 };
  const sk = {}, all = {}; let lost = 0;
  ids.forEach(id => { const r = ozPerfReq_('get', '/api/client/campaign/' + encodeURIComponent(id) + '/objects');
    const l = r.code === 200 && r.body ? (r.body.list || r.body.objects || r.body.items || []) : []; const s = l.map(x => String(x && (x.id != null ? x.id : x.sku) || '')).filter(x => +x);
    if (!s.length) { lost += sp[id]; return; } sk[id] = s; s.forEach(x => { all[x] = 1; }); });
  const map = ozSkuArts_(K, Object.keys(all)), arts = {}; let tot = 0;
  Object.keys(sk).forEach(id => { const s = sk[id], v = sp[id] / s.length; s.forEach(x => { const art = map[x]; if (!art) { lost += v; return; } arts[art] = (arts[art] || 0) + v; tot += v; }); });
  Object.keys(arts).forEach(x => { arts[x] = Math.round(arts[x] * 100) / 100; });
  return { arts: arts, tot: Math.round(tot * 100) / 100, lost: Math.round(lost * 100) / 100, n: ids.length }; }
function ozSpArts_(K, a, b) {
  const post = (path, body) => ozRes_(UrlFetchApp.fetch(OZ_URL + path, ozOpt_(K, body)));
  const ids = []; let last = '';
  for (let i = 0; i < 3; i++) { const r = post('/v3/supply-order/list', { filter: { states: OZ_SP_ST_ }, last_id: last, limit: 100, sort_by: 'ORDER_CREATION', sort_dir: 'DESC' });
    if (r.code !== 200 || !r.body) return { err: 'заявки на поставку: ' + ozAgErr_(r, '/v3/supply-order/list') };
    (r.body.order_ids || []).forEach(x => ids.push(x)); if (!r.body.last_id || (r.body.order_ids || []).length < 100) break; last = r.body.last_id; }
  if (!ids.length) return { arts: {}, tot: 0, n: 0 };
  const from = ozSumMsk_(new Date(Date.parse(a) - 3 * 864e5)), msk = x => { const d = new Date(x); return isNaN(d) ? '' : ozSumMsk_(d); };
  const B = []; const ch = []; for (let i = 0; i < ids.length; i += 50) ch.push(ids.slice(i, i + 50));
  UrlFetchApp.fetchAll(ch.map(c => Object.assign({ url: OZ_URL + '/v3/supply-order/get' }, ozOpt_(K, { order_ids: c })))).forEach(r => { const j = ozRes_(r);
    ((j.body && j.body.orders) || []).forEach(o => { if (/CANCEL/.test(String(o.state || ''))) return; const ts = o.timeslot && o.timeslot.timeslot, d = msk((ts && ts.from) || o.created_date);
      if (!d || d < from || d > b) return; (o.supplies || []).forEach(s => { if (s.bundle_id && !/CANCEL/.test(String(s.state || ''))) B.push(String(s.bundle_id)); }); }); });
  const arts = {}; let tot = 0;
  for (let i = 0; i < B.length; i += 20) UrlFetchApp.fetchAll(B.slice(i, i + 20).map(id => Object.assign({ url: OZ_URL + '/v1/supply-order/bundle' }, ozOpt_(K, { bundle_ids: [id], limit: 100, last_id: '', sort_field: 'SKU', is_asc: true })))).forEach(r => { const j = ozRes_(r);
    ((j.body && j.body.items) || []).forEach(x => { const art = String(x.offer_id || x.contractor_item_code || ''), q = +x.quantity || 0; if (!art || !q) return; arts[art] = (arts[art] || 0) + q; tot += q; }); });
  return { arts: arts, tot: tot, n: B.length }; }
function ozPlace_(p) {
  const a = String(p.from || '').slice(0, 10), b = String(p.to || '').slice(0, 10), rx = /^\d{4}-\d\d-\d\d$/;
  if (!rx.test(a) || !rx.test(b) || b < a) return { ok: false, error: 'нет дат' };
  if ((Date.parse(b) - Date.parse(a)) / 864e5 > 62) return { ok: false, error: 'период больше 2 месяцев' };
  const k = a + '|' + b, S0 = ozPlGet_(), c0 = S0[k];
  if (c0 && c0.v === 2 && !p.force && (c0.fin || Date.now() - c0.at < 6 * 36e5)) return { ok: true, ver: CODE_VER, pl: c0 };
  const key = ozAgKey_(ozAgCfg_()); if (!key) return { ok: false, error: 'не подключён ключ Озона' };
  const fin = b < ozSumMsk_(new Date(Date.now() - 2 * 864e5));
  let pl = c0 && c0.fin && c0.arts ? { tot: c0.tot, arts: c0.arts, n: c0.n } : null;
  if (!pl) { try { pl = ozPlCalc_(key.K, a, b); } catch (e) { pl = { err: String(e.message || e).slice(0, 200) }; } }
  let ad, sp; try { ad = ozAdArts_(key.K, a, b); } catch (e) { ad = { err: String(e.message || e).slice(0, 200) }; }
  try { sp = ozSpArts_(key.K, a, b); } catch (e) { sp = { err: String(e.message || e).slice(0, 200) }; }
  const c = { v: 2, at: Date.now(), a: a, b: b, tot: pl.tot || 0, arts: pl.arts || {}, n: pl.n || 0, err: pl.err || '', ad: ad, sp: sp, fin: fin && !pl.err && !ad.err && !sp.err };
  const lock = LockService.getScriptLock();
  if (lock.tryLock(20000)) { try { const S = ozPlGet_(); S[k] = c; const ks = Object.keys(S).sort((x, y) => (S[y].at || 0) - (S[x].at || 0)); ks.slice(150).forEach(x => delete S[x]); ozPlPut_(S); } finally { lock.releaseLock(); } }
  return { ok: true, ver: CODE_VER, pl: c }; }
function ozPlCalc_(K, a, b) {
  const post = (path, body) => ozRes_(UrlFetchApp.fetch(OZ_URL + path, ozOpt_(K, body)));
  const cr = post('/v1/report/placement/by-products/create', { date_from: a, date_to: b });
  const code = cr.body && (cr.body.code || (cr.body.result && cr.body.result.code));
  if (!code) return { err: ozAgErr_(cr, 'отчёт о размещении') };
  let file = '';
  for (let i = 0; i < 30 && !file; i++) { Utilities.sleep(i ? 4000 : 2000); const r = post('/v1/report/info', { code: code }), R = (r.body && r.body.result) || {};
    if (R.status === 'failed') return { err: 'Озон не смог сделать отчёт о размещении' + (R.error ? ': ' + R.error : '') }; if (R.file) file = R.file; }
  if (!file) return { err: 'Озон долго готовит отчёт о размещении — попробую позже' };
  const rows = ozPlRows_(file); let ia = -1, is = -1, h = -1;
  for (let i = 0; i < Math.min(rows.length, 15) && h < 0; i++) { const r = rows[i].map(x => String(x).toLowerCase());
    const x1 = r.findIndex(x => /^артикул/.test(x)), x2 = r.findIndex(x => /стоимость размещения/.test(x)); if (x1 >= 0 && x2 >= 0) { h = i; ia = x1; is = x2; } }
  if (h < 0) return { err: 'в отчёте о размещении не нашлись столбцы «Артикул» и «Стоимость размещения»' };
  const arts = {}; let tot = 0, n = 0;
  rows.slice(h + 1).forEach(r => { const art = String(r[ia] || '').trim(), v = +String(r[is] || '').replace(/\s/g, '').replace(',', '.'); if (!art || !isFinite(v)) return; n++; if (!v) return; arts[art] = Math.round(((arts[art] || 0) + v) * 100) / 100; tot += v; });
  return { tot: Math.round(tot * 100) / 100, arts: arts, n: n }; }
function ozMerge_(cur, inc) { /* день из Excel (s:"x") не заменяется днём из API (s:"a"); иначе — более свежий; null — удалить день */
  cur.days = cur.days || {}; ['names', 'sku', 'types'].forEach(k => { cur[k] = cur[k] || {}; const v = inc[k] || {};
    Object.keys(v).forEach(x => { if (k === 'types' && v[x] && typeof v[x] === 'object') cur.types[x] = Object.assign(cur.types[x] || {}, v[x]); else if (v[x] != null) cur[k][x] = v[x]; }); });
  let n = 0; Object.keys(inc.days || {}).forEach(sid => { const C = cur.days[sid] = cur.days[sid] || {}, I = inc.days[sid] || {};
    Object.keys(I).forEach(d => { if (!/^\d{4}-\d\d-\d\d$/.test(d)) return; const x = I[d], e = C[d];
      if (x === null) { if (e) { delete C[d]; n++; } return; }
      if (!x || typeof x !== 'object' || !Array.isArray(x.r)) return;
      if (e && e.s === 'x' && x.s !== 'x') return; if (e && e.s === x.s && (+e.at || 0) > (+x.at || 0)) return;
      C[d] = x; n++; }); });
  return n; }
const OZ_RFZ_DEF_ = '1zIpjnYnpmJoGqmQLwTan7fpGcoqD-xCT1tRlj91sGkU';   /* «Склад Мелитопольская» */
/* Вкладку «Озон» смотрит и Склад (Таня, просьба Даниила 15.12.2026) — смотреть: ключи, общие данные, чтение из Озона;
   менять — только цены своих товаров (ozTanyaPrices_). Акции, рекламу, ключи и настройки помощника меняет только admin. */
const OZ_VIEW_ = ['Склад'];
const OZ_RO_ = 'Только просмотр — менять в Озоне может только Даниил';
function ozReadPath_(path) {
  path = String(path || '');
  if (/(import|update|set|activate|deactivate|archive|delete|create|ship|cancel|send|start|add|remove|upload|approve|decline|change|move|confirm|reply|read$|pause|resume|enable|disable)/i.test(path)) return false;
  return /(\/list|\/info|\/get|stock|price|analytics|report|types|by-day|postings|totals|count|search|summary|history|statistics|campaign|balance|actions)/i.test(path);
}
/* товары Тани — отметки «Тани» в настройках Озона Даниила (ozOwn: артикул или «R:артикул» → 't') */
function ozAdminPrefs_() { const adm = Object.keys(USERS).filter(n => USERS[n].role === 'admin'), who = adm.indexOf('Даниил') >= 0 ? 'Даниил' : adm[0];
  try { return JSON.parse((read_('uprefs').find(r => r.id === who) || {}).data || '{}') || {}; } catch (e) { return {}; } }
function ozTanyaArts_() { const o = ozAdminPrefs_().ozOwn || {}, S = {}; Object.keys(o).forEach(k => { if (o[k] === 't') S[String(k).replace(/^R:/, '')] = 1; }); return S; }
/* Склад может менять цену только товаров Тани: каждый товар запроса проверяется у самого Озона (product_id → артикул) */
function ozTanyaPrices_(p) {
  const K = ozKeys_()[String(p.id || '')]; if (!K) return 'у этого магазина не подключён ключ Озона';
  const B = (Array.isArray(p.bodies) ? p.bodies : [p.body || {}]), L = [];
  B.forEach(b => { let x = b; if (typeof x === 'string') { try { x = JSON.parse(x); } catch (e) { x = {}; } } ((x && x.prices) || []).forEach(r => L.push(r)); });
  if (!L.length || L.length > 50) return OZ_RO_;
  const T = ozTanyaArts_(); if (!Object.keys(T).length) return 'Даниил ещё не отметил товары Тани';
  if (L.some(r => !r.product_id || !T[String(r.offer_id || '')])) return 'Менять можно только цены товаров Тани';
  const R = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v3/product/info/list', ozOpt_(K, { product_id: L.map(r => String(r.product_id)) })));
  const items = (R.body && (R.body.items || (R.body.result && R.body.result.items))) || [], M = {};
  items.forEach(i => { M[String(i.id)] = String(i.offer_id || ''); });
  if (L.some(r => M[String(r.product_id)] !== String(r.offer_id || ''))) return 'Менять можно только цены товаров Тани';
  return '';
}
/* ===== «История» Озона (Code.gs ≥ 81): кто что поменял — пользователи и помощник =====
   Записи «Событий» с действием «Озон» (последние 700) + журнал помощника: у записи помощника, которую можно отменить, — lid.
   Время событий и журнала сравнивается строкой одного вида (дд.мм.гггг чч:мм:сс в часовом поясе скрипта). */
function ozHistKey_(t) { const m = String(t || '').match(/(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):?(\d{2})?/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)) : 0; }
function ozHist_() {
  const tz = Session.getScriptTimeZone() || 'Europe/Moscow', ev = readEvents_(3200).filter(e => e.action === 'Озон').slice(0, 700);
  const log = (ozAgGet_().log || []).slice(0, 300), used = {};
  const L = log.map(x => ({ x: x, k: ozHistKey_(Utilities.formatDate(new Date(x.at), tz, 'dd.MM.yyyy HH:mm:ss')) }));
  const out = ev.map(e => { const k = ozHistKey_(e.at), o = { at: e.at, k: k, who: e.user, text: e.text };
    if (e.user === 'Озон-помощник' || /^(Добавил в акцию|Убрал из акции|Цена на Озоне|Отменил)/.test(e.text)) {
      const t = e.text, kk = /^Снизил цену|^Не получилось снизить/.test(t) ? 'down' : /^Поднял цену|^Не получилось поднять|^Цена на Озоне|^Не получилось поменять цену/.test(t) ? 'price' : /^Защита от минуса|^Не получилось поставить защиту/.test(t) ? 'min' : /^Добавил в акцию|^Не получилось добавить/.test(t) ? 'on' : /^Убрал из акции|^Не получилось убрать/.test(t) ? 'off' : /рекламу/.test(t) ? 'adoff' : '';
      const y = kk && L.find(z => !used[z.x.lid] && z.x.k === kk && Math.abs(z.k - k) < 180e3 && (kk === 'adoff' ? z.x.title && e.text.indexOf(String(z.x.title)) >= 0 : z.x.art && e.text.indexOf(String(z.x.art)) >= 0) && (e.user === 'Озон-помощник' ? /помощник|auto/.test(String(z.x.by)) : z.x.by === e.user));
      if (y) { used[y.x.lid] = 1; o.lid = y.x.lid; o.kind = y.x.k; o.art = y.x.art; o.ok = !!y.x.ok; if (y.x.undone) o.undone = y.x.undone; o.can = !!y.x.ok && !y.x.undone && !y.x.undo && ['price', 'down', 'min', 'on', 'off', 'adoff'].indexOf(y.x.k) >= 0 && Date.now() - Date.parse(y.x.at) < 7 * 864e5; } }
    return o; });
  const s = ozAgGet_(); return { ok: true, ver: CODE_VER, items: out, run: s.run || null, cfg: ozAgCfg_() }; }
/* понятная строка для «Истории»: что поменяли в общих настройках Озона */
function ozPrefLog_(was, set) { const L = [], rub = v => (v == null || v === '' ? '—' : Math.round(+v * 100) / 100 + ' ₽');
  const obj = (k, fn) => { const a = was[k] && typeof was[k] === 'object' ? was[k] : {}, b = set[k] && typeof set[k] === 'object' ? set[k] : {};
    Object.keys(Object.assign({}, a, b)).forEach(i => { if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) { const t = fn(i, a[i], b[i]); if (t) L.push(t); } }); };
  if ('ozCost' in set) obj('ozCost', (i, a, b) => (/~t$/.test(i) ? 'Себестоимость Тани ' : 'Себестоимость ') + '«' + i.replace(/~t$/, '') + '»: ' + rub(a) + ' → ' + rub(b));
  if ('ozTp' in set) obj('ozTp', (i, a, b) => 'Себестоимость Тани «' + i.replace(/~t$/, '') + '»: ' + rub(a) + ' → ' + rub(b));
  if ('ozOwn' in set) obj('ozOwn', (i, a, b) => { const r = /^R:/.test(i), art = i.replace(/^R:/, ''); return '«' + art + '» на ' + (r ? 'realFBS' : 'FBO') + ' — ' + (b === 't' ? 'товар Тани' : 'ваш товар'); });
  if ('ozSch' in set) obj('ozSch', (i, a, b) => '«' + i + '» продаётся: ' + (b === 'R' ? 'realFBS (свой склад)' : b === 'F' ? 'FBO (склад Озона)' : 'определять само'));
  if ('ozMg' in set) obj('ozMg', (i, a, b) => 'Своя маржа «' + i + '»: ' + (a == null ? 'как у всех' : a + '%') + ' → ' + (b == null ? 'как у всех' : b + '%'));
  if ('ozTarget' in set && was.ozTarget !== set.ozTarget) L.push('Цель прибыли с 1 шт: ' + rub(was.ozTarget) + ' → ' + rub(set.ozTarget));
  if ('ozTax' in set && was.ozTax !== set.ozTax) L.push('Налог для Озона: ' + (was.ozTax == null ? '—' : was.ozTax + '%') + ' → ' + (set.ozTax == null ? '—' : set.ozTax + '%'));
  if ('ozTpd' in set) obj('ozTpd', (i, a, b) => 'Отдал Тане за выплату ' + i + ': ' + rub(a) + ' → ' + rub(b));
  if ('ozTm2' in set && was.ozTm2 !== set.ozTm2) L.push('Как считать Тане: ' + (set.ozTm2 === 'price' ? 'по её цене за 1 шт' : 'сколько вышло за её товар'));
  if ('ozTgen' in set && was.ozTgen !== set.ozTgen) L.push('Общие расходы магазина: ' + (set.ozTgen === 'me' ? 'все на Данииле' : 'делятся с Таней'));
  return L; }
function ozon_(p, me) {
  const op = String(p.op || 'keys');
  if (!me.admin) {
    if (!me.oz) return { ok: false, error: 'forbidden' };   /* Склад (Таня) — в Озоне всё то же, что Даниил (Code.gs ≥ 80) */
  }
  try {
    if (op === 'keys') { try { if (Object.keys(ozKeys_()).length) ozSumAuto_(); } catch (e) {} return { ok: true, ver: CODE_VER, keys: ozView_() }; }
    if (op === 'key') {   /* сохранить ключ магазина: сначала пробный запрос — Озон должен принять Client-Id и Api-Key */
      const id = String(p.id || '').replace(/[^\w-]/g, '').slice(0, 30), c = String(p.clientId || '').trim(), k = String(p.apiKey || '').trim();
      if (!id) return { ok: false, error: 'не выбран магазин' };
      if (!/^\d{3,12}$/.test(c)) return { ok: false, error: 'Client-Id — это число (обычно 6–7 цифр)' };
      if (!/^[\w-]{20,}$/.test(k)) return { ok: false, error: 'это не похоже на Api-Key Озона' };
      const K = { n: String(p.name || '').slice(0, 60), c: c, k: k };
      const t = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v1/finance/accrual/types', ozOpt_(K, {})));
      if (t.code === 401 || t.code === 403) return { ok: false, error: 'Озон не принял ключ (' + t.code + '): проверьте Client-Id и Api-Key, у ключа должен быть доступ к финансам' + (t.body && t.body.message ? ' — ' + t.body.message : '') };
      if (!t.code || t.code >= 500) return { ok: false, error: 'Озон не ответил (' + (t.code || 'нет связи') + ')' };
      const keys = ozKeys_(); keys[id] = K; ozKeysSet_(keys);
      return { ok: true, keys: ozView_(), test: t.code < 300 ? t.body : null };
    }
    if (op === 'del') { const keys = ozKeys_(); delete keys[String(p.id || '')]; ozKeysSet_(keys); return { ok: true, keys: ozView_() }; }
    if (op === 'data') return { ok: true, ver: CODE_VER, data: ozDataGet_() || { days: {} } };
    if (op === 'prefsSet') {   /* общие настройки Озона: меняются по одному ключу у Даниила — правки Даниила и Склада не затирают друг друга (Code.gs ≥ 80) */
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try {
        const adm = Object.keys(USERS).filter(n => USERS[n].role === 'admin'), who = adm.indexOf('Даниил') >= 0 ? 'Даниил' : adm[0];
        const row = read_('uprefs').find(r => r.id === who) || {}; let pr = {}; try { pr = JSON.parse(row.data || '{}') || {}; } catch (e) { pr = {}; }
        let set = {}; try { set = JSON.parse(String(p.data || '{}')) || {}; } catch (e) { set = {}; }
        const was = {}; Object.keys(set).forEach(k => { was[k] = pr[k]; });
        Object.keys(set).forEach(k => { if (!/^oz/.test(k)) return; if (set[k] === null) delete pr[k]; else pr[k] = set[k]; });
        try { const L = ozPrefLog_(was, set); if (L.length) log_(me, L.slice(0, 20).map(t => ({ action: 'Озон', text: t }))); } catch (e) {}   /* для «Истории» Озона: кто поменял себестоимость, чей товар, схему */
        const s = JSON.stringify(pr); if (s.length > 45000) return { ok: false, error: 'настройки Озона слишком большие' };
        upsertList_('uprefs', { upsert: [{ id: who, data: s, updated: new Date().toISOString() }] });
        const out = {}; Object.keys(pr).forEach(k => { if (/^oz/.test(k)) out[k] = pr[k]; });
        return { ok: true, ver: CODE_VER, prefs: out };
      } finally { lock.releaseLock(); }
    }
    if (op === 'hist') return ozHist_();
    if (op === 'placement') return ozPlace_(p);
    if (op === 'bankOz') {   /* выплаты Озона из «Поступлений» — чтобы Склад видел, какие выплаты пришли (только платежи Озона) */
      const rx = /интернет[\s-]*решени|\bИР-\d+\/\d+|на складе озон|ozon|озон/i;
      const rows = read_('bankops').filter(o => !/перевод\s+собственных/i.test(o.purpose || '') && (String(o.payerInn || '').replace(/\D/g, '') === '7704217370' || rx.test(String(o.payerName || '') + ' ' + String(o.purpose || ''))))
        .map(o => ({ id: o.id, date: o.date, sum: o.sum, payerInn: o.payerInn, payerName: o.payerName, purpose: o.purpose, status: o.status, supplierId: o.supplierId }));
      return { ok: true, ops: rows };
    }
    if (op === 'prefs') {   /* настройки Озона Даниила (себестоимость, товар Тани, выплаты…) — чтобы Склад видел те же цифры */
      const pr = ozAdminPrefs_(), out = {}; Object.keys(pr).forEach(k => { if (/^oz/.test(k)) out[k] = pr[k]; });
      return { ok: true, ver: CODE_VER, prefs: out };
    }
    if (op === 'save' || op === 'wipe') { const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, error: 'таблица занята, повторю позже' };
      try { const cur = ozDataGet_() || { days: {} }; let n = 0;
        let wat = 0; if (op === 'wipe') { const id = String(p.id || ''); if (cur.days && cur.days[id]) { delete cur.days[id]; n = 1; } wat = Date.now(); cur.wiped = cur.wiped || {}; cur.wiped[id] = wat; }
        else { let inc = p.data; if (typeof inc === 'string') { try { inc = JSON.parse(inc); } catch (e) { return { ok: false, error: 'данные не прочитались' }; } }
          n = ozMerge_(cur, inc || {}); }
        cur.at = new Date().toISOString(); cur.by = me.name; ozDataPut_(cur); return { ok: true, ver: CODE_VER, n: n, at: cur.at, wat: wat }; }
      finally { lock.releaseLock(); } }
    if (op === 'rfz') {   /* закупка для realFBS: строки «Озон» из таблицы «Склад Мелитопольская», вкладка «ДАНЯ» — сайт считает сам (Code.gs ≥ 74, 14.12.2026) */
      const P = PropertiesService.getScriptProperties(), m = String(p.sheet || '').match(/[\w-]{25,}/);
      const id = m ? m[0] : (P.getProperty('OZ_RFZ_SHEET') || OZ_RFZ_DEF_), tab = String(p.tab || P.getProperty('OZ_RFZ_TAB') || 'ДАНЯ').slice(0, 60);
      const ss2 = SpreadsheetApp.openById(id), sh = ss2.getSheetByName(tab);
      if (!sh) return { ok: false, error: 'в таблице «' + ss2.getName() + '» нет вкладки «' + tab + '»' };
      if (m) { P.setProperty('OZ_RFZ_SHEET', id); P.setProperty('OZ_RFZ_TAB', tab); }
      const nc = Math.min(12, Math.max(4, +p.cols || 4));   /* cols — сколько столбцов отдать (лист «озон» для новой поставки — 6; Code.gs ≥ 85) */
      const v = sh.getDataRange().getDisplayValues().slice(0, 6000).map(r => r.slice(0, nc).map(x => String(x).slice(0, 200)));
      return { ok: true, ver: CODE_VER, name: ss2.getName(), tab: tab, rows: v };
    }
    if (op === 'oz2Run') { if (!me.admin) return { ok: false, error: 'forbidden' }; return { ok: true, ver: CODE_VER, msg: oz2Tick(true) }; }   /* лист «Озон2» (Code.gs ≥ 84) */
    if (op === 'oz2Pay') { if (!me.admin) return { ok: false, error: 'forbidden' }; return oz2Pay_(p); }
    if (/^ag[A-Z]/.test(op)) return ozAgent_(p, me, op);   /* Озон-помощник */
    if (op === 'api') return ozApi_(p, me);               /* управление магазином (Code.gs ≥ 57) */
    if (op === 'call') {  /* bodies — до 40 запросов одного вида, идут параллельно */
      const K = ozKeys_()[String(p.id || '')], path = String(p.path || '');
      if (!K) return { ok: false, error: 'у этого магазина не подключён ключ Озона' };
      if (OZ_PATHS.indexOf(path) < 0) return { ok: false, error: 'этот запрос к Озону сайту не разрешён' };
      const B = (Array.isArray(p.bodies) ? p.bodies : [p.body || {}]).slice(0, 40);
      const R = UrlFetchApp.fetchAll(B.map(b => Object.assign({ url: OZ_URL + path }, ozOpt_(K, b))));
      return { ok: true, res: R.map(ozRes_) };
    }
    return { ok: false, error: 'неизвестное действие' };
  } catch (e) { return { ok: false, error: String(e.message || e).slice(0, 300) }; }
}
/* ===== Управление магазином Озона (Code.gs ≥ 57, просьба Даниила 26.11.2026) =====
   Ключ теперь с ролью Admin — сайт может не только читать, но и менять: цены, остатки, архив, сборка и статусы заказов,
   возвраты, чаты, отзывы, вопросы, акции. Скрипт пересылает запрос в Seller API как есть (любой путь вида /vN/…), разбирает сайт.
   Запрос, который что-то меняет, сайт помечает полем w (что сделано, по-русски) — такие пишутся в «События».
   PDF (этикетки заказов) отдаётся в base64. До 40 запросов одного вида — параллельно. */
function ozApi_(p, me) {
  const K = ozKeys_()[String(p.id || '')], path = String(p.path || ''), get = String(p.method || '').toLowerCase() === 'get';
  if (!K) return { ok: false, error: 'у этого магазина не подключён ключ Озона' };
  if (!/^\/v\d\/[a-z0-9_\-\/]{2,90}$/i.test(path) || path.indexOf('..') >= 0) return { ok: false, error: 'неверный запрос к Озону' };
  const B = get ? [null] : (Array.isArray(p.bodies) ? p.bodies : [p.body || {}]).slice(0, 40);
  const R = UrlFetchApp.fetchAll(B.map(b => Object.assign({ url: OZ_URL + path }, get ? ozGet_(K) : ozOpt_(K, b))));
  const res = R.map(r => { let ct = ''; try { const h = r.getHeaders ? r.getHeaders() : {}; ct = String(h['Content-Type'] || h['content-type'] || ''); } catch (e) {}
    if (/pdf|octet-stream/i.test(ct) && r.getResponseCode() === 200) return { code: 200, pdf: Utilities.base64Encode(r.getBlob().getBytes()) };
    return ozRes_(r); });
  if (p.w) { const ok = res.filter(r => r.code === 200).length;
    try { log_(me, [{ action: 'Озон', text: String(p.w).slice(0, 400) + (ok === res.length ? '' : ' — Озон принял ' + ok + ' из ' + res.length) }]); } catch (e) {} }
  return { ok: true, res: res };
}
/* ===== Озон-помощник (Code.gs ≥ 55) — раз в 6 часов сам проверяет акции магазина =====
   Настройки — свойство скрипта OZ_AGENT {on, mode: 'advise' (только советует) | 'auto' (сам включает/выключает), max — не больше N изменений за проверку, sid — магазин}.
   Состояние — файл ozon-agent.json в папке «Документы ФД — Озон» (свойство OZ_AG_FILE):
   {guard: {at, by, rate, target, items: {артикул: {n, c, r, fix, p0, pt, t}}}, run: {…последняя проверка}, props: [предложения], log: [что сделано], skip: {ключ: до какого времени не предлагать}}.
   Экономику товара (себестоимость, % и деньги Озона за 1 шт, налог) считает сайт и присылает (op agGuard) — скрипт только сравнивает с ней цены акций.
   Правила: из акции выйти, если цена по акции ниже цены без убытка; в акцию войти, если максимальная цена акции даёт прибыль не меньше цели.
   Товар без себестоимости — не трогается; товар Тани и акции, где нужен остаток, — только совет. Ставит триггер ozAgentTick (нужно разрешение authorize). */
const OZ_AG_DEF = { on: false, mode: 'advise', max: 10, sid: '' };
function ozAgCfg_() { let c = {}; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('OZ_AGENT') || '{}') || {}; } catch (e) { c = {}; } return Object.assign({}, OZ_AG_DEF, c); }
function ozAgGet_() { const id = PropertiesService.getScriptProperties().getProperty('OZ_AG_FILE'); let s = null;
  if (id) { try { s = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); } catch (e) { s = null; } }
  s = s || {}; s.props = s.props || []; s.log = s.log || []; s.skip = s.skip || {}; return s; }
function ozAgPut_(s) { const pr = PropertiesService.getScriptProperties(), old = pr.getProperty('OZ_AG_FILE'), now = Date.now();
  s.log = (s.log || []).slice(0, 300); Object.keys(s.skip || {}).forEach(k => { if (s.skip[k] < now) delete s.skip[k]; });
  const f = ozFolder_().createFile(Utilities.newBlob(JSON.stringify(s), 'application/json', 'ozon-agent.json'));
  pr.setProperty('OZ_AG_FILE', f.getId()); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } }
function ozAgEdit_(fn) { const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) throw new Error('таблица занята, повторите через минуту');
  try { const s = ozAgGet_(), r = fn(s); ozAgPut_(s); return r; } finally { lock.releaseLock(); } }
function ozAgKey_(cfg) { const keys = ozKeys_(), sid = cfg.sid && keys[cfg.sid] ? cfg.sid : Object.keys(keys)[0]; return sid ? { sid: sid, K: keys[sid] } : null; }
/* прибыль с 1 шт при цене x: (x·(1 − % Озона) − деньги Озона за шт)·(1 − налог) − себестоимость — та же формула, что «Контроль цен» на сайте */
function ozAgUnit_(g, x, rate) { return Math.round(((x * (1 - (+g.r || 0)) - (+g.fix || 0)) * (1 - rate) - (+g.c || 0)) * 100) / 100; }
function ozAgErr_(r, path) { return path + ': Озон ответил ' + (r.code || 'нет связи') + (r.body && r.body.message ? ' — ' + r.body.message : r.text ? ' — ' + r.text : ''); }
/* 13.12.2026: Озон перевёл акции на «единую логику цен» — старые /v1/actions/products|candidates и deactivate отключены.
   Сначала новые /v2/… (цены — объект {amount}), если не ответили — старые. Цены приводятся к числу (ozMoney_). */
function ozMoney_(v) { if (v == null || v === '') return 0; if (typeof v === 'object') v = v.amount != null ? v.amount : v.value; const n = +String(v).replace(',', '.').replace(/\s/g, ''); return isFinite(n) ? n : 0; }
function ozAgPages_(K, path, aid, cap) { const p2 = path.replace('/v1/actions/', '/v2/actions/');
  if (p2 !== path) { try { return ozAgPages0_(K, p2, aid, cap); } catch (e) {} }
  return ozAgPages0_(K, path, aid, cap); }
function ozAgPages0_(K, path, aid, cap) { const out = []; let last = '', off = 0;
  for (let i = 0; i < 10 && out.length < cap; i++) { const b = { action_id: aid, limit: 100 }; if (last) b.last_id = last; else if (path.indexOf('/v2/') < 0) b.offset = off;
    const r = ozRes_(UrlFetchApp.fetch(OZ_URL + path, ozOpt_(K, b))); if (r.code !== 200 || !r.body) throw new Error(ozAgErr_(r, path));
    const R = r.body.result && !Array.isArray(r.body.result) ? r.body.result : r.body, L = R.products || [];
    L.forEach(x => { ['action_price', 'max_action_price', 'price', 'marketplace_seller_price', 'min_seller_price', 'alert_max_action_price'].forEach(k => { if (x[k] != null && typeof x[k] === 'object') x[k] = ozMoney_(x[k]); }); out.push(x); });
    if (L.length < 100) break; if (R.last_id && R.last_id !== last) last = R.last_id; else if (!R.last_id) off += L.length; else break; }
  return out; }
function ozAgOffers_(K, ids) { const M = {}, L = []; for (let i = 0; i < ids.length; i += 100) L.push(ids.slice(i, i + 100));
  if (!L.length) return M;
  UrlFetchApp.fetchAll(L.map(ch => Object.assign({ url: OZ_URL + '/v3/product/info/list' }, ozOpt_(K, { product_id: ch.map(String) })))).forEach(r => { const j = ozRes_(r);
    const items = j.body ? (j.body.items || (j.body.result && j.body.result.items) || []) : []; items.forEach(x => { if (x && x.id != null) M[String(x.id)] = { art: String(x.offer_id || ''), name: String(x.name || '') }; }); });
  return M; }
function ozAgRun_(who) {
  const cfg = ozAgCfg_(), key = ozAgKey_(cfg), st0 = ozAgGet_(), now = Date.now();
  const run = { at: new Date().toISOString(), by: who, acts: 0, seen: 0, n: 0, done: 0, err: '', note: '', mode: cfg.on ? cfg.mode : 'off' };
  let props = [], made = [];
  try {
    if (!key) throw new Error('не подключён ключ Озона');
    const G = (st0.guard && st0.guard.items) || {}, rate = st0.guard ? +st0.guard.rate || 0 : 0.08, target = st0.guard && st0.guard.target != null ? +st0.guard.target : 50;
    const gAge = st0.guard ? (now - Date.parse(st0.guard.at)) / 864e5 : 999;
    if (gAge > 30) run.note = st0.guard ? 'Себестоимость с сайта старше 30 дней — откройте вкладку «Озон», чтобы помощник считал по свежим данным' : 'Сайт ещё не прислал себестоимость товаров — откройте вкладку «Озон»';
    /* 15.12.2026: какие товары не продаются 7+ дней (есть остаток, нет заказов) — им можно в акции с маржой не ниже границы, и цену понемногу вниз (ozSlRun_) */
    if (cfg.on && cfg.mode === 'auto' && ozSlCfg_(cfg).on) { try { st0._sl = ozSlData_(ozSlCfg_(cfg), (st0.guard && st0.guard.items) || {}); } catch (e) { st0._sl = { err: String(e.message || e).slice(0, 200) }; } }
    const SL = (st0._sl && st0._sl.stall) || {}, lo0 = ozPmCfg_(cfg).lo;
    const A = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v1/actions', ozGet_(key.K)));
    if (A.code !== 200 || !A.body) throw new Error(ozAgErr_(A, '/v1/actions'));
    const acts = (A.body.result || []).filter(a => a && a.id != null && (!a.date_end || !(Date.parse(a.date_end) < now))).slice(0, 25);
    run.acts = acts.length;
    const rows = [];
    acts.forEach(a => {
      if (a.participating_products_count !== 0) ozAgPages_(key.K, '/v1/actions/products', +a.id, 500).forEach(p => rows.push({ a: a, p: p, on: true }));
      if (a.potential_products_count !== 0) ozAgPages_(key.K, '/v1/actions/candidates', +a.id, 500).forEach(p => rows.push({ a: a, p: p, on: false }));
    });
    run.seen = rows.length;
    const ids = []; rows.forEach(x => { const id = String(x.p.id != null ? x.p.id : x.p.product_id); x.pid = id; if (ids.indexOf(id) < 0) ids.push(id); });
    const OF = gAge > 30 ? {} : ozAgOffers_(key.K, ids), seenK = {};
    if (gAge <= 30) rows.forEach(x => {
      const o = OF[x.pid], art = o && o.art, g = art && G[art], k = x.a.id + '|' + x.pid; if (!g || g.p0 == null || seenK[k]) return; seenK[k] = 1;
      if (st0.skip[k] && st0.skip[k] > now) return;
      const base = { aid: String(x.a.id), title: String(x.a.title || 'Акция ' + x.a.id), end: String(x.a.date_end || ''), pid: x.pid, art: art, name: g.n || o.name || art, p0: g.p0, pt: g.pt, c: g.c, lim: g.R15 || g.p0 };
      /* 14.12.2026: у товаров realFBS своя цель — маржа не ниже g.lo (25%); в акцию — только если маржа по цене акции не ниже g.hi (30%) */
      const glo = g.lo != null ? +g.lo : null, ghi = g.hi != null ? +g.hi : null, pc0 = v => Math.round(v * 100) + '%';
      if (x.on) { const ap = +x.p.action_price; if (!(ap > 0)) return; const u = ozAgUnit_(g, ap, rate); if (glo != null ? u / ap >= glo - 0.0005 : u >= -0.5) return;
        props.push(Object.assign(base, { k: 'off', ap: ap, u: u, why: glo != null ? 'по акции ' + ap + ' ₽ — маржа ' + pc0(u / ap) + ' (нужно не ниже ' + pc0(glo) + ')' : 'по акции ' + ap + ' ₽ — минус ' + Math.abs(Math.round(u)) + ' ₽ с каждой продажи (без убытка от ' + g.p0 + ' ₽)' }));
      } else { const mx = +x.p.max_action_price; if (!(mx > 0)) return; const u = ozAgUnit_(g, mx, rate), okT = ghi != null ? u / mx >= ghi - 0.0005 : u >= target && u / mx >= lo0 - 0.0005;   /* 15.12.2026: и маржа не ниже 15% */
        /* товар без продаж 7+ дней — в акцию, если по цене акции маржа не ниже границы (FBO 15%, realFBS 25%) */
        const stl = SL[art], okS = !!stl && u / mx >= (glo != null ? glo : lo0) + 0.0005; if (!okT && !okS) return;
        const pr = Object.assign(base, { k: 'on', ap: mx, u: u, sl: okT ? 0 : 1, why: !okT ? 'не продаётся ' + stl.d + ' — в акции по ' + mx + ' ₽ маржа ' + pc0(u / mx) + ' (не ниже ' + pc0(glo != null ? glo : lo0) + '), прибыль ≈ ' + Math.round(u) + ' ₽ с 1 шт' : ghi != null ? 'можно по ' + mx + ' ₽ — маржа ' + pc0(u / mx) + ', прибыль ≈ ' + Math.round(u) + ' ₽ с 1 шт' : 'можно по ' + mx + ' ₽ — прибыль ≈ ' + Math.round(u) + ' ₽ с 1 шт (цель ' + target + ' ₽)' });
        if (+x.p.min_stock > 0) { pr.stock = Math.max(+x.p.min_stock, +x.p.stock || 0); pr.man = 'для этой акции Озон просит выделить остаток (' + pr.stock + ' шт) — проверьте и включите сами'; }
        props.push(pr); }
      /* 13.12.2026: товар Тани помощник ведёт так же, как ваш, — в минус не продаём ничей товар (просьба Даниила) */
    });
    props.forEach(x => { x.id = x.k + ':' + x.aid + ':' + x.pid; });
    props.sort((a, b) => (a.k === b.k ? (a.k === 'off' ? a.u - b.u : b.u - a.u) : a.k === 'off' ? -1 : 1));
    run.n = props.length;
    if (cfg.on && cfg.mode === 'auto') { const todo = props.filter(x => !x.man).slice(0, Math.max(0, +cfg.max || 0));
      if (todo.length) { made = ozAgExec_(key.K, todo, who === 'auto' ? 'помощник' : who); const okIds = made.filter(m => m.ok).map(m => m.id); props = props.filter(x => okIds.indexOf(x.id) < 0); run.done = okIds.length; } }
  } catch (e) { run.err = String(e.message || e).slice(0, 300); }
  st0._off = made.filter(m => m.ok && m.k === 'off').map(m => m.art);
  let pm = null; try { pm = ozPmRun_(cfg, key, st0, who === 'auto' ? 'помощник' : who); } catch (e) { pm = { made: [], err: String(e.message || e).slice(0, 200) }; }
  if (pm) { run.pm = { n: pm.n || 0, done: (pm.made || []).filter(m => m.ok).length, note: pm.note || '', err: pm.err || '', low: pm.low || [] }; made = made.concat(pm.made || []); }
  st0._on = made.filter(m => m.ok && m.k === 'on').map(m => m.art);
  st0._up = ((pm && pm.made) || []).filter(m => m.ok && m.k === 'price').map(m => m.art);   /* цену только что подняли — в эту проверку не снижать */
  let sl = null; try { sl = ozSlRun_(cfg, key, st0, who === 'auto' ? 'помощник' : who); } catch (e) { sl = { made: [], err: String(e.message || e).slice(0, 200) }; }
  if (sl) { run.sl = { n: sl.n || 0, done: (sl.made || []).filter(m => m.ok).length, floor: sl.floor || [], list: sl.list || [], err: sl.err || '', note: sl.note || '' }; made = made.concat(sl.made || []); }
  let ad = null; try { ad = ozAdRun_(cfg, st0, who === 'auto' ? 'помощник' : who); } catch (e) { ad = { made: [], err: String(e.message || e).slice(0, 200) }; }
  if (ad) { run.ad = { n: (ad.rows || []).length, done: (ad.made || []).filter(m => m.ok).length, err: ad.err || '', mg: ad.mg }; made = made.concat(ad.made || []); }
  const prevIds = (st0.props || []).map(x => x.id);
  ozAgEdit_(s => { s.run = run; if (!run.err) s.props = props; if (ad && !ad.err) s.ad = { at: run.at, mg: ad.mg, rows: ad.rows || [] }; made.slice().reverse().forEach(m => s.log.unshift(m));
    (ad && ad.made || []).forEach(m => { if (m.ok) s.skip['ad|' + m.cid] = Date.now() + 3 * 864e5; });
    (sl && sl.made || []).forEach(m => { s.skip['sl|' + m.art] = Date.now() + (m.ok ? ozSlCfg_(cfg).cool * 864e5 - 4 * 36e5 : 864e5); });
    (pm && pm.made || []).forEach(m => { if (m.k === 'min') { s.skip['mn|' + m.art] = Date.now() + (m.ok ? 1 : 0.5) * 864e5; } else if (m.ok) s.skip['pm|' + m.art] = Date.now() + (ozPmCfg_(cfg).cool || 2) * 864e5; }); });
  const fresh = props.filter(x => prevIds.indexOf(x.id) < 0);
  const ev = made.map(m => ({ action: 'Озон', text: m.k === 'adoff' ? (m.ok ? 'Остановил рекламу' : 'Не получилось остановить рекламу') + ' «' + m.title + '» — ' + m.why + (m.ok ? '' : ' · ' + m.err) : m.k === 'min' ? (m.ok ? 'Защита от минуса' : 'Не получилось поставить защиту') + ': ' + m.name + ' (' + m.art + ') — ' + m.why + (m.ok ? '' : ' · ' + m.err) : m.k === 'down' ? (m.ok ? 'Снизил цену (нет продаж)' : 'Не получилось снизить цену') + ': ' + m.name + ' (' + m.art + ') ' + m.prev + ' → ' + m.ap + ' ₽ — ' + m.why + (m.ok ? '' : ' · ' + m.err) : m.k === 'price' ? (m.ok ? 'Поднял цену' : 'Не получилось поднять цену') + ': ' + m.name + ' (' + m.art + ') ' + m.prev + ' → ' + m.ap + ' ₽ — ' + m.why + (m.ok ? '' : ' · ' + m.err)
    : (m.ok ? (m.k === 'on' ? 'Добавил в акцию' : 'Убрал из акции') : 'Не получилось ' + (m.k === 'on' ? 'добавить в акцию' : 'убрать из акции')) + ' «' + m.title + '»: ' + m.name + ' (' + m.art + ') — ' + m.why + (m.ok ? '' : ' · ' + m.err) }));
  if (sl && sl.err && who === 'auto') ev.push({ action: 'Озон', text: 'Помощник не смог проверить товары без продаж: ' + sl.err });
  if (pm && pm.err && who === 'auto') ev.push({ action: 'Озон', text: 'Помощник не смог проверить маржу: ' + pm.err });
  if (fresh.length) ev.push({ action: 'Озон', text: 'Помощник предлагает ' + fresh.length + ' ' + (fresh.length === 1 ? 'изменение' : 'изменений') + ' по акциям: ' + fresh.slice(0, 3).map(x => (x.k === 'on' ? '+ ' : '− ') + x.name).join('; ') + (fresh.length > 3 ? '…' : '') + ' — вкладка «Озон»' });
  if (run.err && who === 'auto') ev.push({ action: 'Озон', text: 'Помощник не смог проверить акции: ' + run.err });
  try { if (ev.length) log_({ name: 'Озон-помощник' }, ev); } catch (e) {}
  return run;
}
/* ===== Маржа 15–20% (Code.gs ≥ 68, 10.12.2026, просьба Даниила «чтобы маржа держалась не ниже 15–20%») =====
   Сайт раз в 5 минут (пока открыт у Даниила) присылает по каждому артикулу за 30 дней: выручку с 1 шт (rv, как засчитал Озон),
   маржу сейчас (mh = прибыль ÷ выручка; прибыль = после всех удержаний Озона за товар, доли общих расходов магазина, налога и себестоимости)
   и выручку с 1 шт для маржи 20% (R20). Если маржа ниже 15% — цена на Озоне поднимается во столько раз, во сколько R20 больше rv,
   но не больше чем на cap (30%) за раз; потом 7 дней этот товар не трогается (пока не накопятся продажи по новой цене).
   Только поднимает — не снижает. Товар без себестоимости, меньше 3 продаж за 30 дней или данные с сайта старше 3 дней — не трогается.
   Настройка — OZ_AGENT.pm {on, lo, hi, cap, max, t}; включить — функция ozMarginOn в Apps Script (выключить — ozMarginOff). */
const OZ_PM_DEF = { on: false, lo: 0.15, hi: 0.20, cap: 1.0, max: 30, t: 1, cool: 2 };
function ozPmCfg_(cfg) { return Object.assign({}, OZ_PM_DEF, (cfg && cfg.pm) || {}); }
function ozPmRun_(cfg, key, st0, who) {
  const pc = ozPmCfg_(cfg); if (!cfg.on || !pc.on) return null; if (!key) return { made: [], err: 'не подключён ключ Озона' };
  const G = (st0.guard && st0.guard.items) || {}, age = st0.guard ? (Date.now() - Date.parse(st0.guard.at)) / 864e5 : 999;
  if (age > 30) return { made: [], note: 'данные с сайта старше 30 дней — откройте вкладку «Озон» → «Цены и остатки», чтобы помощник посчитал по свежим расходам' };
  /* 13.12.2026: маржа считается по ЦЕНЕ СЕЙЧАС (цена с акциями продавца — marketing_seller_price) и расходам с сайта (r, fix, c),
     а не по продажам прошлых дней — помощник работает и без открытого сайта. Плюс защита: минимальная цена на Озоне = «без убытка». */
  const now = Date.now(), rate = st0.guard ? +st0.guard.rate || 0.08 : 0.08, rfM = st0.guard && st0.guard.rf, rfOld = !rfM || !rfM.at || (now - Date.parse(rfM.at)) / 864e5 > 3;
  const arts = Object.keys(G).filter(a => G[a] && G[a].c != null && G[a].p0 > 0 && !(G[a].t && !pc.t) && !(G[a].rf && rfOld));
  const P = {}; for (let i = 0; i < arts.length; i += 100) Object.assign(P, ozAgPrices_(key.K, arts.slice(i, i + 100)));
  const need = (g, mg) => { const k = (1 - (+g.r || 0)) * (1 - rate) - mg; return k > 0.05 ? Math.ceil(((+g.fix || 0) * (1 - rate) + (+g.c || 0)) / k) : null; };
  const out = { made: [], n: 0, low: [] }, cand = [];
  const offArts = (st0._off || []);
  arts.forEach(a => { const g = G[a], cur = P[a]; if (!cur || !(cur.price > 0)) return; const pe = cur.mk > 0 && offArts.indexOf(a) < 0 ? Math.min(cur.mk, cur.price) : cur.price;
    const lo = g.lo != null ? +g.lo : pc.lo, hi = g.hi != null ? +g.hi : pc.hi, u = ozAgUnit_(g, pe, rate), mg = u / pe, p20 = need(g, hi);
    if (mg >= lo || !p20) return; if (st0.skip && st0.skip['pm|' + a] > now) return;
    cand.push({ art: a, g: g, cur: cur, mh: mg, pe: pe, p20: p20, lo: lo, hi: hi }); });
  if (rfOld && Object.keys(G).some(a => G[a] && G[a].rf)) out.note = 'realFBS: закупка с сайта старше 3 дней — цены realFBS не трогаю, пока сайт не пришлёт свежие данные (откройте сайт)';
  cand.sort((x, y) => x.mh - y.mh); out.n = cand.length; out.low = cand.slice(0, 20).map(x => [x.art, Math.round(x.mh * 1000) / 10]);
  cand.slice(0, Math.max(0, +pc.max || 0)).forEach(x => { const cur = x.cur, g = x.g;
    const goal = Math.ceil(cur.price * x.p20 / x.pe), np = Math.min(goal, Math.ceil(cur.price * (1 + (+pc.cap || 1)))), f = goal / cur.price, capd = np < goal; x.f = f;
    if (!(np > cur.price)) return;
    const why = (g.rf ? 'realFBS: ' : '') + 'продавался по ' + Math.round(x.pe) + ' ₽ — маржа ' + Math.round(x.mh * 100) + '% (нужно не ниже ' + Math.round(x.lo * 100) + '%), цель ' + Math.round(x.hi * 100) + '%' + (g.rf ? ' (закупка — по «ДАНЯ»)' : '') + (capd ? ' — за раз не больше +' + Math.round((+pc.cap || 1) * 100) + '%, остальное в следующий раз' : '');
    const m = ozAgPriceSet_(key.K, x.art, np, cur.old > np ? cur.old : 0, who, g.n || x.art);
    m.prev = cur.price; m.prevOld = cur.old; m.title = (g.mm ? 'Своя маржа ' + Math.round(x.lo * 100) + '%' : 'Маржа ' + Math.round(x.lo * 100) + '–' + Math.round(x.hi * 100) + '%') + (g.rf ? ' · realFBS' : ''); m.why = why; out.made.push(m); if (m.ok) { cur.price = np; cur.mk = 0; } });
  /* защита после подъёма цен: минимальная цена (ниже неё акции Озона цену не опустят) не ниже «без убытка» */
  arts.forEach(a => { const g = G[a], cur = P[a], p0 = need(g, (g.rf || g.mm) && g.lo != null ? +g.lo : 0); if (!cur || !(cur.price > 0) || !p0) return; const want = Math.min(p0, cur.price);
    if (cur.min >= want || (st0.skip && st0.skip['mn|' + a] > now)) return;
    const m = ozAgMinSet_(key.K, a, cur, want, who, g.n || a); m.prevMin = cur.min; if (g.rf || g.mm) m.why = 'минимальная цена ' + (cur.min || 0) + ' → ' + Math.ceil(want) + ' ₽ (маржа ' + Math.round((+g.lo || 0) * 100) + '%) — акции Озона не опустят цену ниже'; out.made.push(m); });
  st0._P = P;   /* цены сейчас (после подъёмов) — для проверки рекламы */
  return out; }
/* включить / выключить «держать маржу» — запустить в Apps Script (ставит и расписание помощника, раз в 6 часов) */
function ozMarginOn() { const pr = PropertiesService.getScriptProperties(), c = ozAgCfg_(); c.on = true; c.pm = Object.assign(ozPmCfg_(c), { on: true });
  pr.setProperty('OZ_AGENT', JSON.stringify(c)); if (!ozAgTrig_()) ScriptApp.newTrigger('ozAgentTick').timeBased().everyHours(6).create();
  try { log_({ name: 'Даниил' }, [{ action: 'Озон', text: 'Помощник: держать маржу не ниже ' + Math.round(c.pm.lo * 100) + '% (поднимать до ' + Math.round(c.pm.hi * 100) + '%), не больше +' + Math.round(c.pm.cap * 100) + '% за раз' }]); } catch (e) {}
  const r = ozAgRun_('Даниил'); return 'Включено. Проверено: ' + JSON.stringify(r.pm || {}) + (r.err ? ' · акции: ' + r.err : ''); }
function ozMarginOff() { const pr = PropertiesService.getScriptProperties(), c = ozAgCfg_(); c.pm = Object.assign(ozPmCfg_(c), { on: false }); pr.setProperty('OZ_AGENT', JSON.stringify(c)); return 'Выключено: цены больше не меняются сами'; }
/* ===== Товар без продаж (Code.gs ≥ 81, 15.12.2026, просьба Даниила «чтобы товар начинал продаваться, но не ниже заданной маржи») =====
   Товар с остатком (склад Озона или свой), по которому 7 дней не было ни одного заказа, — помощник раз в 2 дня снижает цену на 5%,
   но не ниже цены, при которой маржа = граница (FBO 15%, realFBS 25%) + 0,5%, и не ниже минимальной цены в кабинете.
   Плюс в ozAgRun_: такой товар добавляется в акции Озона, если по цене акции маржа не ниже границы. Рекламу не включает.
   Работает только в режиме «сам» (OZ_AGENT.on + mode auto). Настройка — OZ_AGENT.sl {on, days, step, cool, max}.
   Продажи и остатки — из ozon-summary.json (обновляется раз в час), если ему больше 3 часов — собирается заново.
   Каждое снижение — в журнале помощника (k: 'down') и в «Событиях», «Отменить» возвращает цену и 2 недели товар не трогается. */
const OZ_SL_DEF = { on: true, days: 7, step: 0.05, cool: 2, max: 20, gap: 0.005 };
const OZ_SL_MM_DAYS = 3;   /* товар со своей маржой (распродать) — снижать уже после 3 дней без заказов */
function ozSlCfg_(cfg) { return Object.assign({}, OZ_SL_DEF, (cfg && cfg.sl) || {}); }
/* цена продажи, при которой маржа = mg (та же формула, что ozPmRun_) */
function ozNeed_(g, rate, mg) { const k = (1 - (+g.r || 0)) * (1 - rate) - mg; return k > 0.05 ? Math.ceil(((+g.fix || 0) * (1 - rate) + (+g.c || 0)) / k) : null; }
function ozSlData_(sc, G) { G = G || {};
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('OZ_SUM_FILE'); let o = null;
  if (id) { try { o = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); } catch (e) { o = null; } }
  if (!o || !o.at || Date.now() - Date.parse(o.at) > 3 * 36e5) { o = ozSumBuild_(); try { ozSumPut_(o); } catch (e) {} }
  const bad = (o.errs || []).filter(e => /заказы|остатки/.test(e));
  if (bad.length) return { err: 'Озон не отдал заказы или остатки — без них не понять, что не продаётся (' + bad.join('; ').slice(0, 160) + ')', stall: {} };
  const last = {}, stock = {}, lim = ozSumMsk_(new Date(Date.now() - (+sc.days || 7) * 864e5)), limM = ozSumMsk_(new Date(Date.now() - OZ_SL_MM_DAYS * 864e5));
  (o.orders || []).forEach(r => { if (/cancel/i.test(String(r[2] || ''))) return; (r[3] || []).forEach(x => { const a = String(x[0] || ''); if (a && (!last[a] || last[a] < r[0])) last[a] = r[0]; }); });
  (o.stocks || []).forEach(x => { const a = String(x[0] || ''); if (!a) return; const q = stock[a] || [0, 0]; q[0] += +x[1] || 0; q[1] += +x[2] || 0; stock[a] = q; });
  const stall = {};
  Object.keys(stock).forEach(a => { const q = stock[a]; if (q[0] + q[1] <= 0) return; if (last[a] && last[a] >= limM) return;
    const mm = G[a] && G[a].mm; if (last[a] && last[a] >= lim && !(mm && last[a] < limM)) return;
    stall[a] = { oz: q[0], own: q[1], last: last[a] || '', d: last[a] ? 'с ' + last[a].slice(8, 10) + '.' + last[a].slice(5, 7) : (mm ? OZ_SL_MM_DAYS : (+sc.days || 7)) + '+ дней' }; });
  return { stall: stall, at: o.at }; }
function ozSlRun_(cfg, key, st0, who) {
  const sc = ozSlCfg_(cfg), pc = ozPmCfg_(cfg); if (!cfg.on || cfg.mode !== 'auto' || !sc.on) return null;
  if (!key) return { made: [], err: 'не подключён ключ Озона' };
  const D = st0._sl; if (!D) return null; if (D.err) return { made: [], err: D.err };
  const G = (st0.guard && st0.guard.items) || {}, now = Date.now(), age = st0.guard ? (now - Date.parse(st0.guard.at)) / 864e5 : 999;
  if (age > 30) return { made: [], note: 'данные с сайта старше 30 дней — откройте вкладку «Озон» → «Цены и остатки»' };
  const rate = st0.guard ? +st0.guard.rate || 0.08 : 0.08, rfM = st0.guard && st0.guard.rf, rfOld = !rfM || !rfM.at || (now - Date.parse(rfM.at)) / 864e5 > 3;
  const arts = Object.keys(D.stall).filter(a => G[a] && G[a].c != null && G[a].p0 > 0 && !(G[a].t && !pc.t) && !(G[a].rf && rfOld) && (st0._on || []).indexOf(a) < 0 && (st0._up || []).indexOf(a) < 0);
  const out = { made: [], n: Object.keys(D.stall).length, floor: [], list: [] };
  const nocost = Object.keys(D.stall).filter(a => !(G[a] && G[a].c != null && G[a].p0 > 0));
  if (nocost.length) out.note = 'без себестоимости не трогаю: ' + nocost.slice(0, 5).join(', ') + (nocost.length > 5 ? '…' : '');
  const P = {}, P0 = st0._P || {}; const miss = arts.filter(a => !P0[a]); arts.forEach(a => { if (P0[a]) P[a] = P0[a]; });
  for (let i = 0; i < miss.length; i += 100) Object.assign(P, ozAgPrices_(key.K, miss.slice(i, i + 100)));
  let left = Math.max(0, +sc.max || 0), pcR = v => Math.round(v * 1000) / 10;
  arts.forEach(a => { const g = G[a], cur = P[a], z = D.stall[a]; if (!cur || !(cur.price > 0)) return;
    const pe = cur.mk > 0 ? Math.min(cur.mk, cur.price) : cur.price, lo = g.lo != null ? +g.lo : pc.lo, pF = ozNeed_(g, rate, lo + sc.gap), mg = ozAgUnit_(g, pe, rate) / pe;
    out.list.push([a, g.n || a, z.d, Math.round(pe), pcR(mg)]);
    if (!pF) return;
    if (pe <= pF + 1) { out.floor.push([a, g.n || a, pcR(mg)]); return; }
    if (st0.skip && (st0.skip['sl|' + a] > now || st0.skip['pm|' + a] > now)) return;
    if (!left) return;
    const peN = Math.max(Math.round(pe * (1 - sc.step)), pF); let np = Math.ceil(cur.price * peN / pe); if (cur.min > 0) np = Math.max(np, cur.min);
    if (!(np < cur.price)) { out.floor.push([a, g.n || a, pcR(mg)]); return; }
    left--;
    const mgN = ozAgUnit_(g, pe * np / cur.price, rate) / (pe * np / cur.price), atF = peN <= pF;
    const m = ozAgPriceSet_(key.K, a, np, cur.old > np ? cur.old : 0, who, g.n || a);
    m.k = 'down'; m.prev = cur.price; m.prevOld = cur.old; m.title = 'Нет продаж' + (g.mm ? ' · своя маржа ' + Math.round(lo * 100) + '%' : '') + (g.rf ? ' · realFBS' : '');
    m.why = 'нет заказов ' + z.d + ', на складе ' + (z.oz ? 'Озона ' + z.oz + ' шт' : '') + (z.oz && z.own ? ', ' : '') + (z.own ? 'своём ' + z.own + ' шт' : '') + ' — цена −' + Math.round((1 - np / cur.price) * 100) + '%, маржа ' + pcR(mg) + '% → ' + pcR(mgN) + '% (не ниже ' + Math.round(lo * 100) + '%)' + (atF ? ' — дошли до границы, ниже не опущу' : '');
    if (m.ok) { cur.price = np; cur.mk = 0; } out.made.push(m); });
  out.list = out.list.slice(0, 40); out.floor = out.floor.slice(0, 40); return out; }
/* ===== Реклама Озона (Performance API, Code.gs ≥ 75, 14.12.2026, просьба Даниила «реклама — только если не в убыток») =====
   Ключ — свойство скрипта OZ_PERF {c — Client ID (…@advertising.performance.ozon.ru), k — Client Secret}; токен на 30 минут — в кэше скрипта.
   Раз в 6 часов (вместе с помощником): кампании и расходы за 7 дней. Если кампания потратила 300+ ₽, а ДРР (расход ÷ продажи с рекламы)
   выше средней маржи магазина (маржа с сайта уже учитывает среднюю рекламу — правило строже, чем нужно) — реклама съедает прибыль:
   в режиме «сам» кампания останавливается (3 дня не трогается, «Отменить» — запускает снова). Сам помощник рекламу НЕ запускает и бюджеты не меняет. */
const OZ_PERF_URL = 'https://api-performance.ozon.ru';
function ozPerfKey_() { try { const v = JSON.parse(PropertiesService.getScriptProperties().getProperty('OZ_PERF') || 'null'); return v && v.c && v.k ? v : null; } catch (e) { return null; } }
function ozPerfView_() { const K = ozPerfKey_(); return K ? { on: true, c4: String(K.c).split('@')[0].slice(-4), at: K.at || '' } : { on: false }; }
function ozPerfTokNew_(K) { let r; try { r = UrlFetchApp.fetch(OZ_PERF_URL + '/api/client/token', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ client_id: K.c, client_secret: K.k, grant_type: 'client_credentials' }), muteHttpExceptions: true }); }
  catch (e) { return { ok: false, err: String(e.message || e).slice(0, 150) }; }
  const j = ozRes_(r); if (j.code === 200 && j.body && j.body.access_token) return { ok: true, tok: String(j.body.access_token) };
  return { ok: false, err: 'код ' + j.code + (j.body && (j.body.error_description || j.body.message || j.body.error) ? ' — ' + (j.body.error_description || j.body.message || j.body.error) : j.text ? ' — ' + j.text : '') }; }
function ozPerfReq_(method, path, body) { const K = ozPerfKey_(); if (!K) throw new Error('не подключён ключ рекламы'); const C = CacheService.getScriptCache();
  for (let i = 0; i < 2; i++) { let tok = i ? '' : C.get('ozperf_tok');
    if (!tok) { const t = ozPerfTokNew_(K); if (!t.ok) throw new Error('Озон не выдал доступ к рекламе: ' + t.err); tok = t.tok; C.put('ozperf_tok', tok, 1500); }
    const o = { method: method, headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true }; if (method !== 'get') { o.contentType = 'application/json'; o.payload = JSON.stringify(body || {}); }
    const r = ozRes_(UrlFetchApp.fetch(OZ_PERF_URL + path, o)); if (r.code === 401 && !i) { C.remove('ozperf_tok'); continue; } return r; }
  return { code: 401, body: null, text: 'нет доступа' }; }
const ozPerfN_ = v => { if (v == null || v === '') return 0; const n = +String(v).replace(/\s/g, '').replace(',', '.'); return isFinite(n) ? n : 0; };
const ozMskDay_ = ms => Utilities.formatDate(new Date(ms), 'Europe/Moscow', 'yyyy-MM-dd');
/* кампании + расход и продажи с рекламы за 7 дней: [{cid, title, state, run, type, pay, s — расход, o — продажи, n — заказы, drr}] */
function ozAdStat_() {
  const L = ozPerfReq_('get', '/api/client/campaign'); if (L.code !== 200 || !L.body) throw new Error('кампании: ' + ozAgErr_(L, '/api/client/campaign'));
  const camps = (L.body.list || L.body.campaigns || L.body.items || []).filter(c => c && c.id != null), M = {};
  camps.forEach(c => { const st = String(c.state || ''); M[String(c.id)] = { cid: String(c.id), title: String(c.title || 'Кампания ' + c.id).slice(0, 120), state: st, run: /RUNNING|ACTIVE/i.test(st), type: String(c.advObjectType || c.type || ''), pay: String(c.paymentType || ''), s: 0, o: 0, n: 0 }; });
  const to = ozMskDay_(Date.now()), from = ozMskDay_(Date.now() - 6 * 864e5);
  const D = ozPerfReq_('get', '/api/client/statistics/daily/json?dateFrom=' + from + '&dateTo=' + to);
  if (D.code !== 200 || !D.body) throw new Error('статистика: ' + ozAgErr_(D, '/api/client/statistics/daily/json'));
  (D.body.rows || D.body.list || []).forEach(r => { const id = String(r.id != null ? r.id : r.campaignId); const x = M[id] || (M[id] = { cid: id, title: String(r.title || 'Кампания ' + id), state: '', run: false, type: '', pay: '', s: 0, o: 0, n: 0 });
    x.s += ozPerfN_(r.moneySpent != null ? r.moneySpent : r.expense); x.o += ozPerfN_(r.ordersMoney != null ? r.ordersMoney : r.revenue); x.n += ozPerfN_(r.orders); });
  const rows = Object.keys(M).map(k => M[k]).map(x => Object.assign(x, { s: Math.round(x.s * 100) / 100, o: Math.round(x.o * 100) / 100, drr: x.o > 0 ? Math.round(x.s / x.o * 1e4) / 1e4 : (x.s > 0 ? null : 0) }));
  rows.sort((a, b) => b.s - a.s); return { from: from, to: to, rows: rows.slice(0, 80) }; }
/* средняя маржа магазина по ценам сейчас (с сайта): Σ шт × цена × маржа ÷ Σ шт × цена */
function ozAdMargin_(st0) { const G = (st0.guard && st0.guard.items) || {}, P = st0._P || {}, rate = st0.guard ? +st0.guard.rate || 0.08 : 0.08; let a = 0, b = 0;
  Object.keys(G).forEach(k => { const g = G[k]; if (!g || !(g.q > 0) || g.mm) return; const cur = P[k], pe = cur && cur.price > 0 ? (cur.mk > 0 ? Math.min(cur.mk, cur.price) : cur.price) : (g.pe || g.rv);
    const mh = cur && cur.price > 0 && g.c != null ? ozAgUnit_(g, pe, rate) / pe : g.mh; if (mh == null || !(pe > 0)) return; const w = g.q * pe; a += w * mh; b += w; });
  return b > 0 ? Math.round(a / b * 1e4) / 1e4 : null; }
/* 24.12.2026: «Оплата за заказ» (ALL_SKU_PROMO) — платим только за уже сделанные заказы, статистика Озона продаж с неё не отдаёт
   (видно «расход N, продажи 0»), а выключить её через API Озон не даёт (400). Помощник такие кампании не трогает. */
const ozAdCpo_ = x => /ALL_SKU_PROMO|PER_ORDER|CPO/i.test(String(x.type || '') + ' ' + String(x.pay || '')) || /оплата за заказ/i.test(String(x.title || ''));
function ozAdSet_(x, on, who) { const r = ozPerfReq_('post', '/api/client/campaign/' + encodeURIComponent(x.cid) + '/' + (on ? 'activate' : 'deactivate'), {});
  const ok = r.code === 200; return Object.assign({}, x, { k: on ? 'adon' : 'adoff', lid: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), by: who, ok: ok, err: ok ? '' : ozAgErr_(r, 'реклама').slice(0, 200), why: on ? 'отмена: ' + (x.why || '') : x.why, name: x.title, art: 'кампания ' + x.cid }); }
function ozAdRun_(cfg, st0, who) {
  if (!ozPerfKey_()) return null; const S = ozAdStat_(), mg = ozAdMargin_(st0), now = Date.now(), out = { made: [], rows: S.rows, mg: mg };
  if (mg == null) { out.err = 'нет маржи товаров с сайта — откройте вкладку «Озон»'; return out; }
  S.rows.forEach(x => { if (ozAdCpo_(x)) x.cpo = 1; });
  const bad = S.rows.filter(x => x.run && !x.cpo && x.s >= 300 && (x.drr == null || x.drr > Math.max(0, mg)) && !(st0.skip && st0.skip['ad|' + x.cid] > now));
  bad.forEach(x => { x.bad = 1; x.why = 'за 7 дней реклама потратила ' + Math.round(x.s) + ' ₽, продажи с неё ' + Math.round(x.o) + ' ₽ — ДРР ' + (x.drr == null ? '∞' : Math.round(x.drr * 100) + '%') + ' при средней марже ' + Math.round(mg * 100) + '%: реклама съедает прибыль'; });
  if (cfg.on && cfg.mode === 'auto') bad.slice(0, 10).forEach(x => out.made.push(ozAdSet_(x, false, who)));
  return out; }
function ozGet_(K) { return { method: 'get', headers: { 'Client-Id': String(K.c), 'Api-Key': String(K.k) }, muteHttpExceptions: true }; }
/* убрать / добавить в акцию по новой логике: «Промокоды» — /v2/actions/products/deactivate, остальные — /v1/actions/products/update
   с предельной ценой: для «убрать» ставим цену не ниже «маржа 15%» (или «без убытка»): выше лимита акции — Озон убирает товар,
   ниже — товар остаётся в акции, но по цене, которая не в минус. Старые v1 activate/deactivate — запасной путь. */
function ozAgExec2_(K, G, on, aid) { const res = {};
  const upd = (lst) => { const body = { action_id: aid, products: lst.map(x => { const o = { product_id: +x.pid, action_price: { amount: String(Math.ceil(x.np)), currency: 'RUB' } }; if (x.stock) o.stock = +x.stock; return o; }) };
    let r; try { r = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v1/actions/products/update', ozOpt_(K, body))); } catch (e) { r = { code: 0, body: null, text: String(e.message || e) }; }
    const B = r.body && r.body.result && !Array.isArray(r.body.result) ? r.body.result : (r.body || {}), rej = {}; (B.rejected || []).forEach(j => { rej[String(j.product_id)] = String(j.reason || 'отклонено'); });
    lst.forEach(x => { const id = String(x.pid), nc = /no changes/i.test(rej[id] || '');
      if (r.code === 200 && (!rej[id] || nc)) res[id] = { ok: true, how: nc ? 'предельная цена уже ' + Math.ceil(x.np) + ' ₽ — ниже Озон не опустит' : (B.deactivated_product_ids || []).map(String).indexOf(id) >= 0 ? 'убран' : 'цена в акции ' + Math.ceil(x.np) + ' ₽' };
      else res[id] = { ok: false, err: rej[id] || ozAgErr_(r, 'акция') }; }); };   /* «Product update has no changes» — предельная цена уже такая: товар и так не продаётся ниже неё */
  if (on) { upd(G.map(x => Object.assign({}, x, { np: x.ap }))); }
  else { let r; try { r = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v2/actions/products/deactivate', ozOpt_(K, { action_id: aid, product_ids: G.map(x => String(x.pid)) }))); } catch (e) { r = { code: 0, body: null, text: String(e.message || e) }; }
    const done = r.code === 200 && r.body ? (r.body.product_ids || (r.body.result && r.body.result.product_ids) || []).map(String) : [];
    G.forEach(x => { if (done.indexOf(String(x.pid)) >= 0) res[String(x.pid)] = { ok: true, how: 'убран' }; });
    const rest = G.filter(x => !res[String(x.pid)]); if (rest.length) upd(rest.map(x => Object.assign({}, x, { np: Math.max(+x.lim || 0, +x.p0 || 0, (+x.ap || 0) + 1) }))); }
  return res; }
function ozAgExec_(K, L, who) { const out = [], grp = {};
  L.forEach(x => { (grp[x.k + '|' + x.aid] = grp[x.k + '|' + x.aid] || []).push(x); });
  Object.keys(grp).forEach(gk => { const G = grp[gk], on = G[0].k === 'on', aid = +G[0].aid;
    const R2 = ozAgExec2_(K, G, on, aid); if (G.every(x => R2[String(x.pid)] && R2[String(x.pid)].ok)) { G.forEach(x => out.push(Object.assign({}, x, { lid: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), by: who, ok: true, err: '', why: x.why + ' → ' + R2[String(x.pid)].how }))); return; }
    G.forEach(x => { const q = R2[String(x.pid)]; if (q && q.ok) out.push(Object.assign({}, x, { lid: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), by: who, ok: true, err: '', why: x.why + ' → ' + q.how })); });
    const G1 = G.filter(x => !(R2[String(x.pid)] && R2[String(x.pid)].ok)); if (!G1.length) return;
    const body = on ? { action_id: aid, products: G1.map(x => { const o = { product_id: +x.pid, action_price: +x.ap }; if (x.stock) o.stock = +x.stock; return o; }) } : { action_id: aid, product_ids: G1.map(x => +x.pid) };
    let r; try { r = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v1/actions/products/' + (on ? 'activate' : 'deactivate'), ozOpt_(K, body))); } catch (e) { r = { code: 0, body: null, text: String(e.message || e) }; }
    const R = (r.body && r.body.result) || {}, okIds = (R.product_ids || []).map(String), rej = {}; (R.rejected || []).forEach(j => { rej[String(j.product_id)] = String(j.reason || 'отклонено'); });
    G1.forEach(x => { const ok = r.code === 200 && !rej[String(x.pid)] && (!R.product_ids || okIds.indexOf(String(x.pid)) >= 0);
      const e2 = R2[String(x.pid)] && R2[String(x.pid)].err; out.push(Object.assign({}, x, { lid: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(), by: who, ok: ok, err: ok ? '' : (e2 || rej[String(x.pid)] || ozAgErr_(r, 'акция')).slice(0, 200) })); }); });
  return out; }
function ozAgTrig_() { return ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'ozAgentTick'); }
/* триггер: каждые 6 часов. Ставится сам при включении помощника на сайте (нужно разрешение — функция authorize) */
/* 27.12.2026, просьба Даниила «сделай всё сам»: проверка маржи (pm) включается сама один раз — без ручного запуска ozMarginOn.
   Если потом выключить функцией ozMarginOff — больше сама не включится (метка OZ_PM_AUTO1). */
function ozPmAuto_(cfg) { const pr = PropertiesService.getScriptProperties(); if (!cfg.on || pr.getProperty('OZ_PM_AUTO1')) return cfg;
  pr.setProperty('OZ_PM_AUTO1', new Date().toISOString()); if (ozPmCfg_(cfg).on) return cfg;
  const c = ozAgCfg_(); c.pm = Object.assign(ozPmCfg_(c), { on: true }); pr.setProperty('OZ_AGENT', JSON.stringify(c));
  try { log_({ name: 'Озон-помощник' }, [{ action: 'Озон', text: 'Помощник: включил проверку маржи — держать не ниже ' + Math.round(c.pm.lo * 100) + '% (поднимать до ' + Math.round(c.pm.hi * 100) + '%). Выключить — функция ozMarginOff' }]); } catch (e) {}
  return c; }
function ozAgentTick() { let cfg = ozAgCfg_(); if (!cfg.on) return 'off'; /* ozPmAuto_(cfg) не вызываем (29.12.2026): 22.12 Даниил остановил поднятие цен — оно удваивало цены; вернуть только после его «да» */ return JSON.stringify(ozAgRun_('auto')); }
function ozAgView_(s) { const cfg = ozAgCfg_(); let trig = null; try { trig = ozAgTrig_(); } catch (e) { trig = null; }
  return { ok: true, ver: CODE_VER, cfg: cfg, trig: trig, run: s.run || null, props: s.props || [], log: (s.log || []).slice(0, 80),
    guard: s.guard ? { at: s.guard.at, by: s.guard.by, n: Object.keys(s.guard.items || {}).length, target: s.guard.target, rf: s.guard.rf || null } : null, perf: ozPerfView_(), ad: s.ad || null }; }
function ozAgent_(p, me, op) {
  if (op === 'agStatus') return ozAgView_(ozAgGet_());
  if (op === 'agGuard') { let it = p.items; if (typeof it === 'string') { try { it = JSON.parse(it); } catch (e) { return { ok: false, error: 'данные не прочитались' }; } }
    if (!it || typeof it !== 'object') return { ok: false, error: 'нет данных' }; const clean = {};
    const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
    Object.keys(it).slice(0, 3000).forEach(a => { const g = it[a] || {}; if (!a || (num(g.p0) == null && num(g.R20) == null)) return;
      clean[String(a).slice(0, 80)] = { n: String(g.n || '').slice(0, 120), c: +g.c || 0, r: Math.max(0, Math.min(0.95, +g.r || 0)), fix: +g.fix || 0, p0: num(g.p0) == null ? null : Math.round(+g.p0), pt: num(g.pt) == null ? null : Math.round(+g.pt), t: g.t ? 1 : 0,
        mh: num(g.mh), rv: num(g.rv), R15: num(g.R15), R20: num(g.R20), q: num(g.q), cm: num(g.cm),
        pe: num(g.pe), st: num(g.st), u: num(g.u), net: num(g.net) };
      /* 14.12.2026: realFBS — своя цель маржи (lo — не ниже, hi — поднимать до) */
      if (g.rf) { const lo = num(g.lo), hi = num(g.hi); Object.assign(clean[String(a).slice(0, 80)], { rf: 1, lo: lo == null ? 0.25 : Math.max(0, Math.min(0.8, lo)), hi: hi == null ? 0.30 : Math.max(0, Math.min(0.8, hi)) }); }
      /* 15.12.2026 (Code.gs ≥ 83): своя маржа товара (mm) — например 0%, чтобы продать завалявшийся товар по себестоимости */
      if (g.mm) { const lo = num(g.lo), hi = num(g.hi); if (lo != null) Object.assign(clean[String(a).slice(0, 80)], { mm: 1, lo: Math.max(0, Math.min(0.8, lo)), hi: Math.max(0, Math.min(0.8, hi == null ? lo : hi)) }); } });   /* 13.12.2026: цена продажи сейчас, остаток, прибыль и на р/с с 1 шт — для сводки и ИИ */
    let rf = null; try { rf = p.rf ? JSON.parse(String(p.rf)) : null; } catch (e) { rf = null; }
    ozAgEdit_(s => { s.guard = { at: new Date().toISOString(), by: me.name, rate: Math.max(0, Math.min(0.5, +p.rate || 0)), target: isFinite(+p.target) ? +p.target : 50, items: clean, rf: rf && typeof rf === 'object' ? rf : null }; });
    return { ok: true, n: Object.keys(clean).length }; }
  if (op === 'agCfg') { const c = ozAgCfg_();
    if (p.on != null) c.on = String(p.on) === '1' || p.on === true; if (p.mode === 'auto' || p.mode === 'advise') c.mode = p.mode;
    if (p.max != null && isFinite(+p.max)) c.max = Math.max(1, Math.min(50, Math.round(+p.max))); if (p.sid != null) c.sid = String(p.sid).slice(0, 30);
    let warn = '';
    if (c.on) { try { if (!ozAgTrig_()) ScriptApp.newTrigger('ozAgentTick').timeBased().everyHours(6).create(); }
      catch (e) { warn = 'Расписание не поставилось: нужно разрешение. В Apps Script выберите функцию authorize → «Выполнить» → «Разрешить», потом включите помощника ещё раз. (' + String(e.message || e).slice(0, 120) + ')'; c.on = false; } }
    PropertiesService.getScriptProperties().setProperty('OZ_AGENT', JSON.stringify(c));
    try { log_(me, [{ action: 'Озон', text: 'Помощник по Озону: ' + (c.on ? (c.mode === 'auto' ? 'сам включает и выключает акции' : 'только советует') + ', не больше ' + c.max + ' изменений за проверку' : 'выключен') }]); } catch (e) {}
    const v = ozAgView_(ozAgGet_()); v.warn = warn; return v; }
  if (op === 'agRun') { const r = ozAgRun_(me.name); const v = ozAgView_(ozAgGet_()); v.last = r; return v; }
  if (op === 'agSkip') { const id = String(p.pid || ''), days = Math.max(1, Math.min(90, +p.days || 14));
    ozAgEdit_(s => { const x = s.props.find(y => y.id === id); if (!x) return; s.skip[x.aid + '|' + x.pid] = Date.now() + days * 864e5; s.props = s.props.filter(y => y.id !== id); });
    return ozAgView_(ozAgGet_()); }
  if (op === 'agPerfKey') { const c = String(p.clientId || '').trim().slice(0, 120), k = String(p.secret || '').trim().slice(0, 200);
    if (!c || !k) return { ok: false, error: 'нужны Client ID и Client Secret' };
    const t = ozPerfTokNew_({ c: c, k: k }); if (!t.ok) return { ok: false, error: 'Озон не принял ключ рекламы: ' + t.err };
    PropertiesService.getScriptProperties().setProperty('OZ_PERF', JSON.stringify({ c: c, k: k, at: new Date().toISOString() }));
    CacheService.getScriptCache().put('ozperf_tok', t.tok, 1500);
    try { log_(me, [{ action: 'Озон', text: 'Подключён ключ рекламы Озона (Performance API) …' + c.slice(-4) }]); } catch (e) {}
    const v = ozAgView_(ozAgGet_()); try { v.stat = ozAdStat_(); } catch (e) { v.statErr = String(e.message || e).slice(0, 200); } return v; }
  if (op === 'agPerfDel') { PropertiesService.getScriptProperties().deleteProperty('OZ_PERF'); CacheService.getScriptCache().remove('ozperf_tok');
    try { log_(me, [{ action: 'Озон', text: 'Отключён ключ рекламы Озона' }]); } catch (e) {} return ozAgView_(ozAgGet_()); }
  if (op === 'agPerfStat') { const v = ozAgView_(ozAgGet_()); try { v.stat = ozAdStat_(); } catch (e) { v.statErr = String(e.message || e).slice(0, 200); } return v; }
  const key = ozAgKey_(ozAgCfg_()); if (!key) return { ok: false, error: 'не подключён ключ Озона' };
  if (op === 'agDo') { const ids = (Array.isArray(p.ids) ? p.ids : String(p.ids || '').split(',')).map(String);
    const s0 = ozAgGet_(), L = s0.props.filter(x => ids.indexOf(x.id) >= 0); if (!L.length) return { ok: false, error: 'предложение уже неактуально — нажмите «Проверить сейчас»' };
    const made = ozAgExec_(key.K, L, me.name), ok = made.filter(m => m.ok).map(m => m.id);
    ozAgEdit_(s => { s.props = s.props.filter(x => ok.indexOf(x.id) < 0); made.slice().reverse().forEach(m => s.log.unshift(m)); });
    try { log_(me, made.map(m => ({ action: 'Озон', text: (m.ok ? (m.k === 'on' ? 'Добавил в акцию' : 'Убрал из акции') : 'Не получилось изменить акцию') + ' «' + m.title + '»: ' + m.name + ' (' + m.art + ')' + (m.ok ? '' : ' — ' + m.err) }))); } catch (e) {}
    const v = ozAgView_(ozAgGet_()); v.made = made; return v; }
  if (op === 'agUndo') { const lid = String(p.lid || ''), s0 = ozAgGet_(), x = s0.log.find(y => y.lid === lid);
    if (!x || !x.ok || x.undone) return { ok: false, error: 'это действие уже отменено или не найдено' };
    let made;
    if (x.k === 'adoff') made = [ozAdSet_(x, true, me.name)];
    else if (x.k === 'price' || x.k === 'down') made = [ozAgPriceSet_(key.K, x.art, x.prev, x.prevOld, me.name, x.name)];
    else if (x.k === 'min') { const P = ozAgPrices_(key.K, [x.art]), cur = P[x.art] || { price: x.ap, old: 0, min: 0 }; made = [ozAgMinSet_(key.K, x.art, cur, x.prevMin || 0, me.name, x.name)]; }
    else { const back = Object.assign({}, x, { k: x.k === 'on' ? 'off' : 'on', why: 'отмена: ' + x.why }); delete back.stock; made = ozAgExec_(key.K, [back], me.name); }
    const m = made[0];
    ozAgEdit_(s => { const y = s.log.find(z => z.lid === lid); if (y && m.ok) y.undone = { at: m.at, by: me.name }; m.undo = lid; s.log.unshift(m); if (x.k === 'adoff' && m.ok) s.skip['ad|' + x.cid] = Date.now() + 14 * 864e5;
      if (m.ok && (x.k === 'down' || x.k === 'price')) { s.skip['sl|' + x.art] = Date.now() + 14 * 864e5; s.skip['pm|' + x.art] = Date.now() + 14 * 864e5; }
      if (m.ok && x.k === 'on' && x.sl) s.skip[x.aid + '|' + x.pid] = Date.now() + 14 * 864e5; });   /* отменили руками — 2 недели помощник этот товар не трогает */   /* запустили рекламу руками — 2 недели помощник её не трогает */
    try { log_(me, [{ action: 'Озон', text: (m.ok ? 'Отменил: ' : 'Не получилось отменить: ') + x.name + ' (' + x.art + ')' + (m.ok ? '' : ' — ' + m.err) }]); } catch (e) {}
    const v = ozAgView_(ozAgGet_()); v.made = made; return v; }
  if (op === 'agPrice') { const art = String(p.art || '').trim(), price = Math.round(+p.price);
    if (!art || !(price > 0)) return { ok: false, error: 'нет артикула или цены' };
    const cur = ozAgPrices_(key.K, [art])[art]; if (!cur) return { ok: false, error: 'Озон не нашёл товар с артикулом ' + art };
    if (cur.min && price < cur.min) return { ok: false, error: 'новая цена ' + price + ' ₽ ниже минимальной цены в кабинете (' + cur.min + ' ₽)' };
    const m = ozAgPriceSet_(key.K, art, price, cur.old > price ? cur.old : 0, me.name, String(p.name || art)); m.prev = cur.price; m.prevOld = cur.old;
    ozAgEdit_(s => { s.log.unshift(m); if (m.ok) s.skip['sl|' + art] = Date.now() + 3 * 864e5; });   /* цену поменяли руками — 3 дня не снижать */
    try { log_(me, [{ action: 'Озон', text: (m.ok ? 'Цена на Озоне: ' : 'Не получилось поменять цену: ') + m.name + ' (' + art + ') ' + cur.price + ' → ' + price + ' ₽' + (m.ok ? '' : ' — ' + m.err) }]); } catch (e) {}
    const v = ozAgView_(ozAgGet_()); v.made = [m]; return v; }
  return { ok: false, error: 'неизвестное действие помощника' };
}
function ozAgPrices_(K, arts) { const r = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v5/product/info/prices', ozOpt_(K, { filter: { offer_id: arts, visibility: 'ALL' }, limit: 100 }))), M = {};
  const L = r.body ? (r.body.items || (r.body.result && r.body.result.items) || []) : [];
  L.forEach(x => { const P = x.price && typeof x.price === 'object' ? x.price : x; M[String(x.offer_id)] = { price: Math.round(ozMoney_(P.price)), old: Math.round(ozMoney_(P.old_price)), min: Math.round(ozMoney_(P.min_price)), mk: Math.round(ozMoney_(P.marketing_seller_price)), id: x.product_id }; });
  return M; }
function ozAgMinSet_(K, art, cur, min, who, name) { min = Math.min(Math.ceil(min), cur.price);
  const body = { prices: [{ offer_id: art, price: String(cur.price), old_price: String(cur.old > cur.price ? cur.old : 0), min_price: String(min), currency_code: 'RUB' }] };
  let r; try { r = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v1/product/import/prices', ozOpt_(K, body))); } catch (e) { r = { code: 0, body: null, text: String(e.message || e) }; }
  const R = r.body && Array.isArray(r.body.result) ? r.body.result[0] : null, errs = R && Array.isArray(R.errors) ? R.errors : [], ok = r.code === 200 && (!R || R.updated !== false) && !errs.length;
  return { lid: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), k: 'min', at: new Date().toISOString(), by: who, art: art, name: name || art, ap: min, title: 'Защита от минуса',
    why: 'минимальная цена ' + (cur.min || 0) + ' → ' + min + ' ₽ (без убытка) — акции Озона не опустят цену ниже', ok: ok, err: ok ? '' : (errs.map(e => e.message || e.code).join('; ') || ozAgErr_(r, 'цена')).slice(0, 200) }; }
/* 13.12.2026: включить всё сразу — помощник сам: убирает из акций в минус, поднимает цену при марже ниже 15%, ставит минимальную цену «без убытка»; проверка раз в 6 часов */
function ozAutoAll() { const pr = PropertiesService.getScriptProperties(), c = ozAgCfg_(); c.on = true; c.mode = 'auto'; c.max = 30; c.pm = Object.assign(ozPmCfg_(c), { on: true, t: 1, cap: 1.0, max: 30, cool: 2 });
  pr.setProperty('OZ_AGENT', JSON.stringify(c)); if (!ozAgTrig_()) ScriptApp.newTrigger('ozAgentTick').timeBased().everyHours(6).create();
  try { log_({ name: 'Даниил' }, [{ action: 'Озон', text: 'Помощник: полностью сам — убирает из акций в минус, поднимает цены до маржи 20%, защищает минимальной ценой' }]); } catch (e) {}
  const r = ozAgRun_('Даниил'); return JSON.stringify(r); }
function ozAgPriceSet_(K, art, price, old, who, name) {
  const body = { prices: [{ offer_id: art, price: String(price), old_price: String(old || 0), currency_code: 'RUB' }] };
  let r; try { r = ozRes_(UrlFetchApp.fetch(OZ_URL + '/v1/product/import/prices', ozOpt_(K, body))); } catch (e) { r = { code: 0, body: null, text: String(e.message || e) }; }
  const R = r.body && Array.isArray(r.body.result) ? r.body.result[0] : null, errs = R && Array.isArray(R.errors) ? R.errors : [];
  const ok = r.code === 200 && (!R || R.updated !== false) && !errs.length;
  return { lid: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), k: 'price', at: new Date().toISOString(), by: who, art: art, name: name || art, ap: price, title: 'Цена товара', why: 'новая цена ' + price + ' ₽',
    ok: ok, err: ok ? '' : (errs.map(e => e.message || e.code).join('; ') || ozAgErr_(r, 'цена')).slice(0, 200) }; }
/* ===== Сводка Озона для утреннего отчёта (Code.gs ≥ 64, 08.12.2026) =====
   Раз в час (триггер ozSumTick) скрипт кладёт в папку «Документы ФД — Озон» файл ozon-summary.json — его читает
   утренняя сводка Claude. Только чтение из Озона, ничего не меняет. Формат:
   {at, yesterday, names {арт: название}, orders [[дата МСК, 'FBO'|'RFBS', статус, [[арт, шт, цена за шт]]]] за 8 дней,
    money {итоги начислений за вчера: accruals_for_sale, sale_commission, …}, accruals [сырые начисления за вчера — если money пусто],
    stocks [[арт, на складе Озона, на своём складе]], cost {арт: {c, p0}} (из Озон-помощника), errs [ошибки]}.
   Триггер ставится сам при первом заходе Даниила во вкладку «Озон» (или функцией ozSumSetup вручную). */
function ozSumMsk_(t) { return Utilities.formatDate(t instanceof Date ? t : new Date(t), 'Europe/Moscow', 'yyyy-MM-dd'); }
function ozSumArr_(b) { const r = b && b.result; if (Array.isArray(r)) return r; if (r && typeof r === 'object') { for (const k of ['postings', 'accruals', 'items', 'operations', 'rows']) if (Array.isArray(r[k])) return r[k]; }
  for (const k of ['postings', 'accruals', 'items', 'operations']) if (b && Array.isArray(b[k])) return b[k]; return []; }
function ozSumBuild_() {
  const key = ozAgKey_(ozAgCfg_()); if (!key) throw new Error('не подключён ключ Озона');
  const K = key.K, errs = [], now = Date.now(), y = ozSumMsk_(new Date(now - 864e5)), today = ozSumMsk_(new Date(now));
  const d0 = ozSumMsk_(new Date(new Date(y + 'T12:00:00+03:00').getTime() - 7 * 864e5));
  const since = new Date(d0 + 'T00:00:00+03:00').toISOString(), to = new Date(today + 'T00:00:00+03:00').toISOString();
  const names = {}, orders = [];
  const post = (path, body) => { try { return ozRes_(UrlFetchApp.fetch(OZ_URL + path, ozOpt_(K, body))); } catch (e) { return { code: 0, body: null, text: String(e.message || e).slice(0, 200) }; } };
  /* заказы: realFBS/FBS и FBO. С 31.08.2026 Озон отключил /v3/posting/fbs/list и /v2/posting/fbo/list (отвечают 404) —
     новые /v4/posting/fbs/list и /v3/posting/fbo/list: страницы по курсору (cursor + has_next), не больше 100 за раз, цена товара — объект {amount, currency} */
  const ozNum = v => +(v && typeof v === 'object' ? v.amount : v) || 0;
  [['/v4/posting/fbs/list', 'RFBS', 'in_process_at'], ['/v3/posting/fbo/list', 'FBO', 'created_at']].forEach(([path, sch, tf]) => {
    let cur = '', withF = true;
    for (let g = 0; g < 60; g++) {
      const q = { cursor: cur, filter: { since: since, to: to }, limit: 100, sort_dir: 'ASC' };
      if (withF) q.with = { analytics_data: false, financial_data: false };
      let r = post(path, q);
      if (r.code === 400 && withF) { withF = false; delete q.with; r = post(path, q); }
      if (r.code !== 200 || !r.body) { errs.push(ozAgErr_(r, sch + ' заказы')); break; }
      const b = r.body.result && !Array.isArray(r.body.result) && Array.isArray(r.body.result.postings) ? r.body.result : r.body;
      const L = Array.isArray(b.postings) ? b.postings : ozSumArr_(r.body);
      L.forEach(p => { const t = p[tf] || p.created_at || p.in_process_at; if (!t) return;
        const pr = (p.products || []).map(x => { if (x.offer_id && x.name) names[x.offer_id] = x.name; return [String(x.offer_id || x.sku || ''), +x.quantity || 0, Math.round(ozNum(x.price) * 100) / 100]; });
        orders.push([ozSumMsk_(t), sch, String(p.status || ''), pr]); });
      const nx = String(b.cursor || '');
      if (!L.length || b.has_next === false || !nx || nx === cur) break;
      cur = nx; }
  });
  /* деньги за вчера: /v3/finance/transaction/totals Озон отключил 08.09.2026 — только начисления по дню */
  let money = null, accruals = [];
  if (!money) { let body = { date: y }; for (let g = 0; g < 15 && body; g++) { const r = post('/v1/finance/accrual/by-day', body); if (r.code !== 200 || !r.body) { errs.push(ozAgErr_(r, 'начисления по дню')); break; }
      const L = ozSumArr_(r.body); accruals.push.apply(accruals, L); const res = r.body.result || {}, lid = res.last_id || r.body.last_id;
      body = lid && L.length && lid !== body.last_id ? { date: y, last_id: lid } : null; }
    accruals = accruals.slice(0, 2000); }
  /* остатки */
  const stocks = []; let cur = '';
  for (let g = 0; g < 10; g++) { const r = post('/v4/product/info/stocks', { filter: { visibility: 'ALL' }, limit: 1000, cursor: cur });
    if (r.code !== 200 || !r.body) { errs.push(ozAgErr_(r, 'остатки')); break; }
    const L = Array.isArray(r.body.items) ? r.body.items : ozSumArr_(r.body);
    L.forEach(it => { let oz = 0, own = 0; (it.stocks || []).forEach(s => { const n = +s.present || 0; if (String(s.type).toLowerCase() === 'fbo') oz += n; else own += n; });
      stocks.push([String(it.offer_id || ''), oz, own]); });
    cur = r.body.cursor || ''; if (!cur || !L.length) break; }
  /* себестоимость и «цена без убытка» — из Озон-помощника (их присылает сайт) */
  const cost = {}; try { const gi = ((ozAgGet_().guard || {}).items) || {}; Object.keys(gi).forEach(a => { const g = gi[a] || {}; if (g.n && !names[a]) names[a] = g.n; if (+g.c || +g.p0) cost[a] = { c: +g.c || 0, p0: +g.p0 || 0 }; }); } catch (e) {}
  try { const D = ozDataGet_() || {}; Object.keys(D.names || {}).forEach(a => { if (!names[a] && typeof D.names[a] === 'string') names[a] = D.names[a]; }); } catch (e) {}
  return { at: new Date().toISOString(), yesterday: y, names: names, orders: orders, money: money || {}, accruals: accruals, stocks: stocks, cost: cost, errs: errs };
}
function ozSumPut_(o) { const pr = PropertiesService.getScriptProperties(), old = pr.getProperty('OZ_SUM_FILE');
  const f = ozFolder_().createFile(Utilities.newBlob(JSON.stringify(o), 'application/json', 'ozon-summary.json'));
  pr.setProperty('OZ_SUM_FILE', f.getId()); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } return f; }
function ozSumTick() { let o; try { o = ozSumBuild_(); } catch (e) { o = { at: new Date().toISOString(), yesterday: ozSumMsk_(new Date(Date.now() - 864e5)), names: {}, orders: [], money: {}, accruals: [], stocks: [], cost: {}, errs: [String(e.message || e).slice(0, 300)] }; }
  ozSumPut_(o); try { o.oz2 = oz2Tick(); } catch (e) { o.oz2 = 'Озон2: ' + String(e.message || e).slice(0, 200); }
  return (o.oz2 ? o.oz2 + ' · ' : '') + 'ozon-summary.json обновлён: заказов ' + o.orders.length + ', остатков ' + o.stocks.length + (o.errs.length ? ', ошибки: ' + o.errs.join('; ') : ''); }
/* ставит триггер ozSumTick раз в час и сразу делает первый файл; можно запустить вручную в Apps Script */
function ozSumSetup() { ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'ozSumTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('ozSumTick').timeBased().everyHours(1).create(); PropertiesService.getScriptProperties().setProperty('OZ_SUM_T', String(Date.now()));
  const m = ozSumTick(); try { Logger.log(m); } catch (e) {} return m; }
/* сам ставит триггер при заходе Даниила во вкладку «Озон» — проверка ScriptApp не чаще раза в сутки */
function ozSumAuto_() { const pr = PropertiesService.getScriptProperties(), t = +pr.getProperty('OZ_SUM_T') || 0; if (Date.now() - t < 864e5) return;
  pr.setProperty('OZ_SUM_T', String(Date.now()));
  try { if (!ScriptApp.getProjectTriggers().some(x => x.getHandlerFunction() === 'ozSumTick')) ozSumSetup(); } catch (e) { pr.setProperty('OZ_SUM_T', String(Date.now() - 864e5 + 36e5)); } }
/* ===== Лист «Озон2» в таблице «Склад Мелитопольская» (Code.gs ≥ 84, 15.12.2026, просьба Даниила) =====
   Скрипт сам пишет вкладку «Озон2 · данные» в таблице OZ_RFZ_DEF_ (её же читает «realFBS · заработок»):
   поставки FBO из Озона — заявка, поставка, склад, статус, отгрузка, дата акта, артикул, заявлено, принято, брак (раз в 3 часа, из ozSumTick);
   остатки на складе Озона и продажи FBO за 7 и 30 дней по артикулам, чей товар (Таня/Даня — по настройкам Озона Даниила) (раз в час);
   выплаты Озона по неделям и доля Тани — их считает сайт и присылает (op oz2Pay, когда сайт открыт у Даниила).
   Лист «Озон2» ведут руками, цифры из Озона он берёт отсюда формулами. Из Озона — только чтение. */
const OZ2_TAB = 'Озон2 · данные';
const OZ2_ST = { DATA_FILLING: 'Заполняется', READY_TO_SUPPLY: 'Готова к отгрузке', ACCEPTED_AT_SUPPLY_WAREHOUSE: 'Принята на точке отгрузки', IN_TRANSIT: 'В пути',
  ACCEPTANCE_AT_STORAGE_WAREHOUSE: 'Приёмка на складе', REPORTS_CONFIRMATION_AWAITING: 'Согласование акта', REPORT_REJECTED: 'Спор по акту', COMPLETED: 'Завершена',
  REJECTED_AT_SUPPLY_WAREHOUSE: 'Отказано в приёмке', CANCELLED: 'Отменена', OVERDUE: 'Просрочена' };
const OZ2_ACT = ['ACCEPTANCE_AT_STORAGE_WAREHOUSE', 'REPORTS_CONFIRMATION_AWAITING', 'REPORT_REJECTED', 'COMPLETED'];
function oz2Ss_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('OZ_RFZ_SHEET') || OZ_RFZ_DEF_); }
function oz2Cache_() { const id = PropertiesService.getScriptProperties().getProperty('OZ2_FILE'); if (!id) return { orders: {} };
  try { return JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString()) || { orders: {} }; } catch (e) { return { orders: {} }; } }
function oz2CachePut_(o) { const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('OZ2_FILE'), s = JSON.stringify(o);
  if (id) { try { DriveApp.getFileById(id).setContent(s); return; } catch (e) {} }
  pr.setProperty('OZ2_FILE', ozFolder_().createFile(Utilities.newBlob(s, 'application/json', 'ozon-supplies.json')).getId()); }
/* запросы пачками по 3 с паузой ~1 с (Озон строго ограничивает поставки); на 429 — ждём 20 с, до 3 кругов */
function oz2Many_(K, path, bodies, errs, n, gap) { n = n || 3; gap = gap || 1200; const out = bodies.map(() => null); let todo = bodies.map((b, i) => i);
  for (let round = 0; round < 3 && todo.length; round++) { if (round) Utilities.sleep(20000); const again = [];
    for (let i = 0; i < todo.length; i += n) { const part = todo.slice(i, i + n); let R; if (i) Utilities.sleep(gap);
      try { R = UrlFetchApp.fetchAll(part.map(k => Object.assign({ url: OZ_URL + path }, ozOpt_(K, bodies[k])))).map(ozRes_); } catch (e) { again.push.apply(again, part); continue; }
      part.forEach((k, j) => { const r = R[j]; if (r.code === 200) out[k] = r.body || {}; else if (r.code === 429) again.push(k); else errs.push(ozAgErr_(r, path)); }); }
    todo = again; }
  if (todo.length) errs.push(path + ': Озон просит подождать — догружу в следующий раз');
  return out; }
function oz2Post_(K, path, body) { try { return ozRes_(UrlFetchApp.fetch(OZ_URL + path, ozOpt_(K, body))); } catch (e) { return { code: 0, body: null, text: String(e.message || e).slice(0, 200) }; } }
/* поставки FBO: список заявок → заявки → состав (заявлено) → акт приёмки (принято, брак) → дата акта; завершённые с актом второй раз не запрашиваются */
function oz2Supplies_(K, errs) {
  const C = oz2Cache_(), ids = []; let last = '';
  for (let g = 0; g < 4; g++) { const r = oz2Post_(K, '/v3/supply-order/list', { filter: { states: Object.keys(OZ2_ST) }, last_id: last, limit: 100, sort_by: 'ORDER_CREATION', sort_dir: 'DESC' });
    if (r.code !== 200 || !r.body) { errs.push(ozAgErr_(r, 'список поставок')); return C; }
    (r.body.order_ids || []).forEach(x => ids.push(x)); if (!r.body.last_id || (r.body.order_ids || []).length < 100) break; last = r.body.last_id; }
  const G = []; for (let i = 0; i < ids.length; i += 50) G.push({ order_ids: ids.slice(i, i + 50) });
  const orders = []; oz2Many_(K, '/v3/supply-order/get', G, errs).forEach(b => ((b && b.orders) || []).forEach(o => orders.push(o)));
  const old = C.orders || {}, O = {};
  orders.forEach(o => { const id = String(o.order_id), po = old[id] || { sup: {} };
    const slot = (o.timeslot && o.timeslot.timeslot) || {};
    const x = { id: id, num: o.order_number || id, created: o.created_date || '', state: o.state || '', slot: slot.from || '', sup: {} };
    (o.supplies || []).forEach(s => { const sid = String(s.supply_id || ''), p = (po.sup || {})[sid] || {};
      x.sup[sid] = { id: sid, state: s.state || o.state || '', wh: (s.storage_warehouse || {}).name || '', bundle: s.bundle_id || '',
        items: p.bundle === (s.bundle_id || '') ? p.items || null : null, act: p.act && p.act.fin ? p.act : null, actAt: p.actAt || '', actOk: !!p.actOk }; });
    O[id] = x; });
  /* сначала свежие поставки; за один запуск — не больше 40 составов и 40 актов, остальное догрузится в следующие разы (кэш) */
  const all = []; Object.keys(O).map(k => O[k]).sort((a, b) => String(b.slot || b.created).localeCompare(String(a.slot || a.created))).forEach(o => Object.keys(o.sup).forEach(s => all.push(o.sup[s])));
  const needB = all.filter(s => !s.items && s.bundle).slice(0, 30);
  oz2Many_(K, '/v1/supply-order/bundle', needB.map(s => ({ bundle_ids: [s.bundle], limit: 100, last_id: '', sort_field: 'SKU', is_asc: true })), errs).forEach((r, i) => {
    if (r) needB[i].items = (r.items || []).map(x => ({ sku: String(x.sku || ''), art: x.offer_id || x.contractor_item_code || '', name: x.name || '', q: +x.quantity || 0 })); });
  const needA = all.filter(s => !s.act && OZ2_ACT.indexOf(s.state) >= 0).slice(0, 25);   /* акты Озон отдаёт медленно — по одному, с паузой 2,5 с */
  oz2Many_(K, '/v1/supply-order/act/product/get', needA.map(s => ({ supply_id: +s.id })), errs, 1, 2500).forEach((r, i) => { if (!r) return; const s = needA[i], it = {};
    (r.supply_acts || []).forEach(a => (a.items || []).forEach(x => { const si = x.sku_info || {}, k = String(si.sku || '');
      const e = it[k] = it[k] || { sku: k, art: si.offer_id || '', name: si.name || '', d: 0, f: 0 }; e.d = Math.max(e.d, +x.declared_quantity || 0); e.f = Math.max(e.f, +x.fact_quantity || 0); }));
    const def = {}; (r.skus_defects || []).forEach(d => { const k = String(d.sku || ''); def[k] = (def[k] ? def[k] + ', ' : '') + (d.defect_reasons || []).join(', '); });
    s.act = { items: it, def: def, n: (r.supply_acts || []).length, fin: s.state === 'COMPLETED' && (r.supply_acts || []).length > 0 }; });
  const needS = Object.keys(O).map(k => O[k]).filter(o => Object.keys(o.sup).some(s => o.sup[s].act && o.sup[s].act.n && !o.sup[s].actAt));
  oz2Many_(K, '/v1/supply-order/act/summary/get', needS.map(o => ({ order_id: +o.id })), errs).forEach((r, i) => { if (!r) return; const o = needS[i];
    (r.supplies_acts || []).forEach(sa => { const s = o.sup[String(sa.supply_id)]; if (!s) return; const ds = (sa.supply_acts || []).map(a => a.created_date).filter(Boolean).sort();
      if (ds.length) s.actAt = ds[0]; s.actOk = !!sa.is_agreement_completed; }); });
  const out = { at: new Date().toISOString(), orders: O }; oz2CachePut_(out); return out; }
/* остатки FBO (свободно = на складе − резерв) и продажи FBO за 30 дней по артикулам */
function oz2Stock_(K, errs) {
  const S = {}, names = {}; let cur = '';
  for (let g = 0; g < 10; g++) { const r = oz2Post_(K, '/v4/product/info/stocks', { filter: { visibility: 'ALL' }, limit: 1000, cursor: cur });
    if (r.code !== 200 || !r.body) { errs.push(ozAgErr_(r, 'остатки')); break; }
    const L = Array.isArray(r.body.items) ? r.body.items : ozSumArr_(r.body);
    L.forEach(it => { const a = String(it.offer_id || ''); if (!a) return; const e = S[a] = S[a] || { p: 0, r: 0, own: 0, q30: 0, q7: 0 };
      (it.stocks || []).forEach(s => { if (String(s.type).toLowerCase() === 'fbo') { e.p += +s.present || 0; e.r += +s.reserved || 0; } else e.own += +s.present || 0; }); });
    cur = r.body.cursor || ''; if (!cur || !L.length) break; }
  const now = Date.now(), since = new Date(now - 30 * 864e5).toISOString(), w7 = ozSumMsk_(new Date(now - 7 * 864e5));
  let cur2 = '', withF = true;
  for (let g = 0; g < 80; g++) { const q = { cursor: cur2, filter: { since: since, to: new Date(now).toISOString() }, limit: 100, sort_dir: 'ASC' };
    if (withF) q.with = { analytics_data: false, financial_data: false };
    let r = oz2Post_(K, '/v3/posting/fbo/list', q); if (r.code === 400 && withF) { withF = false; delete q.with; r = oz2Post_(K, '/v3/posting/fbo/list', q); }
    if (r.code !== 200 || !r.body) { errs.push(ozAgErr_(r, 'продажи FBO')); break; }
    const b = r.body.result && !Array.isArray(r.body.result) && Array.isArray(r.body.result.postings) ? r.body.result : r.body;
    const L = Array.isArray(b.postings) ? b.postings : ozSumArr_(r.body);
    L.forEach(p => { if (/cancel/i.test(String(p.status || ''))) return; const d = ozSumMsk_(p.created_at || p.in_process_at || now);
      (p.products || []).forEach(x => { const a = String(x.offer_id || ''); if (!a) return; if (x.name) names[a] = x.name;
        const e = S[a] = S[a] || { p: 0, r: 0, own: 0, q30: 0, q7: 0 }; e.q30 += +x.quantity || 0; if (d >= w7) e.q7 += +x.quantity || 0; }); });
    const nx = String(b.cursor || ''); if (!L.length || b.has_next === false || !nx || nx === cur2) break; cur2 = nx; }
  return { S: S, names: names }; }
function oz2D_(x) { if (!x) return ''; const d = new Date(x); return isNaN(d) ? '' : new Date(ozSumMsk_(d) + 'T00:00:00'); }
/* запись на вкладку «Озон2 · данные»: A–M поставки, O–V товары, X–AF выплаты (их пишет op oz2Pay) */
function oz2Sheet_() { const ss = oz2Ss_(); let sh = ss.getSheetByName(OZ2_TAB);
  if (!sh) { sh = ss.insertSheet(OZ2_TAB); sh.setTabColor('#9e9e9e'); }
  if (sh.getMaxColumns() < 32) sh.insertColumnsAfter(sh.getMaxColumns(), 32 - sh.getMaxColumns());
  sh.getRange('A1:C1').setValues([['Не редактировать — эту вкладку заполняет сайт «Документы ФД» из Озона', '', '']]).setFontWeight('bold');
  return sh; }
function oz2Block_(sh, col, head, rows) { const w = head.length, max = Math.max(sh.getLastRow(), 3);
  if (sh.getMaxRows() < rows.length + 4) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 4 - sh.getMaxRows());
  sh.getRange(3, col, Math.max(max - 2, 1), w).clearContent();
  sh.getRange(3, col, 1, w).setValues([head]).setFontWeight('bold').setBackground('#eeeeee');
  if (rows.length) sh.getRange(4, col, rows.length, w).setValues(rows); }
function oz2Tick(force) {
  const key = ozAgKey_(ozAgCfg_()); if (!key) return 'Озон2: не подключён ключ Озона';
  const K = key.K, errs = [], pr = PropertiesService.getScriptProperties(), sh = oz2Sheet_(), msg = [];
  const own = ozAdminPrefs_().ozOwn || {}, who = a => own[a] === 't' ? 'Таня' : 'Даня';
  if (force || Date.now() - (+pr.getProperty('OZ2_SUP_T') || 0) > 3 * 36e5) {
    const C = oz2Supplies_(K, errs), rows = [];
    Object.keys(C.orders || {}).map(k => C.orders[k]).sort((a, b) => String(b.slot || b.created).localeCompare(String(a.slot || a.created))).forEach(o => {
      Object.keys(o.sup).forEach(sid => { const s = o.sup[sid], M = {};
        (s.items || []).forEach(x => { const e = M[x.sku] = M[x.sku] || { sku: x.sku, art: x.art, name: x.name, d: 0, f: '' }; e.d += x.q; });
        if (s.act) Object.keys(s.act.items).forEach(k => { const x = s.act.items[k], e = M[k] = M[k] || { sku: k, art: x.art, name: x.name, d: x.d, f: '' }; if (!e.art) e.art = x.art; if (!e.name) e.name = x.name; e.f = (+e.f || 0) + x.f; });
        if (!Object.keys(M).length) rows.push([String(o.num), sid, s.wh, OZ2_ST[s.state] || s.state, oz2D_(o.slot || o.created), oz2D_(s.actAt), '', '', 'состав ещё не загружен — догрузится в следующий раз', '', '', 'нет', '', '']);
        Object.keys(M).forEach(k => { const e = M[k], act = !!(s.act && s.act.n);
          rows.push([String(o.num), sid, s.wh, OZ2_ST[s.state] || s.state, oz2D_(o.slot || o.created), oz2D_(s.actAt), e.art, e.sku, e.name, e.d, act ? (+e.f || 0) : '', act ? 'да' : 'нет', (s.act && s.act.def && s.act.def[k]) || '', who(e.art)]); }); }); });
    oz2Block_(sh, 1, ['№ заявки', '№ поставки', 'Склад Озона', 'Статус', 'Дата (слот или создание)', 'Дата акта', 'Артикул', 'SKU', 'Товар', 'Заявлено', 'Принято', 'Акт есть', 'Брак', 'Чей'], rows);
    pr.setProperty('OZ2_SUP_T', String(Date.now())); msg.push('поставок (строк) ' + rows.length); }
  const T = oz2Stock_(K, errs), D = ozDataGet_() || {}, nm = Object.assign({}, D.names || {}, T.names), rows2 = [];
  Object.keys(T.S).forEach(a => { const e = T.S[a]; if (!e.p && !e.r && !e.q30) return; rows2.push([a, typeof nm[a] === 'string' ? nm[a] : '', e.p, e.r, Math.max(0, e.p - e.r), e.q30, e.q7, who(a)]); });
  rows2.sort((x, y) => y[5] - x[5] || String(x[1]).localeCompare(String(y[1])));
  oz2Block_(sh, 16, ['Артикул', 'Товар', 'На складе Озона', 'В резерве', 'Свободно', 'Продано FBO 30 дн', 'Продано FBO 7 дн', 'Чей'], rows2);
  sh.getRange('E1:H1').setValues([['Обновлено:', new Date(), errs.length ? 'Ошибки: ' + errs.join('; ').slice(0, 450) : '', '']]);
  sh.getRange('F1').setNumberFormat('dd.MM.yyyy HH:mm'); sh.getRange('E4:F').setNumberFormat('dd.MM.yyyy');
  msg.push('товаров ' + rows2.length); return 'Озон2: ' + msg.join(', ') + (errs.length ? '; ошибки: ' + errs.join('; ') : ''); }
/* обновить «Озон2 · данные» сразу, со всеми поставками — можно запустить вручную в Apps Script */
function oz2Now() { const m = oz2Tick(true); try { Logger.log(m); } catch (e) {} return m; }
/* выплаты Озона по неделям и доля Тани — присылает сайт (rows: [с, по, плановая дата, начислено, пришло, дата прихода, Тане, отдано Тане, когда отдано]) */
function oz2Pay_(p) { let R = p.rows; if (typeof R === 'string') { try { R = JSON.parse(R); } catch (e) { return { ok: false, error: 'данные не прочитались' }; } }
  if (!Array.isArray(R)) return { ok: false, error: 'нет данных' };
  const num = v => v === '' || v == null || !isFinite(+v) ? '' : Math.round(+v * 100) / 100, dt = v => v ? new Date(String(v).slice(0, 10) + 'T00:00:00') : '';
  const rows = R.slice(0, 200).map(r => [dt(r[0]), dt(r[1]), dt(r[2]), num(r[3]), num(r[4]), dt(r[5]), num(r[6]), num(r[7]), dt(r[8])]);
  const sh = oz2Sheet_(); oz2Block_(sh, 24, ['Неделя с', 'по', 'Озон заплатит ≈', 'Начислено', 'Пришло на р/с', 'Когда пришло', 'Тане за её товар', 'Отдано Тане', 'Когда отдано'], rows);
  sh.getRange('X4:Z').setNumberFormat('dd.MM.yyyy'); sh.getRange('AC4:AC').setNumberFormat('dd.MM.yyyy'); sh.getRange('AF4:AF').setNumberFormat('dd.MM.yyyy');
  sh.getRange('J1:K1').setValues([['Выплаты обновлены:', new Date()]]); sh.getRange('K1').setNumberFormat('dd.MM.yyyy HH:mm');
  return { ok: true, ver: CODE_VER, n: rows.length }; }
/* остаток счёта из ответа /api/v4/bank-accounts: balance — объект {otb, authorized, pending…} или число */
function tbBal_(a) {
  const b = a ? a.balance : null, n = v => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
  if (b === null || b === undefined) return { v: n(a && (a.otb != null ? a.otb : a.amount)) };
  if (typeof b !== 'object') return { v: n(b) };
  const v = n(b.otb) != null ? n(b.otb) : n(b.balance) != null ? n(b.balance) : n(b.amount) != null ? n(b.amount) : n(b.available);
  return { v: v, hold: n(b.authorized), keys: Object.keys(b).join(',') };
}
/* остатки по всем подключённым ИП → строки «tb-<счёт>» листа «Деньги на счетах» (название, «Чей», порядок, «Скрыт» не трогаем) */
function moneyTb_() {
  const keys = tbKeys_(), sn = nameMap_('suppliers'), errs = [], got = [], tz = 'Europe/Moscow', now = new Date(), day = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  Object.keys(keys).forEach(sid => { const K = keys[sid]; if (!K || !K.k) return;
    try { const j = tbGet_('/api/v4/bank-accounts', K.k), L = Array.isArray(j) ? j : (j.accounts || j.items || []);
      L.forEach(a => { const acc = String((a && a.accountNumber) || ''); if (!/^\d{20}$/.test(acc)) return; const b = tbBal_(a);
        if (b.v === null) { errs.push((sn[sid] || sid) + ': банк не показал остаток счёта …' + acc.slice(-4) + (b.keys ? ' (поля: ' + b.keys + ')' : '')); return; }
        const c = String(a.currency || '643'), cur = c === '643' || c === 'RUB' ? 'RUB' : c === '978' || c === 'EUR' ? 'EUR' : c === '840' || c === 'USD' ? 'USD' : c === '156' || c === 'CNY' ? 'CNY' : c;
        got.push({ sid, acc, v: Math.round(b.v * 100) / 100, hold: b.hold, cur, name: String(a.name || '') }); });
    } catch (e) { errs.push((sn[sid] || sid) + ': ' + String(e.message || e).slice(0, 200)); } });
  if (!got.length) return { errs, n: 0 };
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const cur = {}; read_('money').forEach(r => cur[r.id] = r);
    const up = got.map(g => { const id = 'tb-' + g.acc, o = cur[id] || {}; let d = {}; try { d = JSON.parse(o.data || '{}') || {}; } catch (e) { d = {}; }
      const h = Array.isArray(d.h) ? d.h.filter(x => x && x[0] !== day) : []; h.push([day, g.v]); d.h = h.slice(-400); if (g.hold) d.hold = g.hold; else delete d.hold;
      return { id, title: o.title || ('Т-Бизнес · ИП ' + (String(sn[g.sid] || '').replace(/^\s*ИП\s+/i, '').trim().split(/\s+/)[0] || '') + (g.cur !== 'RUB' ? ' · ' + g.cur : '')), bank: o.bank || 'Т-Банк', own: o.own || 'Бизнес', sup: g.sid, kind: 'api', bal: String(g.v), cur: g.cur,
        at: now.toISOString(), acc: g.acc, arch: o.arch || '', ord: o.ord || '', upd: o.upd || now.toISOString(), by: o.by || 'банк', data: JSON.stringify(d) }; });
    upsertList_('money', { upsert: up });
  } finally { lock.releaseLock(); }
  return { errs, n: got.length };
}
function bank_(p, me) {
  if (!me.admin) return { ok: false, error: 'forbidden' };
  const op = String(p.op || 'list');
  try {
    if (op === 'key') {
      const sid = String(p.supplierId || ''), k = String(p.token || '').trim();
      if (!sid) return { ok: false, error: 'не выбран ИП' };
      if (!/^[\w.\-]{20,}$/.test(k)) return { ok: false, error: 'это не похоже на токен T-API' };
      const acc = tbAccounts_(k); if (!acc.length) return { ok: false, error: 'по этому токену банк не показал ни одного рублёвого счёта — проверьте доступ «Счета и выписки»' };
      const keys = tbKeys_(); keys[sid] = { k, acc, last: '', err: '' }; tbKeysSet_(keys);
      const r = bankSync_([sid]); return { ok: true, keys: bankKeysView_(), proxy: bankProxyView_(), added: r.added, errs: r.errs, ops: read_('bankops') };
    }
    if (op === 'proxy') {   /* сохранить / проверить / убрать посредника */
      const url = String(p.url || '').trim(), key = String(p.secret || '').trim(), pr = PropertiesService.getScriptProperties();
      if (!url) { pr.deleteProperty('TB_PROXY'); return { ok: true, keys: bankKeysView_(), proxy: null }; }
      if (!/^https:\/\/[\w.\-]+\.(yandexcloud\.net|yandex\.net|ru|рф)\/\S+$/i.test(url)) return { ok: false, error: 'ссылка должна быть вида https://functions.yandexcloud.net/…' };
      if (key.length < 16) return { ok: false, error: 'секрет слишком короткий (нужно от 16 знаков)' };
      const px = { url, key }, ping = tbViaProxy_(px, '/ping', '');
      if (!ping.ping) return { ok: false, error: 'по ссылке отвечает не посредник — проверьте, что вставлен код из dev/tbank-proxy/index.js' };
      const t = tbViaProxy_(px, '/api/v4/bank-accounts', 'test-without-token');   /* без токена банк должен ответить 401 — значит, связь с банком есть */
      if (!(t.code >= 200 && t.code < 500)) return { ok: false, error: 'посредник работает, но банк не ответил (' + (t.code || 'нет связи') + ')' };
      pr.setProperty('TB_PROXY', JSON.stringify(px));
      return { ok: true, keys: bankKeysView_(), proxy: { url, tail: key.slice(-4) } };
    }
    if (op === 'delKey') { const keys = tbKeys_(); delete keys[String(p.supplierId || '')]; tbKeysSet_(keys); return { ok: true, keys: bankKeysView_(), proxy: bankProxyView_() }; }
    if (op === 'hist') { const r = bankHist_(String(p.supplierId || ''), String(p.from || '')); return { ok: true, keys: bankKeysView_(), proxy: bankProxyView_(), added: r.added, from: r.from, to: r.to, ops: read_('bankops') }; }
    if (op === 'bal') { const r = moneyTb_(); return { ok: true, money: read_('money'), errs: r.errs, n: r.n, keys: bankKeysView_() }; }   /* остатки на счетах Т-Бизнеса → лист «Деньги на счетах» */
    if (op === 'sync') { const r = bankSync_(null); return { ok: true, keys: bankKeysView_(), proxy: bankProxyView_(), added: r.added, errs: r.errs, bg: r.bg, fee: r.fee, ops: read_('bankops') }; }
    if (op === 'bg') { const f = String(p.from || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return { ok: false, error: 'нет даты' }; const r = bankBg_(f, !!p.all), out = { ok: true, bg: r.bg, fee: r.fee, errs: r.errs }; if (p.all) out.deb = r.deb; return out; }   /* комиссии за банковские гарантии и услуги банка с даты from; all — ещё и все списания (для проверки) */
    if (op === 'man') {   /* приходы вручную (ИП без подключённого банка): строки с ID «man-…»; del — удалить такие строки */
      const L = (Array.isArray(p.rows) ? p.rows : []).filter(x => x && /^man-/.test(String(x.id || '')));
      const del = (Array.isArray(p.del) ? p.del : []).map(String).filter(id => /^man-/.test(id));
      if (L.length || del.length) {
        const lock = LockService.getScriptLock(); lock.waitLock(25000);
        try { const sn = nameMap_('suppliers'), now = new Date().toISOString();
          const up = L.map(x => ({ id: String(x.id), opId: '', date: String(x.date || '').slice(0, 10), supplierId: String(x.supplierId || ''), supplierName: sn[x.supplierId] || '', account: 'вручную',
            sum: String(Math.round((+x.sum || 0) * 100) / 100), payerName: String(x.payerName || ''), payerInn: String(x.payerInn || ''), purpose: String(x.purpose || '').slice(0, 1000),
            status: String(x.status || 'wait'), statusName: String(x.statusName || ''), docs: String(x.docs || ''), docsText: String(x.docsText || '').slice(0, 1000), by: me.name, at: now }));
          upsertList_('bankops', { upsert: up, del: del });
        } finally { lock.releaseLock(); }
      }
      return { ok: true, man: true, ops: read_('bankops') };
    }
    if (op === 'imp') {   /* выписка другого банка (Озон Банк, Сбер…), загруженная файлом (Code.gs ≥ 76, 14.12.2026): строки «st-…» — только поступления;
         уже есть такие же (ИП + дата + сумма + ИНН плательщика) — пропускаются; раньше даты from — статус «hist» (только для лимита АУСН); del — убрать строки «st-…» */
      const sid = String(p.supplierId || ''), L = Array.isArray(p.rows) ? p.rows.slice(0, 5000) : [], del = (Array.isArray(p.del) ? p.del : []).map(String).filter(id => /^st-/.test(id));
      if (!sid && L.length) return { ok: false, error: 'не выбран ИП' };
      const from = /^\d{4}-\d{2}-\d{2}$/.test(String(p.from || '')) ? String(p.from) : '0000-00-00', acc = String(p.account || 'выписка').slice(0, 80);
      let added = 0, dup = 0, hist = 0;
      const lock = LockService.getScriptLock(); lock.waitLock(25000);
      try { const cur = read_('bankops'), ids = new Set(cur.map(r => String(r.id))), dig = v => String(v || '').replace(/\D/g, ''), kk = (d, sm, inn) => sid + '|' + String(d).slice(0, 10) + '|' + (Math.round((+sm || 0) * 100)) + '|' + dig(inn);
        const seen = new Set(cur.filter(r => String(r.supplierId) === sid && !del.includes(String(r.id))).map(r => kk(r.date, r.sum, r.payerInn)));
        const sn = nameMap_('suppliers'), now = new Date().toISOString(), up = [];
        L.forEach(x => { const d = String(x.date || '').slice(0, 10), sm = Math.round((+x.sum || 0) * 100) / 100; if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !(sm > 0)) return;
          const id = 'st-' + String(x.id || '').replace(/[^\w\-]/g, '').slice(0, 60), k = kk(d, sm, x.payerInn);
          if (!/^st-\w/.test(id) || ids.has(id) || seen.has(k)) { dup++; return; }
          ids.add(id); seen.add(k); const h = d < from; if (h) hist++; else added++;
          up.push({ id: id, opId: String(x.num || '').slice(0, 40), date: d, supplierId: sid, supplierName: sn[sid] || '', account: acc, sum: String(sm),
            payerName: String(x.payerName || '').slice(0, 300), payerInn: dig(x.payerInn).slice(0, 12), purpose: String(x.purpose || '').slice(0, 1000),
            status: h ? 'hist' : 'new', statusName: h ? 'До загрузки — только для лимита АУСН' : '', docs: '', docsText: '', by: me.name, at: now }); });
        if (up.length || del.length) upsertList_('bankops', { upsert: up, del: del });
      } finally { lock.releaseLock(); }
      return { ok: true, added: added, hist: hist, dup: dup, removed: del.length, ops: read_('bankops') };
    }
    if (op === 'set') {   /* сайт разнёс / подтвердил / пропустил операции */
      const L = Array.isArray(p.rows) ? p.rows : []; if (!L.length) return { ok: true };
      const lock = LockService.getScriptLock(); lock.waitLock(25000);
      try { const cur = {}; read_('bankops').forEach(r => cur[r.id] = r);
        const up = L.filter(x => x && cur[x.id]).map(x => Object.assign(cur[x.id], { status: String(x.status || ''), statusName: String(x.statusName || ''), docs: String(x.docs || ''), docsText: String(x.docsText || '').slice(0, 1000), by: me.name, at: new Date().toISOString() }));
        if (up.length) upsertList_('bankops', { upsert: up }); } finally { lock.releaseLock(); }
      return { ok: true };
    }
    return { ok: true, keys: bankKeysView_(), proxy: bankProxyView_(), ops: read_('bankops') };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
/* ===================== ПОЧТА (вкладка «Почта», Code.gs ≥ 30) =====================
   Ящики — свойство скрипта MAIL_ACC = [{id, email, name, ih, ip, sh, sp, user, pass, uidv, last, at, err}]; сайт видит только последние 4 знака пароля.
   Письма забирает посредник в Яндекс Облаке (тот же, что для банка: свойство TB_PROXY, dev/tbank-proxy/index.js, путь /mail/…).
   Лист «Почта» — короткие строки (кто, тема, начало письма); полный текст и HTML — файл JSON на Диске (папка «Документы ФД — почта»), вложения — там же.
   Читают и отвечают admin и manager; ящики подключает только admin. Письмо в ящике прочитанным не помечается. */
function mailAcc_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('MAIL_ACC') || '[]') || []; } catch (e) { return []; } }
function mailAccSet_(L) { PropertiesService.getScriptProperties().setProperty('MAIL_ACC', JSON.stringify(L)); }
function mailAccView_() { return mailAcc_().map(a => ({ id: a.id, email: a.email, name: a.name || '', ih: a.ih, ip: a.ip, sh: a.sh, sp: a.sp, user: a.user, tail: String(a.pass || '').slice(-4), last: a.last || 0, at: a.at || '', err: a.err || '', color: a.color || '' })); }
function mailDir_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('mailFolder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  const f = DriveApp.createFolder('Документы ФД — почта'); pr.setProperty('mailFolder', f.getId()); return f;
}
/* вложение письма через посредника: кусками по 2,4 МБ (ответ функции в Яндекс Облаке — не больше 3,5 МБ), до 25 МБ; старый посредник — одним куском до 2,5 МБ */
function mailAttGet_(a, row, i) {
  const base = { acc: mailCred_(a), uid: +row.uid, idx: i };
  let j; try { j = mailPx_('/mail/att', Object.assign({ part: 1, off: 0 }, base)); }
  catch (e) { if (/больше 2,5 МБ/.test(String(e.message))) throw new Error('файл больше 2,5 МБ — чтобы открывать такие файлы, обновите код посредника в Яндекс Облаке: «Почта» → «Ящики» → «Скопировать код»'); throw e; }
  if (j.size == null || j.n == null) return j;   /* старый посредник (mail < 3) прислал файл целиком */
  if (j.size > 25 * 1048576) throw new Error('файл больше 25 МБ — откройте его в обычной почте');
  /* куски по 2 400 000 байт (делится на 3) — их base64 просто склеиваются, без перекодирования */
  /* остальные куски — все сразу, параллельно (раньше по одному: файл 5 МБ грузился в 2–3 раза дольше) */
  const step = +j.n || 0, offs = []; if (!(step > 0)) return { name: j.name, mime: j.mime, size: 0, data: '' };
  for (let o = step; o < j.size; o += step) offs.push(o);
  let data = j.data || '', got = step;
  const K = offs.length ? UrlFetchApp.fetchAll(offs.map(o => mailPxReq_('/mail/att', Object.assign({ part: 1, off: o }, base)))).map(mailPxRes_) : [];
  K.forEach((k, n) => { if (+k.off !== offs[n] || !(+k.n > 0)) throw new Error('посредник прислал не тот кусок файла'); data += k.data; got += +k.n; });
  if (got !== +j.size) throw new Error('файл пришёл не целиком — попробуйте ещё раз');
  return { name: j.name, mime: j.mime, size: got, data: data };
}
function mailPxReq_(path, body) {
  const px = tbProxy_(); if (!px || !px.url) throw new Error('noproxy');
  return { url: px.url, method: 'post', contentType: 'application/json', headers: { 'X-Proxy-Key': px.key }, payload: JSON.stringify(Object.assign({ path: path }, body)), muteHttpExceptions: true };
}
function mailPxRes_(r) {
  const c = r.getResponseCode(), t = r.getContentText(); let j = {}; try { j = JSON.parse(t) || {}; } catch (e) { j = {}; }
  if (c === 403) throw new Error('посредник не принял секрет — проверьте секрет в настройках посредника');
  if (c === 400 && /path not allowed/.test(t)) throw new Error('oldproxy');
  if (c >= 300) throw new Error('посредник: ' + (j.error || ('ответ ' + c + ' ' + t.slice(0, 150))));
  if (j.error) throw new Error(j.error);
  return j;
}
/* посредник забирает кусок большого вложения: одноразовый ключ живёт 15 минут, только пока идёт отправка письма */
function mailPull_(p) {
  const t = String(p.t || '').replace(/[^\w]/g, ''); if (!t) return { ok: false, error: 'no token' };
  let parts = null; try { parts = JSON.parse(CacheService.getScriptCache().get('mpl_' + t) || 'null'); } catch (e) {}
  const ids = parts && parts[+p.i]; if (!ids) return { ok: false, error: 'ключ устарел' };
  const fid = ids[+p.k]; if (!fid) return { ok: false, error: 'нет куска' };
  return { ok: true, data: DriveApp.getFileById(fid).getBlob().getDataAsString() };
}
function mailPx_(path, body) { const q = mailPxReq_(path, body); return mailPxRes_(UrlFetchApp.fetch(q.url, q)); }
const mailCred_ = a => ({ user: a.user, pass: a.pass, email: a.email, ih: a.ih, ip: +a.ip || 993, sh: a.sh, sp: +a.sp || 465 });
const mailAddrTxt_ = L => (L || []).map(x => x.n ? x.n + ' <' + x.a + '>' : x.a).join(', ');
function mailSave_(a, uidv, m) {
  const id = a.id + ':' + uidv + ':' + m.uid, dir = mailDir_(), atts = [];
  (m.atts || []).forEach((x, i) => { const o = { n: String(x.name || 'файл'), m: String(x.mime || ''), s: +x.size || 0 };
    if (x.data) { try { o.f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(x.data), o.m || 'application/octet-stream', id.replace(/:/g, '_') + '__' + i + '__' + o.n)).getId(); } catch (e) { o.e = 1; } }
    atts.push(o); });
  let body = '';
  try { body = dir.createFile(Utilities.newBlob(JSON.stringify({ text: m.text || '', html: m.html || '' }), 'application/json', id.replace(/:/g, '_') + '__body.json')).getId(); } catch (e) {}
  const txt = String(m.text || '').replace(/\s+/g, ' ').trim();
  return { id: id, acc: a.id, box: a.email, uid: String(m.uid), date: m.date, fromName: (m.from || {}).n || '', from: (m.from || {}).a || '', to: mailAddrTxt_(m.to), cc: mailAddrTxt_(m.cc), replyTo: m.replyTo || '',
    subject: String(m.subject || '').slice(0, 500), snippet: txt.slice(0, 600), attsText: atts.map(x => x.n).join(', ').slice(0, 500), atts: JSON.stringify(atts), body: body,
    msgid: m.msgid || '', refs: String(m.refs || '').slice(0, 2000), inrep: m.inReply || '', dir: 'in', read: '', ans: '', order: '', by: '', at: new Date().toISOString() };
}
/* большие вложения новых писем забираем сразу при проверке почты (пока есть время) — потом они открываются быстро, с Диска */
function mailPrefetch_(a, rows, until) {
  rows.forEach(row => { if (Date.now() > until) return; let L; try { L = JSON.parse(row.atts || '[]'); } catch (e) { return; } let ch = 0;
    L.forEach((x, i) => { if (x.f || !(+x.s > 0) || +x.s > 15 * 1048576 || Date.now() > until) return;
      try { const j = mailAttGet_(a, row, i); x.f = mailDir_().createFile(Utilities.newBlob(Utilities.base64Decode(j.data), j.mime || x.m || 'application/octet-stream', row.id.replace(/:/g, '_') + '__' + i + '__' + x.n)).getId(); delete x.e; ch = 1; } catch (e) {} });
    if (ch) row.atts = JSON.stringify(L); });
}
function mailSync_(force) {
  const pr = PropertiesService.getScriptProperties(), now = Date.now(), last = +(pr.getProperty('MAIL_SYNC_AT') || 0);
  if (!force && now - last < 60000) return { skipped: 1 };          /* синхронизация не чаще раза в минуту и не двумя людьми сразу */
  pr.setProperty('MAIL_SYNC_AT', String(now));
  const L = mailAcc_(), errs = {}; let added = 0;
  L.forEach(a => {
    try { const have = {}; read_('mail').forEach(r => { if (r.acc === a.id) have[r.id] = 1; });
      for (let round = 0; round < 4 && Date.now() - now < 200000; round++) {
        const j = mailPx_('/mail/fetch', { acc: mailCred_(a), since: +a.last || 0, uidv: a.uidv || '', days: 30, max: 12 });
        if (String(j.uidv) !== String(a.uidv)) { a.uidv = j.uidv; }
        const rows = (j.msgs || []).map(m => ({ m: m, id: a.id + ':' + j.uidv + ':' + m.uid })).filter(x => !have[x.id]).map(x => { have[x.id] = 1; return mailSave_(a, j.uidv, x.m); });
        mailPrefetch_(a, rows, now + 45000);
        if (rows.length) { const lock = LockService.getScriptLock(); lock.waitLock(25000); try { upsertList_('mail', { upsert: rows }); } finally { lock.releaseLock(); } added += rows.length; }
        a.last = Math.max(+a.last || 0, +j.last || 0); if (!j.more) break; }
      a.at = new Date().toISOString(); a.err = '';
    } catch (e) { a.err = String(e.message || e).slice(0, 300); errs[a.id] = a.err; }
  });
  const cur = mailAcc_(); L.forEach(a => { const c = cur.find(x => x.id === a.id); if (c) Object.assign(c, { uidv: a.uidv, last: a.last, at: a.at, err: a.err }); }); mailAccSet_(cur);
  return { added: added, errs: errs };
}
function mailList_() { return read_('mail').sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 600); }
/* свои папки почты (Code.gs ≥ 33): список [{id, name, color, order}] в свойстве скрипта MAIL_FOLDERS; письмо в папке — поле fld в отметке письма (order) */
function mailFolders_() { try { const L = JSON.parse(PropertiesService.getScriptProperties().getProperty('MAIL_FOLDERS') || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } }
function mail_(p, me) {
  const op = String(p.op || 'list');
  /* Гриша и Склад (staff) — только читают: список, проверка новых, письмо, вложение (Code.gs ≥ 31) */
  if (me.role === 'staff' && ['list', 'sync', 'get', 'att', 'attPdf'].indexOf(op) < 0) return { ok: false, error: op === 'set' ? 'readonly' : 'forbidden' };
  try {
    if (op === 'acc' || op === 'delAcc' || op === 'test') {
      if (!me.admin) return { ok: false, error: 'ящики подключает только Даниил' };
      let L = mailAcc_();
      if (op === 'delAcc') { L = L.filter(a => a.id !== String(p.id || '')); mailAccSet_(L); return { ok: true, acc: mailAccView_() }; }
      const x = p.a || {}, old = L.find(a => a.id === x.id) || {};
      const a = { id: old.id || ('m' + Utilities.getUuid().slice(0, 8)), email: String(x.email || '').trim().toLowerCase(), name: String(x.name || '').trim().slice(0, 80), color: String(x.color || old.color || ''),
        ih: String(x.ih || '').trim(), ip: +x.ip || 993, sh: String(x.sh || '').trim(), sp: +x.sp || 465, user: String(x.user || x.email || '').trim(), pass: String(x.pass || '') || old.pass || '',
        uidv: old.uidv || '', last: old.last || 0, at: old.at || '', err: '' };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email)) return { ok: false, error: 'адрес ящика написан неверно' };
      if (!/^[\w.\-]+$/.test(a.ih) || !/^[\w.\-]+$/.test(a.sh)) return { ok: false, error: 'серверы IMAP и SMTP написаны неверно' };
      if (!a.pass) return { ok: false, error: 'вставьте пароль для внешних приложений' };
      const t = mailPx_('/mail/test', { acc: mailCred_(a) });
      if (t.imap !== 'ok') return { ok: false, error: 'чтение писем (IMAP): ' + t.imap, test: t };
      if (t.smtp !== 'ok') return { ok: false, error: 'отправка (SMTP): ' + t.smtp, test: t };
      if (op === 'test') return { ok: true, test: t };
      if (!old.id) L.push(a); else L = L.map(y => y.id === a.id ? a : y);
      if (old.id && (old.email !== a.email || old.ih !== a.ih || old.user !== a.user)) { a.uidv = ''; a.last = 0; }
      mailAccSet_(L); const r = mailSync_(true);
      return { ok: true, acc: mailAccView_(), test: t, added: r.added, errs: r.errs, rows: mailList_(), tags: read_('mailtags'), folders: mailFolders_() };
    }
    if (op === 'sync') { const now0 = new Date().toISOString(), r = mailAcc_().length ? mailSync_(!!p.force) : { added: 0 }; return { ok: true, ver: CODE_VER, now: now0, acc: mailAccView_(), proxy: !!(tbProxy_() || {}).url, added: r.added || 0, skipped: r.skipped || 0, errs: r.errs || {}, rows: mailList_(), tags: read_('mailtags'), folders: mailFolders_() }; }
    if (op === 'list') return { ok: true, ver: CODE_VER, now: new Date().toISOString(), acc: mailAccView_(), proxy: !!(tbProxy_() || {}).url, rows: mailList_(), tags: read_('mailtags'), folders: mailFolders_() };
    /* только письма, изменённые после p.after (ISO): новые, прочитанные, отмеченные кем-то другим — для живого обновления сайта и приложения (Code.gs ≥ 41) */
    if (op === 'changes') { const now = new Date().toISOString(), after = String(p.after || '');
      const L = after ? read_('mail').filter(r => String(r.at || '') > after) : mailList_();
      return { ok: true, ver: CODE_VER, now: now, rows: L.slice(0, 600), tags: read_('mailtags'), folders: mailFolders_(), acc: mailAccView_() }; }
    if (op === 'folders') {   /* сохранить весь список папок: {folders:[{id, name, color, order}]} */
      const L = (Array.isArray(p.folders) ? p.folders : []).map((x, i) => ({ id: String(x.id || '').replace(/[^\w-]/g, '').slice(0, 24), name: String(x.name || '').replace(/\s+/g, ' ').trim().slice(0, 40), color: String(x.color || '').replace(/[^#\w]/g, '').slice(0, 9), order: i }))
        .filter(x => x.id && x.name).slice(0, 60);
      const lock = LockService.getScriptLock(); lock.waitLock(25000);
      try { PropertiesService.getScriptProperties().setProperty('MAIL_FOLDERS', JSON.stringify(L)); } finally { lock.releaseLock(); }
      return { ok: true, folders: L };
    }
    if (op === 'tag') {   /* отправитель: заказчик (cus + customerId) / не заказчик (no) / спам (spam) / '' — снять; Code.gs ≥ 32 */
      const L = (Array.isArray(p.tags) ? p.tags : [p]).map(x => ({ id: String(x.email || '').trim().toLowerCase(), kind: String(x.kind || ''), cid: String(x.cid || '') })).filter(x => /^[^@\s]+@[^@\s]+$/.test(x.id)).slice(0, 100);
      if (!L.length) return { ok: false, error: 'нет адреса отправителя' };
      const cn = nameMap_('customers'), now = new Date().toISOString(), lock = LockService.getScriptLock(); lock.waitLock(25000);
      try { upsertList_('mailtags', { upsert: L.filter(x => /^(cus|no|spam)$/.test(x.kind)).map(x => ({ id: x.id, kind: x.kind, customerId: x.kind === 'cus' ? x.cid : '', customerName: x.kind === 'cus' ? (cn[x.cid] || '') : '', by: me.name, at: now })),
        del: L.filter(x => !/^(cus|no|spam)$/.test(x.kind)).map(x => x.id) }); } finally { lock.releaseLock(); }
      return { ok: true, tags: read_('mailtags'), folders: mailFolders_() };
    }
    if (op === 'proxyCheck') { const px = tbProxy_(); if (!px || !px.url) return { ok: true, proxy: 0 };
      const r = UrlFetchApp.fetch(px.url, { method: 'post', contentType: 'application/json', headers: { 'X-Proxy-Key': px.key }, payload: JSON.stringify({ path: '/ping' }), muteHttpExceptions: true });
      let j = {}; try { j = JSON.parse(r.getContentText()) || {}; } catch (e) {} return { ok: true, proxy: j.proxy || 0, mail: j.mail || 0, code: r.getResponseCode() }; }
    const row = read_('mail').find(r => r.id === String(p.id || ''));
    if (op === 'get') { if (!row) return { ok: false, error: 'письмо не найдено' }; let b = { text: row.snippet, html: '' };
      if (row.body) { try { b = JSON.parse(DriveApp.getFileById(row.body).getBlob().getDataAsString('UTF-8')); } catch (e) { b.err = 'текст письма на Диске не найден'; } }
      return { ok: true, row: row, text: b.text || '', html: b.html || '', err: b.err || '' }; }
    if (op === 'attPdf') {   /* Word, Excel, PowerPoint… → PDF для просмотра на сайте (Google Диск, как декларации); готовый PDF запоминается */
      if (!row) return { ok: false, error: 'письмо не найдено' }; const L = JSON.parse(row.atts || '[]'), i = +p.i || 0, x = L[i]; if (!x) return { ok: false, error: 'вложение не найдено' };
      if (x.p) { try { return { ok: true, name: x.n.replace(/\.[^.]+$/, '') + '.pdf', data: Utilities.base64Encode(DriveApp.getFileById(x.p).getBlob().getBytes()) }; } catch (e) {} }
      if (!x.f) { const r0 = mail_(Object.assign({}, p, { op: 'att' }), me); if (!r0.ok) return r0; const rr = read_('mail').find(r => r.id === row.id); const L2 = JSON.parse(rr.atts || '[]'); x.f = (L2[i] || {}).f; }
      if (!x.f) return { ok: false, error: 'файл не загрузился' };
      const pdf = stToPdf_(x.f, x.n, x.m), bytes = pdf.getBytes();
      try { const L3 = JSON.parse((read_('mail').find(r => r.id === row.id) || row).atts || '[]'); if (L3[i]) { L3[i].p = mailDir_().createFile(Utilities.newBlob(bytes, 'application/pdf', row.id.replace(/:/g, '_') + '__' + i + '__view.pdf')).getId();
          const lock = LockService.getScriptLock(); lock.waitLock(25000); try { upsertList_('mail', { upsert: [{ id: row.id, atts: JSON.stringify(L3) }] }); } finally { lock.releaseLock(); } } } catch (e) {}
      return { ok: true, name: x.n.replace(/\.[^.]+$/, '') + '.pdf', data: Utilities.base64Encode(bytes) };
    }
    if (op === 'att') { if (!row) return { ok: false, error: 'письмо не найдено' }; const L = JSON.parse(row.atts || '[]'), i = +p.i || 0, x = L[i]; if (!x) return { ok: false, error: 'вложение не найдено' };
      if (x.f) { try { const b = DriveApp.getFileById(x.f).getBlob(); return { ok: true, name: x.n, mime: x.m, data: Utilities.base64Encode(b.getBytes()) }; } catch (e) {} }
      if (row.dir === 'sent') return { ok: false, error: 'вложение не сохранено' };
      const a = mailAcc_().find(y => y.id === row.acc); if (!a) return { ok: false, error: 'ящик этого письма отключён' };
      const j = mailAttGet_(a, row, i);
      try { x.f = mailDir_().createFile(Utilities.newBlob(Utilities.base64Decode(j.data), j.mime || x.m, row.id.replace(/:/g, '_') + '__' + i + '__' + x.n)).getId(); delete x.e;
        const lock = LockService.getScriptLock(); lock.waitLock(25000); try { upsertList_('mail', { upsert: [{ id: row.id, atts: JSON.stringify(L) }] }); } finally { lock.releaseLock(); } } catch (e) {}
      return { ok: true, name: x.n, mime: j.mime || x.m, data: j.data }; }
    if (op === 'set') {   /* отметки: прочитано, заявка (взята в работу / не заявка) */
      const L = (Array.isArray(p.rows) ? p.rows : []).filter(x => x && x.id).slice(0, 200); if (!L.length) return { ok: true };
      const lock = LockService.getScriptLock(); lock.waitLock(25000);
      try { const have = {}; delete MEMO_.mail; read_('mail').forEach(r => have[r.id] = r);
        upsertList_('mail', { upsert: L.filter(x => have[x.id]).map(x => { const o = { id: String(x.id), by: me.name, at: new Date().toISOString() };
          if (x.read != null) o.read = x.read ? '1' : '';
          /* patch (Code.gs ≥ 41): меняются только названные отметки, остальные — как сейчас в таблице (два человека отмечают одно письмо — ничего не теряется) */
          if (x.patch && typeof x.patch === 'object') { let cur = {}; try { cur = JSON.parse(have[x.id].order || '{}') || {}; } catch (e) {}
            Object.keys(x.patch).forEach(k => { const v = x.patch[k]; if (v == null) delete cur[k]; else cur[k] = v; });
            o.order = Object.keys(cur).length ? JSON.stringify(cur).slice(0, 500) : ''; }
          else if (x.order != null) o.order = String(x.order).slice(0, 500); return o; }) });
      } finally { lock.releaseLock(); }
      return { ok: true };
    }
    if (op === 'up') {   /* кусок большого вложения (Code.gs ≥ 59): сайт шлёт файл кусками по 1,8 МБ, каждый кусок — base64 (длина куска кратна 3 — куски склеиваются строкой) */
      const uid = String(p.uid || '').replace(/[^\w-]/g, ''), k = +p.k, d = String(p.data || '');
      if (!uid || !(k >= 0 && k < 60) || !d || d.length > 3.3e6 || /[^A-Za-z0-9+/=]/.test(d)) return { ok: false, error: 'кусок файла не принят' };
      const dir = mailDir_(), name = 'up_' + uid + '__' + k, it = dir.getFilesByName(name); while (it.hasNext()) it.next().setTrashed(true);
      dir.createFile(name, d, MimeType.PLAIN_TEXT); return { ok: true };
    }
    if (op === 'send') {
      const a = mailAcc_().find(y => y.id === String(p.acc || '')); if (!a) return { ok: false, error: 'выберите ящик, с которого отправить' };
      const m = p.msg || {}, to = (Array.isArray(m.to) ? m.to : []).map(String).filter(Boolean), cc = (Array.isArray(m.cc) ? m.cc : []).map(String).filter(Boolean);
      if (!to.length) return { ok: false, error: 'укажите, кому отправить' };
      const atts = (Array.isArray(m.atts) ? m.atts : []).filter(x => x && (x.data || x.up));
      if (atts.filter(x => x.data).reduce((s, x) => s + String(x.data).length, 0) > 3.2e6) return { ok: false, error: 'вложения больше 2,3 МБ — обновите страницу сайта (новая версия отправляет большие файлы кусками)' };
      /* большие вложения (Code.gs ≥ 59): сайт заранее загрузил их кусками (op 'up'), посредник сам забирает куски отсюда (action mailPull) — так нет ограничения 3,5 МБ на запрос к функции */
      const dir = mailDir_(), parts = [];
      atts.forEach(x => { if (!x.up) return; const uid = String(x.up).replace(/[^\w-]/g, ''), n = Math.min(+x.n || 0, 60), ids = [];
        for (let k = 0; k < n; k++) { const it = dir.getFilesByName('up_' + uid + '__' + k); if (!it.hasNext()) throw new Error('файл «' + (x.name || '') + '» загрузился не полностью — отправьте ещё раз'); ids.push(it.next().getId()); }
        parts.push(ids); x.pi = parts.length - 1; });
      let tok = '';
      if (parts.length) { let pg = {}; try { pg = mailPx_('/ping', {}); } catch (e) {}
        if (!(+pg.mail >= 4)) return { ok: false, error: 'oldproxy4' };
        tok = Utilities.getUuid().replace(/-/g, ''); CacheService.getScriptCache().put('mpl_' + tok, JSON.stringify(parts), 900); }
      const msg = { to: to, cc: cc, subject: String(m.subject || '').slice(0, 300), text: String(m.text || '').slice(0, 100000), fromName: a.name || '', inReply: String(m.inReply || ''), refs: String(m.refs || ''),
        atts: atts.map(x => x.up ? { name: String(x.name || 'file'), mime: String(x.mime || ''), pull: { t: tok, i: x.pi, n: parts[x.pi].length } } : { name: String(x.name || 'file'), mime: String(x.mime || ''), data: String(x.data) }) };
      let j; try { j = mailPx_('/mail/send', { acc: Object.assign(mailCred_(a), { fromName: a.name || '' }), msg: msg }); } finally { if (tok) try { CacheService.getScriptCache().remove('mpl_' + tok); } catch (e) {} }
      const id = 'sent:' + Utilities.getUuid(), A = [];
      msg.atts.forEach((x, i) => { const fn = id.replace(/:/g, '_') + '__' + i + '__' + x.name;
        if (x.pull) { const ids = parts[x.pull.i]; let b64 = ''; ids.forEach(fid => { try { b64 += DriveApp.getFileById(fid).getBlob().getDataAsString(); } catch (e) {} });
          const o = { n: x.name, m: x.mime, s: Math.round(b64.length * 0.75) }; try { o.f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(b64), x.mime || 'application/octet-stream', fn)).getId(); } catch (e) {}
          ids.forEach(fid => { try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {} }); A.push(o); return; }
        const o = { n: x.name, m: x.mime, s: Math.round(x.data.length * 0.75) }; try { o.f = dir.createFile(Utilities.newBlob(Utilities.base64Decode(x.data), x.mime || 'application/octet-stream', fn)).getId(); } catch (e) {} A.push(o); });
      let body = ''; try { body = dir.createFile(Utilities.newBlob(JSON.stringify({ text: msg.text, html: '' }), 'application/json', id.replace(/:/g, '_') + '__body.json')).getId(); } catch (e) {}
      const now = new Date().toISOString(), rows = [{ id: id, acc: a.id, box: a.email, uid: '', date: now, fromName: a.name || me.name, from: a.email, to: to.join(', '), cc: cc.join(', '), subject: msg.subject,
        snippet: msg.text.replace(/\s+/g, ' ').trim().slice(0, 600), attsText: A.map(x => x.n).join(', '), atts: JSON.stringify(A), body: body, msgid: j.msgid || '', refs: msg.refs, inrep: msg.inReply, dir: 'sent', read: '1', ans: '', order: '', by: me.name, at: now }];
      if (p.reply) rows.push({ id: String(p.reply), ans: now, read: '1' });
      const lock = LockService.getScriptLock(); lock.waitLock(25000);
      try { const have = {}; read_('mail').forEach(r => have[r.id] = 1); upsertList_('mail', { upsert: rows.filter(r => r.id === id || have[r.id]) }); } finally { lock.releaseLock(); }
      try { log_(me, [{ action: 'Почта', text: 'Отправлено письмо: ' + to.join(', ') + ' — ' + msg.subject }]); } catch (e) {}
      return { ok: true, saved: !!j.saved, row: rows[0] };
    }
    return { ok: false, error: 'unknown op' };
  } catch (e) { const m = String(e.message || e); return { ok: false, error: m === 'noproxy' ? 'noproxy' : m === 'oldproxy' ? 'oldproxy' : m }; }
}
/* ---- Уведомления для приложения Android (действие notes, Code.gs ≥ 21) ----
   Приложение раз в час спрашивает: что нового. Только чтение (кроме подкачки банка), без общей блокировки.
   p.kinds — «bank,debt,staff,tasks»; p.evAfter — время последнего уже показанного события (yyyyMMddHHmmss). */
function notesIso_(s) { s = String(s || '').trim(); const m = s.match(/^(\d{2})\.(\d{2})\.(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : s.slice(0, 10); }
function notesEvKey_(at) { const m = String(at || '').match(/^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):?(\d{2})?/); return m ? m[3] + m[2] + m[1] + m[4] + m[5] + (m[6] || '00') : ''; }
/* назначение платежа «перевод собственных средств» и похожие — деньги самому себе, это не оплата */
const OWN_RX_ = /перевод\s+(собственных|своих|личных)\s+(денежных\s+)?средств|собственных\s+средств|между\s+своими\s+сч[её]тами|пополнение\s+(своего\s+)?сч[её]та\s+собственными/i;
function notes_(p, me) {
  const want = {}; String(p.kinds || 'bank,debt,staff,tasks').split(',').forEach(k => want[k.trim()] = 1);
  const tz = Session.getScriptTimeZone() || 'Europe/Moscow', today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const money = v => (Math.round((+v || 0) * 100) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₽';
  const items = [], out = { ok: true, ver: CODE_VER, today: today, items: items, evLast: '' };
  if (want.bank && me.admin) {
    try { if (p.sync) bankSync_(null); } catch (e) {}
    const from = new Date(); from.setDate(from.getDate() - 4); const f = Utilities.formatDate(from, tz, 'yyyy-MM-dd');
    // переводы самому себе (с ИНН своего ИП или «перевод собственных средств») — не уведомлять
    const ownInn = {}; read_('suppliers').forEach(x => { const d = String(x.inn || '').replace(/\D/g, ''); if (d) ownInn[d] = 1; });
    const own = r => !!ownInn[String(r.payerInn || '').replace(/\D/g, '')] || OWN_RX_.test(String(r.purpose || ''));
    read_('bankops').filter(r => notesIso_(r.date) >= f && +r.sum > 0 && !own(r)).slice(-40).forEach(r =>
      items.push({ t: 'bank', id: 'bank-' + r.id, title: 'Пришли деньги: ' + money(r.sum), text: (r.payerName || 'плательщик не указан') + (r.supplierName ? ' → ' + r.supplierName : '') + (r.purpose ? '. ' + String(r.purpose).slice(0, 140) : ''), go: 'profit' }));
  }
  const payMap = () => { const pay = {}; read_('doccosts').forEach(r => { try { const l = JSON.parse(r.lines || '{}'); if (l && l._pay) pay[r.id] = +l._pay.s || 0; } catch (x) {} }); return pay; };
  if (want.debt && me.admin) {
    const pay = payMap();
    const lim = new Date(); lim.setDate(lim.getDate() - 30); const ls = Utilities.formatDate(lim, tz, 'yyyy-MM-dd'), by = {}; let tot = 0, n = 0;
    read_('journal').forEach(j => { if (/"arch"\s*:\s*(true|1|"[^"]+")/.test(String(j.snap || ''))) return;
      const d = notesIso_(j.date), sum = Math.round((+j.sum || 0) * 100) / 100, left = Math.round((sum - Math.min(pay[j.id] || 0, sum)) * 100) / 100;
      if (!d || d >= ls || left <= 0.004) return; tot += left; n++; const c = by[j.customerName || 'без названия'] = by[j.customerName || 'без названия'] || { s: 0, n: 0 }; c.s += left; c.n++; });
    if (n) { const top = Object.keys(by).sort((a, b) => by[b].s - by[a].s);
      items.push({ t: 'debt', id: 'debt-' + today, title: 'Не оплачено больше 30 дней: ' + money(tot), text: n + ' накл. · ' + top.slice(0, 4).map(k => k + ' — ' + money(by[k].s)).join('; ') + (top.length > 4 ? ' и ещё ' + (top.length - 4) : ''), go: 'profit' }); }
  }
  if (want.staff) {
    const after = String(p.evAfter || ''), L = readEvents_(300);
    out.evLast = L.length ? notesEvKey_(L[0].at) : '';
    if (after) L.filter(e => notesEvKey_(e.at) > after && e.user !== me.name && !/^Вход/.test(e.action)).slice(0, 30).reverse()
      .forEach(e => items.push({ t: 'staff', id: 'ev-' + notesEvKey_(e.at) + '-' + e.user + '-' + String(e.text).slice(0, 30), title: e.user, text: (e.action ? e.action + ': ' : '') + String(e.text || '').slice(0, 300), act: e.action || '', raw: String(e.text || '').slice(0, 300), go: me.admin ? 'events' : 'journal' }));
  }
  if (want.tasks) {
    const L = read_('daytasks').filter(r => notesIso_(r.date) === today && !/^(1|true|да|TRUE)$/i.test(String(r.done || '').trim()));
    /* «Мои задачи» (личные, из настроек пользователя; Code.gs ≥ 50) — невыполненные */
    let M = []; try { const pr = JSON.parse((read_('uprefs').find(r => r.id === me.name) || {}).data || '{}') || {}; M = (Array.isArray(pr.tasks) ? pr.tasks : []).filter(x => x && !x.done && String(x.t || '').trim()); } catch (e) {}
    const plain = t => String(t || '').replace(/\*\*|__|~~|\*/g, '').replace(/\s+/g, ' ').trim();
    const dl = L.slice(0, 6).map(r => '• ' + (r.customerName ? r.customerName + ' — ' : '') + plain(r.text).slice(0, 80));
    if (L.length > 6) dl.push('…и ещё ' + (L.length - 6));
    const ml = M.slice(0, 6).map(x => '• ' + plain(x.t).slice(0, 80));
    if (M.length > 6) ml.push('…и ещё ' + (M.length - 6));
    /* платежи по кредитам (Code.gs ≥ 52, только Даниилу): просроченные и в ближайшие 3 дня — дату и сумму пишет сайт в «Ближайший платёж» */
    let C = []; if (me.admin) { const t0 = new Date(today + 'T00:00:00'); C = read_('credits').filter(r => !/^(1|true|да|TRUE)$/i.test(String(r.arch || '').trim()) && notesIso_(r.next) && +String(r.nsum || '').replace(',', '.') > 0)
      .map(r => ({ r: r, d: Math.round((new Date(notesIso_(r.next) + 'T00:00:00') - t0) / 864e5) })).filter(x => x.d <= 3).sort((a, b) => a.d - b.d); }
    const crCu_ = r => { try { const c = JSON.parse(r.data || '{}').cur; return c === 'EUR' ? ' €' : c === 'USD' ? ' $' : ' ₽'; } catch (e) { return ' ₽'; } };
    const cl = C.slice(0, 5).map(x => '• ' + x.r.title + ' — ' + String(x.r.nsum).replace('.', ',') + crCu_(x.r) + ', ' + (x.d < 0 ? 'просрочен' : x.d === 0 ? 'сегодня' : x.d === 1 ? 'завтра' : 'через ' + x.d + ' дн.'));
    const n = L.length + M.length + C.length;
    if (n) items.push({ t: 'tasks', id: 'tasks-' + today, title: L.length + M.length ? 'Задачи на сегодня: ' + n : 'Платёж по кредиту', text: (dl.length ? (M.length || cl.length ? 'В календаре:\n' : '') + dl.join('\n') : '') + (ml.length ? (dl.length ? '\n' : '') + 'Мои задачи:\n' + ml.join('\n') : '') + (cl.length ? (dl.length || ml.length ? '\n' : '') + 'Кредиты:\n' + cl.join('\n') : ''), go: L.length ? 'calendar' : M.length ? 'tasks' : 'profit' });
  }
  /* новые письма для приложения «Почта ФД» (Code.gs ≥ 36): сначала забрать почту из ящиков (не чаще раза в минуту), потом —
     входящие за 3 дня: Даниилу и Наталье — непрочитанные (по ним приложение и убирает уведомление, когда письмо прочитали где угодно),
     Грише и Складу (они только читают) — все новые. Без спама, «Неважных» и писем, разложенных по своим папкам. */
  if (want.mail) {
    let serr = '';
    try { if (p.msync && mailAcc_().length) { const r = mailSync_(false); serr = Object.keys(r.errs || {}).map(k => r.errs[k]).join('; '); } } catch (e) { serr = String(e.message || e).slice(0, 200); }
    const tags = {}; read_('mailtags').forEach(t => tags[String(t.id || '').toLowerCase()] = t.kind);
    const from = Date.now() - 3 * 86400000, ro = me.role === 'staff', ordRx = /заявк|заказ|поставк|отгрузк/i;
    const st = r => { try { return r.order ? JSON.parse(r.order) || {} : {}; } catch (e) { return {}; } };
    const L = read_('mail').filter(r => {
      if (r.dir === 'sent') return false; const o = st(r), em = String(r.from || '').toLowerCase();
      if (o.spam === 1 || (o.spam !== 0 && tags[em] === 'spam') || o.minor === 1 || o.fld) return false;
      return ro || !r.read; });
    const box = {}; mailAcc_().forEach(a => box[a.id] = a.email);
    const recent = L.filter(r => { const t = new Date(r.date).getTime(); return !isNaN(t) && t >= from; }).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-60);
    recent.forEach(r => { const o = st(r), em = String(r.from || '').toLowerCase();
      const ord = o.st !== 'no' && tags[em] !== 'no' && (o.st === 'taken' || ordRx.test(String(r.subject || '') + ' ' + String(r.snippet || '').slice(0, 300) + ' ' + String(r.attsText || '')));
      items.push({ t: 'mail', id: r.id, title: r.fromName || r.from || 'Без отправителя', text: String(r.subject || '(без темы)').slice(0, 200), snip: String(r.snippet || '').slice(0, 400),
        from: r.from || '', box: box[r.acc] || r.box || '', acc: r.acc || '', at: r.date || '', atts: String(r.attsText || '').slice(0, 200), ord: ord ? 1 : 0, go: 'mail:' + r.id }); });
    out.mail = { unread: ro ? 0 : L.length, ids: ro ? null : L.map(r => r.id).slice(-400), ro: ro, boxes: mailAcc_().map(a => ({ id: a.id, email: a.email, err: a.err || '' })), err: serr, proxy: !!(tbProxy_() || {}).url };
  }
  /* сводка для виджета на рабочем столе (Code.gs ≥ 23): три цифры; Даниилу — деньги, остальным — работа на сегодня */
  if (want.sum) {
    const short = v => { v = Math.round(+v || 0); const a = Math.abs(v), f = (x, d) => x.toLocaleString('ru-RU', { maximumFractionDigits: d });
      return a >= 1e6 ? f(v / 1e6, a >= 1e7 ? 1 : 2) + ' млн ₽' : a >= 1e4 ? f(Math.round(v / 1000), 0) + ' тыс ₽' : a >= 1000 ? f(v / 1000, 1) + ' тыс ₽' : f(v, 0) + ' ₽'; };
    const J = read_('journal').filter(j => !/"arch"\s*:\s*(true|1|"[^"]+")/.test(String(j.snap || '')));
    const tm = new Date(); tm.setDate(tm.getDate() + 1); const tomorrow = Utilities.formatDate(tm, tz, 'yyyy-MM-dd');
    const day = d => J.filter(j => notesIso_(j.date) === d), sumOf = L => L.reduce((a, j) => a + (+j.sum || 0), 0);
    const T = day(today), cells = [];
    if (me.admin) {
      const pay = payMap(), lim = new Date(); lim.setDate(lim.getDate() - 30); const ls = Utilities.formatDate(lim, tz, 'yyyy-MM-dd');
      let due = 0, dn = 0, old = 0, on = 0;
      J.forEach(j => { const s = Math.round((+j.sum || 0) * 100) / 100, left = s - Math.min(pay[j.id] || 0, s); if (left <= 0.004) return;
        due += left; dn++; const d = notesIso_(j.date); if (d && d < ls) { old += left; on++; } });
      cells.push({ l: 'Ждём оплату', v: short(due), s: dn + ' накл.' }, { l: 'Долги 30+ дн', v: on ? short(old) : '0 ₽', s: on ? on + ' накл.' : 'нет', w: on ? 1 : 0 },
        { l: 'Сегодня', v: T.length + ' накл.', s: T.length ? short(sumOf(T)) : 'нет поставок' });
    } else {
      const M = day(tomorrow), tasks = read_('daytasks').filter(r => notesIso_(r.date) === today && !/^(1|true|да|TRUE)$/i.test(String(r.done || '').trim())).length;
      const pts = L => { const u = {}; L.forEach(j => { const m = /"ship"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(String(j.snap || '')); u[String(j.customerId || j.customerName || '') + '|' + (m ? m[1] : j.id)] = 1; }); return Object.keys(u).length; };
      cells.push({ l: 'Сегодня', v: T.length + ' накл.', s: T.length ? pts(T) + ' точ.' : 'нет поставок' }, { l: 'Завтра', v: M.length + ' накл.', s: M.length ? pts(M) + ' точ.' : 'пока нет' },
        { l: 'Задачи', v: String(tasks), s: tasks ? 'не сделано' : 'всё сделано' });
    }
    out.sum = { at: Utilities.formatDate(new Date(), tz, 'HH:mm'), cells: cells, go: me.admin ? 'profit' : 'calendar' };
  }
  return out;
}

/* состояние сервисов, на которых держится сайт: таблица, Диск, резервная копия, посредник в Яндекс Облаке, банк, почта, ИИ.
   Пароли и токены не отдаются — только «есть / нет», время последней удачной работы и текст последней ошибки. */
function status_(p, me) {
  const pr = PropertiesService.getScriptProperties(), out = { ok: true, ver: CODE_VER, at: new Date().toISOString() };
  const T = f => { const t0 = Date.now(); try { return Object.assign({ ok: true }, f() || {}, { ms: Date.now() - t0 }); } catch (e) { return { ok: false, err: String(e.message || e).slice(0, 200), ms: Date.now() - t0 }; } };
  out.sheet = T(() => ({ sheets: SpreadsheetApp.getActive().getSheets().length }));
  out.drive = T(() => { const u = DriveApp.getStorageUsed(), l = DriveApp.getStorageLimit(); return { used: u, limit: l }; });
  out.backup = { last: pr.getProperty('bkLast') || '' };
  if (me.role === 'staff') return out;
  const px = tbProxy_();
  out.proxy = !px || !px.url ? { none: 1 } : T(() => { const r = UrlFetchApp.fetch(px.url, { method: 'post', contentType: 'application/json', headers: { 'X-Proxy-Key': px.key }, payload: JSON.stringify({ path: '/ping' }), muteHttpExceptions: true });
    let j = {}; try { j = JSON.parse(r.getContentText()) || {}; } catch (e) {} const code = r.getResponseCode();
    if (code !== 200 || !j.proxy) throw new Error('посредник ответил ' + code + (j.error ? ': ' + j.error : '')); return { proxy: j.proxy || 0, mail: j.mail || 0 }; });
  out.mail = mailAcc_().map(a => ({ email: a.email, at: a.at || '', err: a.err || '' }));
  out.mailSync = +(pr.getProperty('MAIL_SYNC_AT') || 0);
  if (me.admin) {
    const K = tbKeys_(); out.bank = Object.keys(K).map(sid => ({ sid: sid, last: K[sid].last || '', err: K[sid].err || '' }));
    const st = aiStatGet_(), lg = st.log || [], lok = lg.find(x => x.ok), lerr = lg.find(x => !x.ok && !x.x);
    out.ai = { g: !!pr.getProperty('GEMINI_KEY'), c: !!pr.getProperty('CLAUDE_KEY'), ok: lok ? lok.at : '', err: lerr ? { at: lerr.at, e: lerr.e } : null, today: st.n || 0, errs: st.err || 0 };
  }
  return out;
}
/* ---------- Ночной смотритель (Code.gs ≥ 65, 08.12.2026, просьба Даниила) ----------
   Каждую ночь в 5:00 (триггер watchTick, ставится сам при заходе Даниила на сайт или функцией watchSetup) проверяет:
   накладные целы (данные не повреждены, сумма = строкам, номера не повторяются), ничего не пропало и не переписано с прошлой ночи,
   есть резервная копия (нет — делает сам), посредник, почта, банк, ИИ, место на Диске, сбои, о которых сообщили устройства.
   Отчёт пишет Claude (ключ CLAUDE_KEY), без ключа — короткий отчёт без ИИ. Хранение — watch.json в папке резервных копий (свойство WATCH_FILE).
   Действие watch: op get (admin) / run (admin, проверить сейчас) / dev (любой пользователь: сбои своего устройства). */
const WATCH_HOUR = 5, WATCH_KEEP = 30, WATCH_DEV_KEEP = 300;
function watchGet_() { const id = PropertiesService.getScriptProperties().getProperty('WATCH_FILE'); let o = null;
  if (id) { try { o = JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')); } catch (e) { o = null; } }
  o = o || {}; o.reports = o.reports || []; o.dev = o.dev || []; return o; }
function watchPut_(o) { const pr = PropertiesService.getScriptProperties(), old = pr.getProperty('WATCH_FILE');
  const f = bkFolder_().createFile(Utilities.newBlob(JSON.stringify(o), 'application/json', 'watch.json'));
  pr.setProperty('WATCH_FILE', f.getId()); if (old) { try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} } }
const watchNum_ = v => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const watchR2_ = x => Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100;
/* проверки журнала; prev — снимок прошлой ночи {id: [номер, дата, заказчик, сумма, архив]} */
function watchJournal_(prev) {
  const rows = read_('journal'), cs = read_('contracts'), cn = {}, items = [], snap = {}, dup = {};
  read_('customers').forEach(c => cn[c.id] = c.short || c.name);
  const who = r => '№ ' + (r.number || '—') + ' от ' + String(r.date || '').split('-').reverse().join('.') + ' · ' + (cn[r.customerId] || 'заказчик ?') + ' · ' + watchNum_(r.sum).toLocaleString('ru-RU') + ' ₽';
  let bad = 0, empty = 0, sumBad = 0, live = 0;
  rows.forEach(r => {
    if (!r.id) { bad++; items.push({ lv: 'err', g: 'Накладные', t: 'Строка журнала без ID', d: who(r) }); return; }
    let s = null; try { s = JSON.parse(r.snap || ''); } catch (e) { s = null; }
    if (!s || !s.dr) { bad++; items.push({ lv: 'err', g: 'Накладные', t: 'Данные накладной повреждены — сайт её не покажет', d: who(r), id: r.id }); snap[r.id] = [r.number, r.date, r.customerId, watchNum_(r.sum), 0]; return; }
    const arch = !!(s.meta && s.meta.arch); snap[r.id] = [String(r.number || ''), String(r.date || ''), String(r.customerId || ''), watchNum_(r.sum), arch ? 1 : 0];
    if (arch) return; live++;
    const L = (s.dr.lines || []).filter(l => l && l.productId && watchNum_(l.qty) > 0);
    if (!L.length) { empty++; items.push({ lv: 'warn', g: 'Накладные', t: 'Накладная без товаров (не в архиве)', d: who(r), id: r.id }); }
    else if (!s.dr.vat || s.dr.vat === 'none') {
      const sum = watchR2_(L.reduce((a, l) => a + watchR2_(watchNum_(l.qty) * watchNum_(l.price)), 0));
      if (Math.abs(sum - watchNum_(r.sum)) > 0.05) { sumBad++; items.push({ lv: 'warn', g: 'Накладные', t: 'Сумма в журнале не равна сумме строк: ' + watchNum_(r.sum) + ' ≠ ' + sum + ' ₽', d: who(r), id: r.id }); }
    }
    if (String(r.number || '').trim()) { const k = [r.supplierId, r.customerId, numCk_(r, cs), String(r.date || '').slice(0, 4), String(r.number).trim()].join('|'); (dup[k] = dup[k] || []).push(r); }
  });
  Object.keys(dup).forEach(k => { const L = dup[k]; if (L.length > 1) items.push({ lv: 'warn', g: 'Накладные', t: 'Один номер у ' + L.length + ' накладных одного заказчика и ИП', d: L.map(who).join('; '), id: L[0].id }); });
  if (rows.length > 1800) items.push({ lv: rows.length > 1950 ? 'err' : 'warn', g: 'Накладные', t: 'В журнале ' + rows.length + ' строк — сайт загружает последние 2000, скоро старые накладные перестанут видны', d: 'Нужно доработать загрузку журнала — скажите Claude' });
  const st = { docs: rows.length, live: live, bad: bad, empty: empty, sumBad: sumBad, fresh: 0, changed: 0, gone: 0, arch: 0 };
  if (prev) {
    Object.keys(prev).forEach(id => { if (!snap[id]) { st.gone++; const p = prev[id];
      items.push({ lv: 'err', g: 'Пропало', t: 'Накладная пропала из таблицы с прошлой ночи', d: who({ number: p[0], date: p[1], customerId: p[2], sum: p[3] }) + (p[4] ? ' (была в архиве)' : '') + ' — вернуть можно из резервной копии' }); } });
    Object.keys(snap).forEach(id => { const a = prev[id], b = snap[id]; if (!a) { st.fresh++; return; }
      if (!a[4] && b[4]) { st.arch++; return; }
      const ch = []; if (a[0] !== b[0]) ch.push('номер ' + a[0] + ' → ' + b[0]); if (a[2] !== b[2]) ch.push('заказчик ' + (cn[a[2]] || a[2]) + ' → ' + (cn[b[2]] || b[2]));
      if (a[1] !== b[1]) ch.push('дата ' + a[1] + ' → ' + b[1]); if (Math.abs(a[3] - b[3]) > 0.005) ch.push('сумма ' + a[3] + ' → ' + b[3]);
      if (ch.length) { st.changed++; const old = a[1] < new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
        items.push({ lv: (a[0] !== b[0] || a[2] !== b[2]) && old ? 'warn' : 'info', g: 'Изменено за день', t: ch.join(', '), d: who({ number: b[0], date: b[1], customerId: b[2], sum: b[3] }), id: id }); } });
  }
  return { items: items, snap: snap, st: st };
}
function watchRun_(why) {
  const t0 = Date.now(), pr = PropertiesService.getScriptProperties(), W = watchGet_(), last = W.reports[0] || null, items = [];
  let J; try { J = watchJournal_(W.snap || null); } catch (e) { J = { items: [{ lv: 'err', g: 'Накладные', t: 'Не удалось проверить журнал: ' + String(e.message || e).slice(0, 200) }], snap: W.snap, st: {} }; }
  items.push.apply(items, J.items);
  try { if (Object.keys(tbKeys_()).length) moneyTb_(); } catch (e) {}   /* остатки на счетах Т-Бизнеса — раз в сутки, чтобы история денег копилась и без сайта */
  /* резервная копия: нет за 26 часов — делаем сами */
  const bk = pr.getProperty('bkLast') || '';
  if (!bk || Date.now() - Date.parse(bk) > 26 * 3600000) {
    try { const f = backupMake_('смотритель'); items.push({ lv: 'warn', g: 'Резервные копии', t: 'Копии не было больше суток — смотритель сделал её сам', d: f.getName() }); }
    catch (e) { items.push({ lv: 'err', g: 'Резервные копии', t: 'Копии нет больше суток, и сделать её не получилось', d: String(e.message || e).slice(0, 200) }); }
  }
  /* сервисы — те же проверки, что «Данные» → «Состояние сервисов» */
  let S0 = {}; try { S0 = status_({}, { name: 'Смотритель', role: 'admin', admin: true }); } catch (e) {}
  if (S0.drive) { if (!S0.drive.ok) items.push({ lv: 'err', g: 'Сервисы', t: 'Google Диск не отвечает', d: S0.drive.err || '' });
    else if (S0.drive.limit > 0 && S0.drive.used / S0.drive.limit >= 0.9) items.push({ lv: 'warn', g: 'Сервисы', t: 'Google Диск заполнен на ' + Math.round(S0.drive.used / S0.drive.limit * 100) + '%' }); }
  if (S0.proxy && !S0.proxy.none && !S0.proxy.ok) items.push({ lv: 'err', g: 'Сервисы', t: 'Посредник в Яндекс Облаке не отвечает — почта и банк не обновляются', d: S0.proxy.err || '' });
  (S0.mail || []).forEach(m => { if (m.err) items.push({ lv: 'warn', g: 'Сервисы', t: 'Почта ' + m.email + ': ' + String(m.err).slice(0, 160) }); });
  if (S0.mailSync && Date.now() - S0.mailSync > 36 * 3600000 && (S0.mail || []).length) items.push({ lv: 'warn', g: 'Сервисы', t: 'Почта не проверялась больше полутора суток' });
  (S0.bank || []).forEach(b => { if (b.err) items.push({ lv: 'warn', g: 'Сервисы', t: 'Банк: ' + String(b.err).slice(0, 160) }); });
  if (S0.ai && S0.ai.err && Date.now() - Date.parse(S0.ai.err.at || 0) < 864e5) items.push({ lv: 'info', g: 'Сервисы', t: 'ИИ за сутки ошибался: ' + String(S0.ai.err.e || '').slice(0, 160) });
  /* сбои, о которых сообщили устройства с прошлой проверки */
  const since = last ? last.at : '', dv = W.dev.filter(x => !since || x.at > since), gr = {};
  dv.forEach(x => { const k = x.u + '|' + x.k + '|' + x.t; (gr[k] = gr[k] || Object.assign({ n: 0, devs: {} }, x)).n += +x.n || 1; gr[k].devs[x.dev || ''] = 1; gr[k].at = x.at; });
  Object.keys(gr).forEach(k => { const x = gr[k]; items.push({ lv: x.k === 'js' ? 'info' : 'warn', g: 'Устройства', t: x.u + ': ' + x.t + (x.n > 1 ? ' (' + x.n + ' раз)' : ''), d: Object.keys(x.devs).filter(Boolean).join(', ') }); });
  /* расписание */
  try { const H = ScriptApp.getProjectTriggers().map(t => t.getHandlerFunction()); if (H.indexOf('backupNightly') < 0) items.push({ lv: 'info', g: 'Резервные копии', t: 'Ночная копия по расписанию не включена — копию делает смотритель или первый заход за день' }); } catch (e) {}
  const lv = items.some(x => x.lv === 'err') ? 'err' : items.some(x => x.lv === 'warn') ? 'warn' : 'ok';
  const rep = { at: new Date().toISOString(), why: why || 'ночная', lv: lv, items: items.slice(0, 200), st: J.st || {}, ms: 0, ai: null };
  rep.ai = watchAi_(rep, last);
  rep.ms = Date.now() - t0;
  const W2 = watchGet_(); W2.reports = [rep].concat(W2.reports || []).slice(0, WATCH_KEEP); if (J.snap) W2.snap = J.snap;
  W2.dev = (W2.dev || []).slice(-WATCH_DEV_KEEP); watchPut_(W2);
  const n = items.filter(x => x.lv !== 'info').length;
  try { log_({ name: 'Смотритель' }, [{ action: 'Смотритель', text: (lv === 'ok' ? '✓ Всё проверено, проблем нет' : 'Нашёл ' + n + ' ' + (n === 1 ? 'проблему' : n < 5 ? 'проблемы' : 'проблем') + ': ' + items.filter(x => x.lv !== 'info').slice(0, 3).map(x => x.t).join('; ')) + ' · накладных ' + (J.st.live || 0) + ', новых за сутки ' + (J.st.fresh || 0) }]); } catch (e) {}
  return rep;
}
/* отчёт по-русски от Claude; без ключа — null (сайт покажет пункты без ИИ) */
function watchAi_(rep, last) {
  if (!PropertiesService.getScriptProperties().getProperty('CLAUDE_KEY')) return null;
  const prompt = ['Ты — ночной смотритель сайта «Фруктовый Дом · документы» (замена 1С: накладные, счета, УПД; данные в Google Таблице). Владелец — Даниил, не программист.',
    'Ниже — результаты автоматической ночной проверки (JSON). Напиши Даниилу короткий утренний отчёт по-русски, просто, без технических слов:',
    '1) первой строкой итог: «Всё в порядке» или сколько проблем и самое важное;',
    '2) по каждой настоящей проблеме — что случилось и что сделать по шагам (1–2 строки); пункты «info» упомяни одной строкой или пропусти;',
    '3) если что-то похоже на потерю данных (пропала накладная, переписан номер или заказчик у старой накладной) — скажи об этом первым.',
    'Не выдумывай того, чего нет в данных. Без приветствий. Не длиннее 12 строк. Простой текст, списки через «- ».',
    'Прошлая проверка: ' + (last ? last.at + ', итог ' + last.lv : 'нет') + '.',
    'Данные проверки:', JSON.stringify({ at: rep.at, lv: rep.lv, stats: rep.st, items: rep.items.slice(0, 80) })].join('\n');
  try { const r = aiOne_(AI_CLAUDE_DEF_[0], { prompt: prompt });
    if (r.ok) { try { if (r.usage) aiChatUse_(r.model, r.usage, 0); } catch (e) {} return { text: String(r.text || '').slice(0, 4000), model: r.model }; }
    return { err: r.error || 'Claude не ответил' };
  } catch (e) { return { err: String(e.message || e).slice(0, 200) }; }
}
function watchTick() { return watchRun_('ночная'); }
function watchSetup() { ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'watchTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('watchTick').timeBased().everyDays(1).atHour(WATCH_HOUR).create(); PropertiesService.getScriptProperties().setProperty('WATCH_T', String(Date.now())); return 'Смотритель включён: каждую ночь в ' + WATCH_HOUR + ':00'; }
function watchAuto_() { const pr = PropertiesService.getScriptProperties(), t = +pr.getProperty('WATCH_T') || 0; if (Date.now() - t < 864e5) return;
  pr.setProperty('WATCH_T', String(Date.now()));
  try { if (!ScriptApp.getProjectTriggers().some(x => x.getHandlerFunction() === 'watchTick')) watchSetup(); } catch (e) { pr.setProperty('WATCH_T', String(Date.now() - 864e5 + 36e5)); } }
function watch_(p, me) {
  const op = String(p.op || 'get');
  if (op === 'dev') {   /* сбои устройства: [{k, t, at, dev, n}] — не больше 20 за раз */
    let L; try { L = typeof p.items === 'string' ? JSON.parse(p.items) : p.items; } catch (e) { L = null; }
    if (!Array.isArray(L) || !L.length) return { ok: true, n: 0 };
    const lock = LockService.getScriptLock(); lock.waitLock(15000);
    try { const W = watchGet_(), now = new Date().toISOString();
      L.slice(0, 20).forEach(x => { if (!x || !x.t) return; W.dev.push({ u: me.name, k: String(x.k || 'other').slice(0, 10), t: String(x.t).slice(0, 300), dev: String(x.dev || '').slice(0, 80), n: Math.min(+x.n || 1, 999), at: /^\d{4}-\d\d-\d\dT/.test(x.at || '') ? x.at : now }); });
      W.dev = W.dev.slice(-WATCH_DEV_KEEP); watchPut_(W); return { ok: true, n: L.length };
    } finally { lock.releaseLock(); }
  }
  if (!me.admin) return { ok: false, error: 'forbidden' };
  if (op === 'run') return { ok: true, report: watchRun_('вручную, ' + me.name), ver: CODE_VER };
  let trig = null; try { trig = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'watchTick'); } catch (e) {}
  const W = watchGet_(); return { ok: true, ver: CODE_VER, reports: W.reports.slice(0, WATCH_KEEP), dev: W.dev.slice(-50), trig: trig, hour: WATCH_HOUR, ai: !!PropertiesService.getScriptProperties().getProperty('CLAUDE_KEY') };
}
function handle_(p) {
  if (typeof USERS === 'undefined') return { ok: false, error: 'в Apps Script нет файла «Пароли» — создайте его по инструкции (dev/Passwords.template.gs)' };
  if (p.action === 'mailPull') return mailPull_(p);   // посредник забирает большое вложение письма по одноразовому ключу (Code.gs ≥ 59), без пароля пользователя
  const me = auth_(p);
  if (!me) return { ok: false, error: 'auth' };
  if (/^backup(Tick|List|Now)$/.test(p.action || '')) return backup_(p, me);   // без общей блокировки: копия таблицы делается несколько секунд
  if (p.action === 'aiRead') return aiRead_(p, me);        // без блокировки: ИИ думает до минуты, остальные в это время работают
  if (p.action === 'aiCfg') return aiCfg_(p, me);
  if (p.action === 'aiChat') return aiChat_(p, me);  // «Помощник» на сайте (Code.gs ≥ 38): только Даниил, Claude с инструментами; данные ищет сам сайт, без общей блокировки
  if (p.action === 'watch') return watch_(p, me);    // ночной смотритель (Code.gs ≥ 65): отчёты и сбои устройств, без общей блокировки
  if (p.action === 'load' && me.admin) { try { watchAuto_(); } catch (e) {} }   // сам включает ночного смотрителя (проверка не чаще раза в сутки)
  if (p.action === 'status') return status_(p, me);  // «Данные» → «Состояние сервисов» (Code.gs ≥ 34): только чтение, без общей блокировки
  if (p.action === 'notes') return notes_(p, me);    // уведомления для приложения Android (раз в час), только чтение, без общей блокировки
  if (p.action === 'vprices') return vprices_(p, me);   // цены других поставщиков: свой лист, своя короткая блокировка
  if (p.action === 'drafts') return drafts_(p, me);   // черновики документов: свой лист, своя короткая блокировка, без общей синхронизации
  if (p.action === 'mail') return mail_(p, me);         // почта (Code.gs ≥ 30): ящики через посредника в Яндекс Облаке, своя короткая блокировка
  if (p.action === 'ozon') return ozon_(p, me);         // Озон: начисления магазинов по Seller API (только Даниил, только чтение, без блокировки)
  if (p.action === 'bank') return bank_(p, me);         // Т-Бизнес: поступления на счёт (только Даниил), блокировка — только на запись в лист      // настройки ИИ («Данные» → «ИИ»), только Даниил, без общей блокировки
  if (p.action === 'aiKey') { if (!me.admin) return { ok: false, error: 'forbidden' }; const k = String(p.gkey || '').trim();
    if (!/^[\w.\-]{20,}$/.test(k)) return { ok: false, error: 'это не похоже на ключ Gemini' }; PropertiesService.getScriptProperties().setProperty('GEMINI_KEY', k); return { ok: true }; }
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    if (p.action === 'load' && me.admin) seedEis_();
    if (p.action === 'load') artFix_();   /* артикулы новым товарам (и всем при первом запуске) */
    if (p.action === 'load') return { ok: true, ver: CODE_VER, concurrency: 1, eis: 1, akt: 1, cats: 1, me: me, prefs: (read_('uprefs').find(r => r.id === me.name) || {}).data || '', data: {
      suppliers: me.role === 'staff' ? read_('suppliers').map(s => { const x = Object.assign({}, s); delete x.stamp; delete x.sign; return x; }) : read_('suppliers'), customers: read_('customers'), products: read_('products'), cats: read_('cats'), invoices: me.role === 'staff' ? undefined : read_('invoices'),
      prices: read_('prices'), specs: read_('specs'), contracts: read_('contracts'), journal: read_('journal').slice(-2000),
      daytasks: (function () { const d = new Date(); d.setDate(d.getDate() - 120); const from = Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        const ph = {}; photosClean_().forEach(r => (ph[r.taskId] = ph[r.taskId] || []).push({ id: r.id, by: r.by, w: +r.w || 0, h: +r.h || 0 }));
        return read_('daytasks').filter(r => String(r.date) >= from).map(r => { if (ph[r.id]) r.photos = ph[r.id]; return r; }); })() } };
    if (p.action === 'customerAnalytics') {
      if (me.role === 'staff') return { ok: false, error: 'forbidden' };
      const cid = String(p.customerId || ''), from = String(p.from || ''), to = String(p.to || '');
      const date = /^(?:\d{4}-\d{2}-\d{2}|0000|9999)$/;
      if (!cid || !date.test(from) || !date.test(to) || from > to) return { ok: false, error: 'invalid period' };
      const documents = [];
      read_('journal').forEach(row => {
        if (row.customerId !== cid || !row.date || row.date < from || row.date > to) return;
        let snap;
        try { snap = JSON.parse(row.snap); } catch (e) { return; }
        if (!snap || (snap.meta && snap.meta.arch) || !snap.dr || !Array.isArray(snap.dr.lines)) return;
        const lines = snap.dr.lines.map(l => ({productId:l.productId, qty:l.qty, name:l.name, price:l.price}));
        const prods = Object.create(null);
        Object.keys(snap.prods || {}).forEach(id => {
          const item = snap.prods[id];
          if (item) prods[id] = {name:item.name, unit:item.unit};
        });
        documents.push({id: row.id, date: row.date, number: row.number, sum: row.sum, snap:{dr:{lines, ship: snap.dr.ship || ''}, prods}});
      });
      return { ok: true, documents };
    }
    if (p.action === 'login')   { log_(me, [{ action: 'Вход', text: 'Вход в систему' + (p.device ? ' (' + String(p.device).slice(0, 60) + ')' : '') }]); return { ok: true, me: me }; }
    if (p.action === 'profit')  { if (!me.admin) return { ok: false, error: 'forbidden' }; return { ok: true, costs: read_('costs'), doccosts: read_('doccosts'), psettings: read_('psettings'), purchases: read_('purchases'), pother: read_('pother'), debts: read_('debts'), mboard: read_('mboard'), credits: read_('credits'), money: read_('money') }; }
    if (p.action === 'setPrefs') { const old = (read_('uprefs').find(r => r.id === me.name) || {}).data; upsertList_('uprefs', { upsert: [{ id: me.name, data: prefsOzKeep_(old, prefsMerge_(old, String(p.data || ''))), updated: new Date().toISOString() }] }); return { ok: true }; }
    if (p.action === 'events')  { if (!me.admin) return { ok: false, error: 'forbidden' }; return { ok: true, events: readEvents_(+p.limit || 1000) }; }
    if (p.action === 'sync') { const g = guardChanges_(p.changes, p.base, p.protocol, me); if (g.error) return g; syncIn_(g.changes, me); return { ok: true, concurrency: 1, accepted: syncState_(g.changes, me) }; }
    if (p.action === 'plist')    { if (me.role === 'staff') return { ok: false, error: 'forbidden' }; return plist_(p, me); }
    if (p.action === 'stock') return stock_(p, me);
    if (/^akt(List|Add|Get|Del)$/.test(p.action || '')) return cakt_(p, me);
    if (p.action === 'aktDir') return aktDir_(p, me);
    if (p.action === 'addPhoto') return addPhoto_(p, me);
    if (p.action === 'photo')    { const r = read_('taskphotos').find(x => x.id === String(p.id)); if (!r) return { ok: false, error: 'фото не найдено' };
      const b = DriveApp.getFileById(r.file).getBlob(); return { ok: true, data: 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(b.getBytes()) }; }
    if (p.action === 'thumbs')   { const want = {}; (p.ids || []).slice(0, 200).forEach(id => want[id] = 1); const t = {}; read_('taskphotos').forEach(r => { if (want[r.id]) t[r.id] = r.thumb; }); return { ok: true, thumbs: t }; }
    if (p.action === 'delPhoto') { const rows = read_('taskphotos'), r = rows.find(x => x.id === String(p.id)); if (!r) return { ok: true };
      if (me.role === 'staff' && r.by !== me.name) return { ok: false, error: 'forbidden' };
      try { DriveApp.getFileById(r.file).setTrashed(true); } catch (x) {}
      write_('taskphotos', rows.filter(x => x.id !== r.id)); log_(me, [{ action: 'Задача на день', text: 'Удалено фото из задачи' }]); return { ok: true }; }
    if (p.action === 'saveDoc') {
      const all = JSON.parse(JSON.stringify(p.changes || {}));
      all.journal = all.journal || { upsert: [], del: [] };
      all.journal.upsert = (all.journal.upsert || []).filter(x => x.id !== (p.entry || {}).id).concat([p.entry || {}]);
      const g = guardChanges_(all, p.base, p.protocol, me); if (g.error) return g;
      const entry = g.changes.journal.upsert.find(x => x.id === p.entry.id);
      if (lim_(me) && !staffOk_(entry)) return { ok: false, error: 'forbidden' };
      // Check everything before the first write. Number conflicts must not acknowledge unsaved changes.
      const rows = read_('journal'), cs = read_('contracts'), eck = numCk_(entry, cs);
      const ser = r => r.supplierId === entry.supplierId && r.customerId === entry.customerId && numCk_(r, cs) === eck;   // своя нумерация у каждого договора
      const clash = rows.some(r => { let sn = {}; try { sn = JSON.parse(r.snap || '{}'); } catch(x) {}
        return r.id !== entry.id && ser(r) && String(r.number) === String(entry.number) && !(sn.meta && sn.meta.arch); });
      if (clash) return { ok: true, concurrency: 1, conflict: true, next: rows.filter(ser).reduce((n,r) => Math.max(n,parseInt(r.number,10)||0),0)+1 };
      g.changes.journal.upsert = g.changes.journal.upsert.filter(x => x.id !== entry.id);
      syncIn_(g.changes, me);
      const r = saveDoc_(entry, me); r.synced = !!p.changes; r.concurrency = 1;
      g.changes.journal.upsert.push(entry); r.accepted = syncState_(g.changes, me); return r;
    }
    return { ok: false, error: 'unknown action' };
  } catch (err) {
    return { ok: false, error: String(err) };
  } finally {
    lock.releaseLock();
  }
}

function syncIn_(ch, me) { ch = ch || {};
  if (lim_(me)) { const j = ch.journal ? { upsert: (ch.journal.upsert || []).filter(staffOk_), del: [] } : null;
    let dt = ch.daytasks || null; if (dt) { const own = {}; read_('daytasks').forEach(r => { if (r.by === me.name) own[r.id] = 1; }); dt = { upsert: dt.upsert || [], del: (dt.del || []).filter(id => own[id]) }; }
    ch = { journal: j, events: ch.events, daytasks: dt }; if (!j) delete ch.journal; if (!dt) delete ch.daytasks; }
  applySync_(ch, me); if (Array.isArray(ch.events)) log_(me, ch.events);
}

/* ускорение: каждый лист читаем один раз за запрос; заголовки проверяем, только когда поменялась версия скрипта */
const MEMO_ = {}, SH_ = {};
function sheet_(t) {
  if (SH_[t]) return SH_[t];
  const ss = SpreadsheetApp.getActive(), want = S[t].cols.map(c => c[1]), pr = PropertiesService.getScriptProperties(), pk = 'hdr_' + t, sig = want.join('|');
  let sh = ss.getSheetByName(S[t].title);
  if (sh && pr.getProperty(pk) === sig) return SH_[t] = sh;
  sh = sheet0_(t); pr.setProperty(pk, sig); return SH_[t] = sh;
}
function sheet0_(t) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(S[t].title);
  if (!sh) {
    sh = ss.insertSheet(S[t].title);
    sh.getRange(1, 1, sh.getMaxRows(), S[t].cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, S[t].cols.length).setValues([S[t].cols.map(c => c[1])]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    const head = sh.getRange(1, 1, 1, S[t].cols.length);
    const want = S[t].cols.map(c => c[1]);
    if (head.getDisplayValues()[0].join('|') !== want.join('|')) {
      sh.getRange(1, 1, sh.getMaxRows(), S[t].cols.length).setNumberFormat('@');
      head.setValues([want]).setFontWeight('bold');
    }
  }
  return sh;
}

function read_(t) {
  if (MEMO_[t]) return MEMO_[t].map(o => Object.assign({}, o));
  const sh = sheet_(t), n = sh.getLastRow(), cols = S[t].cols;
  if (n < 2) { MEMO_[t] = []; return []; }
  MEMO_[t] = sh.getRange(2, 1, n - 1, cols.length).getDisplayValues()
    .map(r => { const o = {}; cols.forEach((c, i) => o[c[0]] = r[i]); return o; })
    .filter(o => (t === 'prices' || t === 'specs') ? (o.customerId && o.productId) : o.id);
  return MEMO_[t].map(o => Object.assign({}, o));
}

function write_(t, rows) {
  delete MEMO_[t];
  const sh = sheet_(t), n = sh.getLastRow(), cols = S[t].cols;
  if (rows.length) { const rng = sh.getRange(2, 1, rows.length, cols.length); rng.setNumberFormat('@');
    rng.setValues(rows.map(o => cols.map(c => o[c[0]] == null ? '' : String(o[c[0]])))); }
  if (n - 1 > rows.length) sh.getRange(rows.length + 2, 1, n - 1 - rows.length, cols.length).clearContent();   /* лишние старые строки снизу */
}

function mergeSeen_(a, b) {
  const p = v => { try { const o = JSON.parse(v || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const A = p(a), B = p(b); Object.keys(B).forEach(k => { if (!A[k] || String(B[k]) < String(A[k])) A[k] = B[k]; });
  return Object.keys(A).length ? JSON.stringify(A) : '';
}

/* ---------- фото к задачам: сами снимки лежат в папке на Google Диске владельца таблицы, в таблице — только миниатюры ---------- */
function photoFolder_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('photoFolder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  const f = DriveApp.createFolder('Документы ФД — фото задач'); pr.setProperty('photoFolder', f.getId()); return f;
}
function addPhoto_(p, me) {
  const data = String(p.data || ''), thumb = String(p.thumb || '');
  if (!p.taskId || !data || data.length > 9000000 || thumb.length > 45000 || !/^data:image\//.test(thumb)) return { ok: false, error: 'неверное фото' };
  const id = 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const blob = Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', String(p.taskId) + '_' + id + '.jpg');
  const file = photoFolder_().createFile(blob);
  const rows = read_('taskphotos'); rows.push({ taskId: String(p.taskId), by: me.name, created: new Date().toISOString(), file: file.getId(), w: String(+p.w || 0), h: String(+p.h || 0), id: id, thumb: thumb });
  write_('taskphotos', rows);
  const t = read_('daytasks').find(x => x.id === String(p.taskId));
  log_(me, [{ action: 'Задача на день', text: 'Добавлено фото к задаче' + (t ? ': ' + String(t.text).slice(0, 120) : '') }]);
  return { ok: true, id: id };
}
/* фото, у которых задачу удалили (или не дописали) больше 3 дней назад, убираем в корзину Диска */
function photosClean_() {
  const rows = read_('taskphotos'); if (!rows.length) return rows;
  const pr = PropertiesService.getScriptProperties(), today = new Date().toISOString().slice(0, 10);
  if (pr.getProperty('photosCleaned') === today) return rows; pr.setProperty('photosCleaned', today);
  const tasks = {}; read_('daytasks').forEach(r => tasks[r.id] = 1);
  const old = Date.now() - 3 * 86400000, keep = [], gone = [];
  rows.forEach(r => (tasks[r.taskId] || !(new Date(r.created).getTime() < old) ? keep : gone).push(r));
  if (gone.length) { gone.forEach(r => { try { DriveApp.getFileById(r.file).setTrashed(true); } catch (x) {} }); write_('taskphotos', keep); }
  return keep;
}

/* «Мой прайс»: файл на Google Диске владельца (Excel или Google Таблица). Сайт берёт из него цены для выбранных заказчиков */
const PLIST_DEFAULT = '1u-vIEVcVgk69ttd48kn3yzI-cA5pJn4b';
function plist_(p, me) {
  const pr = PropertiesService.getScriptProperties();
  if (p.link) { const m = String(p.link).match(/[-\w]{25,}/); if (!m) return { ok: false, error: 'не похоже на ссылку на файл Google Диска' };
    pr.setProperty('plistFile', m[0]); log_(me, [{ action: 'Справочники', text: 'Изменена ссылка на мой прайс' }]); }
  const id = pr.getProperty('plistFile') || PLIST_DEFAULT;
  let f; try { f = DriveApp.getFileById(id); } catch (x) { return { ok: false, error: /permission|разрешени|authoriz/i.test(String(x)) ? 'нет доступа к Google Диску — в Apps Script выполните функцию authorize' : 'файл прайса не открывается — проверьте ссылку' }; }
  const r = { ok: true, id: id, name: f.getName(), modified: f.getLastUpdated().toISOString() };
  if (p.since && p.since === r.modified) return r;
  if (f.getMimeType() === 'application/vnd.google-apps.spreadsheet') r.rows = SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getValues().map(x => x.slice(0, 6));
  else r.data = Utilities.base64Encode(f.getBlob().getBytes());
  return r;
}

/* Внутренние артикулы товаров: у каждого товара свой постоянный номер (artOwn: 0001, 0002 … 9999, дальше 10000),
   номер не используется повторно даже после удаления товара (свойство ART_MAX). Артикул (art) — номер основного товара группы:
   связанные названия одного товара («Помидоры», «Томаты») имеют один артикул; отвязали — у товара снова свой номер. */
const artFmt_ = n => String(n).padStart(4, '0');
function artFix_() {
  const P = read_('products'); if (!P.length) return 0;
  const pr = PropertiesService.getScriptProperties(); let max = +(pr.getProperty('ART_MAX') || 0) || 0, ch = 0;
  P.forEach(p => { const n = /^\d+$/.test(String(p.artOwn || '')) ? +p.artOwn : 0; if (n > max) max = n; });
  const seen = {};
  P.forEach(p => { const v = String(p.artOwn || ''); if (!/^\d+$/.test(v) || seen[v]) { max++; p.artOwn = artFmt_(max); ch++; } seen[String(p.artOwn)] = 1; });
  const byId = {}; P.forEach(p => byId[p.id] = p);
  P.forEach(p => { const r = p.grp && p.grp !== p.id && byId[p.grp] ? byId[p.grp] : p; const a = String(r.artOwn); if (String(p.art || '') !== a) { p.art = a; ch++; } });
  if (ch) write_('products', P);
  if (String(max) !== String(pr.getProperty('ART_MAX') || '')) pr.setProperty('ART_MAX', String(max));
  return ch;
}

function nameMap_(t) { const m = {}; read_(t).forEach(o => m[o.id] = o.name); return m; }
/* категория товара: у подкатегории — «Категория / Подкатегория» (Code.gs ≥ 49) */
function catNames_() { const L = read_('cats'), n = {}, m = {}; L.forEach(o => n[o.id] = o.name); L.forEach(o => m[o.id] = o.parent && n[o.parent] ? n[o.parent] + ' / ' + o.name : o.name); return m; }

function upsertList_(t, ch) {
  const res = { added: [], changed: [], removed: [] };
  if (!ch) return res;
  if (t === 'mail') delete MEMO_[t];   /* почта: проверка ящиков и вложения долго ждут посредника — читаем лист заново под блокировкой, иначе старая копия затирала отметки, поставленные за это время (04.12.2026) */
  const rows = read_(t), idx = {}, cols = S[t].cols.map(c => c[0]);
  rows.forEach((r, i) => idx[r.id] = i);
  (ch.upsert || []).forEach(o => {
    if (idx[o.id] != null) {
      const old = rows[idx[o.id]], diff = cols.filter(k => k !== 'next' && o[k] != null && String(o[k]) !== String(old[k] == null ? '' : old[k]));
      if (diff.length) res.changed.push(o);
      rows[idx[o.id]] = Object.assign(old, o);
    } else { idx[o.id] = rows.length; rows.push(o); res.added.push(o); }
  });
  const del = {}; (ch.del || []).forEach(id => del[id] = 1);
  rows.forEach(r => { if (del[r.id]) res.removed.push(r); });
  write_(t, rows.filter(r => !del[r.id]));
  return res;
}

function applySync_(ch, me) {
  const ev = [], WHAT = { suppliers: ['поставщик', 'поставщиков'], customers: ['заказчик', 'заказчиков'], products: ['товар', 'товаров'], contracts: ['контракт', 'контрактов'] };
  const say = (t, r) => {
    const nm = o => o.name || o.basis || '(без названия)', w = WHAT[t];
    [['added', 'Добавлен', 'Добавлено'], ['changed', 'Изменён', 'Изменено'], ['removed', 'Удалён', 'Удалено']].forEach(([k, one, many]) => {
      const L = r[k]; if (!L.length) return;
      ev.push({ action: 'Справочники', text: L.length <= 3 ? L.map(o => one + ' ' + w[0] + ' «' + nm(o) + '»').join('; ') : many + ' ' + w[1] + ': ' + L.length });
    });
  };
  if (ch.cats) { const r = upsertList_('cats', ch.cats); r.added.concat(r.changed).forEach(o => ev.push({ action: 'Справочники', text: 'Категория товаров «' + (o.name || '') + '»' + (r.added.indexOf(o) >= 0 ? ' добавлена' : ' изменена') })); r.removed.forEach(o => ev.push({ action: 'Справочники', text: 'Категория товаров «' + (o.name || '') + '» удалена' })); }
  if (ch.products) { const cn = catNames_(); (ch.products.upsert || []).forEach(o => { o.catName = o.cat ? (cn[o.cat] || '') : ''; }); }
  if (ch.products) (ch.products.upsert || []).forEach(o => { delete o.art; delete o.artOwn; });   /* артикулы присваивает только таблица */
  ['suppliers', 'customers', 'products'].forEach(t => say(t, upsertList_(t, ch[t])));
  if (ch.products) artFix_();
  if (ch.invoices) {   /* счета на оплату за период: отдельный лист, на сумму контракта и журнал не влияют */
    const sn = nameMap_('suppliers'), cn = nameMap_('customers');
    (ch.invoices.upsert || []).forEach(o => { o.supplierName = sn[o.supplierId] || ''; o.customerName = cn[o.customerId] || ''; });
    const r = upsertList_('invoices', ch.invoices), lbl = o => 'Счёт № ' + (o.number || '') + ' от ' + (o.date || '') + ' — ' + (o.customerName || '') + (o.place ? ', ' + o.place : '') + (o.sum ? ', ' + o.sum + ' ₽' : '');
    r.added.forEach(o => ev.push({ action: 'Счета', text: 'Создан ' + lbl(o) }));
    r.changed.forEach(o => ev.push({ action: 'Счета', text: 'Изменён ' + lbl(o) }));
    r.removed.forEach(o => ev.push({ action: 'Счета', text: 'Удалён ' + lbl(o) }));
  }
  if (ch.cats) { const cn = catNames_(); const P = read_('products'); let n = 0; P.forEach(o => { const v = o.cat ? (cn[o.cat] || '') : ''; if (String(o.catName || '') !== v) { o.catName = v; n++; } }); if (n) write_('products', P); }
  if (ch.prices) {
    const cn0 = nameMap_('customers'), per = {};
    (ch.prices.upsert || []).concat(ch.prices.del || []).forEach(o => per[o.customerId] = (per[o.customerId] || 0) + 1);
    Object.keys(per).forEach(c => ev.push({ action: 'Справочники', text: 'Цены заказчика «' + (cn0[c] || c) + '»: изменено позиций — ' + per[c] }));
  }
  if (ch.prices) {
    const cn = nameMap_('customers'), pn = nameMap_('products'), map = {}, order = [];
    read_('prices').forEach(r => { const k = r.customerId + '|' + r.productId; map[k] = r; order.push(k); });
    (ch.prices.upsert || []).forEach(o => { const k = o.customerId + '|' + o.productId; if (!map[k]) order.push(k); map[k] = o; });
    (ch.prices.del || []).forEach(o => { delete map[o.customerId + '|' + o.productId]; });
    const ids = {}; read_('products').forEach(p => ids[p.id] = 1);
    const cids = {}; read_('customers').forEach(c => cids[c.id] = 1);
    write_('prices', order.filter((k, i) => map[k] && order.indexOf(k) === i && ids[map[k].productId] && cids[map[k].customerId])
      .map(k => Object.assign(map[k], { customerName: cn[map[k].customerId] || '', productName: pn[map[k].productId] || '' })));
  }
  if (ch.specs) {
    const cn = nameMap_('customers'), pn = nameMap_('products'), map = {}, order = [];
    read_('specs').forEach(r => { const k = r.customerId + '|' + r.productId; if (!map[k]) order.push(k); map[k] = r; });
    (ch.specs.upsert || []).forEach(o => { const k = o.customerId + '|' + o.productId; if (!map[k]) order.push(k); map[k] = o; });
    (ch.specs.del || []).forEach(o => { delete map[o.customerId + '|' + o.productId]; });
    write_('specs', order.filter(k => map[k] && pn[map[k].productId] != null && cn[map[k].customerId] != null)
      .map(k => Object.assign(map[k], { customerName: cn[map[k].customerId] || '', productName: pn[map[k].productId] || '' })));
  }
  if (ch.contracts) {
    const sn = nameMap_('suppliers'), cn = nameMap_('customers');
    (ch.contracts.upsert || []).forEach(o => { o.supplierName = sn[o.supplierId] || 'любой'; o.customerName = cn[o.customerId] || ''; });
    say('contracts', upsertList_('contracts', ch.contracts));
  }
  if (ch.journal) {
    const sn = nameMap_('suppliers'), cn = nameMap_('customers');
    (ch.journal.upsert || []).forEach(o => { o.supplierName = sn[o.supplierId] || ''; o.customerName = cn[o.customerId] || ''; });
    upsertList_('journal', ch.journal);
    stAfterDocs_((ch.journal.upsert || []).map(o => o.id).concat(ch.journal.del || []), me);   /* резерв склада по сохранённым накладным */
  }
  if (ch.daytasks) {
    const cn = nameMap_('customers'), was = {}; read_('daytasks').forEach(r => was[r.id] = r);
    (ch.daytasks.upsert || []).forEach(o => { o.customerName = o.customerId ? (cn[o.customerId] || '') : '';
      /* «кто видел» складываем с тем, что уже в таблице (двое могли открыть задачу одновременно); если текст поменяли — отметки начинаются заново */
      const r = was[o.id]; if (r && String(r.text) === String(o.text == null ? r.text : o.text)) o.seen = mergeSeen_(r.seen, o.seen); });
    upsertList_('daytasks', ch.daytasks);
  }
  /* данные о прибыли меняет только администратор */
  if (me && me.admin) {
    if (ch.costs) {
      const pn = nameMap_('products'), cn = nameMap_('customers');
      (ch.costs.upsert || []).forEach(o => { o.productName = pn[o.productId] || o.productName || ''; o.customerName = o.customerId ? (cn[o.customerId] || '') : ''; });
      const r = upsertList_('costs', ch.costs);
      if (r.added.length) ev.push({ action: 'Прибыль', text: 'Добавлены закупочные цены: ' + r.added.length + ' поз.' + (r.added[0].from ? ' (действуют с ' + String(r.added[0].from).split('-').reverse().join('.') + ')' : '') });
      if (r.removed.length) ev.push({ action: 'Прибыль', text: 'Удалены закупочные цены: ' + r.removed.length + ' поз.' });
    }
    if (ch.doccosts) upsertList_('doccosts', ch.doccosts);
    if (ch.purchases) upsertList_('purchases', ch.purchases);
    if (ch.pother) { const sn = nameMap_('suppliers'); (ch.pother.upsert || []).forEach(o => o.supplierName = o.supplierId ? (sn[o.supplierId] || '') : 'Общие'); upsertList_('pother', ch.pother); }
    if (ch.debts) upsertList_('debts', ch.debts);
    if (ch.mboard) upsertList_('mboard', ch.mboard);
    if (ch.credits) upsertList_('credits', ch.credits);
    if (ch.money) upsertList_('money', ch.money);
    if (ch.psettings) { const sn = nameMap_('suppliers'); (ch.psettings.upsert || []).forEach(o => o.name = sn[o.id] || ''); upsertList_('psettings', ch.psettings); }
  }
  if (me && ev.length) log_(me, ev);
}


/* ======================= СКЛАД =======================
 * Один общий склад на всю команду. Все складские записи меняются ТОЛЬКО через действие «stock» (под блокировкой),
 * универсальная синхронизация сайта их не трогает. Каждая операция — один запрос с постоянным номером (rid):
 * повтор того же rid ничего не меняет второй раз.
 * Надёжность: перед записью на несколько листов операция целиком (подготовленные строки) пишется в «Склад: операции»
 * со статусом prep, потом строки ложатся на листы по постоянным ключам, потом статус done. Остатки и резервы считаются
 * только по операциям done. Если скрипт оборвался посередине — следующий запрос допишет недостающее (stRepair_). */
const ST_UNITS0 = ['кг', 'г', 'шт', 'л', 'упак', 'короб'];
const ST_TYPES = { in: 'Приход', init: 'Начальный остаток', ship: 'Отгрузка', ret: 'Возврат', wo: 'Списание', inv: 'Инвентаризация', rwout: 'Перевзвешивание (из упаковок)', rwin: 'Перевзвешивание (в кг)', rwund: 'Отмена перевзвешивания', fix: 'Исправление прихода', close: 'Остаток закрыт', direct: 'Отгружено от Саида' };
const ST_NOSTOCK = { close: 1, direct: 1 };   /* записи, которые не меняют остаток */
const stN_ = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
const stK_ = v => stN_(v).toLowerCase().replace(/ё/g, 'е');
const stR3_ = x => Math.round((+x || 0) * 1000) / 1000;
const stR2_ = x => Math.round((+x || 0) * 100) / 100;
const stD_ = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1].slice(2) : String(iso || ''); };
const stQ_ = (q, u) => String(stR3_(q)).replace('.', ',') + ' ' + (u || '');
function stParse_(s, d) { try { const v = JSON.parse(s || ''); return v == null ? d : v; } catch (e) { return d; } }

function stDone_() { const d = {}; read_('sops').forEach(o => { if (o.status === 'done' && String(o.id).indexOf('#') < 0) d[o.id] = 1; }); return d; }
function stRows_(t, done) { return read_(t).filter(r => !r.op || done[r.op]); }

/* дописать операции, которые оборвались между записями на листы */
function stRepair_() {
  const ops = read_('sops'), prep = ops.filter(o => o.status === 'prep' && String(o.id).indexOf('#') < 0);
  if (!prep.length) return 0;
  prep.forEach(o => {
    const parts = ops.filter(x => x.id === o.id || String(x.id).indexOf(o.id + '#') === 0).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const W = stParse_(parts.map(x => x.data || '').join(''), null);
    if (W) stApply_(W);
    stMark_(o.id);
  });
  return prep.length;
}
function stMark_(rid) {
  const rows = read_('sops'); let ch = false;
  rows.forEach(r => { if (r.id === rid) { r.status = 'done'; r.data = ''; ch = true; } else if (String(r.id).indexOf(rid + '#') === 0) { r.status = 'done'; r.data = ''; ch = true; } });
  const old = new Date(Date.now() - 45 * 86400000).toISOString();   /* номера старых операций держим 45 дней — этого хватает для безопасного повтора */
  if (ch) write_('sops', rows.filter(r => !(String(r.id).indexOf(rid + '#') === 0) && !(r.status === 'done' && String(r.at) < old)));
}
/* запись подготовленных строк: новые — дописываются в конец листа, существующие — заменяются по ключу */
function stApply_(W) {
  Object.keys(W).forEach(t => {
    const part = W[t] || {}, up = part.upsert || [], del = part.del || [];
    if (!up.length && !del.length) return;
    const have = {}; read_(t).forEach(r => have[r.id] = 1);
    if (!del.length && up.every(o => !have[o.id])) {
      const sh = sheet_(t), n = sh.getLastRow(), cols = S[t].cols;
      const rng = sh.getRange(n + 1, 1, up.length, cols.length); rng.setNumberFormat('@');
      rng.setValues(up.map(o => cols.map(c => o[c[0]] == null ? '' : String(o[c[0]]))));
      delete MEMO_[t];
    } else upsertList_(t, { upsert: up, del: del });
  });
}
function stCommit_(rid, me, kind, W) {
  Object.keys(W).forEach(t => (W[t].upsert || []).forEach(o => { o.op = rid; }));
  const json = JSON.stringify(W), parts = [], N = 45000;
  for (let i = 0; i < json.length; i += N) parts.push(json.slice(i, i + N));
  const at = new Date().toISOString();
  const rows = parts.map((d, i) => ({ id: i ? rid + '#' + ('00' + i).slice(-3) : rid, at: at, by: me.name, kind: kind, status: 'prep', data: d }));
  const sh = sheet_('sops'), n = sh.getLastRow(), cols = S.sops.cols;
  const rng = sh.getRange(n + 1, 1, rows.length, cols.length); rng.setNumberFormat('@');
  rng.setValues(rows.map(o => cols.map(c => o[c[0]] == null ? '' : String(o[c[0]])))); delete MEMO_.sops;
  stApply_(W);
  stMark_(rid);
  PropertiesService.getScriptProperties().setProperty('stockOn', '1');
}

/* название связи для листа: «Позиция» или «Позиция — только для Заказчик» */
let ST_LN_ = null;
function stLinkName_(x) { if (!ST_LN_) ST_LN_ = { p: nameMap_('products'), c: nameMap_('customers') }; const pn = ST_LN_.p, cn = ST_LN_.c, p = String(x).split('@'); return (pn[p[0]] || p[0]) + (p[1] ? ' — только для ' + (cn[p[1]] || p[1]) : ''); }
/* текущее состояние склада (только завершённые операции) */
function stCtx_() {
  ST_LN_ = null;
  const done = stDone_(), c = { done: done };
  ['sunits', 'sitems', 'sbatches', 'smoves', 'sres', 'sfiles', 'sacts'].forEach(t => c[t] = stRows_(t, done));
  c.item = {}; c.sitems.forEach(i => c.item[i.id] = i);
  c.batch = {}; c.sbatches.forEach(b => c.batch[b.id] = b);
  /* связи: "ID позиции" — для всех заказчиков, "ID позиции@ID заказчика" — только для этого заказчика (важнее общей) */
  c.link = {}; c.sitems.forEach(i => stParse_(i.links, []).forEach(pid => c.link[String(pid)] = i.id));
  c.fact = {}; c.smoves.forEach(m => { if (!ST_NOSTOCK[m.type]) c.fact[m.batchId] = stR3_((c.fact[m.batchId] || 0) + (+m.qty || 0)); });
  c.resB = {}; c.sres.forEach(r => c.resB[r.batchId] = stR3_((c.resB[r.batchId] || 0) + (+r.qty || 0)));
  return c;
}
/* старые движения (старше 180 дней) сайту отдаём итогами: остаток по партии и итоги по строкам накладных — так склад открывается быстро и через год */
const ST_KEEP_DAYS = 180;
function stState_(limitLog) {
  const done = stDone_(), log = stRows_('slog', done), cut = new Date(Date.now() - ST_KEEP_DAYS * 86400000).toISOString(), all = stRows_('smoves', done), recent = [], agg = { fact: {}, done: {}, n: 0 };
  all.forEach(m => { if (String(m.at) >= cut) { recent.push(m); return; } agg.n++;
    if (!ST_NOSTOCK[m.type]) agg.fact[m.batchId] = stR3_((agg.fact[m.batchId] || 0) + (+m.qty || 0));
    if (m.docId) { const k = m.docId + '|' + m.lineId, o = agg.done[k] = agg.done[k] || { shipped: 0, closed: 0, ret: 0, direct: 0, cost: 0, retCost: 0 };
      if (m.type === 'ship') { o.shipped = stR3_(o.shipped - (+m.qty || 0)); o.cost += (-(+m.qty || 0)) * (+m.cost || 0); if (m.cost === '' || m.cost == null) o.noCost = 1; }
      else if (m.type === 'close') o.closed = stR3_(o.closed + (+m.qty || 0)); else if (m.type === 'ret') { o.ret = stR3_(o.ret + (+m.qty || 0)); o.retCost += (+m.qty || 0) * (+m.cost || 0); } else if (m.type === 'direct') o.direct = stR3_(o.direct + (+m.qty || 0)); } });
  return { units: stRows_('sunits', done), items: stRows_('sitems', done), batches: stRows_('sbatches', done), moves: recent, agg: agg, keepDays: ST_KEEP_DAYS,
    res: stRows_('sres', done), files: stRows_('sfiles', done).map(f => { const x = Object.assign({}, f); delete x.file; return x; }), acts: stRows_('sacts', done), decl: 2,
    log: log.slice(-(limitLog || 1500)), at: new Date().toISOString() };
}
const stUnitOk_ = u => !!stN_(u) && stN_(u).length <= 20;
function stBatchSort_(a, b) { return String(a.date).localeCompare(String(b.date)) || String(a.at).localeCompare(String(b.at)) || String(a.id).localeCompare(String(b.id)); }
function stBatchName_(c, itemId, date, skip) {
  const same = c.sbatches.filter(b => b.itemId === itemId && b.date === date && b.id !== skip).length;
  return 'Партия от ' + stD_(date) + (same ? ' №' + (same + 1) : '');
}
function stFree_(c, bid, exceptDoc) {
  let r = 0; c.sres.forEach(x => { if (x.batchId === bid && x.docId !== exceptDoc) r += +x.qty || 0; });
  return stR3_((c.fact[bid] || 0) - r);
}
/* корень цепочки перевзвешиваний: срок годности и декларации берутся у исходного прихода */
function stRoot_(c, b) { let x = b, n = 0; while (x && x.parent && c.batch[x.parent] && n++ < 20) x = c.batch[x.parent]; return x || b; }

/* ---------- строки накладной, которые берутся со склада ---------- */
function stDocLines_(c, row) {
  const sn = stParse_(row && row.snap, null); if (!sn || !sn.dr) return { sn: null, lines: [], arch: true };
  const arch = !!(sn.meta && sn.meta.arch), out = [];
  (sn.dr.lines || []).forEach((l, i) => {
    if (!l.productId || !(+l.qty > 0)) return;
    const lid = String(l.lid || ('i' + i + ':' + l.productId)), src = l.stk || {}, qty = stR3_(+l.qty), unit = stN_(((sn.prods || {})[l.productId] || {}).unit);
    const fq = stR3_(+String(src.f || '').replace(',', '.') || 0);   /* f — сколько по факту взяли со склада (Code.gs ≥ 60), может отличаться от количества в накладной */
    const req = !src.m ? 0 : fq > 0 ? fq : src.m === 's' ? qty : Math.min(qty, Math.max(0, stR3_(+src.q || 0)));
    out.push({ lid: lid, pid: l.productId, itemId: c.link[l.productId + '@' + (sn.dr.customerId || '')] || c.link[l.productId] || '', qty: qty, req: stR3_(req), unit: unit, price: +l.price || 0, name: String(l.name || ((sn.prods || {})[l.productId] || {}).name || ''), m: src.m || '' });
  });
  return { sn: sn, lines: out, arch: arch };
}
function stLineDone_(c, docId, lid) {
  let shipped = 0, closed = 0, ret = 0;
  c.smoves.forEach(m => { if (m.docId !== docId || m.lineId !== lid) return;
    if (m.type === 'ship') shipped -= +m.qty || 0; else if (m.type === 'close') closed += +m.qty || 0; else if (m.type === 'ret') ret += +m.qty || 0; });
  return { shipped: stR3_(shipped), closed: stR3_(closed), ret: stR3_(ret) };
}
/* пересчёт резерва одной накладной: старый резерв этой же накладной не считается занятым; партии — с самой ранней даты прихода */
function stPlanDoc_(c, row, docId) {
  const D = stDocLines_(c, row), rows = [], plan = [], at = new Date().toISOString();
  const docLbl = row ? '№ ' + row.number + ' от ' + stD_(row.date) : '';
  if (row && !D.arch) D.lines.forEach(L => {
    if (!L.req || !L.itemId) return;
    const dn = stLineDone_(c, docId, L.lid), need = stR3_(Math.max(0, L.req - dn.shipped - dn.closed));
    let left = need; const uk = stK_(L.unit);
    c.sbatches.filter(b => b.itemId === L.itemId && stK_(b.unit) === uk).sort(stBatchSort_).forEach(b => {
      if (left <= 0) return; const free = stFree_(c, b.id, docId) - rows.filter(r => r.batchId === b.id).reduce((a, r) => a + r.qty, 0);
      const q = stR3_(Math.min(left, Math.max(0, free))); if (q <= 0) return; left = stR3_(left - q);
      rows.push({ id: docId + '|' + L.lid + '|' + b.id, docId: docId, lineId: L.lid, itemId: L.itemId, batchId: b.id, qty: q, unit: b.unit, doc: docLbl, itemName: (c.item[L.itemId] || {}).name || '', at: at });
    });
    const sameUnit = c.sbatches.some(b => b.itemId === L.itemId && stK_(b.unit) === uk);
    plan.push({ lid: L.lid, itemId: L.itemId, name: L.name, need: need, got: stR3_(need - left), short: stR3_(left), unit: L.unit, unitMiss: !sameUnit });
  });
  return { rows: rows, plan: plan, docLbl: docLbl };
}
function stResSum_(list) { const m = {}; list.forEach(r => { const k = r.lineId; m[k] = stR3_((m[k] || 0) + (+r.qty || 0)); }); return m; }
/* резерв по списку накладных: возвращает подготовленные изменения листов */
function stReserveW_(c, me, ids, rid, reason) {
  const W = { sres: { upsert: [], del: [] }, slog: { upsert: [] } }, journal = {}, at = new Date().toISOString();
  read_('journal').forEach(r => { if (ids.indexOf(r.id) >= 0) journal[r.id] = r; });
  let n = 0;
  ids.forEach(docId => {
    const old = c.sres.filter(r => r.docId === docId);
    const P = stPlanDoc_(c, journal[docId], docId), keep = {};
    P.rows.forEach(r => { keep[r.id] = 1; const o = old.find(x => x.id === r.id); if (!o || +o.qty !== +r.qty) W.sres.upsert.push(r); });
    old.forEach(o => { if (!keep[o.id]) W.sres.del.push(o.id); });
    /* применяем к контексту — следующая накладная в этом же запросе видит занятое */
    c.sres = c.sres.filter(r => r.docId !== docId).concat(P.rows);
    const a = stResSum_(old), b = stResSum_(P.rows);
    P.plan.forEach(L => {
      const was = a[L.lid] || 0, now = b[L.lid] || 0; if (was === now && !L.short) return; if (was === now && reason !== 'manual') return;
      W.slog.upsert.push({ id: rid + ':L' + (n++), at: at, by: me.name, action: L.short ? 'Резерв с нехваткой' : 'Резерв', object: P.docLbl + ' — ' + ((c.item[L.itemId] || {}).name || L.name),
        before: was ? stQ_(was, L.unit) : '—', after: stQ_(now, L.unit) + (L.short ? ' (нехватка ' + stQ_(L.short, L.unit) + ')' : ''), reason: reason === 'manual' ? 'обновлён вручную' : '', docId: docId, itemId: L.itemId });
    });
    const gone = Object.keys(a).filter(k => !P.plan.some(L => L.lid === k));
    if (gone.length) W.slog.upsert.push({ id: rid + ':L' + (n++), at: at, by: me.name, action: 'Резерв снят', object: P.docLbl || 'накладная', before: gone.length + ' поз.', after: '—', reason: journal[docId] ? (stDocLines_(c, journal[docId]).arch ? 'документ в архиве' : 'источник «От Саида» или строка убрана') : 'документ удалён', docId: docId });
  });
  return W;
}
/* после сохранения накладных (любой путь: документ, заявка, комплект, импорт, синхронизация без связи) — обновить их резерв */
function stAfterDocs_(ids, me) {
  if (!ids || !ids.length) return;
  if (PropertiesService.getScriptProperties().getProperty('stockOn') !== '1') return;
  try {
    /* быстро: склад трогаем, только если у накладной есть складские строки или уже был резерв */
    const has = {}; read_('sres').forEach(r => has[r.docId] = 1); const jr = {}; read_('journal').forEach(r => jr[r.id] = r);
    const want = ids.filter(id => has[id] || (jr[id] && /"m":"[sx]"/.test(String(jr[id].snap || ''))));
    if (!want.length) return;
    stRepair_(); const c = stCtx_();
    const rid = 'auto' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), W = stReserveW_(c, me || { name: 'система' }, want, rid, 'doc');
    if (W.sres.upsert.length || W.sres.del.length || W.slog.upsert.length) stCommit_(rid, me || { name: 'система' }, 'reserve', W);
  } catch (e) { /* склад не должен ломать сохранение документов */ }
}

/* ---------- акты заказчиков: файлы в закрытой папке Диска, в таблице — ссылка на заказчика ---------- */
function caktFolder_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('caktFolder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  const f = DriveApp.createFolder('Документы ФД — акты заказчиков'); pr.setProperty('caktFolder', f.getId()); return f;
}
function cakt_(p, me) {
  if (lim_(me)) return { ok: false, error: 'forbidden' };
  const clean = r => { const x = Object.assign({}, r); delete x.file; return x; };
  if (p.action === 'aktList') return { ok: true, list: read_('cakts').filter(r => r.customerId === String(p.customerId || '')).map(clean) };
  if (p.action === 'aktGet') { const r = read_('cakts').find(x => x.id === String(p.id || '')); if (!r) return { ok: false, error: 'файл не найден' };
    const b = DriveApp.getFileById(r.file).getBlob(); return { ok: true, name: r.name, mime: r.mime || b.getContentType(), data: Utilities.base64Encode(b.getBytes()) }; }
  if (p.action === 'aktDel') { const rows = read_('cakts'), r = rows.find(x => x.id === String(p.id || '')); if (!r) return { ok: true };
    try { DriveApp.getFileById(r.file).setTrashed(true); } catch (x) {}
    write_('cakts', rows.filter(x => x.id !== r.id)); log_(me, [{ action: 'Справочники', text: 'Удалён акт «' + r.name + '» — ' + r.customerName }]); return { ok: true }; }
  /* aktAdd: повтор того же запроса (rid) не создаёт второй файл и вторую строку */
  const rid = String(p.rid || ''); if (!/^[\w\-]{6,80}$/.test(rid)) return { ok: false, error: 'нет номера операции — обновите страницу' };
  const cid = String(p.customerId || ''), cn = nameMap_('customers'); if (!cn[cid]) return { ok: false, error: 'заказчик не найден' };
  const was = read_('cakts').find(x => x.id === rid); if (was) return { ok: true, item: clean(was) };
  const mime = String(p.mime || ''), name = stN_(p.name).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150) || 'акт', data = String(p.data || '');
  if (!ST_MIME[mime]) return { ok: false, error: 'Такой тип файла не подходит. Можно Word, PDF, Excel или фото' };
  if (!data) return { ok: false, error: 'Пустой файл' }; if (data.length * 0.75 > ST_FILE_MAX) return { ok: false, error: 'Файл больше 20 МБ' };
  const folder = caktFolder_(), fname = rid + '__' + name; let file = null; const it = folder.getFilesByName(fname); if (it.hasNext()) file = it.next();
  if (!file) file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(data), mime, fname));
  const row = { id: rid, customerId: cid, customerName: cn[cid], name: name, month: /^\d{4}-\d{2}$/.test(String(p.month || '')) ? String(p.month) : '', by: me.name, at: new Date().toISOString(), mime: mime, size: String(Math.round(data.length * 0.75)), file: file.getId() };
  const sh = sheet_('cakts'), n = sh.getLastRow(), cols = S.cakts.cols, rng = sh.getRange(n + 1, 1, 1, cols.length); rng.setNumberFormat('@'); rng.setValues([cols.map(c => row[c[0]] == null ? '' : String(row[c[0]]))]); delete MEMO_.cakts;
  log_(me, [{ action: 'Справочники', text: 'Загружен акт «' + name + '»' + (row.month ? ' за ' + row.month.split('-').reverse().join('.') : '') + ' — ' + cn[cid] }]);
  return { ok: true, item: clean(row) };
}

/* ---------- папка заказчика на Google Диске с актами и письмами (Даниил сам кладёт туда файлы каждый месяц) ----------
   Свойство скрипта AKT_DIRS = {ID заказчика: ID папки}. op: list (по умолчанию) / set {url} / del / pdf {id} — файл в PDF / get {id} — файл как есть.
   Отдаём только файлы, которые лежат прямо в этой папке. */
function aktDirs_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('AKT_DIRS') || '{}') || {}; } catch (e) { return {}; } }
function aktDirId_(s) { s = String(s || '').trim(); const m = s.match(/folders\/([\w-]{10,})/) || s.match(/[?&]id=([\w-]{10,})/) || s.match(/^([\w-]{20,})$/); return m ? m[1] : ''; }
function aktDir_(p, me) {
  if (lim_(me) || me.role === 'staff') return { ok: false, error: 'forbidden' };
  const cid = String(p.customerId || ''), cn = nameMap_('customers'); if (!cn[cid]) return { ok: false, error: 'заказчик не найден' };
  const op = String(p.op || 'list'), pr = PropertiesService.getScriptProperties(), all = aktDirs_();
  if (op === 'set') {
    const id = aktDirId_(p.url); if (!id) return { ok: false, error: 'Это не похоже на ссылку на папку Google Диска' };
    try { DriveApp.getFolderById(id).getName(); } catch (e) { return { ok: false, error: 'Папка не открывается — проверьте ссылку и что папка на вашем Диске' }; }
    all[cid] = id; pr.setProperty('AKT_DIRS', JSON.stringify(all)); log_(me, [{ action: 'Справочники', text: 'Подключена папка актов — ' + cn[cid] }]);
  }
  if (op === 'del') { delete all[cid]; pr.setProperty('AKT_DIRS', JSON.stringify(all)); log_(me, [{ action: 'Справочники', text: 'Отключена папка актов — ' + cn[cid] }]); return { ok: true, folder: null, files: [] }; }
  const id = all[cid]; if (!id) return { ok: true, folder: null, files: [] };
  let f = null; try { f = DriveApp.getFolderById(id); if (f.isTrashed && f.isTrashed()) f = null; } catch (e) { f = null; }
  if (!f) return { ok: true, folder: { id: id, err: 'Папка не открывается — возможно, её удалили или переместили. Подключите заново.' }, files: [] };
  if (op === 'pdf' || op === 'get') {
    const fid = String(p.id || ''); let file = null; try { file = DriveApp.getFileById(fid); } catch (e) {}
    if (!file) return { ok: false, error: 'файл не найден' };
    let inside = false; const ps = file.getParents(); while (ps.hasNext()) { if (ps.next().getId() === id) { inside = true; break; } }
    if (!inside) return { ok: false, error: 'этого файла нет в папке заказчика' };
    const mime = file.getMimeType(), name = file.getName();
    if (op === 'get') return { ok: true, name: name, mime: mime, data: Utilities.base64Encode(file.getBlob().getBytes()) };
    let b = null;
    try { b = mime === 'application/pdf' ? file.getBlob() : stToPdf_(fid, name, mime); } catch (e) { return { ok: false, error: e.message || String(e) }; }
    return { ok: true, name: name.replace(/\.[^.]+$/, '') + '.pdf', mime: 'application/pdf', data: Utilities.base64Encode(b.getBytes()) };
  }
  const files = [], it = f.getFiles();
  while (it.hasNext() && files.length < 200) { const x = it.next(); if (x.isTrashed && x.isTrashed()) continue;
    files.push({ id: x.getId(), name: x.getName(), mime: x.getMimeType(), at: x.getLastUpdated().toISOString(), size: x.getSize ? x.getSize() : 0 }); }
  return { ok: true, folder: { id: id, name: f.getName(), url: f.getUrl() }, files: files };
}

/* ---------- папка деклараций (закрытая, как фото задач) ---------- */
function stFolder_() {
  const pr = PropertiesService.getScriptProperties(), id = pr.getProperty('stockFolder');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  const f = DriveApp.createFolder('Документы ФД — склад, декларации'); pr.setProperty('stockFolder', f.getId()); return f;
}
const ST_MIME = { 'application/pdf': 1, 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'image/heic': 1, 'image/heif': 1, 'image/gif': 1,
  'application/msword': 1, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 1, 'application/vnd.ms-excel': 1, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 1, 'text/plain': 1,
  'application/rtf': 1, 'text/rtf': 1, 'application/vnd.oasis.opendocument.text': 1, 'application/vnd.oasis.opendocument.spreadsheet': 1, 'application/vnd.oasis.opendocument.presentation': 1,
  'application/vnd.ms-powerpoint': 1, 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 1, 'text/csv': 1, 'application/vnd.ms-excel.sheet.macroenabled.12': 1, 'application/vnd.ms-word.document.macroenabled.12': 1 };
const ST_FILE_MAX = 20 * 1024 * 1024;

/* Файл с Диска → PDF: копия в формат Google (Документ / Таблица / Презентация), выгрузка в PDF, копия — в корзину */
const ST_GMIME = { doc: 'application/vnd.google-apps.document', sheet: 'application/vnd.google-apps.spreadsheet', slide: 'application/vnd.google-apps.presentation' };
function stGKind_(name, mime) {
  const m = String(mime || '').toLowerCase(), n = String(name || '').toLowerCase();
  if (/^application\/vnd\.google-apps\.(document|spreadsheet|presentation)$/.test(m)) return m.indexOf('document') > 0 ? 'doc' : m.indexOf('spreadsheet') > 0 ? 'sheet' : 'slide';
  if (/spreadsheet|excel|csv|opendocument\.spreadsheet/.test(m) || /\.(xlsx?|xlsm|ods|csv|tsv)$/.test(n)) return 'sheet';
  if (/presentation|powerpoint|opendocument\.presentation/.test(m) || /\.(pptx?|odp)$/.test(n)) return 'slide';
  if (/word|msword|rtf|opendocument\.text|^text\/|html/.test(m) || /\.(docx?|docm|dotx?|odt|rtf|txt|html?)$/.test(n)) return 'doc';
  return '';
}
function stToPdf_(fileId, name, mime) {
  const src = DriveApp.getFileById(fileId), m0 = mime || (src.getMimeType ? src.getMimeType() : ''), k = stGKind_(name, m0);
  if (!k) throw new Error('этот формат Google не умеет превращать в PDF');
  const H = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, API = 'https://www.googleapis.com/drive/v3/files/';
  const native = /^application\/vnd\.google-apps\./.test(String(m0));
  let id = fileId;
  if (!native) {
    const r = UrlFetchApp.fetch(API + fileId + '/copy?fields=id&supportsAllDrives=true', { method: 'post', contentType: 'application/json', headers: H, payload: JSON.stringify({ name: 'pdf-tmp ' + (name || ''), mimeType: ST_GMIME[k] }), muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Google Диск не смог открыть файл (' + r.getResponseCode() + ')' + (r.getResponseCode() === 403 ? ' — в Apps Script выполните функцию authorize' : ''));
    id = JSON.parse(r.getContentText()).id;
  }
  try {
    const e = UrlFetchApp.fetch(API + id + '/export?mimeType=application%2Fpdf', { headers: H, muteHttpExceptions: true });
    if (e.getResponseCode() !== 200) throw new Error('Google Диск не смог сделать PDF (' + e.getResponseCode() + ')');
    return e.getBlob();
  } finally { if (!native) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) {} } }
}

/* ---------- операции ---------- */
function stock_(p, me) {
  stRepair_();
  const op = String(p.op || 'load'), d = p.d || {};
  if (op === 'load') return { ok: true, stock: stState_() };
  if (op === 'fileGet') {
    const f = read_('sfiles').find(x => x.id === String(d.id || '')); if (!f) return { ok: false, error: 'файл не найден' };
    const b = DriveApp.getFileById(f.file).getBlob();
    return { ok: true, name: f.name, mime: f.mime || b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
  }
  if (op === 'toPdf') {     // файл с устройства (Word, Excel…) → PDF, чтобы собрать несколько файлов декларации в один PDF; на Диске ничего не остаётся
    const mime = String(d.mime || ''), name = stN_(d.name).slice(0, 150) || 'файл', data = String(d.data || '');
    if (!data) return { ok: false, error: 'Пустой файл' }; if (data.length * 0.75 > ST_FILE_MAX) return { ok: false, error: 'Файл больше 20 МБ' };
    if (!stGKind_(name, mime)) return { ok: false, error: 'этот формат Google не умеет превращать в PDF' };
    let tmp = null;
    try { tmp = stFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(data), mime || 'application/octet-stream', 'pdf-src ' + name));
      const b = stToPdf_(tmp.getId(), name, mime); return { ok: true, name: name.replace(/\.[^.]+$/, '') + '.pdf', mime: 'application/pdf', data: Utilities.base64Encode(b.getBytes()) }; }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
    finally { if (tmp) { try { tmp.setTrashed(true); } catch (x) {} } }
  }
  if (op === 'filePdf') {   // декларация Word / Excel / текст → PDF (через Google Диск), для «Скачать одним PDF»
    const f = read_('sfiles').find(x => x.id === String(d.id || '')); if (!f) return { ok: false, error: 'файл не найден' };
    try { const b = stToPdf_(f.file, f.name, f.mime); return { ok: true, name: String(f.name || 'файл').replace(/\.[^.]+$/, '') + '.pdf', mime: 'application/pdf', data: Utilities.base64Encode(b.getBytes()) }; }
    catch (e) { return { ok: false, error: e.message || String(e) }; }
  }
  const rid = String(p.rid || '');
  if (!/^[\w\-]{6,80}$/.test(rid)) return { ok: false, error: 'нет номера операции — обновите страницу' };
  const was = read_('sops').find(o => o.id === rid);
  if (was && was.status === 'done') return { ok: true, dup: true, stock: stState_() };
  const fn = ST_OPS[op]; if (!fn) return { ok: false, error: 'unknown action' };
  const c = stCtx_(); let r;
  try { r = fn(d, me, c, rid); } catch (e) { return { ok: false, error: e.message || String(e) }; }
  if (r && r.code) return { ok: false, error: r.error, code: r.code, info: r.info || null };
  stCommit_(rid, me, op, r.W);
  return { ok: true, stock: stState_(), out: r.out || null };
}
function stErr_(t) { throw new Error(t); }
function stLog_(W, rid, me, n, o) { (W.slog = W.slog || { upsert: [] }).upsert.push(Object.assign({ id: rid + ':L' + n, at: new Date().toISOString(), by: me.name }, o)); }
function stQty_(q, unit) {
  q = +String(q).replace(',', '.'); if (!(q > 0) || !isFinite(q)) stErr_('Количество должно быть больше нуля');
  if (stK_(unit) === 'шт' && Math.round(q) !== q) stErr_('Штуки — только целым числом');
  return stR3_(q);
}
function stPrice_(v) { if (v === '' || v == null) return ''; const x = +String(v).replace(',', '.'); if (!(x >= 0) || !isFinite(x)) stErr_('Неверная цена'); return String(Math.round(x * 1e4) / 1e4); }   /* 4 знака: 2 500 ₽ за 18 кг = 138,8889 — сумма партии сходится до копейки */
/* фасовка: вес (объём) одной штуки в единице партии — только для показа штук рядом с кг */
function stBox_(v) { if (v === '' || v == null) return ''; const x = +String(v).replace(',', '.'); if (!(x > 0) || !isFinite(x)) stErr_('Штук в коробке — число больше нуля'); return String(Math.round(x * 1000) / 1000); }
function stPack_(v, unit) { if (v === '' || v == null || stK_(unit) === 'шт') return ''; const x = +String(v).replace(',', '.'); if (!(x > 0) || !isFinite(x)) stErr_('Вес 1 шт — число больше нуля'); return String(Math.round(x * 1e6) / 1e6); }
function stDate_(v, what) { const s = String(v || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) stErr_('Укажите ' + what); return s; }
function stUnit_(c, W, rid, me, u, n) {
  const k = stK_(u); if (!stUnitOk_(u)) stErr_('Укажите единицу измерения');
  const known = ST_UNITS0.concat(c.sunits.map(x => x.name)).find(x => stK_(x) === k);
  if (known) return known;
  const name = stN_(u); (W.sunits = W.sunits || { upsert: [] }).upsert.push({ id: rid + ':u' + (n || ''), name: name, by: me.name, at: new Date().toISOString() });
  c.sunits.push({ name: name }); stLog_(W, rid, me, 'u' + (n || ''), { action: 'Новая единица', object: name, after: name });
  return name;
}
function stItemByName_(c, name) { const k = stK_(name); return c.sitems.find(i => stK_(i.name) === k) || null; }
function stDocRow_(id) { return read_('journal').find(r => r.id === id) || null; }

/* одна строка прихода (для одиночного прихода и для ввода списком) */
function stInRow_(d, me, c, rid, n, W) {
  const at = new Date().toISOString(), kind = d.kind === 'init' ? 'init' : 'in';
  let it = d.itemId ? c.item[d.itemId] : null;
  if (d.itemId && !it) stErr_('Товар склада не найден — обновите страницу');
  if (!it) { const nm = stN_(d.newName); if (!nm) stErr_('Укажите товар'); it = stItemByName_(c, nm);
    if (!it) { it = { id: rid + ':i' + n, name: nm, alt: '', unit: stN_(d.unit) || 'кг', note: '', links: '[]', by: me.name, at: at };
      (W.sitems = W.sitems || { upsert: [] }).upsert.push(it); c.sitems.push(it); c.item[it.id] = it; stLog_(W, rid, me, 'i' + n, { action: 'Новый товар склада', object: nm, after: nm, itemId: it.id }); } }
  const unit = stUnit_(c, W, rid, me, d.unit, n), qty = stQty_(d.qty, unit), price = stPrice_(d.price), date = stDate_(d.date, 'дату приёмки');
  const exp = d.exp ? stDate_(d.exp, 'срок годности') : ''; if (exp && exp < date) stErr_('Срок годности не может быть раньше даты приёмки');
  const sup0 = stN_(d.supplier).slice(0, 120), supK = c.sbatches.find(x => x.supplier && stK_(x.supplier) === stK_(sup0)), supplier = supK ? supK.supplier : sup0, docRef = stN_(d.docRef).slice(0, 200);   /* «саид» = «Саид»: одно написание */
  if (!d.force) {
    const sim = c.sbatches.find(b => b.itemId === it.id && stK_(b.supplier) === stK_(supplier) && (docRef ? stK_(b.docRef) === stK_(docRef) : (b.date === date && +b.qty === qty)));
    if (sim) return { code: 'similar', error: 'Похожий приход уже есть: ' + sim.name + ', ' + stQ_(sim.qty, sim.unit) + (sim.docRef ? ', документ «' + sim.docRef + '»' : ''), info: { batchId: sim.id } };
  }
  const b = { id: rid + ':b' + n, itemId: it.id, itemName: it.name, name: stBatchName_(c, it.id, date), date: date, qty: qty, unit: unit, price: price, supplier: supplier, docRef: docRef, exp: exp, kind: kind, parent: '', by: me.name, at: at, pack: stPack_(d.pack, unit), box: stBox_(d.box) };
  W.sbatches.upsert.push(b); c.sbatches.push(b); c.batch[b.id] = b;
  W.smoves.upsert.push({ id: rid + ':m' + n, at: at, by: me.name, type: kind, typeName: ST_TYPES[kind], itemId: it.id, itemName: it.name, batchId: b.id, qty: qty, unit: unit, cost: price, party: supplier, doc: docRef });
  stLog_(W, rid, me, 'n' + n, { action: ST_TYPES[kind], object: it.name + ' — ' + b.name, after: stQ_(qty, unit) + (b.pack ? ' (' + Math.round(qty / b.pack * 10) / 10 + ' шт по ' + stQ_(+b.pack, unit) + ')' : '') + (price !== '' ? ' по ' + price + ' ₽' : ' (цена не указана)'), reason: docRef ? 'документ: ' + docRef : '', batchId: b.id, itemId: it.id });
  return { batchId: b.id, itemId: it.id };
}

/* описание декларации: товары склада, позиции документов, что в ней (текстом), номер, срок, изготовитель */
function stDeclMeta_(d, c, f) {
  const arr = v => (Array.isArray(v) ? v : stParse_(v, [])).map(x => String(x || '').trim()).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const items = d.items != null ? arr(d.items) : (f ? stParse_(f.items, []) : []);
  if (d.itemId && items.indexOf(String(d.itemId)) < 0) items.unshift(String(d.itemId));
  items.forEach(id => { if (!c.item[id]) stErr_('Товар склада не найден — обновите страницу'); });
  const goodsL = d.goods != null ? arr(d.goods).map(stN_).slice(0, 60) : null;
  const o = { items: JSON.stringify(items), itemId: items[0] || (f ? f.itemId : '') || '', itemName: items.map(id => c.item[id].name).join('; ') || (f ? f.itemName : '') || '' };
  if (goodsL) o.goods = goodsL.join('; '); else if (!f) o.goods = o.itemName;
  if (d.prods != null) o.prods = JSON.stringify(arr(d.prods).slice(0, 200));
  if (d.num != null) o.num = stN_(d.num).slice(0, 120);
  if (d.validTo != null) o.validTo = d.validTo ? stDate_(d.validTo, 'срок действия') : '';
  if (d.maker != null) o.maker = stN_(d.maker).slice(0, 200);
  if (d.note != null) o.note = String(d.note).slice(0, 1000).trim();
  const goodsF = o.goods != null ? o.goods : (f ? f.goods || f.itemName : ''), prodsF = stParse_(o.prods != null ? o.prods : (f ? f.prods : '[]'), []);
  if (!stN_(goodsF) && !items.length && !prodsF.length) stErr_('Укажите, на какие товары декларация');
  return o;
}
const ST_OPS = {
  /* новый складской товар или правка: название, другие названия, комментарий, основная единица, связи с позициями документов */
  item: function (d, me, c, rid) {
    const W = { sitems: { upsert: [] } }, at = new Date().toISOString(); let n = 0;
    let it = d.itemId ? c.item[d.itemId] : null; if (d.itemId && !it) stErr_('Товар склада не найден — обновите страницу');
    const isNew = !it; it = it ? Object.assign({}, it) : { id: rid + ':i', name: '', alt: '', unit: 'кг', note: '', links: '[]', by: me.name, at: at };
    const was = Object.assign({}, it);
    if (d.name != null) { const nm = stN_(d.name); if (!nm) stErr_('Укажите название товара');
      const dup = stItemByName_(c, nm); if (dup && dup.id !== it.id) stErr_('Такой товар уже есть на складе: «' + dup.name + '»'); it.name = nm; }
    if (isNew && !it.name) stErr_('Укажите название товара');
    if (d.alt != null) it.alt = (Array.isArray(d.alt) ? d.alt : String(d.alt).split(/[;\n]/)).map(stN_).filter(Boolean).filter((x, i, a) => a.findIndex(y => stK_(y) === stK_(x)) === i).join('; ');
    if (d.note != null) it.note = String(d.note).slice(0, 2000).trim();
    if (d.unit != null) it.unit = stUnit_(c, W, rid, me, d.unit);
    if (d.links != null) {
      const L = (Array.isArray(d.links) ? d.links : []).map(String).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
      L.forEach(pid => { const other = c.link[pid]; if (other && other !== it.id) {   /* позиция была связана с другим товаром — переносим явно */
        const o = Object.assign({}, c.item[other]); o.links = JSON.stringify(stParse_(o.links, []).filter(x => x !== pid)); W.sitems.upsert.push(o);
        stLog_(W, rid, me, n++, { action: 'Связь перенесена', object: o.name, before: stLinkName_(pid), after: '→ ' + (it.name || 'новый товар'), itemId: o.id }); } });
      it.links = JSON.stringify(L);
      it.linkNames = L.map(stLinkName_).join('; ');
    }
    if (d.pack != null) { const v = d.pack === '' ? '' : +String(d.pack).replace(',', '.');
      if (v !== '' && (!(v > 0) || !isFinite(v) || v > 1000)) stErr_('Вес 1 шт — число от 0 до 1000 кг');
      const pk = v === '' ? '' : String(Math.round(v * 1e6) / 1e6);
      if (String(pk) !== String(it.pack || '')) stLog_(W, rid, me, n++, { action: 'Вес 1 шт', object: it.name || '', before: it.pack ? stQ_(+it.pack, 'кг') : 'не указан', after: pk ? stQ_(+pk, 'кг') : 'не указан', itemId: it.id });
      it.pack = pk; }
    if (d.def != null) { it.def = d.def === 's' ? 's' : ''; it.defC = JSON.stringify((Array.isArray(d.defC) ? d.defC : []).map(String).filter(Boolean)); }
    W.sitems.upsert.push(it);
    if (!isNew && (String(was.def || '') !== String(it.def || '') || String(was.defC || '[]') !== String(it.defC || '[]'))) {
      const cn = nameMap_('customers'), txt = o => o.def === 's' ? 'со склада' + (stParse_(o.defC, []).length ? ' для: ' + stParse_(o.defC, []).map(x => cn[x] || x).join(', ') : ' для всех') : 'от Саида';
      stLog_(W, rid, me, n++, { action: 'Источник по умолчанию', object: it.name, before: txt(was), after: txt(it), itemId: it.id }); }
    const F = { name: 'Название', alt: 'Другие названия', note: 'Комментарий к товару', unit: 'Основная единица', linkNames: 'Связь с позициями документов' };
    if (isNew) stLog_(W, rid, me, n++, { action: 'Новый товар склада', object: it.name, after: it.name, itemId: it.id });
    else Object.keys(F).forEach(k => { if (String(was[k] || '') !== String(it[k] || '')) stLog_(W, rid, me, n++, { action: F[k], object: it.name, before: String(was[k] || '—'), after: String(it[k] || '—'), itemId: it.id }); });
    return { W: W, out: { itemId: it.id } };
  },
  unit: function (d, me, c, rid) { const W = {}; const u = stUnit_(c, W, rid, me, d.name); if (!W.sunits) stErr_('Единица «' + u + '» уже есть'); return { W: W, out: { unit: u } }; },
  /* приход и начальный остаток: отдельная партия на каждый приход */
  in: function (d, me, c, rid) { const W = { sbatches: { upsert: [] }, smoves: { upsert: [] } }; const r = stInRow_(d, me, c, rid, '', W); if (r.code) return r; return { W: W, out: r }; },
  /* ввод остатков (или приходов) списком: всё одной операцией — либо проводится целиком, либо не проводится ничего */
  bulk: function (d, me, c, rid) {
    const rows = (d.rows || []).filter(Boolean); if (!rows.length) stErr_('Список пуст'); if (rows.length > 300) stErr_('За один раз — не больше 300 строк');
    const W = { sbatches: { upsert: [] }, smoves: { upsert: [] } }, out = [];
    rows.forEach((x, i) => { let r; try { r = stInRow_(Object.assign({}, x, { kind: d.kind, force: true }), me, c, rid, String(i), W); } catch (e) { stErr_('Строка ' + (i + 1) + ' («' + stN_(x.newName || (c.item[x.itemId] || {}).name || '') + '»): ' + e.message); } out.push(r); });
    return { W: W, out: { n: out.length, rows: out } };
  },
  /* отменить ошибочный приход: только если из партии ещё ничего не брали */
  cancelIn: function (d, me, c, rid) {
    const b = c.batch[d.batchId]; if (!b) stErr_('Партия не найдена'); if (b.cancel) stErr_('Приход уже отменён'); if (b.kind === 'rw') stErr_('Перевзвешенную партию не отменить — сделайте инвентаризацию');
    const reason = stN_(d.reason); if (!reason) stErr_('Укажите причину');
    const rwNet = stR3_(c.smoves.filter(m => m.batchId === b.id && (m.type === 'rwout' || m.type === 'rwund')).reduce((s, m) => s + (+m.qty || 0), 0));
    const used = c.smoves.some(m => m.batchId === b.id && ['in', 'init', 'fix', 'rwout', 'rwund'].indexOf(m.type) < 0) || Math.abs(rwNet) > 0.0005 || c.sbatches.some(x => x.parent === b.id && !x.cancel);
    if (used || (c.resB[b.id] || 0) > 0) stErr_('Из этой партии уже брали товар (резерв, отгрузка, списание или перевзвешивание) — отменить нельзя. Исправьте количество с причиной или сделайте инвентаризацию.');
    const f = c.fact[b.id] || 0, it = c.item[b.itemId] || {}, at = new Date().toISOString();
    const W = { sbatches: { upsert: [Object.assign({}, b, { cancel: at.slice(0, 10) })] }, smoves: { upsert: f ? [{ id: rid + ':m', at: at, by: me.name, type: 'fix', typeName: 'Приход отменён', itemId: b.itemId, itemName: it.name, batchId: b.id, qty: -f, unit: b.unit, cost: b.price, reason: reason }] : [] } };
    stLog_(W, rid, me, 0, { action: 'Приход отменён', object: it.name + ' — ' + b.name, before: stQ_(f, b.unit), after: '0', reason: reason, batchId: b.id, itemId: b.itemId });
    return { W: W };
  },
  /* объединить два товара склада в один (например, «Огурец» и «Огурцы»): партии, движения, резервы, декларации и связи переходят в оставшийся */
  merge: function (d, me, c, rid) {
    const a = c.item[d.fromId], b = c.item[d.toId]; if (!a || !b || a.id === b.id) stErr_('Выберите два разных товара');
    if (lim_(me)) stErr_('Объединять товары может Даниил, Наталья или Склад');
    const W = { sitems: { upsert: [], del: [a.id] }, sbatches: { upsert: [] }, smoves: { upsert: [] }, sres: { upsert: [] }, sfiles: { upsert: [] } };
    const L = stParse_(b.links, []).concat(stParse_(a.links, [])).filter((x, i, arr) => arr.indexOf(x) === i), pn = nameMap_('products');
    const alt = [b.alt, a.name, a.alt].join(';').split(';').map(stN_).filter(Boolean).filter(x => stK_(x) !== stK_(b.name)).filter((x, i, arr) => arr.findIndex(y => stK_(y) === stK_(x)) === i).join('; ');
    W.sitems.upsert.push(Object.assign({}, b, { links: JSON.stringify(L), linkNames: L.map(stLinkName_).join('; '), alt: alt, note: [b.note, a.note].filter(Boolean).join('\n') }));
    c.sbatches.filter(x => x.itemId === a.id).forEach(x => W.sbatches.upsert.push(Object.assign({}, x, { itemId: b.id, itemName: b.name })));
    c.smoves.filter(x => x.itemId === a.id).forEach(x => W.smoves.upsert.push(Object.assign({}, x, { itemId: b.id, itemName: b.name })));
    c.sres.filter(x => x.itemId === a.id).forEach(x => W.sres.upsert.push(Object.assign({}, x, { itemId: b.id, itemName: b.name })));
    c.sfiles.filter(x => x.itemId === a.id || stParse_(x.items, []).indexOf(a.id) >= 0).forEach(x => { const I = stParse_(x.items, []).map(y => y === a.id ? b.id : y).filter((y, i, arr) => arr.indexOf(y) === i);
      W.sfiles.upsert.push(Object.assign({}, x, { itemId: x.itemId === a.id ? b.id : x.itemId, itemName: x.itemId === a.id ? b.name : x.itemName, items: I.length ? JSON.stringify(I) : (x.items || '') })); });
    stLog_(W, rid, me, 0, { action: 'Товары объединены', object: b.name, before: '«' + a.name + '» + «' + b.name + '»', after: '«' + b.name + '»', reason: 'партий перенесено: ' + W.sbatches.upsert.length, itemId: b.id });
    return { W: W, out: { itemId: b.id } };
  },
  /* правка партии: цена (к текущему остатку), срок, документ, поставщик, количество прихода (компенсирующим движением) */
  batch: function (d, me, c, rid) {
    const b0 = c.batch[d.batchId]; if (!b0) stErr_('Партия не найдена — обновите страницу');
    const b = Object.assign({}, b0), W = { sbatches: { upsert: [b] } }, it = c.item[b.itemId] || {}, at = new Date().toISOString(); let n = 0;
    const L = (a, bf, af, extra) => stLog_(W, rid, me, n++, Object.assign({ action: a, object: (it.name || '') + ' — ' + b.name, before: bf, after: af, batchId: b.id, itemId: b.itemId }, extra || {}));
    if (d.price != null && String(stPrice_(d.price)) !== String(b0.price || '')) {
      if (lim_(me)) stErr_('Цену партии меняет Даниил, Наталья или Склад');
      b.price = stPrice_(d.price); L('Закупочная цена партии', b0.price !== '' ? b0.price + ' ₽' : 'не указана', b.price !== '' ? b.price + ' ₽' : 'не указана', { reason: 'к текущему остатку; себестоимость прошлых отгрузок не меняется' }); }
    if (d.exp != null) { const root = stRoot_(c, b0); const tgt = root.id === b.id ? b : Object.assign({}, root);
      const e = d.exp ? stDate_(d.exp, 'срок годности') : ''; if (e && e < tgt.date) stErr_('Срок годности не может быть раньше даты приёмки (' + stD_(tgt.date) + ')');
      if (String(tgt.exp || '') !== e) { const old = tgt.exp; tgt.exp = e; if (tgt !== b) W.sbatches.upsert.push(tgt);
        stLog_(W, rid, me, n++, { action: 'Срок годности', object: (it.name || '') + ' — ' + tgt.name, before: old ? stD_(old) : 'не указан', after: e ? stD_(e) : 'не указан', batchId: tgt.id, itemId: b.itemId }); } }
    if (d.pack != null) { const pk = stPack_(d.pack, b0.unit); if (String(pk) !== String(b0.pack || '')) { b.pack = pk; L('Фасовка партии', b0.pack ? '1 шт = ' + stQ_(+b0.pack, b0.unit) : 'не указана', pk ? '1 шт = ' + stQ_(+pk, b0.unit) : 'не указана'); } }
    if (d.box != null) { const bx = stBox_(d.box); if (String(bx) !== String(b0.box || '')) { b.box = bx; L('Штук в коробке', b0.box ? b0.box + ' шт' : 'не указано', bx ? bx + ' шт' : 'не указано'); } }
    if (d.docRef != null && stN_(d.docRef) !== String(b0.docRef || '')) { b.docRef = stN_(d.docRef).slice(0, 200); L('Входящий документ', b0.docRef || '—', b.docRef || '—'); }
    if (d.supplier != null && stN_(d.supplier) !== String(b0.supplier || '')) { b.supplier = stN_(d.supplier).slice(0, 120); L('Поставщик партии', b0.supplier || '—', b.supplier || '—'); }
    if (d.qty != null && stR3_(+String(d.qty).replace(',', '.')) !== stR3_(b0.qty)) {
      if (b0.kind === 'rw') stErr_('Количество перевзвешенной партии не правится — сделайте инвентаризацию');
      const nq = +String(d.qty).replace(',', '.'); if (!(nq >= 0)) stErr_('Неверное количество');
      if (stK_(b0.unit) === 'шт' && Math.round(nq) !== nq) stErr_('Штуки — только целым числом');
      const delta = stR3_(nq - (+b0.qty || 0)), fact = c.fact[b0.id] || 0, res = c.resB[b0.id] || 0;
      if (fact + delta < res - 0.0005) stErr_('Нельзя уменьшить приход: из партии уже зарезервировано ' + stQ_(res, b0.unit) + ', на складе ' + stQ_(fact, b0.unit) + '. Сначала снимите резерв.');
      if (fact + delta < -0.0005) stErr_('Нельзя уменьшить приход ниже уже отгруженного: на складе осталось ' + stQ_(fact, b0.unit));
      if (!d.reason) stErr_('Укажите причину исправления');
      b.qty = stR3_(nq);
      W.smoves = { upsert: [{ id: rid + ':m', at: at, by: me.name, type: 'fix', typeName: ST_TYPES.fix, itemId: b.itemId, itemName: it.name, batchId: b.id, qty: delta, unit: b.unit, cost: b.price, reason: stN_(d.reason) }] };
      L('Исправление прихода', stQ_(b0.qty, b0.unit), stQ_(nq, b0.unit), { reason: stN_(d.reason) });
    }
    if (!n) stErr_('Нечего сохранять — ничего не изменилось');
    return { W: W };
  },
  /* ручное списание — с причиной и в пределах свободного остатка */
  wo: function (d, me, c, rid) {
    const b = c.batch[d.batchId]; if (!b) stErr_('Партия не найдена'); const it = c.item[b.itemId] || {};
    const q = stQty_(d.qty, b.unit), reason = stN_(d.reason); if (!reason) stErr_('Укажите причину списания');
    const free = stFree_(c, b.id); if (q > free + 0.0005) stErr_('Свободно только ' + stQ_(free, b.unit) + ' (остальное в резерве)');
    const at = new Date().toISOString(), W = { smoves: { upsert: [{ id: rid + ':m', at: at, by: me.name, type: 'wo', typeName: ST_TYPES.wo, itemId: b.itemId, itemName: it.name, batchId: b.id, qty: -q, unit: b.unit, cost: b.price, reason: reason }] } };
    stLog_(W, rid, me, 0, { action: 'Списание', object: it.name + ' — ' + b.name, before: stQ_(c.fact[b.id] || 0, b.unit), after: stQ_((c.fact[b.id] || 0) - q, b.unit), reason: reason, batchId: b.id, itemId: b.itemId });
    return { W: W };
  },
  /* инвентаризация: пустая строка — пропуск, ноль — введённый факт; проводится только разница; акт сохраняется всегда */
  inv: function (d, me, c, rid) {
    const rows = (d.rows || []).filter(r => r && r.fact !== '' && r.fact != null), at = new Date().toISOString();
    if (!rows.length) stErr_('Впишите фактическое количество хотя бы по одной партии');
    const W = { smoves: { upsert: [] }, sacts: { upsert: [] } }, act = [], bad = []; let n = 0, diffN = 0;
    rows.forEach(r => { const b = c.batch[r.batchId]; if (!b) stErr_('Партия не найдена — обновите страницу');
      const f = +String(r.fact).replace(',', '.'); if (!(f >= 0) || !isFinite(f)) stErr_('Неверный факт: ' + b.name);
      if (stK_(b.unit) === 'шт' && Math.round(f) !== f) stErr_('Штуки — только целым числом: ' + b.name);
      const fact = c.fact[b.id] || 0, res = c.resB[b.id] || 0, it = c.item[b.itemId] || {};
      if (f < res - 0.0005) bad.push(it.name + ' — ' + b.name + ': факт ' + stQ_(f, b.unit) + ' меньше резерва ' + stQ_(res, b.unit));
      const diff = stR3_(f - fact); act.push({ batchId: b.id, item: it.name, batch: b.name, unit: b.unit, was: fact, fact: stR3_(f), diff: diff });
      if (diff) { diffN++; W.smoves.upsert.push({ id: rid + ':m' + (n++), at: at, by: me.name, type: 'inv', typeName: ST_TYPES.inv, itemId: b.itemId, itemName: it.name, batchId: b.id, qty: diff, unit: b.unit, cost: b.price, reason: 'акт ' + stD_(at.slice(0, 10)), doc: rid }); } });
    if (bad.length) return { code: 'reserve', error: 'Факт меньше резерва — сначала разберитесь с резервом: ' + bad.join('; '), info: { bad: bad } };
    W.sacts.upsert.push({ id: rid, at: at, by: me.name, diff: String(diffN), rows: JSON.stringify(act).slice(0, 49000) });
    stLog_(W, rid, me, 0, { action: 'Инвентаризация', object: act.length + ' парт.', after: diffN ? 'расхождений: ' + diffN : 'расхождений нет', reason: stN_(d.note) });
    return { W: W, out: { diffN: diffN } };
  },
  /* перевзвешивание свободных упаковок в кг: стоимость переходит в новую связанную партию */
  rw: function (d, me, c, rid) {
    const b = c.batch[d.batchId]; if (!b) stErr_('Партия не найдена'); if (stK_(b.unit) === 'кг') stErr_('Партия уже в килограммах');
    const it = c.item[b.itemId] || {}, n = stQty_(d.n, b.unit), kg = stQty_(d.kg, 'кг'), free = stFree_(c, b.id);
    if (n > free + 0.0005) stErr_('Свободно только ' + stQ_(free, b.unit) + ' — зарезервированные упаковки не перевзвешиваются');
    const at = new Date().toISOString(), price = b.price !== '' && b.price != null ? String(Math.round(n * (+b.price) / kg * 10000) / 10000) : '', pack = n > 0 ? String(Math.round(kg / n * 10000) / 10000) : '';
    const nb = { id: rid + ':b', itemId: b.itemId, itemName: it.name, name: 'Перевзвешено из «' + b.name + '»', date: b.date, qty: kg, unit: 'кг', price: price, supplier: b.supplier, docRef: b.docRef, exp: '', kind: 'rw', parent: b.id, by: me.name, at: at, pack: pack };
    const W = { sbatches: { upsert: [nb] }, smoves: { upsert: [
      { id: rid + ':m1', at: at, by: me.name, type: 'rwout', typeName: ST_TYPES.rwout, itemId: b.itemId, itemName: it.name, batchId: b.id, qty: -n, unit: b.unit, cost: b.price, reason: 'перевзвешено: ' + stQ_(kg, 'кг') },
      { id: rid + ':m2', at: at, by: me.name, type: 'rwin', typeName: ST_TYPES.rwin, itemId: b.itemId, itemName: it.name, batchId: nb.id, qty: kg, unit: 'кг', cost: price, reason: 'из ' + stQ_(n, b.unit) } ] } };
    stLog_(W, rid, me, 0, { action: 'Перевзвешивание', object: it.name + ' — ' + b.name, before: stQ_(n, b.unit), after: stQ_(kg, 'кг') + (price ? ' по ' + price + ' ₽/кг' : ''), batchId: nb.id, itemId: b.itemId });
    return { W: W, out: { batchId: nb.id } };
  },
  /* отменить перевзвешивание: новая партия в кг исчезает, упаковки возвращаются в исходную партию.
     Можно, только если из новой партии ещё ничего не брали (резерв, отгрузка, списание, инвентаризация, перевзвешивание дальше) */
  rwUndo: function (d, me, c, rid) {
    const b = c.batch[d.batchId]; if (!b) stErr_('Партия не найдена — обновите страницу'); if (b.kind !== 'rw') stErr_('Это не перевзвешенная партия'); if (b.cancel) stErr_('Перевзвешивание уже отменено');
    const p = c.batch[b.parent]; if (!p) stErr_('Исходная партия не найдена');
    const r0 = String(b.id).replace(/:b$/, ''), out = c.smoves.find(m => m.id === r0 + ':m1' && m.batchId === p.id);
    if (!out) stErr_('Не нашёл, сколько упаковок перевзвешивали — исправьте инвентаризацией');
    const used = c.smoves.some(m => m.batchId === b.id && m.type !== 'rwin') || c.sbatches.some(x => x.parent === b.id && !x.cancel) || (c.resB[b.id] || 0) > 0;
    const f = c.fact[b.id] || 0;
    if (used || Math.abs(f - (+b.qty || 0)) > 0.0005) stErr_('Из этой партии уже брали товар (резерв, отгрузка, списание или инвентаризация) — отменить нельзя. Исправьте остатки инвентаризацией.');
    const n = -(+out.qty || 0), it = c.item[b.itemId] || {}, at = new Date().toISOString(), reason = stN_(d.reason) || 'ошибочное перевзвешивание';
    const W = { sbatches: { upsert: [Object.assign({}, b, { cancel: at.slice(0, 10) })] }, smoves: { upsert: [
      { id: rid + ':m1', at: at, by: me.name, type: 'rwund', typeName: ST_TYPES.rwund, itemId: b.itemId, itemName: it.name, batchId: b.id, qty: -f, unit: b.unit, cost: b.price, reason: reason },
      { id: rid + ':m2', at: at, by: me.name, type: 'rwund', typeName: ST_TYPES.rwund, itemId: b.itemId, itemName: it.name, batchId: p.id, qty: n, unit: p.unit, cost: p.price, reason: reason } ] } };
    stLog_(W, rid, me, 0, { action: 'Перевзвешивание отменено', object: it.name + ' — ' + p.name, before: stQ_(f, b.unit), after: stQ_(n, p.unit), reason: reason, batchId: p.id, itemId: b.itemId });
    return { W: W, out: { batchId: p.id } };
  },
  /* явное обновление резерва накладной (например, после нового прихода) */
  reserve: function (d, me, c, rid) {
    const row = stDocRow_(String(d.docId || '')); if (!row) stErr_('Накладная не найдена — возможно, ещё не сохранена в таблицу');
    const W = stReserveW_(c, me, [row.id], rid, 'manual');
    if (!W.slog.upsert.length) stLog_(W, rid, me, 'x', { action: 'Резерв проверен', object: '№ ' + row.number + ' от ' + stD_(row.date), after: 'без изменений', docId: row.id });
    return { W: W };
  },
  /* фактическая отгрузка: складская часть списывается только в пределах резерва; резерв снимается */
  ship: function (d, me, c, rid) {
    const row = stDocRow_(String(d.docId || '')); if (!row) stErr_('Накладная не найдена в таблице');
    const D = stDocLines_(c, row); if (D.arch) stErr_('Накладная в архиве');
    const at = new Date().toISOString(), W = { smoves: { upsert: [] }, sres: { upsert: [], del: [] } }, lbl = '№ ' + row.number + ' от ' + stD_(row.date), party = (D.sn.c && D.sn.c.name) || row.customerName || '';
    let n = 0, any = 0; const want = {}; (d.lines || []).forEach(x => want[x.lineId] = x);
    D.lines.forEach(L => {
      const w = want[L.lid]; if (!w) return;
      const q = w.qty === '' || w.qty == null ? 0 : stR3_(+String(w.qty).replace(',', '.')); if (q < 0) stErr_('Неверное количество');
      if (q > 0) {
        if (!L.itemId) stErr_('«' + L.name + '» не связан со складским товаром');
        const R = c.sres.filter(r => r.docId === row.id && r.lineId === L.lid).sort((a, b) => stBatchSort_(c.batch[a.batchId] || {}, c.batch[b.batchId] || {}));
        const tot = R.reduce((a, r) => a + (+r.qty || 0), 0);
        if (q > tot + 0.0005) stErr_('«' + L.name + '»: в резерве только ' + stQ_(tot, L.unit) + ' — со склада можно отгрузить не больше резерва');
        let left = q;
        R.forEach(r => { if (left <= 0) return; const b = c.batch[r.batchId] || {}, t = stR3_(Math.min(left, +r.qty)); left = stR3_(left - t);
          W.smoves.upsert.push({ id: rid + ':m' + (n++), at: at, by: me.name, type: 'ship', typeName: ST_TYPES.ship, itemId: L.itemId, itemName: (c.item[L.itemId] || {}).name || '', batchId: r.batchId, qty: -t, unit: b.unit || L.unit, cost: b.price, price: String(L.price), doc: lbl, party: party, docId: row.id, lineId: L.lid });
          const rest = stR3_(+r.qty - t); if (rest > 0) W.sres.upsert.push(Object.assign({}, r, { qty: rest, at: at })); else W.sres.del.push(r.id); });
        any++;
      }
      const dq = w.direct === '' || w.direct == null ? 0 : stR3_(+String(w.direct).replace(',', '.'));
      if (dq > 0) { W.smoves.upsert.push({ id: rid + ':d' + (n++), at: at, by: me.name, type: 'direct', typeName: ST_TYPES.direct, itemId: L.itemId, itemName: (c.item[L.itemId] || {}).name || L.name, batchId: '', qty: dq, unit: L.unit, price: String(L.price), doc: lbl, party: party, docId: row.id, lineId: L.lid }); any++; }
    });
    if (!any) stErr_('Укажите, сколько отгружено');
    const st = W.smoves.upsert.filter(m => m.type === 'ship'), dr = W.smoves.upsert.filter(m => m.type === 'direct');
    stLog_(W, rid, me, 0, { action: 'Отгрузка', object: lbl + ' — ' + party, after: (st.length ? 'со склада: ' + st.map(m => m.itemName + ' ' + stQ_(-m.qty, m.unit)).join(', ') : '') + (dr.length ? (st.length ? '; ' : '') + 'от Саида: ' + dr.map(m => m.itemName + ' ' + stQ_(m.qty, m.unit)).join(', ') : ''), docId: row.id });
    return { W: W };
  },
  /* сколько со склада по факту ушло по строке (Code.gs ≥ 60): довести списанное до нужного — больше → дописать отгрузку из партий (с самой ранней), меньше → вернуть в те же партии */
  lineFact: function (d, me, c, rid) {
    const row = stDocRow_(String(d.docId || '')); if (!row) stErr_('Накладная не найдена в таблице');
    const D = stDocLines_(c, row); if (D.arch) stErr_('Накладная в архиве');
    const lid = String(d.lineId || ''), L = D.lines.find(x => x.lid === lid); if (!L) stErr_('Строка накладной не найдена');
    if (!L.itemId) stErr_('«' + L.name + '» не связан со складским товаром');
    const q = stR3_(+String(d.qty === '' || d.qty == null ? 'x' : d.qty).replace(',', '.')); if (!(q >= 0) || !isFinite(q)) stErr_('Неверное количество');
    if (stK_(L.unit) === 'шт' && Math.round(q) !== q) stErr_('Штуки — только целым числом');
    const at = new Date().toISOString(), W = { smoves: { upsert: [] }, sres: { upsert: [], del: [] } }, lbl = '№ ' + row.number + ' от ' + stD_(row.date), party = (D.sn.c && D.sn.c.name) || row.customerName || '', it = c.item[L.itemId] || {};
    const ships = c.smoves.filter(m => m.docId === row.id && m.lineId === lid && m.type === 'ship'), byB = {};
    ships.forEach(m => { const x = byB[m.batchId] = byB[m.batchId] || { out: 0, back: 0, cost: m.cost, at: m.at, unit: m.unit }; x.out += -(+m.qty || 0); });
    c.smoves.filter(m => m.docId === row.id && m.lineId === lid && m.type === 'ret').forEach(m => { if (byB[m.batchId]) byB[m.batchId].back += +m.qty || 0; });
    const net = stR3_(Object.keys(byB).reduce((a, k) => a + byB[k].out - byB[k].back, 0)), diff = stR3_(q - net); let n = 0;
    if (Math.abs(diff) < 0.0005) stErr_('Со склада уже списано ' + stQ_(net, L.unit));
    if (diff < 0) { let left = -diff;
      Object.keys(byB).sort((a, b) => String(byB[b].at).localeCompare(String(byB[a].at))).forEach(bid => { if (left <= 0) return; const x = byB[bid], t = stR3_(Math.min(left, x.out - x.back)); if (t <= 0) return; left = stR3_(left - t);
        W.smoves.upsert.push({ id: rid + ':m' + (n++), at: at, by: me.name, type: 'ret', typeName: ST_TYPES.ret, itemId: L.itemId, itemName: it.name || '', batchId: bid, qty: t, unit: x.unit || L.unit, cost: x.cost, doc: lbl, party: party, docId: row.id, lineId: lid, reason: 'По факту со склада взяли меньше' }); });
    } else { let left = diff; const uk = stK_(L.unit);
      c.sbatches.filter(b => b.itemId === L.itemId && !b.cancel && stK_(b.unit) === uk).sort(stBatchSort_).forEach(b => { if (left <= 0) return; const fr = stFree_(c, b.id, row.id), t = stR3_(Math.min(left, Math.max(0, fr))); if (t <= 0) return; left = stR3_(left - t);
        W.smoves.upsert.push({ id: rid + ':m' + (n++), at: at, by: me.name, type: 'ship', typeName: ST_TYPES.ship, itemId: L.itemId, itemName: it.name || '', batchId: b.id, qty: -t, unit: b.unit || L.unit, cost: b.price, price: String(L.price), doc: lbl, party: party, docId: row.id, lineId: lid }); });
      if (left > 0.0005) stErr_('На складе свободно меньше — не хватает ' + stQ_(left, L.unit) + ' «' + (it.name || L.name) + '»'); }
    c.sres.filter(r => r.docId === row.id && r.lineId === lid).forEach(r => W.sres.del.push(r.id));
    stLog_(W, rid, me, n, { action: 'По факту со склада', object: lbl + ' — ' + (it.name || L.name), before: stQ_(net, L.unit), after: stQ_(q, L.unit), docId: row.id, itemId: L.itemId });
    return { W: W };
  },
  /* закрыть недопоставку (остаток к допоставке) с причиной — резерв этой строки снимается */
  close: function (d, me, c, rid) {
    const row = stDocRow_(String(d.docId || '')); if (!row) stErr_('Накладная не найдена'); const reason = stN_(d.reason); if (!reason) stErr_('Укажите причину');
    const D = stDocLines_(c, row), at = new Date().toISOString(), W = { smoves: { upsert: [] }, sres: { upsert: [], del: [] } }, lbl = '№ ' + row.number + ' от ' + stD_(row.date); let n = 0;
    D.lines.filter(L => L.req && L.itemId && (!d.lineId || d.lineId === L.lid)).forEach(L => {
      const dn = stLineDone_(c, row.id, L.lid), need = stR3_(L.req - dn.shipped - dn.closed); if (need <= 0) return;
      W.smoves.upsert.push({ id: rid + ':m' + (n++), at: at, by: me.name, type: 'close', typeName: ST_TYPES.close, itemId: L.itemId, itemName: (c.item[L.itemId] || {}).name || '', batchId: '', qty: need, unit: L.unit, doc: lbl, docId: row.id, lineId: L.lid, reason: reason });
      c.sres.filter(r => r.docId === row.id && r.lineId === L.lid).forEach(r => W.sres.del.push(r.id));
      stLog_(W, rid, me, n, { action: 'Остаток закрыт', object: lbl + ' — ' + ((c.item[L.itemId] || {}).name || L.name), before: stQ_(need, L.unit) + ' к допоставке', after: '—', reason: reason, docId: row.id, itemId: L.itemId });
    });
    if (!n) stErr_('Закрывать нечего — всё отгружено');
    return { W: W };
  },
  /* возврат: по исходным партиям и себестоимости, в пределах отгруженного и ещё не возвращённого */
  ret: function (d, me, c, rid) {
    const row = stDocRow_(String(d.docId || '')); if (!row) stErr_('Накладная не найдена');
    const lid = String(d.lineId || ''), lbl = '№ ' + row.number + ' от ' + stD_(row.date), at = new Date().toISOString();
    const ships = c.smoves.filter(m => m.docId === row.id && m.lineId === lid && m.type === 'ship'); if (!ships.length) stErr_('По этой строке со склада ничего не отгружалось');
    const unit = ships[0].unit, q = stQty_(d.qty, unit), byB = {};
    ships.forEach(m => { const x = byB[m.batchId] = byB[m.batchId] || { out: 0, back: 0, cost: m.cost, at: m.at }; x.out += -(+m.qty || 0); });
    c.smoves.filter(m => m.docId === row.id && m.lineId === lid && m.type === 'ret').forEach(m => { if (byB[m.batchId]) byB[m.batchId].back += +m.qty || 0; });
    const can = stR3_(Object.keys(byB).reduce((a, k) => a + byB[k].out - byB[k].back, 0)); if (q > can + 0.0005) stErr_('Вернуть можно не больше ' + stQ_(can, unit));
    const W = { smoves: { upsert: [] } }; let left = q, n = 0; const it = c.item[ships[0].itemId] || {};
    Object.keys(byB).sort((a, b) => String(byB[b].at).localeCompare(String(byB[a].at))).forEach(bid => { if (left <= 0) return; const x = byB[bid], t = stR3_(Math.min(left, x.out - x.back)); if (t <= 0) return; left = stR3_(left - t);
      W.smoves.upsert.push({ id: rid + ':m' + (n++), at: at, by: me.name, type: 'ret', typeName: ST_TYPES.ret, itemId: ships[0].itemId, itemName: it.name, batchId: bid, qty: t, unit: unit, cost: x.cost, doc: lbl, party: ships[0].party, docId: row.id, lineId: lid, reason: stN_(d.reason) }); });
    stLog_(W, rid, me, 0, { action: 'Возврат', object: lbl + ' — ' + it.name, after: stQ_(q, unit), reason: stN_(d.reason), docId: row.id, itemId: ships[0].itemId });
    return { W: W };
  },
  /* декларация: файл в закрытой папке Диска; повтор того же запроса находит уже загруженный файл по имени и не дублирует его */
  file: function (d, me, c, rid) {
    const m0 = stDeclMeta_(d, c, null);
    if (d.batchId && !c.batch[d.batchId]) stErr_('Партия не найдена');
    const mime = String(d.mime || ''), name = stN_(d.name).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150) || 'декларация';
    if (!ST_MIME[mime]) stErr_('Такой тип файла не поддерживается. Можно PDF, фото (JPG, PNG, WEBP, HEIC), Word, Excel, PowerPoint, RTF, ODT, TXT');
    const data = String(d.data || ''); if (!data) stErr_('Пустой файл');
    if (data.length * 0.75 > ST_FILE_MAX) stErr_('Файл больше 20 МБ');
    const folder = stFolder_(), fname = rid + '__' + name; let file = null;
    const it2 = folder.getFilesByName ? folder.getFilesByName(fname) : null; if (it2 && it2.hasNext()) file = it2.next();
    if (!file) file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(data), mime, fname));
    const b = d.batchId ? c.batch[d.batchId] : null, at = new Date().toISOString();
    const row = Object.assign({ id: rid + ':f', name: name, batchName: b ? b.name : '', by: me.name, at: at, mime: mime, size: String(Math.round(data.length * 0.75)), batchId: b ? b.id : '', file: file.getId() }, m0);
    const W = { sfiles: { upsert: [row] } };
    stLog_(W, rid, me, 0, { action: 'Декларация добавлена', object: row.goods || row.itemName || name, after: name + (row.num ? ' · № ' + row.num : '') + (row.validTo ? ' · до ' + stD_(row.validTo) : ''), itemId: row.itemId, batchId: row.batchId });
    return { W: W, out: { fileId: row.id } };
  },
  /* правка описания декларации: что в ней, номер, срок, изготовитель (файл не меняется) */
  fileEdit: function (d, me, c, rid) {
    const f = c.sfiles.find(x => x.id === String(d.id || '')); if (!f) stErr_('Декларация не найдена — обновите страницу');
    const m = stDeclMeta_(d, c, f), nf = Object.assign({}, f, m), ch = [];
    [['goods', 'что в декларации'], ['num', '№'], ['validTo', 'срок'], ['maker', 'изготовитель'], ['note', 'комментарий'], ['prods', 'позиции документов']].forEach(([k, t]) => { if (String(f[k] || '') !== String(nf[k] || '')) ch.push(t); });
    if (!ch.length) return { W: {} };
    const W = { sfiles: { upsert: [nf] } };
    stLog_(W, rid, me, 0, { action: 'Декларация изменена', object: nf.goods || nf.name, before: f.goods || '—', after: 'изменено: ' + ch.join(', '), itemId: nf.itemId });
    return { W: W };
  },
  fileDel: function (d, me, c, rid) {
    const f = c.sfiles.find(x => x.id === String(d.id || '')); if (!f) stErr_('Файл уже удалён');
    if (me.role === 'staff' && f.by !== me.name) stErr_('Удалить чужой файл может только Даниил или Наталья');
    try { DriveApp.getFileById(f.file).setTrashed(true); } catch (x) {}
    const W = { sfiles: { del: [f.id] } }; stLog_(W, rid, me, 0, { action: 'Декларация удалена', object: f.itemName + (f.batchId ? ' — ' + f.batchName : ''), before: f.name, after: '—', itemId: f.itemId, batchId: f.batchId });
    return { W: W };
  }
};

/* ---------- журнал событий (лист «События») ---------- */
function log_(me, list) {
  if (!list || !list.length) return;
  const tz = Session.getScriptTimeZone() || 'Europe/Moscow';
  const rows = list.slice(0, 200).map(e => {
    let d = e.at ? new Date(e.at) : new Date(); if (isNaN(d.getTime()) || d > new Date(Date.now() + 600000)) d = new Date();
    return [Utilities.formatDate(d, tz, 'dd.MM.yyyy HH:mm:ss'), me.name, String(e.action || '').slice(0, 40), String(e.text || '').slice(0, 1000), String(e.docId || '').slice(0, 40)];
  });
  const sh = sheet_('events'), n = sh.getLastRow();
  const rng = sh.getRange(n + 1, 1, rows.length, 5); rng.setNumberFormat('@'); rng.setValues(rows);
  const total = sh.getLastRow() - 1;
  if (total > MAX_EVENTS + 200) sh.deleteRows(2, total - MAX_EVENTS);   // старые события удаляются, остаются последние MAX_EVENTS
}
function readEvents_(limit) {
  const sh = sheet_('events'), n = sh.getLastRow(); if (n < 2) return [];
  const from = Math.max(2, n - Math.min(limit, MAX_EVENTS + 200) + 1);
  return sh.getRange(from, 1, n - from + 1, 5).getDisplayValues().map(r => ({ at: r[0], user: r[1], action: r[2], text: r[3], docId: r[4] })).reverse();
}

/* серия нумерации (Code.gs ≥ 37): у каждого договора своя — ID договора документа (нет ID — договор по основанию), без договора — "" */
function numCk_(r, cs) { let dr = {}; try { dr = (typeof r.snap === 'string' ? JSON.parse(r.snap || '{}') : (r.snap || {})).dr || {}; } catch (x) {}
  if (dr.noCtr) return ''; if (dr.contractId) return String(dr.contractId); const b = String(dr.basis || '').trim(); if (!b) return '';
  const c = (cs || []).find(x => x.customerId === r.customerId && x.basis && b.indexOf(String(x.basis).trim()) >= 0); return c ? c.id : ''; }
function saveDoc_(e, me) {
  if (!e || !e.id) return { ok: false, error: 'пустой документ' };
  const rows = read_('journal'), sups = read_('suppliers');
  const year = String(e.date).slice(0, 4);
  const arch = r => { try { const k = JSON.parse(r.snap || '{}'); return !!(k.meta && k.meta.arch); } catch (x) { return false; } };
  // у каждой пары «поставщик + заказчик» своя нумерация, а внутри неё — у каждого договора (Code.gs ≥ 37)
  const cs = read_('contracts'), eck = numCk_(e, cs);
  const same = rows.filter(r => r.supplierId === e.supplierId && r.customerId === e.customerId && numCk_(r, cs) === eck);
  const clash = same.find(r => r.id !== e.id && String(r.number) === String(e.number) && !arch(r));
  const s = sups.find(x => x.id === e.supplierId);
  if (clash) {
    const max = same.reduce((m, r) => Math.max(m, parseInt(r.number, 10) || 0), 0);
    return { ok: true, conflict: true, next: max + 1 };
  }
  const was = rows.some(r => r.id === e.id);
  applySync_({ journal: { upsert: [e] } }, me);
  if (me) { const cn = nameMap_('customers'); let k = {}; try { k = JSON.parse(e.snap || '{}'); } catch (x) {}
    const pt = k && k.dr && k.dr.ship ? ', ' + k.dr.ship : '', who = (k && k.c && k.c.name) || cn[e.customerId] || '';
    log_(me, [{ action: 'Документ', text: (was ? 'Изменён документ № ' : 'Создан документ № ') + e.number + ' от ' + String(e.date).split('-').reverse().join('.') + ' — ' + who + pt + ', сумма ' + Number(e.sum || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽' + (s ? ' (' + s.name + ')' : ''), docId: e.id }]); }
  let next = parseInt(s && s.next, 10) || 1;
  const num = parseInt(e.number, 10);
  if (s && num && num + 1 > next) { next = num + 1; upsertList_('suppliers', { upsert: [{ id: s.id, next: String(next) }] }); }
  return { ok: true, next: next };
}

/* Optimistic concurrency: compare and merge under handle_'s script lock, before any mutation. */
function rowKey_(t, r) { return S[t].key ? String(r.id || '') : String(r.customerId || '') + '|' + String(r.productId || ''); }
function sameValue_(a,b) { return String(a == null ? '' : a) === String(b == null ? '' : b); }
function guardChanges_(input, base, protocol, me) {
  const changes = JSON.parse(JSON.stringify(input || {})), conflicts = [];
  if (protocol !== 1) return { ok: false, error: 'Обновите страницу: для сохранения нужна новая версия сайта.' };
  const allowed = lim_(me) ? ['journal','daytasks'] : me.role === 'staff' ? ['suppliers','products','cats','prices','journal','daytasks'] : ['suppliers','customers','products','cats','prices','specs','contracts','journal','daytasks','invoices'].concat(me.admin ? ['costs','doccosts','psettings','purchases','pother','debts','mboard','credits','money'] : []);
  for (const t of Object.keys(changes)) {
    if (t === 'events') continue;
    if (!allowed.includes(t)) return { ok: false, error: 'forbidden' };
    const part = changes[t]; if (!part) continue;
    const current = {}; read_(t).forEach(r => current[rowKey_(t,r)] = r);
    const cols = S[t].cols.map(c => c[0]).filter(k => !['customerName','supplierName','productName','catName','art','artOwn'].includes(k));
    const bases = (base || {})[t] || {};
    const check = (o, deleting) => {
      const id = deleting && S[t].key ? String(o) : rowKey_(t,o), now = current[id] || null;
      const known = Object.prototype.hasOwnProperty.call(bases,id), old = known ? bases[id] : null;
      let fields = [];
      if (!known && now) fields = ['_base'];
      else if (!old && now) { if (deleting || cols.some(k => o[k] != null && !sameValue_(o[k],now[k]))) fields = ['_created']; }
      else if (old && !now) { if (!deleting) fields = ['_deleted']; }
      else if (old && now) {
        if (deleting || t === 'journal') {
          if (cols.some(k => !sameValue_(old[k],now[k])) && (deleting || cols.some(k => o[k] != null && !sameValue_(o[k],now[k])))) fields = [t === 'journal' ? 'snap' : '_record'];
        } else fields = cols.filter(k => o[k] != null && !sameValue_(o[k],old[k]) && !sameValue_(now[k],old[k]) && !sameValue_(o[k],now[k]) && !(t === 'daytasks' && k === 'seen') && !(t === 'suppliers' && k === 'next'));
      }
      if (fields.length) conflicts.push({table:t,id,fields,current:now,base:old,proposed:deleting?null:o});
      if (deleting || !now || !old || fields.length || t === 'journal') return o;
      const merged = Object.assign({},now);
      cols.forEach(k => { if (o[k] != null && !sameValue_(o[k],old[k])) merged[k]=o[k]; });
      if (t === 'suppliers') merged.next = String(Math.max(+now.next||1,+o.next||1));
      return merged;
    };
    part.upsert = (part.upsert || []).map(o => check(o,false));
    (part.del || []).forEach(o => check(o,true));
    if (lim_(me) && t === 'journal' && ((part.del || []).length || part.upsert.some(o => !staffOk_(o)))) return {ok:false,error:'forbidden'};
  }
  return conflicts.length ? {ok:false,error:'edit_conflict',conflicts} : {changes};
}
function syncState_(changes, me) {
  const out = {};
  Object.keys(changes).filter(t => S[t] && t !== 'events').forEach(t => {
    const part=changes[t] || {}, keys={};
    (part.upsert||[]).forEach(o => keys[rowKey_(t,o)]=1);
    (part.del||[]).forEach(o => keys[S[t].key?String(o):rowKey_(t,o)]=1);
    const rows={}; read_(t).forEach(r => { const key=rowKey_(t,r); if(keys[key]) { if(t==='suppliers' && me.role==='staff'){delete r.stamp;delete r.sign;} rows[key]=r; } });
    out[t]={}; Object.keys(keys).forEach(k => out[t][k]=rows[k]||null);
  }); return out;
}

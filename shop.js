"use strict";
const $ = (s) => document.querySelector(s),
  all = window.R22_MODELS;
const find = (id) => all.find((m) => m.id === +id);
const fmt = (n) => n.toLocaleString("ru-RU") + " ₽";
const esc = (v) =>
  String(v).replace(/[<>&"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const modes = [
  "Стандартный монтаж",
  "Монтаж в два этапа",
  "Только техника",
  "Готовая трасса",
  "Подробная смета по работам",
];
const isApple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const sms = (msg) =>
  "sms:+79069941608" +
  (isApple ? "&" : "?") +
  "body=" +
  encodeURIComponent(msg);
const email = (msg) =>
  "mailto:rovno22c@yandex.ru?subject=" +
  encodeURIComponent("Запрос по смете · Ровно 22°") +
  "&body=" +
  encodeURIComponent(msg);
function read(key) {
  try {
    const a = JSON.parse(localStorage.getItem("air-" + key));
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
function store(key, value) {
  try {
    localStorage.setItem("air-" + key, JSON.stringify(value));
    return true;
  } catch {
    alert("Включите хранение данных сайта, чтобы сохранить выбор.");
    return false;
  }
}
// Version 1. Quantities are per system, access and delivery are per order.
// Each detail row stores quantity, materials rate and labour rate in roubles.
const fittingRates = [
  ["Монтаж внутреннего блока", "шт.", 1, 0, 6000],
  ["Межблочная трасса", "м", 3, 1500, 1400],
  ["Штроба для трассы", "м", 0, 0, 1800],
  ["Дренажная трасса", "м", 0, 150, 250],
  ["Штроба для дренажа", "м", 0, 0, 750],
  ["Сифон с гидрозатвором и тройник", "шт.", 0, 2700, 800],
  ["Крепёж и расходные материалы", "компл.", 1, 3500, 0],
];
const callRates = [
  ["Работа промышленного альпиниста", "усл.", 0, 0, 20000],
  ["Доставка и подъём", "усл.", 0, 0, 5500],
];
const defaultVolumes = (rates) => rates.map((r) => r[2]);
const pricedRows = (rates, vols = defaultVolumes(rates)) =>
  rates.map((r,i) => [vols[i], r[3], r[4]]);
const validVolumes = (rates, vols) => Array.isArray(vols) &&
  vols.length === rates.length && rates.every((row,i) => {
    const value = vols[i];
    return Number.isFinite(value) && value >= 0 &&
      (row[1] === "м" ? value <= 100 && Number.isInteger(value*10) :
       Number.isInteger(value) && value <= (row[1] === "шт." && i === 5 ? 10 : 1));
  });
const itemCost = ([qty, material, labour]) =>
  Math.round(Number(qty) * (Number(material) + Number(labour)));
const breakdownCost = (items) => items.reduce((sum, row) => sum + itemCost(row), 0);
function detailText(rates, items, count=1) {
  return items.flatMap(([q,m,w],i) => Number(q) ? [
    rates[i][0] + " · " + Number((q*count).toFixed(1)).toLocaleString("ru-RU") +
    " " + rates[i][1] + " × " + (Number(m)+Number(w)).toLocaleString("ru-RU") +
    " ₽ = " + (itemCost([q,m,w])*count).toLocaleString("ru-RU") + " ₽"
  ] : []);
}

// Only install the detailed estimate UI on a product page or the cart.
const isDetailed = x => x.k === 4;
const orderVolumes = rows => callRates.map((_,i) =>
  Number(rows.some(x => isDetailed(x) && x.calls[i] === 1)));
const orderCharge = rows => breakdownCost(pricedRows(callRates, orderVolumes(rows)));
const fullAmount = rows => rows.reduce((sum,x) => sum + amount(x), orderCharge(rows));
const decimal = n => n.toLocaleString("ru-RU");
function detailFields(rates, key, defaults) {
  return rates.map(([label,unit,initial,m,w],i) => {
    const caption = label + " <small>" + fmt(m+w) + (unit==="м" ? " за м" : "") +
      (m && w ? " · материалы " + fmt(m) + " и работа " + fmt(w) : "") + "</small>";
    const check = unit !== "м" && i !== 5;
    const attr = ' data-volume="'+key+'" data-index="'+i+'"';
    const field = check
      ? '<input type="checkbox"'+attr+(defaults[i] ? " checked" : "")+'>'
      : '<input type="number" required min="0" max="'+(unit==="м"?100:10)+
        '" step="'+(unit==="м"?"0.1":"1")+'" inputmode="'+(unit==="м"?"decimal":"numeric")+
        '" value="'+defaults[i]+'"'+attr+'>';
    return '<label class="r22-field"><span>'+caption+'</span><span class="r22-unit">'+field+
      (check ? "" : " "+unit)+'</span></label>';
  }).join("");
}
function readVolumes(box,key) {
  return Array.from(box.querySelectorAll('[data-volume="'+key+'"]'),
    input => input.type === "checkbox" ? Number(input.checked) : input.valueAsNumber);
}
function breakdownLines(x) {
  return isDetailed(x) ? detailText(fittingRates, pricedRows(fittingRates,x.vols), x.qty) : [];
}
function issueDetails(rows) {
  return detailText(callRates, pricedRows(callRates, orderVolumes(rows)));
}
function receiptLines(lines) {
  return lines.map(s => '<div class="r22-line">'+esc(s)+'</div>').join("");
}
function prepareSummary(rows) {
  let paper = document.getElementById("r22-paper");
  if (!paper) {
    paper = document.createElement("section");
    paper.id="r22-paper";
    document.body.append(paper);
  }
  if (!rows.length) { paper.replaceChildren(); return; }
  const row = (name, n, material, work, subtotal) =>
    '<tr><td>'+esc(name)+'</td><td>'+esc(n)+'</td><td>'+fmt(material)+'</td><td>'+fmt(work)+'</td><td>'+fmt(subtotal)+'</td></tr>';
  function expanded(rates, items, count) {
    return items.map(([q,m,w],i)=>q ? row(rates[i][0], decimal(Number((q*count).toFixed(1)))+" "+rates[i][1],
        Math.round(q*m)*count, Math.round(q*w)*count, itemCost([q,m,w])*count) : "").join("");
  }
  paper.innerHTML = '<h2>Ровно 22° · Новосибирск</h2><p>Предварительная смета</p>'+
    '<table><thead><tr><th>Оборудование и работы</th><th>Объём</th><th>Техника и материалы</th><th>Работа</th><th>Сумма</th></tr></thead><tbody>'+
    rows.map(x=>{
      const model = find(x.id), price=model.price*x.qty;
      return row(model.name+(model.out?" / "+model.out:""),x.qty+" шт.",price,0,price) +
        (isDetailed(x) ? expanded(fittingRates,pricedRows(fittingRates,x.vols),x.qty) :
          x.k === 2 ? "" : row(variant(x),x.qty+" шт.",0,amount(x)-price,amount(x)-price));
    }).join("")+expanded(callRates,pricedRows(callRates,orderVolumes(rows)),1)+
    '</tbody></table><h3>Итого от '+fmt(fullAmount(rows))+'</h3><p>Сумму уточним после замера. Учитываются только перечисленные позиции. '+
    (rows.some(isDetailed)?"Крепление наружного блока, электропитание и допуск на фасад согласуем отдельно. ":"")+
    '</p><p>+7 906 994-16-08 · rovno22c@yandex.ru · rovno22.ru</p>';
}
function mountDetailed() {
  const div=document.createElement("div");
  div.id="r22-detail";
  div.hidden=true;
  div.innerHTML='<p>Укажите объёмы на одну систему. Считаем всю трассу с первого метра. Стандартный монтаж не добавляется.</p>'+
    '<h3>Работы и материалы</h3>'+detailFields(fittingRates,"fit",defaultVolumes(fittingRates))+
    '<h3>Один раз на заказ</h3>'+detailFields(callRates,"calls",orderVolumes(cart))+
    '<p class="note">Монтаж наружного блока, электропитание и допуск на фасад уточним после осмотра. Считаем только выбранные работы.</p>'+
    '<p class="r22-error" role="alert" hidden></p>';
  $("#route").after(div);
  $("#mode").add(new Option(modes[4],"4"));
  return div;
}
function cartCharges() {
  if (!cart.some(isDetailed)) return "";
  return '<section id="r22-calls"><h3>Один раз на заказ · '+fmt(orderCharge(cart))+'</h3>'+
    detailFields(callRates,"cartCalls",orderVolumes(cart))+
    '<p>Уточним монтаж наружного блока, электропитание и допуск на фасад после осмотра.</p></section>';
}
if ($("#estimate") || $("#cart")) {
  const style=document.createElement("style");
  style.textContent=`
#r22-detail h3,#r22-calls h3{font:700 18px/1.3 Golos,Arial,sans-serif;margin:20px 0 6px;color:#123455}
#r22-detail p,#r22-calls p{line-height:1.45;margin:12px 0}
#r22-detail .r22-field,#r22-calls .r22-field{margin:0;padding:12px 0;display:flex;gap:8px;align-items:center;justify-content:space-between;line-height:1.35;border-bottom:1px solid #c9d9e4;font-weight:500}
.r22-field small{display:block;font-size:14px;line-height:1.4;color:#41566a;margin-top:3px;font-weight:400}
.r22-unit{display:flex;align-items:center;flex:none;gap:5px}
.r22-unit input[type=number]{font:inherit;width:78px;min-height:44px;padding:6px;margin:0;text-align:right;background:white;color:#142d48;border:1px solid #859aaa;border-radius:8px}
.r22-unit input[type=checkbox]{width:24px;height:24px;min-height:0;margin:0;accent-color:#075ac2}
.r22-error{color:#972305;font-weight:bold}
.r22-line{font-size:14px;line-height:1.45;color:#355068;margin:4px 0;overflow-wrap:anywhere}
#r22-calls{padding:2px 18px 12px;background:#eff6fc;border-radius:10px;margin:16px 0}
#r22-paper{display:none}
@media print{
body:has(#r22-paper:not(:empty)) > :not(#r22-paper){display:none!important}
body #r22-paper:not(:empty){display:block!important;font:10pt/1.45 Arial,sans-serif;color:#122c46}
#r22-paper h2{font:700 20pt/1.2 Arial,sans-serif;color:#034ec3;margin:0}
#r22-paper table{border-collapse:collapse;width:100%;min-width:0;table-layout:auto;font:inherit}
#r22-paper th,#r22-paper td{padding:6pt 3pt;border-bottom:1px solid #bfcee0;text-align:right;white-space:nowrap}
#r22-paper th{white-space:normal}#r22-paper tr{break-inside:avoid}
#r22-paper :is(td,th):first-child{text-align:left;white-space:normal;overflow-wrap:anywhere}
#r22-paper h3{text-align:right;font-size:15pt}
}`;
  document.head.append(style);
}

const keyOf = (x) => isDetailed(x)
  ? [x.id,4, ...x.vols.map(n => Math.round(n*10))].join("-")
  : [x.id, x.k, x.k < 2 ? x.len : 3].join("-");

function loadCart() {
  const lines = new Map();
  for (const x of read("cart")) {
    if (
      !x ||
      !find(x.id) ||
      ![x.id, x.k, x.qty, x.len].every(Number.isSafeInteger) ||
      x.qty < 1 ||
      x.qty > 100 ||
      x.len < 1 ||
      x.len > 12 ||
      x.k < 0 ||
      x.k > 4 ||
      (isDetailed(x) && (!validVolumes(fittingRates,x.vols) || !validVolumes(callRates,x.calls)))
    )
      continue;
    const key = keyOf(x),
      old = lines.get(key);
    // Preserve totals when merging identical lines from older carts.
    if (old) {
      old.qty = Math.min(100, old.qty + x.qty);
      if (isDetailed(x)) old.calls = orderVolumes([old,x]);
    }
    else
      lines.set(key, {
        id: x.id,
        k: x.k,
        len: x.k < 2 ? x.len : 3,
        qty: x.qty,
        ...(isDetailed(x) ? {vols:x.vols, calls:x.calls} : {}),
      });
  }
  return [...lines.values()];
}
function group(k) {
  return new Set(read(k).filter((id) => Number.isSafeInteger(id) && find(id)));
}
let cart = loadCart();
const groups = { save: group("save"), compare: group("compare") };
function card(m) {
  const url = "/product/" + m.id + "/",
    name = esc(m.name);
  return (
    '<article class="card" data-p="' +
    m.id +
    '"><a class="media" href="' +
    url +
    '"><img loading="lazy" width="' +
    m.w +
    '" height="' +
    m.h +
    '" src="' +
    m.src +
    '" alt="' +
    name +
    '"></a><div class="cardinfo"><a href="' +
    url +
    '"><strong>' +
    esc(m.line) +
    "</strong><small>" +
    esc(m.sku) +
    "</small></a><p>до " +
    m.area +
    " м² · " +
    m.kw.toLocaleString("ru-RU") +
    " кВт · " +
    (m.inv ? "Инвертор" : "Обычный") +
    " · " +
    m.noise.toLocaleString("ru-RU") +
    ' дБ</p><div class="tools"><button data-save="' +
    m.id +
    '">В избранное</button><button data-compare="' +
    m.id +
    '">Сравнить</button></div></div><div class="buy"><small>Техника · ' +
    fmt(m.price) +
    "</small><strong>от " +
    fmt(m.price + m.prices[0][2]) +
    '</strong><small>с монтажом</small><a href="' +
    url +
    '">Рассчитать</a></div></article>'
  );
}
function update() {
  $("#badge").textContent = cart.reduce((n, x) => n + x.qty, 0);
  for (const k in groups)
    document.querySelectorAll("[data-" + k + "]").forEach((b) => {
      const id = +b.dataset[k],
        active = groups[k].has(id);
      b.setAttribute("aria-pressed", active);
      b.textContent =
        k === "save"
          ? active
            ? "Убрать из избранного"
            : "В избранное"
          : active
            ? "Убрать из сравнения"
            : "Сравнить";
      b.setAttribute("aria-label", b.textContent + " · " + find(id).name);
    });
  if (isApple)
    document
      .querySelectorAll(".sms")
      .forEach((a) => (a.href = a.href.replace("?body=", "&body=")));
}
function showSelection() {
  if (!$("#selection")) return;
  const fav = $("#selection").dataset.list === "save",
    items = all.filter((m) => groups[fav ? "save" : "compare"].has(m.id));
  const row = (key, fn) =>
    "<tr><th>" +
    key +
    "</th>" +
    items.map((m) => "<td>" + fn(m) + "</td>").join("") +
    "</tr>";
  $("#selection").innerHTML = !items.length
    ? '<p>Здесь пока пусто. <a href="/catalog/">Выбрать кондиционер</a></p>'
    : fav
      ? '<div class="cards">' + items.map(card).join("") + "</div>"
      : '<div class="table"><table>' +
        row(
          "Модель",
          (m) => '<a href="/product/' + m.id + '/">' + esc(m.name) + "</a>",
        ) +
        row("Площадь", (m) => m.area + " м²") +
        row("Мощность", (m) => m.kw.toLocaleString("ru-RU") + " кВт") +
        row("Шум", (m) => m.noise.toLocaleString("ru-RU") + " дБ") +
        row("Инвертор", (m) => (m.inv ? "Да" : "Нет")) +
        row("С монтажом", (m) => fmt(m.price + m.prices[0][2])) +
        row(
          "",
          (m) =>
            '<button data-compare="' + m.id + '">Убрать из сравнения</button>',
        ) +
        "</table></div>";
}
function amount(x) {
  const m = find(x.id);
  const rate = isDetailed(x) ? breakdownCost(pricedRows(fittingRates,x.vols)) : m.prices[x.k][x.len - 1];
  return x.qty * (m.price + rate);
}
function variant(x) {
  return modes[x.k] + (x.k < 2 ? " · " + x.len + " м" : "");
}
function message(rows) {
  const total = fullAmount(rows);
  if (rows.some(isDetailed)) {
    const items = rows.map(x=>keyOf(x)+"-"+x.qty).join(",");
    const code = "R22D1:" + items + "/" + orderVolumes(rows).join("-") + "=" + total;
    return [
      "Здравствуйте! Прошу проверить смету и согласовать объём работ.",
      ...rows.flatMap(x=>{
        const m = find(x.id);
        return [
          m.name + (m.out ? " / "+m.out : "") + " × " + x.qty + " · " + fmt(m.price*x.qty),
          variant(x) + " · " + fmt(amount(x)-m.price*x.qty), ...breakdownLines(x)
        ];
      }),
      ...issueDetails(rows),
      "Итого от " + fmt(total),
      "Монтаж наружного блока, электропитание и допуск на фасад нужно уточнить.",
      code
    ].join("\n");
  }
  return [
    "Здравствуйте! Прошу подтвердить наличие и стоимость.",
    ...rows.map((x) => {
      const m = find(x.id);
      return (
        m.name +
        (m.out ? " / " + m.out : "") +
        " × " +
        x.qty +
        " · " +
        variant(x) +
        " · " +
        fmt(amount(x))
      );
    }),
    "Итого от " + fmt(total),
    "R22:" + rows.map((x) => keyOf(x) + "-" + x.qty).join(",") + "=" + total,
  ].join("\n");
}
const baseLinks = [
  ...document.querySelectorAll('a.sms,a[href^="mailto:"]'),
].map((a) => [a, a.getAttribute("href")]);
function channels(rows) {
  prepareSummary(rows);
  const msg = rows.length ? message(rows) : "";
  for (const [a, href] of baseLinks)
    a.href = msg ? (a.classList.contains("sms") ? sms(msg) : email(msg)) : href;
  const box = $("#alternate");
  if (!box) return;
  box.replaceChildren();
  if (!msg) return;
  box.innerHTML =
    '<div class="sendgroup"><a class="sms" data-channel="sms">По SMS</a><a data-channel="mail">По почте</a><button type="button" data-copy>Копировать смету</button></div><small role="status"></small><details><summary>Текст для отправки</summary><textarea aria-label="Текст сметы" readonly rows="6"></textarea></details>';
  box.querySelector(".sms").href = sms(msg);
  box.querySelector('[data-channel="mail"]').href = email(msg);
  const field = box.querySelector("textarea");
  field.value = msg;
  box.querySelector("[data-copy]").onclick = async () => {
    const state = box.querySelector("[role=status]");
    try {
      await navigator.clipboard.writeText(msg);
      state.textContent = "Смета скопирована. Вставьте её в сообщение мастеру.";
      recordGoal("click_copy");
    } catch {
      box.querySelector("details").open = true;
      field.focus();
      field.select();
      state.textContent = "Выделили текст. Скопируйте его вручную.";
    }
  };
  if (msg.length > 450)
    box.querySelector("[role=status]").textContent =
      "Длинная смета может не поместиться в SMS. Скопируйте её в письмо на rovno22c@yandex.ru.";
  if (msg.length > 450) box.querySelector("details").open = true;
}
function draw() {
  if (!$("#cart")) return;
  let sum = 0;
  $("#cart").innerHTML =
    cart
      .map((x) => {
        const m = find(x.id),
          key = keyOf(x);
        sum += amount(x);
        return (
          '<article class="cart-line"><div><a href="/product/' +
          m.id +
          '/">' +
          esc(m.name) +
          "</a><small>" +
          variant(x) +
          '</small>' + receiptLines(breakdownLines(x)) +
          '</div><div class="qty"><button aria-label="Уменьшить количество" data-minus="' +
          key +
          '" ' +
          (x.qty === 1 ? "disabled" : "") +
          ">−</button><b>" +
          x.qty +
          '</b><button aria-label="Увеличить количество" data-plus="' +
          key +
          '" ' +
          (x.qty >= 20 ? "disabled" : "") +
          ">+</button></div><strong>" +
          fmt(amount(x)) +
          '</strong><button data-del="' +
          key +
          '">Удалить</button></article>'
        );
      })
      .join("") +
    (cart.length
      ? cartCharges() + '<h2 aria-live="polite">Итого от ' + fmt(sum+orderCharge(cart)) + '</h2><button type="button" data-print>Распечатать смету / PDF</button>'
      : '<p>Корзина пуста. <a href="/catalog/">Выбрать кондиционер</a></p>');
  for (const input of document.querySelectorAll('[data-volume="cartCalls"]')) {
    input.onchange = () => {
      const i = Number(input.dataset.index), value = Number(input.checked);
      mutate(rows => { for (const x of rows) if (isDetailed(x)) x.calls[i]=value; });
    };
  }
  $("#checkout").hidden = !cart.length;
  channels(cart);
}
function refreshSelections() {
  cart = loadCart();
  for (const k in groups) groups[k] = group(k);
  draw();
  showSelection();
  update();
}
function mutate(fn) {
  function commit() {
    const rows = loadCart();
    if (fn(rows) !== false && store("cart", rows)) {
      refreshSelections();
      return true;
    }
    refreshSelections();
    return false;
  }
  return navigator.locks
    ? navigator.locks.request("air-cart", commit)
    : Promise.resolve(commit());
}
window.addEventListener("storage", (e) => {
  if (!e.key || e.key.startsWith("air-")) refreshSelections();
});
window.addEventListener("pageshow", refreshSelections);
document.addEventListener("click", (event) => {
  const b = event.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if ("print" in d) window.print();
  if ("size" in d) {
    area = +d.size;
    suggest();
  }
  for (const k in groups)
    if (k in d) {
      const id = +d[k],
        set = group(k);
      b.getAttribute("aria-pressed") === "true" ? set.delete(id) : set.add(id);
      store(k, [...set]);
      refreshSelections();
    }
  const target = d.del || d.plus || d.minus;
  if (target)
    mutate((rows) => {
      const index = rows.findIndex((x) => keyOf(x) === target);
      if (index < 0) return false;
      const x = rows[index];
      if (d.del) rows.splice(index, 1);
      else if (d.plus && x.qty < 20) x.qty++;
      else if (d.minus && x.qty > 1) x.qty--;
      else return false;
    });
});
let area = 20;
function suggest() {
  const list = all
    .filter(
      (m) => m.stock !== 0 && m.area >= area && (!$("#inv").checked || m.inv),
    )
    .sort((a, b) => a.price + a.prices[0][2] - (b.price + b.prices[0][2]));
  document
    .querySelectorAll("[data-size]")
    .forEach((b) => b.setAttribute("aria-pressed", +b.dataset.size === area));
  $("#suggest").innerHTML =
    list.slice(0, 3).map(card).join("") ||
    '<a href="/contact/">Подобрать с мастером</a>';
  update();
}
if ($("#sizes")) {
  $("#inv").onchange = suggest;
  suggest();
}
if ($("#search")) {
  const norm = (s) =>
    s
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/ха[ийе][еэ]?р|хайер|хаер/g, "haier")
      .replace(/балл?у/g, "ballu")
      .replace(/мид[еи]я|мидеа/g, "midea")
      .replace(/[^а-яa-z0-9]/g, "");
  const cards = [...document.querySelectorAll(".card")].map((c) =>
    find(c.dataset.p),
  );
  const q = $("#search"),
    size = $("#area"),
    sort = $("#sort");
  function filter() {
    const words = q.value
      .toLowerCase()
      .replace(/кондиционеры?|сплит[ -]?систем[ыау]?/g, "")
      .trim()
      .split(/\s+/)
      .map(norm)
      .filter(Boolean);
    const list = cards
      .filter((m) => {
        const hay = norm(
          [
            m.name,
            m.out || "",
            m.inv ? "инверторный inverter" : "обычный onoff",
            m.area + "м2",
          ].join(" "),
        );
        return words.every((w) => hay.includes(w)) && m.area >= +size.value;
      })
      .sort(
        (a, b) =>
          [
            a.price + a.prices[0][2] - b.price - b.prices[0][2],
            a.noise - b.noise,
            b.kw - a.kw,
          ][sort.selectedIndex],
      );
    $(".cards").innerHTML = list.map(card).join("");
    $("#none").hidden = list.length > 0;
    $("#result").textContent = "Найдено моделей · " + list.length;
    const p = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries({
      q: q.value.trim(),
      area: +size.value,
      sort: sort.selectedIndex,
    })) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    history.replaceState(
      null,
      "",
      location.pathname + (p.size ? "?" + p : "") + location.hash,
    );
    for (const link of document.querySelectorAll("main .tabs a,#none a")) {
      const url = new URL(link.href);
      url.search = "";
      for (const k of ["q", "area", "sort"])
        if (p.has(k)) url.searchParams.set(k, p.get(k));
      link.href = url.href;
    }
    update();
  }
  function restore() {
    const p = new URLSearchParams(location.search);
    q.value = p.get("q") || "";
    size.value = [...size.options].some((o) => o.value === p.get("area"))
      ? p.get("area")
      : "0";
    sort.selectedIndex = [1, 2].includes(+p.get("sort")) ? +p.get("sort") : 0;
    filter();
  }
  $("#clear").onclick = () => {
    q.value = "";
    size.value = "0";
    sort.selectedIndex = 0;
    filter();
    q.focus();
  };
  document
    .querySelectorAll(".filters input,.filters select")
    .forEach((el) => (el.oninput = filter));
  window.addEventListener("popstate", restore);
  restore();
}
if ($("#estimate")) {
  const m = find($("#estimate").dataset.id);
  const panel = mountDetailed(), labor = $("#labor"), label = labor.parentNode.firstChild, normalLabel=label.textContent;
  const baseNote = $("#estimate > p.note"), noteText = baseNote.textContent;
  const chooseDetail = document.createElement("button");
  chooseDetail.type = "button";
  chooseDetail.textContent = "Рассчитать по работам и материалам";
  chooseDetail.setAttribute("aria-controls", panel.id);
  $("#route").after(chooseDetail);
  chooseDetail.onclick = () => {
    $("#mode").selectedIndex = 4;
    calc();
    $("#mode").focus();
  };
  if (new URLSearchParams(location.search).get("smeta") === "1") $("#mode").selectedIndex = 4;
  function calc() {
    const k = $("#mode").selectedIndex,
      len = k < 2 ? $("#len").selectedIndex + 1 : 3;
    const row = { id: m.id, k, len, qty: 1 };
    $("#route").hidden = k > 1;
    const custom = isDetailed(row);
    panel.hidden = !custom;
    chooseDetail.hidden = custom;
    label.textContent = custom ? "Работы и материалы " : normalLabel;
    baseNote.textContent = custom ? "Предварительная сумма для одной системы. При добавлении нескольких систем доставку и альпиниста можно изменить в корзине." : noteText;
    const error = panel.querySelector(".r22-error");
    if (custom) {
      row.vols = readVolumes(panel,"fit");
      row.calls = readVolumes(panel,"calls");
    }
    const invalid = custom && (!validVolumes(fittingRates,row.vols) ||
      !validVolumes(callRates,row.calls) || panel.querySelector("input:invalid"));
    error.hidden = !invalid;
    $("#add").disabled = !!invalid;
    $("#estimate [data-print]").disabled = !!invalid;
    if (invalid) {
      error.textContent = "Проверьте объёмы. Для длины укажите от 0 до 100 м с шагом 0,1 м, для сифонов от 0 до 10 шт.";
      labor.textContent = $("#sum").textContent = "—";
      channels([]);
      return null;
    }
    const sum = fullAmount([row]);
    labor.textContent = fmt(sum - m.price);
    $("#sum").textContent = fmt(sum);
    channels([row]);
    return row;
  }
  panel.addEventListener("input", calc);
  $("#mode").onchange = $("#len").onchange = calc;
  calc();
  window.addEventListener("pageshow", calc);
  $("#add").onclick = async () => {
    const x = calc();
    if (!x) return;
    $("#add").disabled = true;
    try {
      if (
        await mutate((rows) => {
          const old = rows.find((y) => keyOf(y) === keyOf(x));
          if (
            (!old && rows.length >= 30) ||
            old?.qty >= 20 ||
            (m.stock != null &&
              rows
                .filter((t) => t.id === m.id)
                .reduce((a, t) => a + t.qty, 0) >= m.stock)
          ) {
            $("#added").textContent =
              "Достигнут предел количества. Уточните наличие у мастера.";
            return false;
          }
          if (isDetailed(x)) {
            x.calls=orderVolumes([...rows,x]);
            for (const line of rows) if (isDetailed(line)) line.calls=x.calls.slice();
          }
          old ? old.qty++ : rows.push(x);
        })
      ) {
        await recordCartAddition(x);
        location.assign("/cart/");
      }
    } finally {
      $("#add").disabled = false;
    }
  };
}
draw();
showSelection();
update();
$("#menu").onclick = () =>
  $("#menu").setAttribute(
    "aria-expanded",
    $("#menu").getAttribute("aria-expanded") !== "true",
  );
const scenes = $(".switcher");
if (scenes) {
  const buttons = [...scenes.querySelectorAll("button")];
  const shots = [...document.querySelectorAll(".sky .rig,.sky .inside")];
  const texts = [...document.querySelectorAll(".captions p")];
  let active = 0;
  scenes.hidden = false;
  function prepare(shot) {
    const template = shot.querySelector("template");
    if (template) template.replaceWith(template.content);
    return shot.querySelector("img") || shot;
  }
  function pick(i) {
    active = i;
    const image = prepare(shots[i]);
    if (i !== 0 && !image.complete) {
      image.fetchPriority = "high";
      image.onload = () => {
        if (active === i) pick(i);
      };
      return;
    }
    if (i !== 0 && !image.naturalWidth) return;
    buttons.forEach((b, j) => {
      b.setAttribute("aria-pressed", i === j);
      for (const el of [shots[j], texts[j]])
        el.setAttribute("aria-hidden", i !== j);
    });
  }
  buttons.forEach((button, i) => {
    button.onclick = () => pick(i);
    button.onpointerenter = button.onfocus = () => prepare(shots[i]);
  });
  window.addEventListener("load", () => {
    if (!navigator.connection?.saveData) shots.forEach(prepare);
  }, { once: true });
  document.addEventListener("visibilitychange", () => pick(active));
  pick(0);
}
if ($(".pins")) {
  const dots = [...document.querySelectorAll(".pins button")];
  const notes = [...document.querySelectorAll(".mechanicText article")];
  function selectPart(index) {
    dots.forEach((dot, j) => {
      dot.setAttribute("aria-pressed", String(index === j));
      notes[j].hidden = index !== j;
    });
  }
  dots.forEach((dot, j) => dot.addEventListener("click", () => selectPart(j)));
  selectPart(0);
  $(".pins").hidden = false;
}

const gallery = $(".rv-gallery");
if (gallery) {
  const main = gallery.querySelector(".bigpic"),
    img = main.querySelector("img"),
    name = img.alt;
  const views = Array.from(gallery.querySelectorAll("[data-view]"));
  const viewer = document.createElement("dialog");
  viewer.className = "rv-viewer";
  viewer.setAttribute("aria-label", name);
  viewer.innerHTML =
    '<button type="button" class="rv-dismiss">Закрыть ×</button><img alt=""><div><button type="button" aria-label="Предыдущее фото">Назад</button><span aria-live="polite"></span><button type="button" aria-label="Следующее фото">Далее</button></div>';
  document.body.append(viewer);
  const large = viewer.querySelector("img"),
    [close, prev, next] = viewer.querySelectorAll("button");
  let current = 0;
  function select(i) {
    current = (i + views.length) % views.length;
    const item = views[current],
      label = item.textContent;
    views.forEach((v) => v.setAttribute("aria-pressed", String(item === v)));
    img.src = main.href = large.src = item.querySelector("img").src;
    img.alt = large.alt = name + " — " + label;
    viewer.querySelector("span").textContent =
      label + " · " + (current + 1) + " / " + views.length;
  }
  views.forEach((v, i) => (v.onclick = () => select(i)));
  main.onclick = (e) => {
    if (!viewer.showModal || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    select(current);
    viewer.showModal();
  };
  close.onclick = () => viewer.close();
  viewer.onclick = (e) => {
    if (e.target === viewer) viewer.close();
  };
  prev.onclick = () => select(current - 1);
  next.onclick = () => select(current + 1);
  for (const target of [viewer, gallery]) {
    target.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      select(current + (e.key === "ArrowLeft" ? -1 : 1));
      if (target === gallery) views[current].focus();
    });
    let point;
    target.addEventListener(
      "touchstart",
      (e) => {
        point = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    target.addEventListener(
      "touchend",
      (e) => {
        if (!point || e.touches.length) return;
        const t = e.changedTouches[0],
          dx = t.clientX - point.clientX,
          dy = t.clientY - point.clientY;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5)
          select(current + (dx < 0 ? 1 : -1));
        point = null;
      },
      { passive: true },
    );
  }
}

const directory = $("footer .directory"),
  quickLinks = $("footer .airlinks");
if (directory && quickLinks) {
  const small = matchMedia("(max-width:760px)");
  const groups = Array.from(directory.children),
    links = Array.from(quickLinks.children);
  const compact = document.createElement("div");
  compact.className = "rv-foot";
  function arrange() {
    if (!small.matches) {
      compact.remove();
      quickLinks.hidden = false;
      for (const group of groups) group.hidden = false;
      return;
    }
    if (compact.isConnected) return;
    compact.replaceChildren();
    const section = (title, items) => {
      const el = document.createElement("details"),
        head = document.createElement("summary");
      head.textContent = title;
      el.append(head, ...items.map((a) => a.cloneNode(true)));
      compact.append(el);
    };
    section("Кондиционеры", [
      ...groups[1].querySelectorAll("a"),
      ...links.slice(4),
    ]);
    section("Бренды", links.slice(0, 3));
    section("Компания", [...groups[2].querySelectorAll("a"), links[3]]);
    groups[1].hidden = groups[2].hidden = quickLinks.hidden = true;
    groups[3].before(compact);
  }
  arrange();
  small.addEventListener("change", arrange);
}
function fallbackViewer() {
  const host = $(".machine"),
    canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  canvas.width = 1200;
  canvas.height = 600;
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    "Вращайте деталь перетаскиванием или стрелками",
  );
  const toolbar = document.createElement("div");
  toolbar.className = "partbar";
  host.append(canvas, toolbar);
  let focus = -1,
    yaw = -0.32,
    pitch = 0.25,
    frame,
    drag;
  const { cos, sin, PI } = Math;
  function draw(t) {
    ctx.clearRect(0, 0, 1200, 600);
    const polygons = [];
    function block(group, x, y, z, w, h, d, color, angle = 0) {
      const selected = focus === group;
      const alpha = selected ? 1 : Math.max(0, 1 - t * 1.4);
      if (!alpha) return;
      const level = [-0.46, 0.26, 0.72, 0][group];
      const pts = [];
      for (let i = 0; i < 8; i++) {
        const a = x + (i & 1 ? w : -w) / 2,
          b = (i & 2 ? h : -h) / 2,
          c = (i & 4 ? d : -d) / 2;
        const u =
          y +
          b * cos(angle) -
          c * sin(angle) +
          level * (selected ? 1 - t : 1 + t * 3);
        const v =
          z + b * sin(angle) + c * cos(angle) + (selected ? 1 : -1) * t * 0.65;
        const X = a * cos(yaw) + v * sin(yaw),
          Z = v * cos(yaw) - a * sin(yaw);
        const Y = u * cos(pitch) - Z * sin(pitch),
          D = u * sin(pitch) + Z * cos(pitch);
        const scale = 1500 / (10 - D);
        pts.push([600 + X * scale, 300 + Y * scale, D]);
      }
      for (const ids of [
        [0, 1, 3, 2],
        [4, 6, 7, 5],
        [0, 4, 5, 1],
        [2, 3, 7, 6],
        [0, 2, 6, 4],
        [1, 5, 7, 3],
      ]) {
        const p = ids.map((i) => pts[i]),
          [A, B, C] = p;
        const cross =
          (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (cross >= 0) continue;
        const f =
          0.52 +
          0.46 *
            Math.min(
              1,
              Math.abs(cross) /
                (Math.hypot(B[0] - A[0], B[1] - A[1]) *
                  Math.hypot(C[0] - A[0], C[1] - A[1]) || 1),
            );
        polygons.push([
          p.reduce((n, q) => n + q[2], 0),
          p,
          "rgb(" + color.map((n) => Math.round(n * f)).join(",") + ")",
          alpha,
        ]);
      }
    }
    const silver = [195, 222, 242],
      white = [243, 248, 255],
      blue = [28, 134, 255],
      copper = [255, 139, 65];
    block(3, 0, 0, -0.65, 6.3, 1.95, 0.13, white);
    for (const s of [-1, 1]) block(3, s * 3.1, 0, 0, 0.14, 1.95, 1.37, white);
    for (let j = -2; j <= 2; j++)
      block(0, 0, j * 0.13, 0, 5.94, 0.09, 0.1, copper);
    for (let j = -47; j <= 47; j++)
      block(0, j * 0.059, 0, 0, 0.027, 0.76, 0.48, silver);
    for (let i = 0; i < 32; i++) {
      const a = (i * PI) / 16;
      block(
        1,
        0,
        0.29 * cos(a),
        0.29 * sin(a),
        5.52,
        0.11,
        0.025,
        blue,
        a + 0.5,
      );
    }
    for (let i = -3; i <= 3; i++)
      for (let j = 0; j < 20; j++) {
        const a = (j * PI) / 10;
        block(
          1,
          i * 0.92,
          0.17 * cos(a),
          0.17 * sin(a),
          0.042,
          0.34,
          0.11,
          [45, 108, 198],
          a,
        );
      }
    block(1, 0, 0, 0, 5.96, 0.085, 0.085, silver);
    block(2, 0, 0, 0.35, 5.8, 0.06, 0.72, white, -0.23);
    for (let j = -5; j <= 5; j++)
      block(2, j * 0.5, -0.12, 0.12, 0.035, 0.25, 0.41, silver);
    polygons.sort((a, b) => a[0] - b[0]);
    for (const [, p, c, alpha] of polygons) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c;
      ctx.beginPath();
      for (const [x, y] of p) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  function choose(i) {
    focus = i;
    cancelAnimationFrame(frame);
    host.classList.toggle("zoomed", i >= 0);
    if (i < 0) return;
    const start = performance.now();
    function step(now) {
      const t = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : Math.min(1, (now - start) / 450);
      yaw = -0.32 + 0.59 * t;
      pitch = 0.25 + 0.23 * t;
      draw(t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }
  const pins = [...$(".pins").children];
  pins.forEach((p, i) => p.addEventListener("click", () => choose(i)));
  ["Собрать", "Радиатор", "Вентилятор", "Жалюзи"].forEach((name, i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = () => (i ? pins[i - 1].click() : choose(-1));
    toolbar.append(b);
  });
  canvas.onpointerdown = (e) => {
    cancelAnimationFrame(frame);
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      yaw += (e.clientX - drag[0]) * 0.006;
      pitch -= (e.clientY - drag[1]) * 0.006;
      drag = [e.clientX, e.clientY];
      draw(1);
    }
  };
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      () => (drag = null);
  canvas.onkeydown = (e) => {
    if (e.key === "Escape") choose(-1);
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      cancelAnimationFrame(frame);
      yaw += { ArrowLeft: -0.2, ArrowRight: 0.2 }[e.key] || 0;
      pitch += { ArrowUp: 0.2, ArrowDown: -0.2 }[e.key] || 0;
      draw(1);
    }
  };
}
if ($(".pins")) {
  const start = () =>
    import("/parts.js").then((m) => m.mount()).catch(fallbackViewer);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((x) => x.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: "350px" },
    );
    observer.observe($(".machine"));
  } else start();
}

const metrikaId = 115096365;
const googleId = "G-SPZFN5QLG4";
const consentKey = "r22-analytics";
function analyticsChoice() {
  try {
    return localStorage.getItem(consentKey);
  } catch {
    return null;
  }
}
function loadTag(src) {
  const tag = document.createElement("script");
  tag.src = src;
  tag.async = true;
  tag.referrerPolicy = "no-referrer";
  document.head.append(tag);
}
function recordGoal(event) {
  if (analyticsChoice() !== "yes") return;
  window.ym?.(metrikaId, "reachGoal", event);
  window.gtag?.("event", event);
}
async function recordCartAddition(item) {
  if (analyticsChoice() !== "yes") return;
  const model = find(item.id);
  const price = amount(item);
  // Allow a short flush before navigation, even if a tag is blocked.
  const yandex = new Promise((done) => {
    window.ym(metrikaId, "reachGoal", "click_cart", {}, done);
  });
  const google = new Promise((done) => {
    window.gtag("event", "add_to_cart", {
      currency: "RUB",
      value: price,
      items: [
        {
          item_id: model.sku,
          item_name: model.name,
          item_brand: model.brand,
          item_variant: variant(item),
          quantity: 1,
          price,
        },
      ],
      event_callback: done,
    });
  });
  await Promise.race([
    Promise.allSettled([yandex, google]),
    new Promise((done) => setTimeout(done, 350)),
  ]);
}
function startAnalytics() {
  // Search terms and estimate links can contain private information.
  const url = location.origin + location.pathname;
  const source = document.referrer ? new URL(document.referrer) : null;
  const referrer = source && /^https?:$/.test(source.protocol)
    ? source.origin + (source.origin === location.origin ? source.pathname : "/")
    : "";
  window.ym =
    window.ym ||
    function () {
      (window.ym.a = window.ym.a || []).push(arguments);
    };
  window.ym.l = Date.now();
  loadTag("https://mc.yandex.ru/metrika/tag.js");
  window.ym(metrikaId, "init", {
    defer: true,
    clickmap: false,
    trackLinks: false,
    webvisor: false,
    url,
    referrer,
  });
  window.ym(metrikaId, "hit", url, { referer: referrer });

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", googleId, {
    page_location: url,
    page_referrer: referrer,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  loadTag("https://www.googletagmanager.com/gtag/js?id=" + googleId);

  const contactGoals = {
    "tel:": "click_phone",
    "sms:": "click_sms",
    "mailto:": "click_email",
  };
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (link && contactGoals[link.protocol]) recordGoal(contactGoals[link.protocol]);
  });
}
function offerAnalytics() {
  let choice = analyticsChoice();
  const toggle = $("#tracking");
  function showChoice() {
    if (!toggle) return;
    toggle.hidden = false;
    toggle.textContent =
      choice === "yes" ? "Отключить статистику" : "Разрешить статистику";
  }
  function updateChoice(value) {
    try {
      localStorage.setItem(consentKey, value);
    } catch {
      if (value === "yes") {
        alert("Чтобы разрешить статистику, включите хранение данных сайта.");
        return;
      }
    }
    if (choice === "yes") {
      location.reload();
      return;
    }
    choice = value;
    $("#privacyChoice")?.remove();
    if (choice === "yes") startAnalytics();
    showChoice();
  }
  if (toggle) {
    showChoice();
    toggle.onclick = () => updateChoice(choice === "yes" ? "no" : "yes");
  }
  if (choice === "yes") startAnalytics();
  if (!choice && !toggle) {
    const banner = document.createElement("aside");
    banner.id = "privacyChoice";
    banner.setAttribute("aria-label", "Статистика сайта");
    banner.innerHTML =
      'Разрешить Яндекс Метрике и Google Аналитике использовать cookie для статистики посещений и действий? <a href="/privacy/#statistics">Подробнее</a><div><button>Разрешить</button><button>Отказаться</button></div>';
    const [ok, no] = banner.querySelectorAll("button");
    ok.onclick = () => updateChoice("yes");
    no.onclick = () => updateChoice("no");
    document.body.append(banner);
  }
  window.addEventListener("storage", (e) => {
    if ((!e.key || e.key === consentKey) && analyticsChoice() !== choice)
      location.reload();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && analyticsChoice() !== choice) location.reload();
  });
}
offerAnalytics();

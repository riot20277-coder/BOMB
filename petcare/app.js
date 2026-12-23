"use strict";
const { ymd, hm, parse, addDays, addMonths, diffDays, tasksFor, vetDone, reminders, ics } = Logic;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => ymd(new Date());

/* ---------- storage ---------- */
const KEY = "petcare-v1";
const blank = () => ({ pets: [], feeds: [], cares: [], vets: [], log: [], notified: {} });
let S = blank();
const load = () => { try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { S = blank(); } };
load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch { load(); toast("Չհաջողվեց պահպանել. հիշողությունը լի է կամ արգելափակված է"); return false; }
}

/* ---------- words ---------- */
const MONTHS = ["հունվարի", "փետրվարի", "մարտի", "ապրիլի", "մայիսի", "հունիսի", "հուլիսի", "օգոստոսի", "սեպտեմբերի", "հոկտեմբերի", "նոյեմբերի", "դեկտեմբերի"];
const DAYS = ["կիրակի", "երկուշաբթի", "երեքշաբթի", "չորեքշաբթի", "հինգշաբթի", "ուրբաթ", "շաբաթ"];
const SPECIES = { dog: ["🐶", "Շուն"], cat: ["🐱", "Կատու"], bird: ["🦜", "Թռչուն"], rabbit: ["🐰", "Ճագար"], hamster: ["🐹", "Համստեր"], fish: ["🐠", "Ձուկ"], turtle: ["🐢", "Կրիա"], other: ["🐾", "Այլ"] };
const REPEAT = { once: "Մեկ անգամ", daily: "Ամեն օր", weekly: "Ամեն շաբաթ", monthly: "Ամեն ամիս" };
const VET = { vaccine: ["💉", "Պատվաստում"], visit: ["🩺", "Այց անասնաբույժի"] };
const ICON = { feed: "🥣", care: "🧼", vet: "🩺" };
const fmt = (s) => { const d = parse(s), y = d.getFullYear(); return `${d.getDate()} ${MONTHS[d.getMonth()]}${y === new Date().getFullYear() ? "" : " " + y}`; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function when(s) {
  const n = diffDays(today(), s);
  return n === 0 ? "Այսօր" : n === 1 ? "Վաղը" : n === -1 ? "Երեկ" : n < 0 ? `${-n} օր առաջ` : `${n} օրից`;
}
function age(p) {
  if (!p.birth) return "";
  const a = parse(p.birth), b = new Date();
  const m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
  if (m < 1) return "Մինչև 1 ամսական";
  if (m < 12) return `${m} ամսական`;
  return m % 12 && m < 36 ? `${Math.floor(m / 12)} տարեկան ${m % 12} ամսական` : `${Math.floor(m / 12)} տարեկան`;
}
const pet = (id) => S.pets.find((p) => p.id === id);
const avatar = (p, big = "") => `<span class="av ${big}" aria-hidden="true">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : (SPECIES[p.species] || SPECIES.other)[0]}</span>`;

/* ---------- views ---------- */
let view = { tab: "today", pet: null, filter: "", kind: "" };
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CHECK = svg('<path d="M5 13l4 4L19 7"/>');
const TABS = {
  today: ["Այսօր", svg('<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>')],
  pets: ["Կենդանիներ", svg('<path d="M12 12c-3 0-6 3.500-6 6 0 2 1.500 2.500 3 2.500 1.200 0 2-.5 3-.5s1.800.5 3 .5c1.500 0 3-.5 3-2.500 0-2.500-3-6-6-6z"/><circle cx="5" cy="10.500" r="1.500"/><circle cx="9.200" cy="6" r="1.700"/><circle cx="14.800" cy="6" r="1.700"/><circle cx="19" cy="10.500" r="1.500"/>')],
  remind: ["Հիշեցումներ", svg('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4"/>')],
  history: ["Պատմություն", svg('<path d="M4 12a8 8 0 108-8 8 8 0 00-7 4M4 4v4h4M12 8v4l3 2"/>')],
};

const petChips = () => S.pets.length < 2 ? "" : `<div class="chips" role="group" aria-label="Կենդանի">
  <button data-act="filter" data-id="" aria-pressed="${!view.filter}">Բոլորը</button>
  ${S.pets.map((p) => `<button data-act="filter" data-id="${p.id}" aria-pressed="${view.filter === p.id}">${esc(p.name)}</button>`).join("")}</div>`;

const taskRow = (t) => {
  const old = t.date < today();
  return `<li class="${t.done ? "done" : ""}">
  <span class="time ${t.late ? "late" : ""}">${t.time || "—"}</span>
  <div class="grow"><h3 class="title">${ICON[t.kind]} ${esc(t.title)}</h3>
    <p class="muted">${esc([pet(t.petId)?.name, t.sub].filter(Boolean).join(" · "))}</p>
    ${t.late ? `<p class="late">Ուշացած է${old ? `, ${fmt(t.date)}` : ""}</p>` : ""}</div>
  <button class="check" data-act="toggle" data-kind="${t.kind}" data-id="${t.ref}" data-date="${t.date}" data-time="${t.time}" aria-pressed="${t.done}" aria-label="Կատարված է՝ ${esc(t.title)}, ${esc(pet(t.petId)?.name)}">${CHECK}</button></li>`;
};

function viewToday() {
  const d = new Date();
  const all = tasksFor(S, today(), hm(d)).filter((t) => !view.filter || t.petId === view.filter);
  const open = all.filter((t) => !t.done), done = all.filter((t) => t.done);
  const soon = reminders(S, today()).filter((v) => v.active && v.days > 0 && (!view.filter || v.petId === view.filter));
  return `<div class="head"><div><p class="muted">${cap(DAYS[d.getDay()])}</p><h1>${fmt(today())}</h1></div></div>
  ${petChips()}
  ${all.length ? `<p>Կատարված է ${done.length}-ը ${all.length}-ից</p><div class="progress"><b style="width:${done.length / all.length * 100}%"></b></div>` : ""}
  ${soon.length ? `<h2>Մոտենում է</h2><ul class="list">${soon.map(vetRow).join("")}</ul>` : ""}
  <h2>Անելիքներ</h2>
  ${open.length ? `<ul class="list">${open.map(taskRow).join("")}</ul>`
    : `<p class="empty">${all.length ? "Այսօրվա բոլոր գործերն արված են։" : "Այսօր գործ չկա։ Կերակրման կամ խնամքի ժամերն ավելացրու կենդանու էջում։"}</p>`}
  ${done.length ? `<h2>Կատարված</h2><ul class="list">${done.map(taskRow).join("")}</ul>` : ""}`;
}

const viewWelcome = () => `<div class="welcome"><div class="art" aria-hidden="true">🐶🐱🐰</div>
  <h1>PetCare</h1><p>Կերակրում, խնամք, պատվաստումներ և այցեր անասնաբույժի՝ քո բոլոր կենդանիների համար մեկ տեղում։</p>
  <div class="stack"><button class="btn wide" data-act="edit" data-form="pet">Ավելացնել կենդանի</button>
  <button class="btn ghost wide" data-act="demo">Բացել օրինակով</button></div></div>`;

const viewPets = () => `<div class="head"><h1>Կենդանիներ</h1><button class="btn" data-act="edit" data-form="pet">Ավելացնել</button></div>
  <ul class="list">${S.pets.map((p) => `<li><button class="row" data-act="open" data-id="${p.id}">${avatar(p)}
    <span class="grow"><strong>${esc(p.name)}</strong><br><span class="muted">${esc([p.breed || SPECIES[p.species]?.[1], age(p)].filter(Boolean).join(" · "))}</span></span></button></li>`).join("")}</ul>`;

const editRow = (form, id, icon, title, sub, badge = "") => `<li><button class="row" data-act="edit" data-form="${form}" data-id="${id}">
  <span aria-hidden="true">${icon}</span><span class="grow"><strong>${esc(title)}</strong><br><span class="muted">${esc(sub)}</span></span>${badge}</button></li>`;

function vetRow(v) {
  const done = vetDone(S, v), n = diffDays(today(), v.date);
  return editRow("vet", v.id, VET[v.type][0], v.title,
    [view.pet ? "" : pet(v.petId)?.name, fmt(v.date), v.time, v.clinic].filter(Boolean).join(" · "),
    `<span class="badge ${!done && n < 0 ? "late" : ""}">${done ? "Կատարված" : when(v.date)}</span>`);
}

function viewPet(p) {
  const of = (k) => S[k].filter((x) => x.petId === p.id);
  const sec = (title, form, rows, empty) => `<div class="sec"><h2>${title}</h2><button class="link" data-act="edit" data-form="${form}">Ավելացնել</button></div>
    ${rows.length ? `<ul class="list">${rows.join("")}</ul>` : `<p class="empty">${empty}</p>`}`;
  const facts = [["Տեսակ", SPECIES[p.species]?.[1]], ["Ցեղատեսակ", p.breed], ["Տարիք", age(p)], ["Ծննդյան օր", p.birth && fmt(p.birth)],
    ["Սեռ", { m: "Արու", f: "Էգ" }[p.sex]], ["Քաշ", p.weight && `${p.weight} կգ`]].filter((f) => f[1]);
  return `<button class="link" data-act="back">← Կենդանիներ</button>
  <div class="pet">${avatar(p, "big")}<div class="grow"><h1>${esc(p.name)}</h1><button class="link" data-act="edit" data-form="pet" data-id="${p.id}">Խմբագրել պրոֆիլը</button></div></div>
  <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}${p.note ? `<div class="full"><dt>Նշումներ</dt><dd>${esc(p.note)}</dd></div>` : ""}</dl>
  ${sec("Սննդակարգ", "feed", of("feeds").map((f) => editRow("feed", f.id, "🥣", f.food, [f.amount, f.times.join(", ")].filter(Boolean).join(" · "))), "Գրիր՝ ինչ է ուտում, որքան և որ ժամերին։")}
  ${sec("Խնամք", "care", of("cares").map((c) => editRow("care", c.id, "🧼", c.title, [REPEAT[c.repeat], c.repeat === "daily" ? "" : c.repeat === "weekly" ? DAYS[parse(c.date).getDay()] : c.repeat === "monthly" ? `ամսի ${parse(c.date).getDate()}-ին` : fmt(c.date), c.time].filter(Boolean).join(" · "))), "Զբոսանք, լոգանք, սանրում, վանդակի մաքրում և այլն։")}
  ${sec("Պատվաստումներ և այցեր", "vet", of("vets").sort((a, b) => b.date.localeCompare(a.date)).map(vetRow), "Գրանցիր արված պատվաստումները և նշանակիր հաջորդ այցը։")}
  <button class="link" data-act="pethistory" data-id="${p.id}">Տեսնել խնամքի պատմությունը</button>`;
}

function viewRemind() {
  const list = reminders(S, today()).filter((v) => !view.filter || v.petId === view.filter);
  const perm = "Notification" in window ? Notification.permission : "none";
  const group = (t, a) => a.length ? `<h2>${t}</h2><ul class="list">${a.map(vetRow).join("")}</ul>` : "";
  return `<div class="head"><h1>Հիշեցումներ</h1><button class="btn" data-act="edit" data-form="vet">Ավելացնել</button></div>
  ${petChips()}
  ${perm === "default" ? `<div class="note"><p>Միացրու ծանուցումները, որ PetCare-ը հիշեցնի այցերի ու պատվաստումների մասին, երբ հավելվածը բաց է։</p><button class="btn" data-act="notify">Միացնել ծանուցումները</button></div>` : ""}
  ${perm === "denied" ? `<p class="note">Ծանուցումներն արգելված են բրաուզերի կարգավորումներում։ Կարող ես հիշեցումներն ավելացնել օրացույցում։</p>` : ""}
  ${group("Ժամկետն անցել է", list.filter((v) => v.days < 0))}
  ${group("Այսօր", list.filter((v) => v.days === 0))}
  ${group("Առաջիկա", list.filter((v) => v.days > 0))}
  ${list.length ? `<div class="note" style="margin-top:20px"><p>Հեռախոսի օրացույցը կհիշեցնի նաև այն ժամանակ, երբ PetCare-ը փակ է։</p><button class="btn" data-act="ics">Ավելացնել օրացույցում</button></div>`
    : `<p class="empty">Նշանակված այց կամ պատվաստում չկա։</p>`}`;
}

function viewHistory() {
  const items = S.log.filter((l) => (!view.filter || l.petId === view.filter) && (!view.kind || l.kind === view.kind)).sort((a, b) => b.at - a.at);
  const days = new Map();
  for (const l of items) { const d = ymd(new Date(l.at)); days.has(d) ? days.get(d).push(l) : days.set(d, [l]); }
  const kinds = { "": "Ամեն ինչ", feed: "Կերակրում", care: "Խնամք", vet: "Բժիշկ" };
  return `<div class="head"><h1>Պատմություն</h1></div>${petChips()}
  <div class="chips" role="group" aria-label="Տեսակ">${Object.entries(kinds).map(([k, v]) => `<button data-act="kind" data-id="${k}" aria-pressed="${view.kind === k}">${v}</button>`).join("")}</div>
  ${[...days].map(([d, ls]) => `<h2>${d === today() || d === addDays(today(), -1) ? when(d) : fmt(d)}</h2><ul class="list">${ls.map((l) => `<li>
    <span class="time">${l.noTime ? "—" : hm(new Date(l.at))}</span><div class="grow"><h3>${ICON[l.kind]} ${esc(l.title)}</h3><p class="muted">${esc([pet(l.petId)?.name, l.sub].filter(Boolean).join(" · "))}</p></div></li>`).join("")}</ul>`).join("")
    || `<p class="empty">Դեռ գրառում չկա։ Երբ գործը նշես կատարված, այն կհայտնվի այստեղ։</p>`}`;
}

function render() {
  if (view.pet && !pet(view.pet)) view.pet = null;
  if (view.filter && !pet(view.filter)) view.filter = "";
  const has = S.pets.length > 0;
  $("#app").innerHTML = !has ? viewWelcome()
    : view.tab === "today" ? viewToday()
    : view.tab === "pets" ? (view.pet ? viewPet(pet(view.pet)) : viewPets())
    : view.tab === "remind" ? viewRemind() : viewHistory();
  const n = reminders(S, today()).filter((v) => v.active).length;
  $("#tabs").hidden = !has;
  $("#tabs").style.display = has ? "" : "none";
  $("#tabs").innerHTML = Object.entries(TABS).map(([k, [name, icon]]) =>
    `<button data-act="tab" data-id="${k}" ${view.tab === k ? 'aria-current="page"' : ""}>${icon}${name}${k === "remind" && n ? `<i>${n}</i>` : ""}</button>`).join("");
}

/* ---------- forms ---------- */
const opts = (o) => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[1] : v]);
const petField = () => ({ k: "petId", label: "Կենդանի", type: "select", options: S.pets.map((p) => [p.id, p.name]) });
const FORMS = {
  pet: { store: "pets", title: ["Նոր կենդանի", "Խմբագրել պրոֆիլը"], init: () => ({ species: "dog", sex: "" }), fields: () => [
    { k: "photo", label: "Լուսանկար", type: "photo" },
    { k: "name", label: "Անուն", req: 1 },
    [{ k: "species", label: "Տեսակ", type: "select", options: opts(SPECIES) }, { k: "sex", label: "Սեռ", type: "select", options: [["", "Նշված չէ"], ["m", "Արու"], ["f", "Էգ"]] }],
    { k: "breed", label: "Ցեղատեսակ" },
    [{ k: "birth", label: "Ծննդյան օր", type: "date", max: today() }, { k: "weight", label: "Քաշ, կգ", type: "number" }],
    { k: "note", label: "Նշումներ (ալերգիա, չիպի համար…)", type: "textarea" }] },
  feed: { store: "feeds", title: ["Նոր կերակրում", "Խմբագրել կերակրումը"], init: () => ({ times: ["08:00"] }), fields: () => [
    petField(), { k: "food", label: "Կեր", req: 1 }, { k: "amount", label: "Չափաբաժին (օր.՝ 80 գ)" }, { k: "times", label: "Կերակրման ժամերը", type: "times" }] },
  care: { store: "cares", title: ["Նոր խնամքի գործ", "Խմբագրել գործը"], init: () => ({ repeat: "daily", date: today(), time: "" }), fields: () => [
    petField(), { k: "title", label: "Գործողություն", req: 1, list: ["Զբոսանք", "Լոգանք", "Սանրում", "Ճանկերի կտրում", "Ավազի փոխում", "Վանդակի մաքրում", "Մակաբույծների դեմ միջոց", "Դեղ"] },
    { k: "repeat", label: "Կրկնություն", type: "select", options: opts(REPEAT) },
    [{ k: "date", label: "Սկսած", type: "date", req: 1 }, { k: "time", label: "Ժամ", type: "time" }], { k: "note", label: "Նշում", type: "textarea" }] },
  vet: { store: "vets", title: ["Նոր պատվաստում կամ այց", "Խմբագրել գրառումը"], init: () => ({ type: "vaccine", date: today(), time: "", remind: 1, again: 0 }), fields: (o) => [
    petField(), { k: "type", label: "Տեսակ", type: "select", options: opts(VET) },
    { k: "title", label: "Անվանում", req: 1, list: ["Կատաղության պատվաստում", "Համալիր պատվաստում", "Տարեկան զննում", "Ատամների մաքրում"] },
    [{ k: "date", label: "Ամսաթիվ", type: "date", req: 1 }, { k: "time", label: "Ժամ", type: "time" }],
    { k: "clinic", label: "Կլինիկա կամ բժիշկ" },
    { k: "remind", label: "Հիշեցնել", type: "select", num: 1, options: [[0, "Նույն օրը"], [1, "1 օր առաջ"], [3, "3 օր առաջ"], [7, "1 շաբաթ առաջ"]] },
    { k: "again", label: "Կատարելուց հետո նշանակել հաջորդը", type: "select", num: 1, options: [[0, "Ոչ"], [1, "1 ամսից"], [6, "6 ամսից"], [12, "1 տարուց"]] },
    { k: "note", label: "Նշում", type: "textarea" },
    { k: "done", label: "Արդեն կատարված է", type: "check", value: !!o.id && vetDone(S, o) }] },
};
let cur = null; // the form that is open: { form, obj, photo }

const timeRow = (t) => `<div class="t"><input type="time" name="times" value="${esc(t)}" required aria-label="Ժամ"><button type="button" class="btn ghost" data-act="deltime" aria-label="Հեռացնել ժամը">✕</button></div>`;
function field(f, o) {
  if (Array.isArray(f)) return `<div class="two">${f.map((x) => field(x, o)).join("")}</div>`;
  const v = o[f.k] ?? "", req = f.req ? "required" : "";
  if (f.type === "times") return `<fieldset class="f"><legend>${f.label}</legend><div id="times">${v.map(timeRow).join("")}</div><button type="button" class="link" data-act="addtime">Ավելացնել ժամ</button></fieldset>`;
  if (f.type === "check") return `<label class="f ck"><input type="checkbox" name="${f.k}" ${f.value ? "checked" : ""}><span>${f.label}</span></label>`;
  let c;
  if (f.type === "select") c = `<select name="${f.k}">${f.options.map(([k, n]) => `<option value="${esc(k)}" ${String(k) === String(v) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
  else if (f.type === "textarea") c = `<textarea name="${f.k}" rows="2">${esc(v)}</textarea>`;
  else if (f.type === "photo") c = `<input type="file" accept="image/*" id="photo">`;
  else c = `<input name="${f.k}" type="${f.type || "text"}" value="${esc(v)}" ${req} ${f.max ? `max="${f.max}"` : ""} ${f.type === "number" ? 'min="0" step="any" inputmode="decimal"' : ""} ${f.list ? `list="l-${f.k}"` : ""} autocomplete="off">${f.list ? `<datalist id="l-${f.k}">${f.list.map((x) => `<option value="${x}">`).join("")}</datalist>` : ""}`;
  return `<label class="f"><span>${f.label}</span>${c}</label>`;
}
function openForm(form, id) {
  const F = FORMS[form], old = id && S[F.store].find((x) => x.id === id);
  const obj = old ? { ...old } : { petId: view.pet || view.filter || S.pets[0]?.id, ...F.init() };
  cur = { form, obj };
  $("#dlg").innerHTML = `<form><h1 id="dlg-title">${F.title[old ? 1 : 0]}</h1>${F.fields(obj).map((f) => field(f, obj)).join("")}
    <div class="acts">${old ? '<button type="button" class="btn danger" data-act="del">Ջնջել</button>' : ""}<button type="button" class="btn ghost" data-act="close">Չեղարկել</button><button class="btn">Պահպանել</button></div></form>`;
  $("#dlg").showModal();
}
// Photos are shrunk before saving, because browser storage is small
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement("canvas");
    c.width = c.height = 320;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 320, 320);
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320);
    return c.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}
$("#dlg").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!cur || cur.busy) return;
  const { form, obj } = cur, F = FORMS[form], fd = new FormData(e.target), isNew = !obj.id;
  for (const f of F.fields(obj).flat()) {
    if (f.type === "photo" || f.type === "check") continue;
    if (f.type === "times") { obj.times = [...new Set(fd.getAll("times"))].sort(); continue; }
    const v = String(fd.get(f.k) ?? "").trim();
    if (f.req && !v) { toast(`Լրացրու «${f.label}» դաշտը`); return; }
    obj[f.k] = f.num ? Number(v) : v;
  }
  if (form === "feed" && !obj.times.length) { toast("Ավելացրու գոնե մեկ ժամ"); return; }
  const file = $("#photo")?.files[0];
  if (file) {
    cur.busy = true;
    try { obj.photo = await shrink(file); } catch { toast("Այս լուսանկարը չի բացվում, ընտրիր ուրիշը"); return; } finally { if (cur) cur.busy = false; }
  }
  if (isNew) { obj.id = uid(); S[F.store].push(obj); }
  else S[F.store] = S[F.store].map((x) => (x.id === obj.id ? obj : x));
  if (form === "vet") {
    const was = vetDone(S, obj), now = fd.has("done");
    if (now && was) S.log = S.log.map((l) => (l.ref === obj.id ? { ...entry("vet", obj, obj.date, obj.time, l.at), nextId: l.nextId } : l));
    else if (now) complete("vet", obj, obj.date, obj.time, true);
    else if (was) undo(obj.id);
  }
  if (!save()) return;
  if (form === "pet" && isNew) view = { ...view, tab: "pets", pet: obj.id };
  $("#dlg").close(); render(); toast("Պահպանված է"); checkNotify();
});
function removeCurrent() {
  const { form, obj } = cur;
  if (!confirm(form === "pet" ? `Ջնջե՞լ ${obj.name}-ի պրոֆիլը և ամբողջ պատմությունը։` : "Ջնջե՞լ այս գրառումը։")) return;
  if (form === "pet") {
    S.pets = S.pets.filter((p) => p.id !== obj.id);
    for (const k of ["feeds", "cares", "vets", "log"]) S[k] = S[k].filter((x) => x.petId !== obj.id);
  } else S[FORMS[form].store] = S[FORMS[form].store].filter((x) => x.id !== obj.id); // history stays
  if (save()) { $("#dlg").close(); render(); toast("Ջնջված է"); }
}

/* ---------- marking things done ---------- */
const entry = (kind, item, date, time, at) => ({ id: uid(), petId: item.petId, kind, ref: item.id, date, time: time || "", at,
  title: item.food || item.title, sub: item.amount || item.clinic || item.note || "" });
function complete(kind, item, date, time, atSchedule) {
  let at = Date.now(), noTime = false;
  if (atSchedule && date < today()) { const d = parse(date), [h, m] = (time || "12:00").split(":"); d.setHours(h, m); at = d.getTime(); noTime = !time; }
  const l = { ...entry(kind, item, date, time, at), noTime };
  if (kind === "vet" && item.again) {
    const next = { ...item, id: uid(), date: addMonths(date, item.again), time: "" };
    S.vets.push(next); l.nextId = next.id;
  }
  S.log.push(l);
}
function undo(ref, date, time) {
  const l = S.log.find((x) => x.ref === ref && (date === undefined || (x.date === date && x.time === time)));
  if (!l) return;
  S.log = S.log.filter((x) => x !== l);
  if (l.nextId && !S.log.some((x) => x.ref === l.nextId)) S.vets = S.vets.filter((v) => v.id !== l.nextId);
}

/* ---------- reminders ---------- */
async function checkNotify() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const due = reminders(S, today()).filter((v) => v.active && S.notified[v.id] !== `${v.date}/${today()}`);
  if (!due.length) return;
  for (const v of due) S.notified[v.id] = `${v.date}/${today()}`; // at most once a day each
  if (!save()) return;
  const reg = await navigator.serviceWorker?.getRegistration();
  for (const v of due) {
    const o = { body: [when(v.date), v.time, v.clinic].filter(Boolean).join(" · "), icon: "icon-192.png", tag: v.id };
    const title = `${pet(v.petId)?.name}. ${v.title}`;
    try { reg ? await reg.showNotification(title, o) : new Notification(title, o); } catch { /* unsupported here; the in-app list still shows it */ }
  }
}
function downloadIcs() {
  const list = reminders(S, today()).filter((v) => v.days >= 0 && (!view.filter || v.petId === view.filter));
  if (!list.length) return toast("Առաջիկա այցեր չկան");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics(list, (id) => pet(id)?.name || "")], { type: "text/calendar" }));
  a.download = "petcare.ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

/* ---------- sample data ---------- */
function demo() {
  const T = today(), a = uid(), b = uid(), D = (n) => addDays(T, n);
  S = { ...blank(),
    pets: [{ id: a, name: "Ռեքս", species: "dog", sex: "m", breed: "Լաբրադոր", birth: addMonths(T, -40), weight: "28", note: "Ալերգիա հավի մսից" },
      { id: b, name: "Փիսո", species: "cat", sex: "f", breed: "Վանա կատու", birth: addMonths(T, -14), weight: "3.8", note: "" }],
    feeds: [{ id: uid(), petId: a, food: "Չոր կեր", amount: "250 գ", times: ["08:00", "19:00"] }, { id: uid(), petId: b, food: "Պաշտետ", amount: "80 գ", times: ["09:00", "20:00"] }],
    cares: [{ id: uid(), petId: a, title: "Զբոսանք", repeat: "daily", date: T, time: "18:30", note: "" }, { id: uid(), petId: a, title: "Լոգանք", repeat: "monthly", date: D(5), time: "", note: "" },
      { id: uid(), petId: b, title: "Ավազի փոխում", repeat: "weekly", date: T, time: "12:00", note: "" }],
    vets: [{ id: uid(), petId: a, type: "vaccine", title: "Կատաղության պատվաստում", date: D(2), time: "11:30", clinic: "", remind: 3, again: 12, note: "" },
      { id: uid(), petId: b, type: "visit", title: "Տարեկան զննում", date: D(12), time: "15:00", clinic: "", remind: 1, again: 12, note: "" }] };
  const old = { id: uid(), petId: b, type: "vaccine", title: "Համալիր պատվաստում", date: D(-60), time: "14:00", clinic: "", remind: 1, again: 0, note: "" };
  S.vets.push(old); complete("vet", old, old.date, old.time, true);
}

/* ---------- events ---------- */
let toastT;
function toast(m) {
  const t = $("#toast"), host = $("#dlg").open ? $("#dlg") : document.body; // a modal dialog covers the rest of the page
  host.append(t); t.textContent = m; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600);
}
$("#dlg").addEventListener("close", () => { document.body.append($("#toast")); cur = null; });
const go = (v) => { view = { ...view, ...v }; render(); scrollTo(0, 0); };
const ACT = {
  tab: (d) => go({ tab: d.id, pet: null }),
  open: (d) => go({ pet: d.id }),
  back: () => go({ pet: null }),
  filter: (d) => { view.filter = d.id; render(); },
  kind: (d) => { view.kind = d.id; render(); },
  pethistory: (d) => go({ tab: "history", pet: null, filter: d.id }),
  edit: (d) => openForm(d.form, d.id),
  close: () => $("#dlg").close(),
  del: removeCurrent,
  addtime: () => $("#times").insertAdjacentHTML("beforeend", timeRow("")),
  deltime: (d, b) => b.parentNode.remove(),
  demo: () => { demo(); if (save()) go({ tab: "today", pet: null }); },
  ics: downloadIcs,
  notify: async () => { await Notification.requestPermission(); render(); checkNotify(); },
  toggle: (d) => {
    const store = { feed: "feeds", care: "cares", vet: "vets" }[d.kind], item = S[store].find((x) => x.id === d.id);
    if (S.log.some((l) => l.ref === d.id && l.date === d.date && l.time === d.time)) undo(d.id, d.date, d.time);
    else complete(d.kind, item, d.date, d.time);
    save(); render();
    $(`.check[data-id="${d.id}"][data-date="${d.date}"][data-time="${d.time}"]`)?.focus({ preventScroll: true });
  },
};
document.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b) ACT[b.dataset.act](b.dataset, b); });
addEventListener("storage", (e) => { if (e.key === KEY) { load(); render(); } });
const tick = () => { if (!document.hidden) { if (!$("#dlg").open) render(); checkNotify(); } };
setInterval(tick, 6e4);
document.addEventListener("visibilitychange", tick);

render();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").then(checkNotify, () => {});
navigator.storage?.persist?.();

/* ==========================================================================
   BOMB FOOD — app logic: i18n, menu, cart, checkout
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
    },
  };

  const ITEMS = Object.fromEntries(MENU.map((i) => [i.id, i]));
  const LANGS = ["hy", "ru", "en"];

  const state = {
    lang: LANGS.includes(store.get("bf_lang")) ? store.get("bf_lang") : "hy",
    cart: (store.get("bf_cart", []) || []).filter((l) => {
      const item = ITEMS[l.id];
      if (!item || !(l.qty > 0)) return false;
      return item.options ? item.options.some((o) => o.id === l.opt) : !l.opt;
    }),
    type: "delivery",
    query: "",
    // account (see auth.js): saved details and points balance of the logged-in customer
    profile: null,
    points: 0,
    usePoints: false,
    cat: "popular",
    // wheel of fortune result for the current order: { pct, at } or null
    spin: (() => {
      const s = store.get("bf_spin", null);
      return s && CONFIG.wheel.slices.includes(s.pct) ? s : null;
    })(),
  };

  /* ---------------- helpers ---------------- */
  const t = (key, vars = {}) => {
    const s = I18N[state.lang][key] ?? I18N.en[key] ?? key;
    return typeof s === "string" ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "") : s;
  };
  const L = (obj) => (obj ? obj[state.lang] ?? obj.en : "");
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " " + CONFIG.currency;
  const keyOf = (id, opt) => (opt ? `${id}:${opt}` : id);
  const optOf = (item, optId) => item.options?.find((o) => o.id === optId);
  const priceOf = (item, optId) => (item.options ? (optOf(item, optId) || item.options[0]).price : item.price);
  const minPrice = (item) => (item.options ? Math.min(...item.options.map((o) => o.price)) : item.price);

  const media = (item, cls = "") =>
    item.img
      ? `<img src="${item.img}" alt="${L(item.name)}" loading="lazy" ${item.imgStyle ? `style="${item.imgStyle}"` : ""}>`
      : `<div class="ph ${cls}"><span>${item.emoji || "🍽️"}</span></div>`;

  const badge = (item) => (item.badge ? `<span class="badge badge--${item.badge}">${t("badge." + item.badge)}</span>` : "");

  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ICON_PLUS = `<svg viewBox="0 0 24 24"><path d="M11 5h2v14h-2zM5 11h14v2H5z"/></svg>`;

  /* ---------------- open / closed ---------------- */
  function yerevanNow() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: CONFIG.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date());
    const get = (type) => +parts.find((p) => p.type === type).value;
    return { h: get("hour"), m: get("minute") };
  }
  const mins = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const isOpen = () => {
    const { h, m } = yerevanNow();
    const now = h * 60 + m;
    return now >= mins(CONFIG.openTime) && now < mins(CONFIG.closeTime);
  };

  function renderStatus() {
    const el = $("#status");
    const open = isOpen();
    el.classList.toggle("is-open", open);
    el.classList.toggle("is-closed", !open);
    el.querySelector("span").textContent = open
      ? `${t("status.open")} · ${t("status.closesAt", { t: CONFIG.closeTime })}`
      : `${t("status.closed")} · ${t("status.opensAt", { t: CONFIG.openTime })}`;
  }

  /* ---------------- i18n ---------------- */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$(".lang button").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === state.lang));
    $$(".js-address").forEach((el) => { el.textContent = L(CONFIG.address); });

    const words = t("marquee");
    $("#marquee").innerHTML = [...words, ...words, ...words, ...words].map((w) => `<span>${w}</span>`).join("");

    $("#deliveryTerms").innerHTML = [
      t("delivery.fee", { fee: fmt(CONFIG.deliveryFee) }),
      t("delivery.free", { x: fmt(CONFIG.freeDeliveryFrom) }),
      t("delivery.min", { x: fmt(CONFIG.minOrder) }),
    ].map((s) => `<span>${s}</span>`).join("");


    renderStatus();
    renderChips();
    renderMenu();
    renderCart();
    if ($("#checkoutModal").classList.contains("is-open")) renderCheckoutSummary();
    renderWheelModal();
    renderWheelTag();
  }

  /* ---------------- static bits ---------------- */
  function initStatic() {
    $$(".js-phone").forEach((el) => { el.textContent = CONFIG.phoneDisplay; });
    $$(".js-tel, #heroCall, #headerCall").forEach((el) => { el.href = `tel:${CONFIG.phone}`; });
    $$(".js-insta").forEach((el) => { el.href = CONFIG.instagram; });
    const q = encodeURIComponent(CONFIG.mapQuery);
    $("#map").src = `https://maps.google.com/maps?q=${q}&z=16&output=embed`;
    $("#routeBtn").href = `https://www.google.com/maps/dir/?api=1&destination=${q}`;
    if (CONFIG.yandexEats) { $("#yandexBtn").href = CONFIG.yandexEats; $("#yandexBtn").hidden = false; }
    $("#year").textContent = new Date().getFullYear();
    $$("[data-wheel]").forEach((el) => { el.innerHTML = wheelSVG(); });
    $$("[data-lights]").forEach(buildLights);
    restWheel();
  }

  /* ---------------- menu ---------------- */
  const POPULAR = { id: "popular", icon: "🔥" };
  const itemsOf = (cat) =>
    cat === "popular" ? MENU.filter((i) => i.badge === "hit" || i.badge === "new") : MENU.filter((i) => i.cat === cat);

  function renderChips() {
    const active = state.query ? "" : state.cat;
    $("#chips").innerHTML = [POPULAR, ...CATEGORIES].map((c) => {
      const label = c.id === "popular" ? t("menu.popular") : L(c.name);
      return `<button class="chip${c.id === active ? " is-active" : ""}" data-cat="${c.id}"><span>${c.icon}</span>${label}<em>${itemsOf(c.id).length}</em></button>`;
    }).join("");
  }

  // highlight one chip without rebuilding the row (used while scrolling)
  function setActiveChip(cat) {
    if (state.cat === cat && $(".chip.is-active")?.dataset.cat === cat) return;
    state.cat = cat;
    $$(".chip").forEach((c) => c.classList.toggle("is-active", c.dataset.cat === cat));
    const active = $(".chip.is-active");
    if (active) {
      const box = $("#chips");
      box.scrollTo({ left: active.offsetLeft - box.clientWidth / 2 + active.clientWidth / 2, behavior: "smooth" });
    }
  }

  function matches(item, q) {
    if (!q) return true;
    const hay = [...Object.values(item.name), ...Object.values(item.desc)].join(" ").toLowerCase();
    return hay.includes(q);
  }

  function cardFoot(item) {
    if (item.options) {
      return `<span class="price"><small>${t("menu.from")}</small>${fmt(minPrice(item))}</span>
        <button class="add" data-open-item="${item.id}" aria-label="${t("menu.add")}">${ICON_PLUS}</button>`;
    }
    const line = state.cart.find((l) => l.key === item.id);
    const control = line
      ? `<div class="stepper"><button data-qty="${line.key}" data-delta="-1" aria-label="-">−</button><span>${line.qty}</span><button data-qty="${line.key}" data-delta="1" aria-label="+">+</button></div>`
      : `<button class="add" data-add="${item.id}" aria-label="${t("menu.add")}">${ICON_PLUS}</button>`;
    return `<span class="price">${fmt(item.price)}</span>${control}`;
  }

  const cardHTML = (item, n) => `
    <article class="card" data-card="${item.id}" style="--i:${Math.min(n, 8)}">
      <div class="card__media">${badge(item)}${media(item)}</div>
      <div class="card__body">
        <h4 class="card__name">${L(item.name)}</h4>
        <p class="card__desc">${L(item.desc)}</p>
        <div class="card__foot">${cardFoot(item)}</div>
      </div>
    </article>`;

  /* The whole menu on one page: Hits first, then every category in order.
     The chips jump to a section; while scrolling, the chip of the section on screen lights up. */
  function renderMenu() {
    const q = state.query.trim().toLowerCase();
    const list = $("#menuList");
    if (q) {
      const items = MENU.filter((i) => matches(i, q));
      list.innerHTML = items.length
        ? `<div class="menu__grid menu__grid--search">${items.map(cardHTML).join("")}</div>`
        : `<p class="menu__empty">🔍 ${t("menu.empty")}</p>`;
      return;
    }
    list.innerHTML = [POPULAR, ...CATEGORIES].map((c) => {
      const items = itemsOf(c.id);
      if (!items.length) return "";
      const label = c.id === "popular" ? t("menu.popular") : L(c.name);
      const fx = FX[c.id] || FX.default;
      return `<section class="menu-cat${seenCats.has(c.id) ? " is-in" : ""}" id="cat-${c.id}" data-cat-sec="${c.id}">
        <div class="food-fx" aria-hidden="true"></div>
        <header class="menu-cat__head">
          <span class="menu-cat__icon menu-cat__icon--${fx.idle}" aria-hidden="true">${c.icon}</span>
          <h3 class="menu-cat__title">${label}</h3>
          <em class="menu-cat__count">${items.length}</em>
        </header>
        <div class="menu__grid">${items.map(cardHTML).join("")}</div>
      </section>`;
    }).join("");
    observeCats();
  }

  function refreshCardFoots() {
    $$("[data-card]").forEach((card) => {
      const item = ITEMS[card.dataset.card];
      if (!item.options) card.querySelector(".card__foot").innerHTML = cardFoot(item);
    });
  }

  const barOffset = () => $(".header").offsetHeight + $("#menuBar").offsetHeight + 8;
  let spyLockUntil = 0;
  let jumpTarget = null;
  let jumpTimer;

  function selectCat(cat) {
    const hadQuery = !!state.query;
    state.query = "";
    $("#search").value = "";
    if (hadQuery) { renderMenu(); }
    renderChips();
    setActiveChip(cat);
    const sec = $(`#cat-${cat}`);
    if (!sec) return;
    // while the page glides to the section, the chips and the other sections' animations stay quiet
    jumpTarget = cat;
    spyLockUntil = Date.now() + 2500;
    const done = () => { spyLockUntil = 0; jumpTarget = null; spyCats(); };
    clearTimeout(jumpTimer);
    jumpTimer = setTimeout(done, 2500);
    window.addEventListener("scrollend", () => { clearTimeout(jumpTimer); done(); }, { once: true });
    window.scrollTo({ top: window.scrollY + sec.getBoundingClientRect().top - barOffset(), behavior: REDUCED ? "auto" : "smooth" });
    foodBurst(sec, true);
  }

  // which section is under the sticky bar right now
  function spyCats() {
    if (state.query || Date.now() < spyLockUntil) return;
    const line = barOffset() + 40;
    let current = null;
    for (const sec of $$("[data-cat-sec]")) {
      if (sec.getBoundingClientRect().top <= line) current = sec.dataset.catSec; else break;
    }
    setActiveChip(current || "popular");
  }

  /* ---------------- food animations ----------------
     Every time a category comes on screen (or its chip is tapped) its food plays across the section top:
     pizzas roll and spin, shawarmas drop and bounce, fire and beer bubbles rise. */
  const FX = {
    popular:    { emo: ["🔥", "💥", "⭐"], move: "rise", idle: "flame" },
    shawarma:   { emo: ["🌯"], move: "drop", idle: "wobble" },
    combo:      { emo: ["💥", "🌯", "🍺", "🍢"], move: "boom", idle: "pulse" },
    pizza:      { emo: ["🍕"], move: "roll", idle: "spin" },
    lahmajo:    { emo: ["🫓"], move: "roll", idle: "spin" },
    khachapuri: { emo: ["🥚", "🧀"], move: "drop", idle: "wobble" },
    grill:      { emo: ["🔥", "🍖", "🥩"], move: "rise", idle: "flame" },
    tonir:      { emo: ["🍗"], move: "drop", idle: "wobble" },
    fish:       { emo: ["🐟", "🫧"], move: "swim", idle: "swim" },
    sets:       { emo: ["🎉", "🍕", "🌯", "🍖"], move: "boom", idle: "pulse" },
    snacks:     { emo: ["🍟"], move: "drop", idle: "wobble" },
    hotdog:     { emo: ["🌭", "🍔"], move: "drop", idle: "wobble" },
    salads:     { emo: ["🥗", "🥒", "🍅", "🥬"], move: "drop", idle: "wobble" },
    sauces:     { emo: ["🥫", "🌶️"], move: "drop", idle: "wobble" },
    drinks:     { emo: ["🍺", "🫧"], move: "rise", idle: "tilt" },
    default:    { emo: ["🍽️"], move: "drop", idle: "wobble" },
  };
  const seenCats = new Set();
  const lastBurst = {};
  let catObserver = null;

  function observeCats() {
    if (!catObserver) {
      catObserver = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const sec = e.target;
          seenCats.add(sec.dataset.catSec);
          sec.classList.add("is-in");
          if (!jumpTarget || jumpTarget === sec.dataset.catSec) foodBurst(sec);
        });
      }, { rootMargin: "-25% 0px -45% 0px" });
    }
    catObserver.disconnect();
    $$("[data-cat-sec]").forEach((sec) => catObserver.observe(sec));
  }

  function foodBurst(sec, force = false) {
    if (REDUCED || !sec) return;
    const id = sec.dataset.catSec;
    const now = Date.now();
    if (!force && now - (lastBurst[id] || 0) < 6000) return;
    if (force && now - (lastBurst[id] || 0) < 1200) return;
    lastBurst[id] = now;
    const fx = FX[id] || FX.default;
    const layer = sec.querySelector(".food-fx");
    const W = layer.clientWidth;
    const H = layer.clientHeight;
    const n = W < 600 ? 7 : 12;
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n; i++) {
      const el = document.createElement("i");
      el.textContent = fx.emo[i % fx.emo.length];
      const size = rnd(26, W < 600 ? 44 : 60);
      el.style.fontSize = size + "px";
      layer.appendChild(el);
      const delay = i * rnd(60, 120);
      const x = rnd(0, W - size);
      let frames;
      let dur = rnd(1400, 2200);
      switch (fx.move) {
        case "roll": { // roll across the section, spinning like a wheel
          const dir = i % 2 ? 1 : -1;
          const y = rnd(0, H - size);
          const from = dir > 0 ? -size - rnd(0, 200) : W + rnd(0, 200);
          const to = dir > 0 ? W + size : -size * 2;
          frames = [
            { transform: `translate(${from}px, ${y}px) rotate(0deg) scale(.6)`, opacity: 0 },
            { opacity: 1, offset: 0.12 },
            { transform: `translate(${(from + to) / 2}px, ${y - 20}px) rotate(${dir * 540}deg) scale(1.1)`, offset: 0.5 },
            { opacity: 1, offset: 0.88 },
            { transform: `translate(${to}px, ${y}px) rotate(${dir * 1080}deg) scale(.7)`, opacity: 0 },
          ];
          dur = rnd(1800, 2600);
          break;
        }
        case "rise": { // float up like flames / bubbles, wiggling
          const sway = rnd(-40, 40);
          frames = [
            { transform: `translate(${x}px, ${H}px) scale(.4) rotate(0deg)`, opacity: 0 },
            { transform: `translate(${x + sway}px, ${H * 0.55}px) scale(1.1) rotate(${sway / 3}deg)`, opacity: 1, offset: 0.35 },
            { transform: `translate(${x - sway}px, ${H * 0.2}px) scale(1) rotate(${-sway / 3}deg)`, opacity: 1, offset: 0.7 },
            { transform: `translate(${x}px, ${-size}px) scale(.6) rotate(0deg)`, opacity: 0 },
          ];
          break;
        }
        case "boom": { // burst out of the icon in every direction
          const ang = rnd(-Math.PI * 0.95, -Math.PI * 0.05);
          const dist = rnd(120, Math.max(200, W * 0.45));
          const ox = 24;
          const oy = H * 0.55;
          frames = [
            { transform: `translate(${ox}px, ${oy}px) scale(.2) rotate(0deg)`, opacity: 0 },
            { transform: `translate(${ox + Math.cos(ang) * dist * 0.7}px, ${oy + Math.sin(ang) * dist * 0.5}px) scale(1.2) rotate(${rnd(-200, 200)}deg)`, opacity: 1, offset: 0.4 },
            { transform: `translate(${ox + Math.abs(Math.cos(ang)) * dist * 1.6}px, ${H}px) scale(.8) rotate(${rnd(-400, 400)}deg)`, opacity: 0 },
          ];
          break;
        }
        case "swim": { // swim across in a wave
          const y = rnd(0, H - size);
          frames = [
            { transform: `translate(${-size}px, ${y}px) scaleX(-1)`, opacity: 0 },
            { transform: `translate(${W * 0.25}px, ${y - 18}px) scaleX(-1)`, opacity: 1, offset: 0.25 },
            { transform: `translate(${W * 0.5}px, ${y + 18}px) scaleX(-1)`, offset: 0.5 },
            { transform: `translate(${W * 0.75}px, ${y - 18}px) scaleX(-1)`, opacity: 1, offset: 0.75 },
            { transform: `translate(${W + size}px, ${y}px) scaleX(-1)`, opacity: 0 },
          ];
          dur = rnd(2200, 3200);
          break;
        }
        default: { // drop from above, bounce, then fade
          const rot = rnd(-35, 35);
          const floor = H - size - rnd(0, 20);
          frames = [
            { transform: `translate(${x}px, ${-size * 1.5}px) rotate(${-rot}deg)`, opacity: 0, easing: "cubic-bezier(.5,0,1,.6)" },
            { transform: `translate(${x}px, ${floor}px) rotate(${rot}deg) scale(1.15, .85)`, opacity: 1, offset: 0.38, easing: "cubic-bezier(0,.4,.5,1)" },
            { transform: `translate(${x}px, ${floor - 50}px) rotate(${rot / 2}deg) scale(.95, 1.05)`, offset: 0.55, easing: "cubic-bezier(.5,0,1,.6)" },
            { transform: `translate(${x}px, ${floor}px) rotate(${rot}deg) scale(1.08, .92)`, offset: 0.7 },
            { transform: `translate(${x}px, ${floor}px) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.85 },
            { transform: `translate(${x}px, ${floor + 10}px) rotate(${rot}deg) scale(.6)`, opacity: 0 },
          ];
        }
      }
      el.animate(frames, { duration: dur, delay, easing: fx.move === "drop" ? undefined : "ease-in-out", fill: "both" })
        .onfinish = () => el.remove();
    }
    const icon = sec.querySelector(".menu-cat__icon");
    icon?.animate([{ scale: 1 }, { scale: 1.45, rotate: "-12deg" }, { scale: 1 }], { duration: 600, easing: "cubic-bezier(.34,1.56,.64,1)" });
  }

  /* ---------------- reveal ---------------- */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); revealObserver.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  function observeReveal() { $$(".reveal:not(.is-in)").forEach((el) => revealObserver.observe(el)); }

  /* ---------------- cart ---------------- */
  const subtotal = () => state.cart.reduce((s, l) => s + priceOf(ITEMS[l.id], l.opt) * l.qty, 0);
  const count = () => state.cart.reduce((s, l) => s + l.qty, 0);
  const deliveryFee = (sub = subtotal()) =>
    state.type === "pickup" || sub >= CONFIG.freeDeliveryFrom || sub === 0 ? 0 : CONFIG.deliveryFee;
  const belowMin = () => state.type === "delivery" && subtotal() < CONFIG.minOrder;
  const discount = (sub = subtotal()) =>
    state.spin && sub >= CONFIG.wheel.minOrder ? Math.round((sub * state.spin.pct) / 100) : 0;
  /* ---------------- loyalty points (logged-in customers, see auth.js) ---------------- */
  const Auth = window.BFAuth;
  const loggedIn = () => !!Auth?.user;
  // points the customer chose to use on this order
  const pointsSpend = (sub = subtotal()) =>
    state.usePoints && loggedIn() && state.points ? Auth.spendable(state.points, sub - discount(sub)) : 0;
  // points this order will earn (on the food the customer actually pays for)
  const pointsEarn = (sub = subtotal()) => (Auth ? Auth.earnFor(sub - discount(sub) - pointsSpend(sub)) : 0);
  const grandTotal = (sub = subtotal()) => sub - discount(sub) - pointsSpend(sub) + deliveryFee(sub);

  /* ---------------- wheel of fortune ----------------
     The customer spins the big wheel at the top of the page (no order needed).
     The won discount is saved and applies automatically once the cart reaches CONFIG.wheel.minOrder. */
  const WHEEL_COLORS = { 10: ["#0a0a0a", "#ffffff"], 20: ["#e21f26", "#ffffff"], 30: ["#ffffff", "#e21f26"], 50: ["#ffc21a", "#0a0a0a"] };
  const SPIN_MS = REDUCED ? 1800 : 7000;
  const BULBS = 16;
  let spinning = false;
  let audio = null;

  function wheelSVG() {
    const S = CONFIG.wheel.slices;
    const step = 360 / S.length;
    const R = 100;
    const pt = (a, r = R) => {
      const rad = (a * Math.PI) / 180;
      return [(r * Math.sin(rad)).toFixed(2), (-r * Math.cos(rad)).toFixed(2)];
    };
    const parts = S.map((p, i) => {
      const a0 = i * step;
      const [bg, fg] = WHEEL_COLORS[p] || WHEEL_COLORS[10];
      return `<path d="M0 0 L${pt(a0).join(" ")} A${R} ${R} 0 0 1 ${pt(a0 + step).join(" ")} Z" fill="${bg}"/>
        <g transform="rotate(${a0 + step / 2})"><text transform="translate(0 -58) rotate(-90)" fill="${fg}" text-anchor="middle" dominant-baseline="central"
          font-family="Unbounded, 'Arial Black', sans-serif" font-weight="900" font-size="${p === 50 ? 22 : 19}">−${p}%</text>
          ${p === 50 ? `<text transform="translate(0 -88)" text-anchor="middle" dominant-baseline="central" font-size="11">⭐</text>` : ""}</g>`;
    }).join("");
    const lines = S.map((_, i) => {
      const [x, y] = pt(i * step);
      return `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="rgba(0,0,0,.4)" stroke-width="1.5"/>`;
    }).join("");
    const pegs = S.map((_, i) => {
      const [x, y] = pt(i * step, 95);
      return `<circle cx="${x}" cy="${y}" r="2.6" fill="#ffc21a" stroke="#0a0a0a" stroke-width="1"/>`;
    }).join("");
    return `<svg viewBox="-100 -100 200 200" aria-hidden="true">${parts}${lines}${pegs}</svg>`;
  }

  function buildLights(el) {
    el.innerHTML = Array.from({ length: BULBS }, (_, i) => {
      const a = (i / BULBS) * Math.PI * 2;
      return `<i style="left:${(50 + 46.5 * Math.sin(a)).toFixed(2)}%;top:${(50 - 46.5 * Math.cos(a)).toFixed(2)}%"></i>`;
    }).join("");
  }

  function pickPct() {
    const entries = Object.entries(CONFIG.wheel.chances);
    let r = Math.random() * entries.reduce((s, [, w]) => s + w, 0);
    for (const [p, w] of entries) { r -= w; if (r < 0) return +p; }
    return +entries[0][0];
  }

  // rotation (deg, clockwise, 0..360) that puts a sector with this discount under the top pointer
  function angleFor(pct, jitter = 0) {
    const S = CONFIG.wheel.slices;
    const step = 360 / S.length;
    const idx = S.map((p, i) => (p === pct ? i : -1)).filter((i) => i >= 0);
    const i = idx[Math.floor(Math.random() * idx.length)];
    return (((360 - (i * step + step / 2) + jitter) % 360) + 360) % 360;
  }

  function currentAngle(el) {
    const m = getComputedStyle(el).transform;
    if (!m || m === "none") return 0;
    const [a, b] = m.slice(m.indexOf("(") + 1, -1).split(",").map(Number);
    return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  }

  /* tiny sounds made in the browser (no files): a tick for every sector and a short fanfare */
  function sound(kind) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      const notes = kind === "win" ? [[660, 0], [880, 0.12], [1320, 0.24]] : [[1500, 0]];
      notes.forEach(([freq, at]) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = kind === "win" ? "triangle" : "square";
        o.frequency.value = freq;
        const vol = kind === "win" ? 0.12 : 0.025;
        const len = kind === "win" ? 0.25 : 0.03;
        g.gain.setValueAtTime(vol, now + at);
        g.gain.exponentialRampToValueAtTime(0.0001, now + at + len);
        o.connect(g).connect(audio.destination);
        o.start(now + at);
        o.stop(now + at + len + 0.02);
      });
    } catch { /* no audio — fine */ }
  }

  function confetti(fromEl) {
    if (REDUCED) return;
    const r = fromEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const colors = ["#e21f26", "#ffc21a", "#ffffff", "#ff7a1a"];
    for (let i = 0; i < 110; i++) {
      const c = document.createElement("i");
      c.className = "confetti";
      const s = 6 + Math.random() * 7;
      Object.assign(c.style, {
        left: cx + "px", top: cy + "px", width: s + "px", height: s * (0.4 + Math.random() * 0.8) + "px",
        background: colors[i % colors.length], borderRadius: Math.random() < 0.3 ? "50%" : "2px",
      });
      document.body.appendChild(c);
      const ang = Math.random() * Math.PI * 2;
      const pow = 120 + Math.random() * 260;
      const dx = Math.cos(ang) * pow;
      const dy = Math.sin(ang) * pow - 160;
      const rot = (Math.random() - 0.5) * 1080;
      c.animate([
        { transform: "translate(-50%,-50%) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx * 1.3}px, ${dy + 520}px) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1800 + Math.random() * 1200, easing: "cubic-bezier(.15,.7,.35,1)" }).onfinish = () => c.remove();
    }
  }

  // the wheel unlocks once the food in the cart reaches CONFIG.wheel.minOrder
  const wheelUnlocked = () => subtotal() >= CONFIG.wheel.minOrder;

  function renderWheelTag() {
    const tag = $("#wheelTag");
    if (!tag) return;
    const min = fmt(CONFIG.wheel.minOrder);
    tag.textContent = state.spin ? t("wheel.heroWon", { p: state.spin.pct })
      : wheelUnlocked() ? t("wheel.heroReady") : t("wheel.heroLocked", { min });
    const box = $(".wheel-tag");
    box.classList.toggle("is-won", !!state.spin);
    box.classList.toggle("is-ready", !state.spin && wheelUnlocked());
  }

  // the wheel in the window: slow idle turn, or stopped on the won discount
  function restWheel() {
    const w = $("#mWheelSpin");
    if (spinning) return;
    w.getAnimations().forEach((a) => a.cancel());
    w.classList.toggle("is-idle", !state.spin);
    w.style.transform = state.spin ? `rotate(${angleFor(state.spin.pct)}deg)` : "";
    $("#mWheel").classList.toggle("is-won", !!state.spin);
    renderWheelTag();
  }

  // window modes: locked (order too small), ready (can spin), result (already won)
  function renderWheelModal() {
    if (spinning) return;
    const sub = subtotal();
    const min = CONFIG.wheel.minOrder;
    const btn = $("#spinBtn");
    const title = $("#wheelTitle");
    $("#wheelTerms").textContent = t("wheel.terms", { min: fmt(min) });
    $("#mWheel").classList.toggle("is-ready", !state.spin && sub >= min);
    if (state.spin) {
      const ready = sub >= min;
      title.textContent = t("wheel.congrats");
      $("#wheelInfo").innerHTML = `<p class="wheel__text">${t("wheel.yourDisc")}</p>
        <p class="wheel__won">−${state.spin.pct}%</p>
        <p class="wheel__text">${ready ? t("wheel.wonSub") : t("wheel.wonLater", { min: fmt(min), x: fmt(sub) })}</p>`;
      btn.textContent = ready ? t("wheel.checkout") : t("wheel.toMenu");
      btn.dataset.action = ready ? "checkout" : "menu";
    } else if (sub >= min) {
      title.textContent = t("wheel.readyTitle");
      $("#wheelInfo").innerHTML = `<p class="wheel__text">${t("wheel.readyText", { min: fmt(min) })}</p>`;
      btn.textContent = t("wheel.spin");
      btn.dataset.action = "spin";
    } else {
      title.textContent = t("wheel.lockedTitle");
      $("#wheelInfo").innerHTML = `<p class="wheel__text">${t("wheel.lockedText", { min: fmt(min), x: fmt(min - sub) })}</p>
        <div class="wheel-meter"><i style="width:${Math.min(100, (sub / min) * 100)}%"></i></div>`;
      btn.textContent = t("wheel.toMenu");
      btn.dataset.action = "menu";
    }
    btn.disabled = false;
  }

  function openWheel() {
    restWheel();
    renderWheelModal();
    closeDrawer();
    openModal($("#wheelModal"));
  }

  function onResultBtn() {
    const action = $("#spinBtn").dataset.action;
    if (action === "spin") { spin(); return; }
    closeAll();
    if (action === "checkout" && state.cart.length) { openCheckout(); return; }
    $("#menu").scrollIntoView({ behavior: "smooth" });
  }

  // called by the hero teaser, its tag and the button in the cart
  function startSpin() {
    if (spinning) return;
    openWheel();
  }

  // the first time the cart reaches the minimum, the wheel is offered by itself (once per order)
  let offerShown = store.get("bf_wheel_offer", false);
  function maybeOfferWheel(prevSub) {
    const min = CONFIG.wheel.minOrder;
    if (state.spin || offerShown || prevSub >= min || subtotal() < min) return;
    offerShown = true;
    store.set("bf_wheel_offer", true);
    setTimeout(() => { if (!$(".modal.is-open")) openWheel(); }, REDUCED ? 200 : 900);
  }

  function spin() {
    if (spinning || state.spin || !wheelUnlocked()) return;
    spinning = true;
    sound("tick"); // unlocks audio on phones (needs a tap)
    const pct = pickPct();
    // saved right away, so reloading the page does not give a second spin
    state.spin = { pct, at: Date.now() };
    store.set("bf_spin", state.spin);

    const w = $("#mWheelSpin");
    const box = $("#mWheel");
    const pointer = $("#mPointer");
    const btn = $("#spinBtn");
    btn.disabled = true;
    btn.textContent = t("wheel.spinning");
    const step = 360 / CONFIG.wheel.slices.length;
    const start = currentAngle(w);
    w.classList.remove("is-idle");
    w.style.transform = `rotate(${start}deg)`;
    const target = angleFor(pct, (Math.random() - 0.5) * step * 0.7);
    const end = start + 360 * (REDUCED ? 2 : 8) + ((((target - start) % 360) + 360) % 360);

    box.classList.remove("is-ready");
    box.classList.add("is-spinning");
    renderWheelTag();
    const anim = w.animate([
      { transform: `rotate(${start}deg)`, easing: "ease-in-out" },
      { transform: `rotate(${start - 20}deg)`, offset: 0.05, easing: "cubic-bezier(.2,.55,.1,1)" },
      { transform: `rotate(${end + 5}deg)`, offset: 0.93, easing: "ease-in-out" },
      { transform: `rotate(${end}deg)` },
    ], { duration: SPIN_MS, fill: "forwards" });

    // tick + pointer kick every time a sector edge passes the pointer
    let prev = start;
    let total = 0;
    let lastEdge = Math.floor(start / step);
    const loop = () => {
      if (!spinning) return;
      const a = currentAngle(w);
      total += ((a - prev + 540) % 360) - 180;
      prev = a;
      const edge = Math.floor((start + total) / step);
      if (edge !== lastEdge) {
        lastEdge = edge;
        sound("tick");
        pointer.animate([{ rotate: "0deg" }, { rotate: "-26deg" }, { rotate: "0deg" }], { duration: 130, easing: "ease-out" });
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    anim.onfinish = () => {
      spinning = false;
      w.style.transform = `rotate(${end % 360}deg)`;
      anim.cancel();
      box.classList.remove("is-spinning");
      box.classList.add("is-won");
      sound("win");
      navigator.vibrate?.(80);
      confetti(box);
      const pop = $("#wheelPop");
      pop.textContent = `−${pct}%`;
      pop.classList.remove("is-show"); void pop.offsetWidth; pop.classList.add("is-show");
      renderWheelTag();
      renderCart();
      if ($("#checkoutModal").classList.contains("is-open")) renderCheckoutSummary();
      setTimeout(renderWheelModal, REDUCED ? 300 : 1400);
    };
  }

  function wheelBlock() {
    const sub = subtotal();
    const min = CONFIG.wheel.minOrder;
    if (!state.spin) {
      return sub >= min
        ? `<button type="button" class="btn btn--block wheel-cta" data-wheel-spin>${t("wheel.cta")}</button>`
        : `<div class="wheel-hint">${t("wheel.hintUnlock", { x: fmt(min - sub) })}</div>`;
    }
    return sub < min ? `<div class="wheel-hint">${t("wheel.hintKeep", { x: fmt(min - sub), p: state.spin.pct })}</div>` : "";
  }

  function saveCart() { store.set("bf_cart", state.cart.map(({ key, id, opt, qty }) => ({ key, id, opt, qty }))); }

  function flyToCart(fromEl, item) {
    if (!fromEl || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const target = $("#cartBar").offsetParent ? $("#cartBar") : $("#cartBtn");
    const a = fromEl.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const size = Math.min(90, a.width, a.height);
    const bubble = document.createElement("div");
    bubble.className = "fly";
    if (item.img) bubble.style.backgroundImage = `url("${item.img}")`; else bubble.textContent = item.emoji || "🍽️";
    Object.assign(bubble.style, {
      width: size + "px", height: size + "px",
      left: a.left + a.width / 2 - size / 2 + "px", top: a.top + a.height / 2 - size / 2 + "px",
    });
    document.body.appendChild(bubble);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    bubble.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(.7)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.3 },
    ], { duration: 750, easing: "cubic-bezier(.5,0,.2,1)" }).onfinish = () => bubble.remove();
  }

  function addToCart(id, opt = null, qty = 1, fromEl = null) {
    const item = ITEMS[id];
    if (item.options && !opt) opt = item.options[0].id;
    const key = keyOf(id, opt);
    const line = state.cart.find((l) => l.key === key);
    if (line) line.qty += qty; else state.cart.push({ key, id, opt, qty });
    flyToCart(fromEl, item);
    onCartChange();
    const btn = $("#cartBtn");
    btn.classList.remove("bump"); void btn.offsetWidth; btn.classList.add("bump");
    toast(`✓ ${L(item.name)} — ${t("menu.added")}`);
  }

  function changeQty(key, delta) {
    const line = state.cart.find((l) => l.key === key);
    if (!line) return;
    line.qty += delta;
    if (line.qty <= 0) state.cart = state.cart.filter((l) => l !== line);
    onCartChange();
  }

  let lastSub = subtotal();
  function onCartChange() {
    const prev = lastSub;
    saveCart();
    renderCart();
    refreshCardFoots();
    renderWheelTag();
    lastSub = subtotal();
    maybeOfferWheel(prev);
  }

  function lineLabel(l) {
    const item = ITEMS[l.id];
    const opt = optOf(item, l.opt);
    return { name: L(item.name), opt: opt ? L(opt.label) : "" };
  }

  function totalsHTML() {
    const sub = subtotal();
    const fee = deliveryFee(sub);
    const disc = discount(sub);
    return `<div class="totals">
      <div><span>${t("cart.subtotal")}</span><span>${fmt(sub)}</span></div>
      ${disc ? `<div class="totals__disc"><span>🎡 ${t("wheel.line", { p: state.spin.pct })}</span><span>−${fmt(disc)}</span></div>` : ""}
      ${pointsSpend(sub) ? `<div class="totals__pts"><span>⭐ ${t("pts.line")}</span><span>−${fmt(pointsSpend(sub))}</span></div>` : ""}
      ${state.type === "delivery" ? `<div><span>${t("cart.delivery")}</span><span>${fee ? fmt(fee) : t("cart.free")}</span></div>` : ""}
      <div class="total"><span>${t("cart.total")}</span><span>${fmt(grandTotal(sub))}</span></div>
    </div>`;
  }

  /* ---------------- visitor counter (GoatCounter, no cookies) ---------------- */
  function initAnalytics() {
    if (!CONFIG.goatcounter) return;
    const s = document.createElement("script");
    s.async = true;
    s.dataset.goatcounter = `https://${CONFIG.goatcounter}.goatcounter.com/count`;
    s.src = "https://gc.zgo.at/count.js";
    document.head.appendChild(s);
  }
  // counts a button press (order sent, call, repeat order) as an event in the counter
  function track(name) {
    try { window.goatcounter?.count?.({ path: `event-${name}`, title: name, event: true }); } catch { /* counter not loaded */ }
  }

  /* ---------------- repeat last order ---------------- */
  // the last order is kept on the customer's phone, so a regular can reorder in one tap
  function lastOrder() {
    const last = store.get("bf_last", null);
    if (!last || !Array.isArray(last.items)) return [];
    // drop dishes that are no longer on the menu
    return last.items.filter((l) => {
      const item = ITEMS[l.id];
      if (!item || !(l.qty > 0)) return false;
      return item.options ? item.options.some((o) => o.id === l.opt) : !l.opt;
    });
  }
  function repeatHTML(lines) {
    const sum = lines.reduce((s, l) => s + priceOf(ITEMS[l.id], l.opt) * l.qty, 0);
    const list = lines.map((l) => { const { name, opt } = lineLabel(l); return `${l.qty} × ${name}${opt ? ` (${opt})` : ""}`; }).join(", ");
    return `<div class="repeat">
      <div class="repeat__icon">🔁</div>
      <div class="repeat__text"><b>${t("repeat.title")}</b><small>${list}</small></div>
      <button type="button" class="btn btn--red repeat__btn" data-repeat>${t("repeat.btn")} · ${fmt(sum)}</button>
    </div>`;
  }
  function renderRepeat() {
    const box = $("#repeatBox");
    const lines = lastOrder();
    box.hidden = !lines.length || count() > 0;
    box.innerHTML = box.hidden ? "" : repeatHTML(lines);
  }
  function repeatLast() {
    const lines = lastOrder();
    if (!lines.length) return;
    lines.forEach((l) => {
      const key = keyOf(l.id, l.opt);
      const line = state.cart.find((x) => x.key === key);
      if (line) line.qty += l.qty; else state.cart.push({ key, id: l.id, opt: l.opt, qty: l.qty });
    });
    onCartChange();
    toast(t("repeat.done"));
    openDrawer();
  }

  function renderCart() {
    const n = count();
    const sub = subtotal();
    renderRepeat();
    const badgeEl = $("#cartCount");
    badgeEl.textContent = n;
    badgeEl.classList.toggle("has", n > 0);
    $("#cartBar").hidden = n === 0;
    $("#cartBarCount").textContent = n;
    $("#cartBarTotal").textContent = fmt(sub);
    $("#clearCart").hidden = n === 0;

    const body = $("#cartBody");
    const foot = $("#cartFoot");
    if (!n) {
      const last = lastOrder();
      body.innerHTML = `<div class="empty"><div class="empty__icon">💣</div><b>${t("cart.empty")}</b><p>${t("cart.emptySub")}</p>
        <a href="#menu" class="btn btn--red" data-close>${t("cart.toMenu")}</a></div>` + (last.length ? repeatHTML(last) : "");
      foot.hidden = true;
      return;
    }
    foot.hidden = false;

    const inCart = new Set(state.cart.map((l) => l.id));
    const ups = MENU.filter((i) => ["sauces", "drinks", "snacks"].includes(i.cat) && !inCart.has(i.id) && !i.options).slice(0, 5);

    body.innerHTML = state.cart.map((l) => {
      const item = ITEMS[l.id];
      const { name, opt } = lineLabel(l);
      return `<div class="line">
        <div class="line__img">${media(item)}</div>
        <div><div class="line__name">${name}</div>${opt ? `<div class="line__opt">${opt}</div>` : ""}
          <div class="line__price">${fmt(priceOf(item, l.opt) * l.qty)}</div></div>
        <div class="stepper stepper--dark"><button data-qty="${l.key}" data-delta="-1" aria-label="-">−</button><span>${l.qty}</span><button data-qty="${l.key}" data-delta="1" aria-label="+">+</button></div>
      </div>`;
    }).join("") + (ups.length ? `<div class="upsell"><h4>${t("cart.upsell")}</h4><div class="upsell__row">
        ${ups.map((i) => `<button class="upsell__item" data-add="${i.id}"><span>${i.img ? `<img src="${i.img}" alt="">` : i.emoji || "🍽️"}</span><div>${L(i.name)}<em>+ ${fmt(i.price)}</em></div></button>`).join("")}
      </div></div>` : "");

    const left = CONFIG.freeDeliveryFrom - sub;
    const pct = Math.min(100, (sub / CONFIG.freeDeliveryFrom) * 100);
    foot.innerHTML = `
      <div class="progress">${left > 0 ? t("cart.toFree", { x: fmt(left) }) : t("cart.gotFree")}
        <div class="progress__bar"><i style="width:${pct}%"></i></div></div>
      ${wheelBlock()}
      ${totalsHTML()}
      ${belowMin() ? `<p class="err">${t("cart.minErr", { x: fmt(CONFIG.minOrder) })}</p>` : ""}
      <button class="btn btn--red btn--lg btn--block" id="toCheckout" ${belowMin() ? "disabled" : ""}>${t("cart.checkout")} · ${fmt(grandTotal(sub))}</button>`;
  }

  /* ---------------- overlays ---------------- */
  function syncLock() {
    const anyOpen = $(".drawer.is-open, .modal.is-open");
    document.body.classList.toggle("lock", !!anyOpen);
    $("#overlay").classList.toggle("is-open", $("#drawer").classList.contains("is-open"));
  }
  function openDrawer() { $("#drawer").classList.add("is-open"); $("#drawer").setAttribute("aria-hidden", "false"); syncLock(); }
  function closeDrawer() { $("#drawer").classList.remove("is-open"); $("#drawer").setAttribute("aria-hidden", "true"); syncLock(); }
  function openModal(el) { el.classList.add("is-open"); el.setAttribute("aria-hidden", "false"); syncLock(); }
  function closeModal(el) { el.classList.remove("is-open"); el.setAttribute("aria-hidden", "true"); syncLock(); }
  function closeAll() { closeDrawer(); $$(".modal.is-open").forEach(closeModal); }

  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 1800);
  }

  /* ---------------- item modal ---------------- */
  const itemModal = { id: null, opt: null, qty: 1 };

  function openItem(id) {
    const item = ITEMS[id];
    Object.assign(itemModal, { id, opt: item.options ? item.options[0].id : null, qty: 1 });
    $("#itemBox").innerHTML = `
      <button class="x" data-close aria-label="${t("close")}">✕</button>
      <div class="item__media">${badge(item)}${media(item)}</div>
      <div class="item__body">
        <h3 class="item__name">${L(item.name)}</h3>
        <p class="item__desc">${L(item.desc)}</p>
        ${item.options ? `<div class="opts">${item.options.map((o, i) => `
          <label class="opt"><input type="radio" name="opt" value="${o.id}" ${i === 0 ? "checked" : ""}><i></i><span>${L(o.label)}</span><b>${fmt(o.price)}</b></label>`).join("")}</div>` : ""}
        <div class="item__foot">
          <div class="stepper stepper--dark" aria-label="${t("qty")}"><button data-m="-1">−</button><span id="mQty">1</span><button data-m="1">+</button></div>
          <button class="btn btn--red btn--lg" id="mAdd"></button>
        </div>
      </div>`;
    updateItemModal();
    openModal($("#itemModal"));
  }

  function updateItemModal() {
    const item = ITEMS[itemModal.id];
    $("#mQty").textContent = itemModal.qty;
    $("#mAdd").textContent = `${t("menu.add")} · ${fmt(priceOf(item, itemModal.opt) * itemModal.qty)}`;
  }

  /* ---------------- checkout ---------------- */
  const form = $("#checkoutForm");

  function openCheckout() {
    const saved = { ...store.get("bf_customer", {}), ...(state.profile || {}) };
    if (loggedIn()) saved.phone = Auth.prettyPhone(Auth.user.phone);
    ["name", "phone", "address"].forEach((k) => { if (saved[k] && !form[k].value) form[k].value = saved[k]; });
    form.querySelector(`input[name=type][value=${state.type}]`).checked = true;
    syncCheckoutForm();
    closeDrawer();
    openModal($("#checkoutModal"));
  }

  function syncCheckoutForm() {
    state.type = form.type.value;
    const pickup = state.type === "pickup";
    $("#addressField").hidden = pickup;
    $("#pickupNote").hidden = !pickup;
    $("#pickupNote").textContent = "📍 " + t("co.pickupNote", { addr: L(CONFIG.address) });
    $("#fTime").hidden = form.when.value !== "later";
    $("#closedNote").hidden = isOpen();
    renderCheckoutSummary();
    renderCart();
  }

  function pointsBox() {
    if (!Auth?.available || !CONFIG.loyalty?.enabled || !state.cart.length) return "";
    const sub = subtotal();
    if (!loggedIn()) {
      const n = Auth.earnFor(sub - discount(sub));
      return n ? `<div class="pts-box">⭐ <a href="login.html">${t("pts.login", { n })}</a></div>` : "";
    }
    const can = state.points ? Auth.spendable(state.points, sub - discount(sub)) : 0;
    const use = can ? `<label class="consent"><input type="checkbox" id="usePoints" ${state.usePoints ? "checked" : ""}><i></i><span>${t("pts.use", { n: can })}</span></label>` : "";
    return `<div class="pts-box">${use}⭐ ${t("pts.earn", { n: pointsEarn(sub) })}</div>`;
  }

  function renderCheckoutSummary() {
    $("#coLines").innerHTML = state.cart.map((l) => {
      const { name, opt } = lineLabel(l);
      return `<div class="co-line"><span>${l.qty} × ${name}${opt ? ` (${opt})` : ""}</span><span>${fmt(priceOf(ITEMS[l.id], l.opt) * l.qty)}</span></div>`;
    }).join("");
    $("#coTotals").innerHTML = wheelBlock() + pointsBox() + totalsHTML() + (belowMin() ? `<p class="err" style="margin:10px 0 0">${t("cart.minErr", { x: fmt(CONFIG.minOrder) })}</p>` : "");
    $("#placeBtn").disabled = belowMin() || !state.cart.length;
    $("#placeBtn").textContent = `${t("co.place")} · ${fmt(grandTotal())}`;
  }

  function setError(input, msg) {
    const field = input.closest(".field");
    field.classList.toggle("has-error", !!msg);
    field.querySelector("small").textContent = msg || "";
    return !msg;
  }

  const normalizePhone = (v) => v.replace(/[^\d+]/g, "");
  const validPhone = (v) => /^(\+?374|0)?\d{8}$/.test(normalizePhone(v));

  function validate() {
    let ok = true;
    ok = setError(form.name, form.name.value.trim() ? "" : t("co.required")) && ok;
    const ph = form.phone.value.trim();
    ok = setError(form.phone, !ph ? t("co.required") : validPhone(ph) ? "" : t("co.badPhone")) && ok;
    if (state.type === "delivery") ok = setError(form.address, form.address.value.trim() ? "" : t("co.required")) && ok;
    else setError(form.address, "");
    if (form.when.value === "later") {
      const v = form.time.value;
      ok = setError(form.time, v && v >= CONFIG.openTime && v <= CONFIG.lastOrderTime ? "" : t("co.badTime")) && ok;
    } else setError(form.time, "");
    if (!ok) form.querySelector(".has-error input, .has-error textarea")?.focus();
    return ok;
  }

  function buildOrder() {
    const sub = subtotal();
    const fee = deliveryFee(sub);
    const disc = discount(sub);
    return {
      number: String(Math.floor(1000 + Math.random() * 9000)),
      createdAt: new Date().toISOString(),
      lang: state.lang,
      type: state.type,
      name: form.name.value.trim(),
      phone: form.phone.value.trim(),
      address: state.type === "delivery" ? form.address.value.trim() : "",
      comment: form.comment.value.trim(),
      when: form.when.value === "later" ? form.time.value : "asap",
      payment: form.pay.value,
      items: state.cart.map((l) => {
        const { name, opt } = lineLabel(l);
        return { id: l.id, option: l.opt, name, optionLabel: opt, qty: l.qty, price: priceOf(ITEMS[l.id], l.opt) };
      }),
      subtotal: sub, discountPct: disc ? state.spin.pct : 0, discount: disc,
      pointsSpent: pointsSpend(sub), pointsEarned: loggedIn() ? pointsEarn(sub) : 0,
      account: loggedIn() ? Auth.user.phone : "",
      delivery: fee, total: grandTotal(sub),
    };
  }

  function orderText(o) {
    const rows = [
      `*${t("order.header")}*`,
      `${t("ok.num", { n: o.number })}`,
      "",
      `${t("order.type")}: ${o.type === "delivery" ? t("co.delivery") : t("co.pickup")}`,
      `${t("co.name")}: ${o.name}`,
      `${t("co.phone")}: ${o.phone}`,
      o.address ? `${t("co.address")}: ${o.address}` : null,
      `${t("co.when")}: ${o.when === "asap" ? t("co.asap") : o.when}`,
      `${t("co.payment")}: ${o.payment === "cash" ? t("co.cash") : t("co.card")}`,
      o.comment ? `${t("co.comment")}: ${o.comment}` : null,
      "",
      `*${t("order.items")}:*`,
      ...o.items.map((i) => `• ${i.qty} × ${i.name}${i.optionLabel ? ` (${i.optionLabel})` : ""} — ${fmt(i.price * i.qty)}`),
      "",
      `${t("cart.subtotal")}: ${fmt(o.subtotal)}`,
      o.discount ? `🎡 ${t("wheel.line", { p: o.discountPct })}: −${fmt(o.discount)}` : null,
      o.pointsSpent ? `⭐ ${t("pts.line")}: −${fmt(o.pointsSpent)}` : null,
      o.type !== "delivery" ? null : `${t("cart.delivery")}: ${o.delivery ? fmt(o.delivery) : t("cart.free")}`,
      `*${t("cart.total")}: ${fmt(o.total)}*`,
      o.account ? `\n👤 ${t("pts.account")}: ${o.account}${o.pointsEarned ? ` · ⭐ +${o.pointsEarned}` : ""}` : null,
    ];
    return rows.filter((r) => r !== null).join("\n");
  }

  // order history + points + details in the customer's account
  async function saveToAccount(o) {
    try {
      await Auth.addOrder({
        number: o.number, at: Date.now(), type: o.type, total: o.total,
        items: state.cart.map(({ id, opt, qty }) => ({ id, opt: opt || null, qty, name: L(ITEMS[id].name) })),
        earned: o.pointsEarned, spent: o.pointsSpent,
      });
      const p = { name: o.name, address: o.address || state.profile?.address || "" };
      await Auth.saveProfile(p);
      state.profile = { ...state.profile, ...p };
    } catch (e) { console.warn("Could not save the order to the account", e); }
    loadAccount();
  }

  async function submitOrder(e) {
    e.preventDefault();
    if (!validate() || belowMin()) return;
    const order = buildOrder();
    store.set("bf_customer", { name: order.name, phone: order.phone, address: order.address || store.get("bf_customer", {}).address });
    const waUrl = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(orderText(order))}`;

    let sent = false;
    if (CONFIG.orderEndpoint) {
      const btn = $("#placeBtn");
      btn.disabled = true;
      btn.textContent = t("co.sending");
      try {
        const res = await fetch(CONFIG.orderEndpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(order),
        });
        sent = res.ok;
      } catch { sent = false; }
    }
    if (!sent) window.open(waUrl, "_blank", "noopener");

    $("#okNum").textContent = t("ok.num", { n: order.number });
    $("#okWa").href = waUrl;
    $("#okWa").hidden = sent;
    $("#okWaNote").hidden = sent;

    store.set("bf_last", { at: Date.now(), items: state.cart.map(({ id, opt, qty }) => ({ id, opt, qty })) });
    track("order");
    if (loggedIn()) saveToAccount(order);
    state.usePoints = false;
    state.cart = [];
    // the next order gets its own spin
    state.spin = null;
    store.set("bf_spin", null);
    offerShown = false;
    store.set("bf_wheel_offer", false);
    restWheel();
    form.comment.value = "";
    onCartChange();
    closeModal($("#checkoutModal"));
    openModal($("#okModal"));
  }

  /* ---------------- events ---------------- */
  function bind() {
    document.addEventListener("click", (e) => {
      if (e.target.closest('a[href^="tel:"]')) track("call");
      const el = e.target.closest("[data-repeat],[data-wheel-spin],#mWheel,#spinBtn,[data-add],[data-open-item],[data-qty],[data-close],[data-cat],[data-lang],[data-m],#toCheckout,#cartBtn,#cartBar,#clearCart,#burger,[data-card]");
      if (!el) return;
      if (el.matches("[data-repeat]")) { track("repeat"); repeatLast(); return; }
      if (el.matches("[data-wheel-spin]")) { startSpin(); return; }
      if (el.id === "mWheel") { if ($("#spinBtn").dataset.action === "spin") spin(); return; }
      if (el.id === "spinBtn") { onResultBtn(); return; }
      if (el.matches("[data-card]") && e.target.closest(".stepper")) return;

      if (el.matches("[data-lang]")) {
        state.lang = el.dataset.lang; store.set("bf_lang", state.lang); applyI18n(); return;
      }
      if (el.matches("[data-add]")) {
        const item = ITEMS[el.dataset.add];
        const src = el.closest("[data-card]")?.querySelector(".card__media") || el;
        if (item.options) openItem(item.id); else addToCart(item.id, null, 1, src);
        return;
      }
      if (el.matches("[data-open-item]")) { openItem(el.dataset.openItem); return; }
      if (el.matches("[data-qty]")) { changeQty(el.dataset.qty, +el.dataset.delta); return; }
      if (el.matches("[data-m]")) {
        itemModal.qty = Math.max(1, itemModal.qty + +el.dataset.m); updateItemModal(); return;
      }
      if (el.matches("[data-close]")) {
        const modal = el.closest(".modal");
        if (modal) closeModal(modal); else closeDrawer();
        return;
      }
      if (el.matches("[data-cat]")) { selectCat(el.dataset.cat); return; }
      if (el.id === "toCheckout") { openCheckout(); return; }
      if (el.id === "cartBtn" || el.id === "cartBar") { openDrawer(); return; }
      if (el.id === "clearCart") { state.cart = []; onCartChange(); return; }
      if (el.id === "burger") {
        el.classList.toggle("is-open"); $("#nav").classList.toggle("is-open"); return;
      }
      if (el.matches("[data-card]")) openItem(el.dataset.card);
    });

    $("#itemModal").addEventListener("change", (e) => {
      if (e.target.name === "opt") { itemModal.opt = e.target.value; updateItemModal(); }
    });
    $("#itemModal").addEventListener("click", (e) => {
      if (e.target.id === "mAdd") {
        addToCart(itemModal.id, itemModal.opt, itemModal.qty, $("#itemBox .item__media"));
        closeModal($("#itemModal"));
      }
    });

    // click on dimmed backdrop closes
    $$(".modal").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) closeModal(m); }));
    $("#overlay").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });

    $$("#nav a").forEach((a) => a.addEventListener("click", () => {
      $("#nav").classList.remove("is-open"); $("#burger").classList.remove("is-open");
    }));

    let searchTimer;
    $("#search").addEventListener("input", (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = e.target.value;
        renderChips();
        renderMenu();
      }, 150);
    });

    form.addEventListener("change", (e) => {
      if (["type", "when"].includes(e.target.name)) syncCheckoutForm();
      if (e.target.id === "usePoints") { state.usePoints = e.target.checked; renderCheckoutSummary(); renderCart(); }
    });
    form.addEventListener("input", (e) => {
      if (e.target.closest(".field.has-error")) setError(e.target, "");
      if (e.target.name === "phone") e.target.value = e.target.value.replace(/[^\d+\s()-]/g, "");
    });
    form.addEventListener("submit", submitOrder);

    // sticky menu bar shadow
    const bar = $("#menuBar");
    const onScroll = () => {
      bar.classList.toggle("is-stuck", bar.getBoundingClientRect().top <= $(".header").offsetHeight + 1);
      spyCats();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- motion ---------------- */
  function initMotion() {
    // [selector, variant, stagger children?]
    const REVEALS = [
      [".section__head .kicker, .section__sub, .about .kicker", "up"],
      [".section__title, .promo__title", "clip"],
      [".about__media, .promo__img, .contacts__info", "left"],
      [".about__lead, .promo__text > p, .promo__row, .contacts__map", "right"],
      [".features", "up", true],
      [".steps", "zoom", true],
      [".delivery__terms, .delivery__cta", "up", true],
      [".gallery__grid", "zoom", true],
      [".footer__inner", "up", true],
    ];
    REVEALS.forEach(([sel, variant, stagger]) => {
      $$(sel).forEach((el) => {
        const targets = stagger ? [...el.children] : [el];
        targets.forEach((t, i) => {
          t.classList.add("reveal");
          t.dataset.reveal = variant;
          if (stagger) t.style.setProperty("--d", `${i * 0.09}s`);
        });
      });
    });
    observeReveal();

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // embers in the hero
    if (!reduced) {
      const embers = document.createElement("div");
      embers.className = "embers";
      embers.setAttribute("aria-hidden", "true");
      embers.innerHTML = Array.from({ length: 18 }, () => {
        const r = (a, b) => (a + Math.random() * (b - a)).toFixed(2);
        return `<i style="--x:${r(0, 100)}%;--s:${r(3, 7)}px;--t:${r(6, 12)}s;--delay:${r(0, 8)}s;--drift:${r(-60, 60)}px"></i>`;
      }).join("");
      $(".hero").prepend(embers);
    }

    // mouse parallax on hero visuals
    const visual = $(".hero__visual");
    if (!reduced && matchMedia("(pointer: fine)").matches) {
      $(".hero").addEventListener("mousemove", (e) => {
        const r = visual.getBoundingClientRect();
        visual.style.setProperty("--mx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        visual.style.setProperty("--my", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
      $(".hero").addEventListener("mouseleave", () => { visual.style.setProperty("--mx", 0); visual.style.setProperty("--my", 0); });
    }

    // scroll-driven bits: solid header, promo watermark drift
    const header = $(".header");
    const promo = $(".promo");
    let ticking = false;
    const onScroll = () => {
      ticking = false;
      header.classList.toggle("is-scrolled", window.scrollY > 20);
      if (!promo) return;
      const r = promo.getBoundingClientRect();
      const p = 1 - (r.top + r.height) / (window.innerHeight + r.height);
      promo.style.setProperty("--p", Math.max(0, Math.min(1, p)).toFixed(3));
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
  }

  /* ---------------- init ---------------- */
  initAnalytics();
  // app icon on the phone (works on https and localhost only)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  // Android Chrome offers "install"; we show our own button after an order
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => {
    if (!installEvt) return;
    installEvt.prompt();
    const { outcome } = await installEvt.userChoice;
    if (outcome === "accepted") { track("install"); $("#installBtn").hidden = true; }
    installEvt = null;
  });
  window.addEventListener("appinstalled", () => { $("#installBtn").hidden = true; });
  /* ---------------- account ---------------- */
  async function loadAccount() {
    const btn = $("#accountBtn");
    btn?.classList.toggle("is-in", loggedIn());
    btn?.setAttribute("aria-label", loggedIn() ? t("nav.myAccount") : t("nav.account"));
    if (!loggedIn()) { state.profile = null; state.points = 0; state.usePoints = false; }
    else {
      try {
        const [profile, orders] = await Promise.all([Auth.getProfile(), Auth.listOrders()]);
        state.profile = profile;
        state.points = Auth.balanceOf(orders);
      } catch (e) { console.warn(e); }
    }
    renderCart();
    if ($("#checkoutModal").classList.contains("is-open")) renderCheckoutSummary();
  }
  if (Auth) { Auth.onChange(loadAccount); Auth.ready.then(loadAccount); }

  initStatic();
  bind();
  applyI18n();
  initMotion();
  if (location.hash === "#cart") {
    history.replaceState(null, "", location.pathname);
    if (state.cart.length) setTimeout(openDrawer, 300);
  }
  setInterval(renderStatus, 60 * 1000);
})();

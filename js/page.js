/* ==========================================================================
   BOMB FOOD — shared script of the side pages (About, Login / My account, Privacy):
   language, contacts, open/closed badge, cart count, account button.
   (The menu, cart and checkout live on index.html, in app.js.)
   Pages listen to the "bf:lang" event to redraw their own texts.
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const get = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* no storage */ } };

  const LANGS = ["hy", "ru", "en"];
  let lang = LANGS.includes(get("bf_lang")) ? get("bf_lang") : "hy";
  const t = (key, vars = {}) => {
    const s = I18N[lang][key] ?? I18N.en[key] ?? key;
    return typeof s === "string" ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "") : s;
  };

  const mins = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  function isOpen() {
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: CONFIG.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const now = +p.find((x) => x.type === "hour").value * 60 + +p.find((x) => x.type === "minute").value;
    return now >= mins(CONFIG.openTime) && now < mins(CONFIG.closeTime);
  }
  function renderStatus() {
    const el = $("#status");
    if (!el) return;
    const open = isOpen();
    el.classList.toggle("is-open", open);
    el.classList.toggle("is-closed", !open);
    el.querySelector("span").textContent = open
      ? `${t("status.open")} · ${t("status.closesAt", { t: CONFIG.closeTime })}`
      : `${t("status.closed")} · ${t("status.opensAt", { t: CONFIG.openTime })}`;
  }

  function renderAccountBtn() {
    const btn = $("#accountBtn");
    if (!btn) return;
    const inside = !!window.BFAuth?.user;
    btn.classList.toggle("is-in", inside);
    btn.setAttribute("aria-label", inside ? t("nav.myAccount") : t("nav.account"));
    btn.title = btn.getAttribute("aria-label");
  }

  function renderCartCount() {
    const el = $("#cartCount");
    if (!el) return;
    const n = (get("bf_cart", []) || []).reduce((s, l) => s + (l.qty > 0 ? l.qty : 0), 0);
    el.textContent = n;
    el.classList.toggle("has", n > 0);
  }

  function apply() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$(".lang button").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === lang));
    $$(".js-address").forEach((el) => { el.textContent = CONFIG.address[lang] ?? CONFIG.address.en; });
    renderStatus();
    renderAccountBtn();
    document.dispatchEvent(new CustomEvent("bf:lang", { detail: { lang, t } }));
  }

  $$(".js-phone").forEach((el) => { el.textContent = CONFIG.phoneDisplay; });
  $$(".js-tel, #headerCall").forEach((el) => { el.href = `tel:${CONFIG.phone}`; });
  $$(".js-insta").forEach((el) => { el.href = CONFIG.instagram; });
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
  renderCartCount();

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]");
    if (b) { lang = b.dataset.lang; set("bf_lang", lang); apply(); }
    if (e.target.closest("#burger")) { $("#burger").classList.toggle("is-open"); $("#nav").classList.toggle("is-open"); }
  });
  window.addEventListener("scroll", () => $(".header").classList.toggle("is-scrolled", window.scrollY > 20), { passive: true });
  window.BFAuth?.onChange(renderAccountBtn);

  // slide the pictures and texts in as they come on screen
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8% 0px" });
  $$(".about__media, .about__text, .about-cta__inner").forEach((el) => io.observe(el));

  window.BFPage = { t: (...a) => t(...a), get lang() { return lang; }, refreshCart: renderCartCount };
  apply();
  setInterval(renderStatus, 60 * 1000);
})();

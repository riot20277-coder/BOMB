/* ==========================================================================
   BOMB FOOD — "About us" page: language, contacts, open/closed badge, cart count
   (the menu, cart and checkout live on index.html, in app.js)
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
    const open = isOpen();
    el.classList.toggle("is-open", open);
    el.classList.toggle("is-closed", !open);
    el.querySelector("span").textContent = open
      ? `${t("status.open")} · ${t("status.closesAt", { t: CONFIG.closeTime })}`
      : `${t("status.closed")} · ${t("status.opensAt", { t: CONFIG.openTime })}`;
  }

  function apply() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$(".lang button").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === lang));
    $$(".js-address").forEach((el) => { el.textContent = CONFIG.address[lang] ?? CONFIG.address.en; });
    renderStatus();
  }

  $$(".js-phone").forEach((el) => { el.textContent = CONFIG.phoneDisplay; });
  $$(".js-tel, #headerCall").forEach((el) => { el.href = `tel:${CONFIG.phone}`; });
  $$(".js-insta").forEach((el) => { el.href = CONFIG.instagram; });
  $("#year").textContent = new Date().getFullYear();
  const n = (get("bf_cart", []) || []).reduce((s, l) => s + (l.qty > 0 ? l.qty : 0), 0);
  $("#cartCount").textContent = n;
  $("#cartCount").classList.toggle("has", n > 0);

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]");
    if (b) { lang = b.dataset.lang; set("bf_lang", lang); apply(); }
    if (e.target.closest("#burger")) { $("#burger").classList.toggle("is-open"); $("#nav").classList.toggle("is-open"); }
  });
  window.addEventListener("scroll", () => $(".header").classList.toggle("is-scrolled", window.scrollY > 20), { passive: true });

  // slide the pictures and texts in as they come on screen
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8% 0px" });
  $$(".about__media, .about__text, .about-cta__inner").forEach((el) => io.observe(el));

  apply();
  setInterval(renderStatus, 60 * 1000);
})();

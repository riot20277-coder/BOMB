/* ==========================================================================
   BOMB FOOD — login.html: phone + SMS code login, then "My account":
   bonus points, saved details, order history (repeat an order), log out, delete account.
   ========================================================================== */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const A = window.BFAuth;
  const t = (...a) => window.BFPage.t(...a);
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " " + CONFIG.currency;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ITEMS = Object.fromEntries(MENU.map((i) => [i.id, i]));
  const root = $("#account");

  const ui = { step: "phone", phone: "", consent: false, error: "", busy: false, resendAt: 0 };
  let data = null; // { profile, orders } once logged in
  let timer = null;

  function errText(e) {
    const c = e?.code || "";
    if (c.includes("invalid-verification-code") || c.includes("code-expired")) return t("acc.errCode");
    if (c.includes("too-many-requests") || c.includes("quota")) return t("acc.errMany");
    if (c.includes("invalid-phone")) return t("acc.errPhone");
    if (c === "unavailable") return t("acc.unavailable");
    return t("acc.errGeneric");
  }

  /* ---------------- logged out ---------------- */
  function loginHTML() {
    const demo = A.demo ? `<p class="note note--demo">🧪 ${t("acc.demo")}</p>` : "";
    const err = ui.error ? `<p class="err" role="alert">${esc(ui.error)}</p>` : "";
    if (ui.step === "code") {
      const left = Math.max(0, Math.ceil((ui.resendAt - Date.now()) / 1000));
      return `<div class="acc-card acc-login">
        <div class="acc-login__icon">💬</div>
        <h1 class="acc-title">${t("acc.loginTitle")}</h1>
        <p class="acc-sub">${t("acc.codeSent", { phone: `<b>${esc(A.prettyPhone(ui.phone))}</b>` })}</p>
        ${demo}
        <form id="codeForm" novalidate>
          <div class="field"><label for="aCode">${t("acc.code")}</label>
            <input id="aCode" name="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" placeholder="••••••" required></div>
          ${err}
          <button class="btn btn--red btn--lg btn--block" id="verifyBtn" ${ui.busy ? "disabled" : ""}>${ui.busy ? t("acc.loading") : t("acc.verify")}</button>
        </form>
        <div class="acc-login__links">
          <button type="button" class="link-btn" data-act="change">${t("acc.changePhone")}</button>
          <button type="button" class="link-btn" data-act="resend" ${left ? "disabled" : ""}>${left ? t("acc.resendIn", { s: left }) : t("acc.resend")}</button>
        </div>
      </div>`;
    }
    return `<div class="acc-card acc-login">
      <div class="acc-login__icon">📱</div>
      <h1 class="acc-title">${t("acc.loginTitle")}</h1>
      <p class="acc-sub">${t("acc.loginSub")}</p>
      ${demo}
      <form id="phoneForm" novalidate>
        <div class="field"><label for="aPhone">${t("acc.phone")}</label>
          <input id="aPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0XX XXX XXX" value="${esc(ui.phone ? A.prettyPhone(ui.phone) : "")}" required></div>
        <label class="consent"><input type="checkbox" id="aConsent" ${ui.consent ? "checked" : ""}><i></i>
          <span>${t("acc.consent")} <a href="privacy.html" target="_blank">${t("acc.privacyLink")}</a></span></label>
        ${err}
        <button class="btn btn--red btn--lg btn--block" id="sendCode" ${ui.busy ? "disabled" : ""}>${ui.busy ? t("acc.loading") : t("acc.sendCode")}</button>
      </form>
      <p class="acc-perks"><span>📍 ${t("acc.profile")}</span><span>🧾 ${t("acc.orders")}</span><span>⭐ ${t("acc.points")}</span></p>
    </div>`;
  }

  async function sendCode() {
    const phone = A.normalizePhone($("#aPhone").value);
    ui.consent = $("#aConsent").checked;
    ui.phone = phone || "";
    if (!phone) { ui.error = t("acc.errPhone"); render(); $("#aPhone")?.focus(); return; }
    if (!ui.consent) { ui.error = t("acc.errConsent"); render(); return; }
    ui.error = ""; ui.busy = true; render();
    try {
      await A.sendCode(phone, "recaptcha", window.BFPage.lang);
      Object.assign(ui, { step: "code", busy: false, resendAt: Date.now() + 60000 });
      startTimer();
      render();
      $("#aCode")?.focus();
    } catch (e) {
      console.warn(e);
      Object.assign(ui, { busy: false, error: errText(e) });
      render();
    }
  }

  async function verify() {
    const code = $("#aCode").value.replace(/\D/g, "");
    if (code.length !== 6) { ui.error = t("acc.errCode"); render(); $("#aCode")?.focus(); return; }
    ui.error = ""; ui.busy = true; render();
    try {
      await A.verify(code); // onChange -> load()
      Object.assign(ui, { step: "phone", busy: false });
    } catch (e) {
      console.warn(e);
      Object.assign(ui, { busy: false, error: errText(e) });
      render();
      $("#aCode")?.focus();
    }
  }

  function startTimer() {
    clearInterval(timer);
    timer = setInterval(() => {
      if (ui.step !== "code" || Date.now() > ui.resendAt) { clearInterval(timer); }
      const b = $('[data-act="resend"]');
      if (!b) return;
      const left = Math.max(0, Math.ceil((ui.resendAt - Date.now()) / 1000));
      b.disabled = left > 0;
      b.textContent = left ? t("acc.resendIn", { s: left }) : t("acc.resend");
    }, 1000);
  }

  /* ---------------- logged in ---------------- */
  function optLabel(item, optId) {
    const o = item?.options?.find((x) => x.id === optId);
    return o ? o.label[window.BFPage.lang] ?? o.label.en : "";
  }
  function orderLine(l) {
    const item = ITEMS[l.id];
    const name = item ? item.name[window.BFPage.lang] ?? item.name.en : l.name;
    const opt = optLabel(item, l.opt);
    return `${l.qty} × ${esc(name)}${opt ? ` (${esc(opt)})` : ""}`;
  }

  function accountHTML() {
    const { profile, orders } = data;
    const L = CONFIG.loyalty;
    const balance = A.balanceOf(orders);
    // 12.12.2026, 15:34 — same in every language (not every phone has Armenian month names)
    const dateFmt = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: CONFIG.timeZone });
    const hello = profile?.name ? t("acc.hello", { name: esc(profile.name) }) : t("acc.helloAnon");
    const pts = L?.enabled ? `<div class="acc-card acc-points">
        <div class="acc-points__top"><span>⭐ ${t("acc.points")}</span><b>${balance}</b></div>
        <div class="acc-points__bar"><i style="width:${Math.min(100, (balance / L.minRedeem) * 100)}%"></i></div>
        <p>${t("acc.pointsHow", { p: L.percent, min: L.minRedeem, share: L.maxShare })}</p>
      </div>` : "";
    const list = orders.length
      ? orders.map((o, i) => {
          const canRepeat = (o.items || []).some((l) => ITEMS[l.id]);
          return `<li class="acc-order">
            <div class="acc-order__head"><b>№ ${esc(o.number)}</b><span>${dateFmt.format(new Date(o.at))}</span></div>
            <p class="acc-order__items">${(o.items || []).map(orderLine).join(", ")}</p>
            <div class="acc-order__foot"><b>${fmt(o.total)}</b>
              ${o.earned ? `<em class="pts-plus">${t("acc.earned", { n: o.earned })}</em>` : ""}
              ${o.spent ? `<em class="pts-minus">${t("acc.spent", { n: o.spent })}</em>` : ""}
              ${canRepeat ? `<button type="button" class="btn btn--ghost btn--sm" data-repeat-order="${i}">🔁 ${t("repeat.btn")}</button>` : ""}</div>
          </li>`;
        }).join("")
      : `<li class="acc-empty">🧾 ${t("acc.noOrders")} · <a href="index.html#menu">${t("hero.order")} →</a></li>`;
    return `<div class="acc-dash">
      <div class="acc-dash__head">
        <div><p class="kicker kicker--red">${t("acc.title")}</p><h1 class="acc-title">${hello}</h1>
          <p class="acc-sub">📱 ${esc(A.prettyPhone(A.user.phone))}${A.demo ? ` · <span class="demo-tag">DEMO</span>` : ""}</p></div>
        <a class="btn btn--red" href="index.html#menu">${t("hero.order")}</a>
      </div>
      <div class="acc-grid">
        <div class="acc-col">
          ${pts}
          <form class="acc-card" id="profileForm" novalidate>
            <h2 class="acc-h2">📍 ${t("acc.profile")}</h2>
            <div class="field"><label for="pName">${t("co.name")}</label><input id="pName" name="name" autocomplete="name" value="${esc(profile?.name)}"></div>
            <div class="field"><label for="pAddress">${t("co.address")}</label><input id="pAddress" name="address" autocomplete="street-address" placeholder="${esc(t("co.addressPh"))}" value="${esc(profile?.address)}"></div>
            <button class="btn btn--ghost btn--block" id="saveBtn">${t("acc.save")}</button>
          </form>
          <div class="acc-actions">
            <button type="button" class="btn btn--ghost" data-act="logout">${t("acc.logout")}</button>
            <button type="button" class="link-btn link-btn--danger" data-act="delete">${t("acc.delete")}</button>
          </div>
        </div>
        <div class="acc-card acc-col">
          <h2 class="acc-h2">🧾 ${t("acc.orders")}</h2>
          <ul class="acc-orders">${list}</ul>
        </div>
      </div>
    </div>`;
  }

  async function load() {
    root.innerHTML = `<p class="acc-loading">${t("acc.loading")}</p>`;
    try {
      const [profile, orders] = await Promise.all([A.getProfile(), A.listOrders()]);
      data = { profile, orders };
      // fill the checkout form on the menu page with these details
      if (profile) {
        const c = JSON.parse(localStorage.getItem("bf_customer") || "{}");
        localStorage.setItem("bf_customer", JSON.stringify({ ...c, name: profile.name || c.name, phone: A.prettyPhone(A.user.phone), address: profile.address || c.address }));
      }
    } catch (e) {
      console.warn(e);
      data = { profile: null, orders: [] };
    }
    render();
  }

  async function saveProfile() {
    const btn = $("#saveBtn");
    btn.disabled = true;
    const p = { name: $("#pName").value.trim().slice(0, 80), address: $("#pAddress").value.trim().slice(0, 200) };
    try {
      await A.saveProfile(p);
      data.profile = { ...data.profile, ...p };
      const c = JSON.parse(localStorage.getItem("bf_customer") || "{}");
      localStorage.setItem("bf_customer", JSON.stringify({ ...c, ...p, phone: A.prettyPhone(A.user.phone) }));
      btn.textContent = t("acc.saved");
      setTimeout(() => { btn.textContent = t("acc.save"); btn.disabled = false; }, 1600);
    } catch (e) {
      console.warn(e);
      btn.disabled = false;
      alert(t("acc.errGeneric"));
    }
  }

  function repeatOrder(i) {
    const o = data.orders[i];
    const cart = JSON.parse(localStorage.getItem("bf_cart") || "[]");
    (o.items || []).forEach((l) => {
      const item = ITEMS[l.id];
      if (!item || !(l.qty > 0)) return;
      const opt = item.options ? (item.options.some((x) => x.id === l.opt) ? l.opt : null) : null;
      if (item.options && !opt) return;
      const key = opt ? `${l.id}:${opt}` : l.id;
      const line = cart.find((x) => x.key === key);
      if (line) line.qty += l.qty; else cart.push({ key, id: l.id, opt, qty: l.qty });
    });
    localStorage.setItem("bf_cart", JSON.stringify(cart));
    location.href = "index.html#cart";
  }

  async function del() {
    if (!confirm(t("acc.deleteConfirm"))) return;
    try {
      await A.deleteAccount();
      localStorage.removeItem("bf_customer");
      localStorage.removeItem("bf_last");
      alert(t("acc.deleted"));
    } catch (e) {
      console.warn(e);
      if (String(e?.code).includes("requires-recent-login")) {
        alert(t("acc.deleteRelogin"));
        await A.signOut();
      } else alert(t("acc.errGeneric"));
    }
  }

  /* ---------------- render + events ---------------- */
  function render() {
    if (!A.available) { root.innerHTML = `<div class="acc-card acc-login"><div class="acc-login__icon">⚠️</div><p class="acc-sub">${t("acc.unavailable")}</p><a class="btn btn--red" href="index.html#menu">${t("hero.order")}</a></div>`; return; }
    if (!A.user) { root.innerHTML = loginHTML(); return; }
    if (!data) { load(); return; }
    root.innerHTML = accountHTML();
  }

  root.addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.target.id === "phoneForm") sendCode();
    if (e.target.id === "codeForm") verify();
    if (e.target.id === "profileForm") saveProfile();
  });
  root.addEventListener("input", (e) => {
    if (e.target.id === "aCode") {
      e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6);
      if (e.target.value.length === 6 && !ui.busy) verify();
    }
    if (e.target.id === "aPhone") e.target.value = e.target.value.replace(/[^\d+\s()-]/g, "");
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act],[data-repeat-order]");
    if (!b) return;
    if (b.dataset.repeatOrder != null) { repeatOrder(+b.dataset.repeatOrder); return; }
    const act = b.dataset.act;
    if (act === "change") { Object.assign(ui, { step: "phone", error: "" }); render(); }
    if (act === "resend") { Object.assign(ui, { step: "phone", error: "" }); render(); sendCode(); }
    if (act === "logout") A.signOut();
    if (act === "delete") del();
  });

  document.addEventListener("bf:lang", () => { if (A.user && !data) return; render(); });
  A.onChange((u) => { data = null; if (!u) Object.assign(ui, { step: "phone", busy: false }); render(); });
  root.innerHTML = `<p class="acc-loading">${t("acc.loading")}</p>`;
  A.ready.then(render);
})();

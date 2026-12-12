/* ==========================================================================
   BOMB FOOD — customer accounts: phone + SMS code login, profile, order history, points
   With CONFIG.firebase filled in (see FIREBASE_SETUP.md) it uses Google Firebase:
   real SMS codes, data kept in Firestore. Without it, it runs in DEMO mode:
   no SMS is sent, the code is always 123456, and data stays in this browser only.
   ========================================================================== */
(() => {
  "use strict";
  const get = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* no storage */ } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const listeners = new Set();
  let user = null; // { uid, phone } or null
  let backend = null;

  function setUser(u) {
    user = u;
    listeners.forEach((fn) => { try { fn(user); } catch { /* listener error */ } });
  }

  // "044 855 855", "+374 44 855855", "37444855855" -> "+37444855855"; null if not an Armenian mobile number
  function normalizePhone(v) {
    const d = String(v || "").replace(/\D/g, "");
    if (/^374\d{8}$/.test(d)) return "+" + d;
    if (/^0\d{8}$/.test(d)) return "+374" + d.slice(1);
    if (/^\d{8}$/.test(d)) return "+374" + d;
    return null;
  }
  const prettyPhone = (p) => (p && /^\+374\d{8}$/.test(p) ? `0${p.slice(4, 6)} ${p.slice(6, 9)} ${p.slice(9)}` : p || "");

  /* ---------------- Firebase ---------------- */
  async function firebaseBackend() {
    const base = "https://www.gstatic.com/firebasejs/10.12.2/";
    const [{ initializeApp }, A, F] = await Promise.all([
      import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js"),
    ]);
    const app = initializeApp(CONFIG.firebase);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    let confirmation = null;
    let verifier = null;

    await new Promise((resolve) => {
      A.onAuthStateChanged(auth, (u) => { setUser(u ? { uid: u.uid, phone: u.phoneNumber } : null); resolve(); });
    });

    const userDoc = () => F.doc(db, "users", user.uid);
    const ordersCol = () => F.collection(db, "users", user.uid, "orders");
    return {
      demo: false,
      // containerId: an element that stays on the page; Firebase puts its invisible bot check there
      async sendCode(phone, containerId, lang) {
        auth.languageCode = lang || "hy";
        try {
          verifier = verifier || new A.RecaptchaVerifier(auth, containerId, { size: "invisible" });
          confirmation = await A.signInWithPhoneNumber(auth, phone, verifier);
        } catch (e) {
          try { verifier?.clear(); } catch { /* already gone */ }
          verifier = null;
          throw e;
        }
      },
      async verify(code) {
        if (!confirmation) throw { code: "auth/missing-verification-id" };
        await confirmation.confirm(code);
      },
      signOut: () => A.signOut(auth),
      async getProfile() {
        const s = await F.getDoc(userDoc());
        return s.exists() ? s.data() : null;
      },
      saveProfile: (p) => F.setDoc(userDoc(), { name: p.name ?? "", address: p.address ?? "", phone: user.phone, updatedAt: Date.now() }, { merge: true }),
      async listOrders() {
        const s = await F.getDocs(F.query(ordersCol(), F.orderBy("at", "desc"), F.limit(100)));
        return s.docs.map((d) => d.data());
      },
      addOrder: (o) => F.addDoc(ordersCol(), o),
      async deleteAccount() {
        const s = await F.getDocs(ordersCol());
        await Promise.all(s.docs.map((d) => F.deleteDoc(d.ref)));
        await F.deleteDoc(userDoc());
        await A.deleteUser(auth.currentUser);
      },
    };
  }

  /* ---------------- demo (no Firebase yet) ---------------- */
  function demoBackend() {
    const DEMO_CODE = "123456";
    const db = () => get("bf_demo_db", {});
    const save = (d) => set("bf_demo_db", d);
    const rec = (d) => (d[user.uid] = d[user.uid] || { profile: null, orders: [] });
    let pending = null;
    setUser(get("bf_demo_session", null));
    return {
      demo: true,
      async sendCode(phone) { await wait(500); pending = phone; },
      async verify(code) {
        await wait(400);
        if (!pending) throw { code: "auth/missing-verification-id" };
        if (String(code).trim() !== DEMO_CODE) throw { code: "auth/invalid-verification-code" };
        const u = { uid: "demo" + pending.replace(/\D/g, ""), phone: pending };
        set("bf_demo_session", u);
        setUser(u);
      },
      async signOut() { set("bf_demo_session", null); setUser(null); },
      async getProfile() { return db()[user.uid]?.profile || null; },
      async saveProfile(p) {
        const d = db();
        rec(d).profile = { name: p.name ?? "", address: p.address ?? "", phone: user.phone, updatedAt: Date.now() };
        save(d);
      },
      async listOrders() { return [...(db()[user.uid]?.orders || [])].sort((a, b) => b.at - a.at); },
      async addOrder(o) { const d = db(); rec(d).orders.push(o); save(d); },
      async deleteAccount() { const d = db(); delete d[user.uid]; save(d); await this.signOut(); },
    };
  }

  const ready = (async () => {
    try {
      backend = CONFIG.firebase && CONFIG.firebase.apiKey ? await firebaseBackend() : demoBackend();
    } catch (e) {
      console.warn("Accounts unavailable:", e);
      backend = null;
      setUser(null);
    }
    return backend;
  })();

  const need = async () => { await ready; if (!backend) throw { code: "unavailable" }; return backend; };

  /* ---------------- loyalty points ----------------
     Points are counted from the order history: every order stores what it earned and what it spent. */
  const L = () => CONFIG.loyalty || { enabled: false };
  const balanceOf = (orders) => Math.max(0, orders.reduce((s, o) => s + (o.earned || 0) - (o.spent || 0), 0));
  const earnFor = (amount) => (L().enabled ? Math.floor((Math.max(0, amount) * L().percent) / 100) : 0);
  // how many points can go towards an order of this amount
  const spendable = (balance, amount) =>
    L().enabled && balance >= L().minRedeem ? Math.min(balance, Math.floor((amount * L().maxShare) / 100)) : 0;

  window.BFAuth = {
    ready,
    get user() { return user; },
    get demo() { return !!backend?.demo; },
    get available() { return !!backend; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    normalizePhone, prettyPhone,
    sendCode: async (...a) => (await need()).sendCode(...a),
    verify: async (code) => (await need()).verify(code),
    signOut: async () => (await need()).signOut(),
    getProfile: async () => (await need()).getProfile(),
    saveProfile: async (p) => (await need()).saveProfile(p),
    listOrders: async () => (await need()).listOrders(),
    addOrder: async (o) => (await need()).addOrder(o),
    deleteAccount: async () => (await need()).deleteAccount(),
    balanceOf, earnFor, spendable,
  };
})();

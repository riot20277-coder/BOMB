# Customer login — turning on real SMS codes (Firebase)

Until this is done the login page runs in **demo mode**: no SMS is sent, the code is always `123456`,
and accounts are kept only in that one browser. Good for showing the customer, not for real customers.

The account should belong to **Bomb Food** (their Google account), so they own the customer data.

## 1. Create the project
1. Go to https://console.firebase.google.com and click **Add project** (e.g. `bombfood`). Google Analytics is not needed.
2. In the project: **Build → Authentication → Get started → Sign-in method → Phone → Enable → Save**.
3. **Authentication → Settings → Authorized domains → Add domain**: add the site's domain,
   e.g. `bombfood-yerevan.netlify.app` (and the custom domain if there is one).
4. **Build → Firestore Database → Create database** → location `eur3 (Europe)` → start in **production mode**.
5. **Firestore → Rules**: replace everything with the contents of `firestore.rules` from this folder → **Publish**.

## 2. Connect the site
1. **Project settings (⚙) → General → Your apps → Web (`</>`)** → register an app (no hosting needed).
2. Copy the `firebaseConfig` values into `js/data.js`:

```js
firebase: {
  apiKey: "AIza…",
  authDomain: "bombfood-xxxx.firebaseapp.com",
  projectId: "bombfood-xxxx",
  appId: "1:…:web:…",
},
```

These values are not secret: they are meant to be in the web page. The rules in step 1.5 are what protect the data.

## 3. SMS cost
Phone login needs the **Blaze (pay as you go)** plan. SMS to Armenia are paid per message (check the current
price in the Firebase console → Authentication → Usage). Set a **budget alert** in Google Cloud billing.
For testing without sending real SMS: **Authentication → Sign-in method → Phone → Phone numbers for testing**.

## 4. Before going live
- `privacy.html` is a template: have a lawyer in Armenia check it.
- Loyalty rules (`CONFIG.loyalty` in `js/data.js`: 5 % back, from 500 points, up to 30 % of an order) are placeholders — confirm with Bomb Food.
- **Points limit:** orders still go to the restaurant by WhatsApp, so the site cannot prove an order was really
  paid. A tech-savvy customer could add fake orders to their own account to get points. The rules above limit this
  (points per order are capped), and every WhatsApp order shows the customer's account phone and points used,
  so staff can check. Full protection needs a small server (e.g. a Firebase Cloud Function) that confirms orders —
  worth adding if points become valuable.
- Customer data where staff can see it: Firebase console → Firestore → `users`.

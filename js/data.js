/* ==========================================================================
   BOMB FOOD — site configuration and menu
   Edit this file to change prices, dishes, photos and contact details.
   Prices are from the new Bomb Food paper menu (December 2026).
   Lahmajo-shawarma MIX removed 8 Dec 2026 (Bomb Food no longer makes it).
   To check with Bomb Food: burger price,
   "Beer + Lahmajo" combo price, what «պլեճ» is.
   ========================================================================== */

const CONFIG = {
  name: "Bomb Food",
  phone: "+37444855855",
  phoneDisplay: "044 855 855",
  // WhatsApp number used to send orders when no orderEndpoint is set (digits only, with country code)
  whatsapp: "37444855855",
  // Optional: URL that accepts a POST with the order as JSON (your backend / Telegram bot / CRM webhook)
  orderEndpoint: "",
  instagram: "https://www.instagram.com/bombfood.am/",
  // Paste the restaurant's Yandex Eats link here to show the "Order on Yandex Eats" button
  yandexEats: "",
  // Visitor counter (free, no cookies): the site code from goatcounter.com, e.g. "bombfood" for bombfood.goatcounter.com.
  // Empty = counter is off.
  goatcounter: "bombfood",
  address: { hy: "Դավիթ Բեկի 40/2, Երևան", ru: "Давид-Бек 40/2, Ереван", en: "40/2 Davit Bek St, Yerevan" },
  mapQuery: "Davit Bek 40/2, Yerevan, Armenia",
  // opening hours, Yerevan time ("HH:MM")
  openTime: "10:00",
  closeTime: "23:30",
  // latest time a customer can pick for a pre-order ("later")
  lastOrderTime: "23:00",
  timeZone: "Asia/Yerevan",
  currency: "֏",
  deliveryFee: 500,
  freeDeliveryFrom: 8000,
  minOrder: 2000,
  // Customer accounts (login with phone + SMS code). Paste the Firebase web config here — see FIREBASE_SETUP.md.
  // Empty = DEMO mode: no SMS is sent, the code is 123456 and accounts live only in that browser.
  firebase: null,
  // e.g. firebase: { apiKey: "…", authDomain: "bombfood-xxxx.firebaseapp.com", projectId: "bombfood-xxxx", appId: "…" },

  // Loyalty points for logged-in customers (1 point = 1 ֏). To confirm with Bomb Food.
  loyalty: {
    enabled: true,
    percent: 5,      // points earned = 5% of the food total of each order
    minRedeem: 500,  // points can be used once the balance is at least this
    maxShare: 30,    // points can pay for at most 30% of an order's food
  },
  // Wheel of Fortune: customers with an order from minOrder can spin once per order.
  // slices = the 8 sectors around the wheel; chances = how many times out of 100 each discount falls
  wheel: {
    minOrder: 5000,
    slices: [10, 20, 10, 30, 10, 20, 10, 50],
    chances: { 10: 70, 20: 20, 30: 8, 50: 2 },
  },
};

// translation helper: T("Armenian", "Russian", "English")
const T = (hy, ru, en) => ({ hy, ru, en });

const CATEGORIES = [
  { id: "shawarma",   icon: "🌯", name: T("Շաուրմա", "Шаурма", "Shawarma") },
  { id: "combo",      icon: "💥", name: T("Կոմբո ակցիա", "Комбо-акция", "Combo deals") },
  { id: "pizza",      icon: "🍕", name: T("Պիցցաներ", "Пицца", "Pizza") },
  { id: "lahmajo",    icon: "🫓", name: T("Լահմաջո", "Лахмаджо", "Lahmajo") },
  { id: "khachapuri", icon: "🥚", name: T("Խաչապուրի և փիդե", "Хачапури и пиде", "Khachapuri & Pide") },
  { id: "grill",      icon: "🔥", name: T("Խորոված", "Шашлык", "Khorovats") },
  { id: "tonir",      icon: "🍗", name: T("Թոնիր", "Тонир", "Tonir") },
  { id: "fish",       icon: "🐟", name: T("Ձուկ", "Рыба", "Fish") },
  { id: "sets",       icon: "🎉", name: T("Սեթեր", "Сеты", "Sets") },
  { id: "snacks",     icon: "🍟", name: T("Թեթև ուտեստներ", "Закуски", "Snacks") },
  { id: "hotdog",     icon: "🌭", name: T("Հոթ դոգ և բուրգեր", "Хот-дог и бургер", "Hot dog & Burger") },
  { id: "salads",     icon: "🥗", name: T("Աղցաններ", "Салаты", "Salads") },
  { id: "sauces",     icon: "🥫", name: T("Սոուսներ", "Соусы", "Sauces") },
  { id: "drinks",     icon: "🍺", name: T("Գարեջուր", "Пиво", "Beer") },
];

/* Item fields:
   id, cat, price (or options[] with their own prices), img (optional), emoji (shown when no img),
   badge: "new" | "hit" | "spicy", imgStyle: optional inline CSS for cropping the photo */
const M = "images/menu/";
const CHICKEN = T("Հավով", "С курицей", "Chicken");
const PORK = T("Խոզով", "Со свининой", "Pork");
const CLASSIC = T("Դասական", "Классический", "Classic");
const CHEESE = T("Պանրով", "С сыром", "With cheese");
const LAHM_DESC = T("Բարակ խմոր, աղացած միս, լոլիկ, կանաչի", "Тонкое тесто, фарш, томаты, зелень", "Thin dough, minced meat, tomato, herbs");
const COAL = T("Կրակի վրա", "На углях", "Over charcoal");

const MENU = [
  // ---------- SHAWARMA ----------
  { id: "shawarma-lavash", cat: "shawarma", img: M + "shawarma-poster.jpg", badge: "hit",
    name: T("Շաուրմա լավաշով", "Шаурма в лаваше", "Shawarma in Lavash"),
    desc: T("Միս, թարմ բանջարեղեն, սոուս, լավաշ", "Мясо, свежие овощи, соус, лаваш", "Meat, fresh vegetables, sauce, lavash"),
    options: [
      { id: "chicken", label: CHICKEN, price: 1300 },
      { id: "pork",    label: PORK,    price: 1500 },
    ] },
  { id: "shawarma-loshik", cat: "shawarma", img: "images/shawarma.jpg", imgStyle: "object-position:50% 100%",
    name: T("Շաուրմա լոշիկով", "Шаурма в лошике", "Shawarma in Loshik"),
    desc: T("Միս, թարմ բանջարեղեն, սոուս, լոշիկ", "Мясо, свежие овощи, соус, лепёшка лошик", "Meat, fresh vegetables, sauce, loshik flatbread"),
    options: [
      { id: "chicken", label: CHICKEN, price: 1000 },
      { id: "pork",    label: PORK,    price: 1100 },
    ] },
  { id: "shawarma-bread", cat: "shawarma", emoji: "🥙",
    name: T("Շաուրմա հացով", "Шаурма в хлебе", "Shawarma in Bread"),
    desc: T("Միս, թարմ բանջարեղեն, սոուս, հաց", "Мясо, свежие овощи, соус, хлеб", "Meat, fresh vegetables, sauce, bread"),
    options: [
      { id: "chicken", label: CHICKEN, price: 800 },
      { id: "pork",    label: PORK,    price: 1000 },
    ] },

  // ---------- COMBO ----------
  { id: "combo-shawarma", cat: "combo", price: 2000, emoji: "🌯", badge: "hit",
    name: T("Շաուրմա + ֆրի + Cola", "Шаурма + фри + Cola", "Shawarma + Fries + Cola"),
    desc: T("Կոմբո ակցիա", "Комбо-акция", "Combo deal") },
  { id: "combo-kebab", cat: "combo", price: 1500, emoji: "🍢",
    name: T("Քաբաբ + ֆրի + Թան", "Кебаб + фри + тан", "Kebab + Fries + Tan"),
    desc: T("Կոմբո ակցիա", "Комбо-акция", "Combo deal") },
  { id: "combo-beer", cat: "combo", price: 2000, emoji: "🍺",
    name: T("Գարեջուր + Լահմաջո", "Пиво + лахмаджо", "Beer + Lahmajo"),
    desc: T("Կոմբո ակցիա (18+)", "Комбо-акция (18+)", "Combo deal (18+)") },

  // ---------- PIZZA ----------
  { id: "pizza-pepperoni", cat: "pizza", price: 2900, img: M + "pizza-pepperoni.jpg", badge: "hit",
    name: T("Պեպերոնի", "Пепперони", "Pepperoni"),
    desc: T("Պեպերոնի, մոցարելլա, տոմատի սոուս", "Пепперони, моцарелла, томатный соус", "Pepperoni, mozzarella, tomato sauce") },
  { id: "pizza-capricciosa", cat: "pizza", price: 3400, img: M + "pizza-assorti.jpg",
    name: T("Կապրիչոզա", "Капричоза", "Capricciosa"),
    desc: T("Մսային և բանջարեղենային միքս, մոցարելլա, տոմատի սոուս", "Мясное ассорти, овощи, моцарелла, томатный соус", "Meat mix, vegetables, mozzarella, tomato sauce") },
  { id: "pizza-quattro", cat: "pizza", price: 4000, img: M + "pizza-quattro.jpg",
    name: T("4 պանիր", "4 сыра", "4 Cheese"),
    desc: T("Չորս տեսակի պանիր, սերուցքային սոուս", "Четыре вида сыра, сливочный соус", "Four kinds of cheese, cream sauce") },
  { id: "pizza-margherita", cat: "pizza", price: 2700, img: M + "pizza-margherita.jpg",
    name: T("Մարգարիտա", "Маргарита", "Margherita"),
    desc: T("Մոցարելլա, լոլիկ, ռեհան, տոմատի սոուս", "Моцарелла, томаты, базилик, томатный соус", "Mozzarella, tomatoes, basil, tomato sauce") },
  { id: "pizza-nutella", cat: "pizza", price: 3000, img: M + "pizza-nutella.jpg",
    name: T("Նուտելլա", "Нутелла", "Nutella"),
    desc: T("Քաղցր պիցցա՝ նուտելլայով", "Сладкая пицца с нутеллой", "Sweet pizza with Nutella") },

  // ---------- LAHMAJO ----------
  { id: "lahmajo-small", cat: "lahmajo", img: "images/lahmajo.jpg", imgStyle: "object-position:60% 50%",
    name: T("Լահմաջո՝ փոքր", "Лахмаджо, маленький", "Lahmajo, small"), desc: LAHM_DESC,
    options: [
      { id: "classic", label: CLASSIC, price: 300 },
      { id: "cheese",  label: CHEESE,  price: 500 },
    ] },
  { id: "lahmajo-medium", cat: "lahmajo", img: M + "lahmajo-poster.jpg", badge: "hit",
    name: T("Լահմաջո՝ միջին", "Лахмаджо, средний", "Lahmajo, medium"), desc: LAHM_DESC,
    options: [
      { id: "classic", label: CLASSIC, price: 550 },
      { id: "cheese",  label: CHEESE,  price: 700 },
    ] },
  { id: "lahmajo-big", cat: "lahmajo", img: M + "lahmajo-poster.jpg", imgStyle: "object-position:50% 30%",
    name: T("Լահմաջո՝ մեծ", "Лахмаджо, большой", "Lahmajo, large"), desc: LAHM_DESC,
    options: [
      { id: "classic", label: CLASSIC, price: 1200 },
      { id: "cheese",  label: CHEESE,  price: 1550 },
    ] },

  // ---------- KHACHAPURI & PIDE ----------
  { id: "khach-2egg", cat: "khachapuri", price: 1500, img: M + "khach-2egg.jpg", badge: "hit",
    name: T("Աջարական խաչապուրի (2 ձու)", "Хачапури по-аджарски (2 яйца)", "Adjarian Khachapuri (2 eggs)"),
    desc: T("Խրթխրթան խմոր, հալվող պանիր ու ձու", "Хрустящее тесто, тянущийся сыр и яйцо", "Crispy dough, melting cheese and egg") },
  { id: "khach-1egg", cat: "khachapuri", price: 1350, img: M + "khach-1egg.jpg",
    name: T("Աջարական խաչապուրի (1 ձու)", "Хачапури по-аджарски (1 яйцо)", "Adjarian Khachapuri (1 egg)"),
    desc: T("Խրթխրթան խմոր, հալվող պանիր ու ձու", "Хрустящее тесто, тянущийся сыр и яйцо", "Crispy dough, melting cheese and egg") },
  { id: "khach-ham", cat: "khachapuri", price: 1600, img: M + "khach-ham.jpg",
    name: T("Աջարական խոզապուխտով", "Аджарский с ветчиной", "Adjarian with Ham"),
    desc: T("Պանիր, ձու, խոզապուխտ", "Сыр, яйцо, ветчина", "Cheese, egg, ham") },
  { id: "khach-basturma", cat: "khachapuri", price: 1600, img: M + "khach-basturma.jpg",
    name: T("Աջարական բաստուրմայով", "Аджарский с бастурмой", "Adjarian with Basturma"),
    desc: T("Պանիր, ձու, բաստուրմա", "Сыр, яйцо, бастурма", "Cheese, egg, basturma") },
  { id: "khach-imeretian", cat: "khachapuri", price: 3000, img: M + "khach-imeretian.jpg",
    name: T("Իմերեթական խաչապուրի", "Хачапури по-имеретински", "Imeretian Khachapuri"),
    desc: T("Կլոր խաչապուրի՝ պանրով լցոնված", "Круглый хачапури с сыром внутри", "Round khachapuri filled with cheese") },
  { id: "khach-megrelian", cat: "khachapuri", price: 2800, img: M + "khach-megrelian.jpg",
    name: T("Մեգրելական խաչապուրի", "Хачапури по-мегрельски", "Megrelian Khachapuri"),
    desc: T("Պանիր ներսում և վրան", "Сыр внутри и сверху", "Cheese inside and on top") },
  { id: "pide-pepperoni", cat: "khachapuri", price: 1100, img: M + "pide-chorizo.jpg",
    name: T("Փիդե Պեպերոնի", "Пиде Пепперони", "Pide Pepperoni"),
    desc: T("Նավակաձև խմոր, պեպերոնի, պանիր", "Тесто-лодочка, пепперони, сыр", "Boat-shaped dough, pepperoni, cheese") },
  { id: "pide-margherita", cat: "khachapuri", price: 1100, emoji: "🥖",
    name: T("Փիդե Մարգարիտա", "Пиде Маргарита", "Pide Margherita"),
    desc: T("Նավակաձև խմոր, պանիր, լոլիկ", "Тесто-лодочка, сыр, томаты", "Boat-shaped dough, cheese, tomatoes") },

  // ---------- KHOROVATS ----------
  { id: "grill-chalagach", cat: "grill", price: 3350, img: M + "grill-pork.jpg", badge: "hit",
    name: T("Խորոված չալաղաջ", "Шашлык чалагач", "Chalagach Khorovats"),
    desc: T("Խոզի կողիկներ՝ կրակի վրա", "Свиные рёбрышки на углях", "Pork ribs over charcoal") },
  { id: "grill-mat", cat: "grill", price: 3150, img: "images/grill.jpg", imgStyle: "object-position:50% 94%",
    name: T("Խորոված մատ", "Шашлык «мат»", "\"Mat\" Khorovats"),
    desc: T("Խոզի մատ՝ կրակի վրա", "Свинина «мат» на углях", "Pork \"mat\" cut over charcoal") },
  { id: "grill-soft", cat: "grill", price: 2900, emoji: "🥩",
    name: T("Խորոված փափուկ", "Шашлык из мякоти", "Tenderloin Khorovats"),
    desc: T("Խոզի փափուկ միս՝ կրակի վրա", "Свиная мякоть на углях", "Pork tenderloin over charcoal") },
  { id: "ikibir-pork", cat: "grill", price: 1300, img: "images/kebab.jpg", imgStyle: "object-position:50% 55%",
    name: T("Իքիբիր խոզի", "Икибир со свининой", "Pork Ikibir"),
    desc: T("Խոզի խորոված՝ լավաշի մեջ", "Свиной шашлык в лаваше", "Pork khorovats in lavash") },
  { id: "ikibir-chicken", cat: "grill", price: 1100, emoji: "🌮",
    name: T("Հավի իքիբիր", "Икибир с курицей", "Chicken Ikibir"),
    desc: T("Հավի խորոված՝ լավաշի մեջ", "Куриный шашлык в лаваше", "Chicken khorovats in lavash") },
  { id: "kebab-chicken", cat: "grill", price: 1000, img: M + "grill-kebab.jpg",
    name: T("Քաբաբ հավի", "Кебаб куриный", "Chicken Kebab"), desc: COAL },
  { id: "kebab-beef", cat: "grill", price: 1300, emoji: "🍢",
    name: T("Քաբաբ տավարի", "Кебаб из говядины", "Beef Kebab"), desc: COAL },
  { id: "grill-breast", cat: "grill", price: 1500, emoji: "🐔",
    name: T("Հավի կրծքամիս", "Куриная грудка", "Chicken Breast"), desc: COAL },
  { id: "grill-wings", cat: "grill", price: 1600, emoji: "🍗",
    name: T("Հավի թև", "Куриные крылышки", "Chicken Wings"), desc: COAL },
  { id: "grill-veg", cat: "grill", price: 900, emoji: "🍆",
    name: T("Խորոված բանջարեղեն", "Овощи на мангале", "Grilled Vegetables"),
    desc: T("Սմբուկ, լոլիկ, պղպեղ՝ կրակի վրա", "Баклажан, томат, перец на углях", "Eggplant, tomato, pepper over charcoal") },
  { id: "grill-potato", cat: "grill", price: 500, emoji: "🥔",
    name: T("Կարտոֆիլ պլեճ", "Картофель плеч", "Potato Plech"), desc: COAL },
  { id: "grill-pepper", cat: "grill", price: 300, emoji: "🌶️", badge: "spicy",
    name: T("Կծու բիբար", "Острый перец", "Hot Pepper"), desc: COAL },
  { id: "lavash", cat: "grill", price: 100, emoji: "🫓",
    name: T("Լավաշ", "Лаваш", "Lavash"),
    desc: T("Թարմ լավաշ", "Свежий лаваш", "Fresh lavash") },

  // ---------- TONIR ----------
  { id: "tonir-grill", cat: "tonir", price: 3500, img: M + "tonir-chicken.jpg", badge: "hit",
    name: T("Թոնիրի գրիլ", "Курица-гриль из тонира", "Tonir Grill Chicken"),
    desc: T("Ամբողջական հավ՝ թոնիրում պատրաստված", "Целая курица, запечённая в тонире", "Whole chicken baked in a tonir oven") },
  { id: "tonir-potato", cat: "tonir", price: 300, emoji: "🥔",
    name: T("Թոնիրի կարտոֆիլ", "Картофель из тонира", "Tonir Potato"),
    desc: T("Թոնիրում թխված կարտոֆիլ", "Картофель, запечённый в тонире", "Potato baked in a tonir oven") },
  { id: "stuffed-potato", cat: "tonir", price: 1550, emoji: "🥔",
    name: T("Լցոնած կարտոֆիլ", "Фаршированный картофель", "Stuffed Potato"),
    desc: T("Լցոնած կարտոֆիլ՝ թոնիրից", "Фаршированный картофель из тонира", "Stuffed potato from the tonir") },

  // ---------- FISH ----------
  { id: "fish-sturgeon", cat: "fish", emoji: "🐟",
    name: T("Թառափ", "Осётр", "Sturgeon"),
    desc: T("Խորոված թառափ", "Осётр на углях", "Grilled sturgeon"),
    options: [
      { id: "1kg", label: T("1 կգ", "1 кг", "1 kg"), price: 8000 },
      { id: "2kg", label: T("2 կգ", "2 кг", "2 kg"), price: 15000 },
    ] },
  { id: "fish-trout", cat: "fish", price: 4500, emoji: "🐠",
    name: T("Իշխան", "Форель (ишхан)", "Trout (Ishkhan)"),
    desc: T("Խորոված իշխան", "Форель на углях", "Grilled trout") },

  // ---------- SETS ----------
  { id: "set-1", cat: "sets", price: 11000, emoji: "🍖", badge: "hit",
    name: T("Սեթ N1 (3–4 հոգու համար)", "Сет №1 (на 3–4 человек)", "Set No. 1 (for 3–4 people)"),
    desc: T("Մատ, փափուկ, չալաղաջ, կծու բիբար, հավի քաբաբ, հավ, պլեճ",
            "Мат, мякоть, чалагач, острый перец, куриный кебаб, курица, плеч",
            "Mat, tenderloin, chalagach, hot pepper, chicken kebab, chicken, plech") },
  { id: "set-2", cat: "sets", price: 20000, emoji: "🍖",
    name: T("Սեթ N2", "Сет №2", "Set No. 2"),
    desc: T("Թոնիրի հավ, 3 հավի քաբաբ, 3 տավարի քաբաբ, բանջարեղեն, 2 կծու բիբար, 2 պլեճ, 2 հավի թևիկ, 2 իշխան",
            "Курица из тонира, 3 куриных кебаба, 3 кебаба из говядины, овощи, 2 острых перца, 2 плеч, 2 куриных крылышка, 2 форели",
            "Tonir chicken, 3 chicken kebabs, 3 beef kebabs, vegetables, 2 hot peppers, 2 plech, 2 chicken wings, 2 trout") },
  { id: "set-3", cat: "sets", price: 55000, emoji: "🎉",
    name: T("Սեթ N3 (մեծ ընկերության համար)", "Сет №3 (для большой компании)", "Set No. 3 (for a big group)"),
    desc: T("3 շիշ չալաղաջ, 3 շիշ մատ, 3 շիշ փափուկ, 2 թոնիրի գրիլ, 5 հավի քաբաբ, 5 տավարի քաբաբ, 3 բանջարեղեն, 3 հավի թևիկ, 3 կծու բիբար, 3 պլեճ",
            "3 шампура чалагача, 3 шампура мата, 3 шампура мякоти, 2 курицы-гриль из тонира, 5 куриных кебабов, 5 кебабов из говядины, 3 овощи, 3 куриных крылышка, 3 острых перца, 3 плеч",
            "3 skewers chalagach, 3 skewers mat, 3 skewers tenderloin, 2 tonir grill chickens, 5 chicken kebabs, 5 beef kebabs, 3 vegetables, 3 chicken wings, 3 hot peppers, 3 plech") },

  // ---------- SNACKS ----------
  { id: "fries", cat: "snacks", price: 400, emoji: "🍟",
    name: T("Կարտոֆիլ ֆրի", "Картофель фри", "French Fries"),
    desc: T("Խրթխրթան ֆրի", "Хрустящий фри", "Crispy fries") },
  { id: "country-potato", cat: "snacks", price: 600, emoji: "🥔",
    name: T("Գյուղական կարտոֆիլ", "Картофель по-деревенски", "Country Potatoes"),
    desc: T("Կարտոֆիլի կտորներ՝ համեմունքներով", "Дольки картофеля со специями", "Potato wedges with spices") },
  { id: "nuggets", cat: "snacks", price: 1500, emoji: "🍗",
    name: T("Նագեթսներ", "Наггетсы", "Nuggets"),
    desc: T("Հավի նագեթսներ", "Куриные наггетсы", "Chicken nuggets") },
  { id: "cheese-sticks", cat: "snacks", price: 1500, emoji: "🧀",
    name: T("Պանրային ձողիկներ", "Сырные палочки", "Cheese Sticks"),
    desc: T("Խրթխրթան պանրային ձողիկներ", "Хрустящие сырные палочки", "Crispy cheese sticks") },

  // ---------- HOT DOG & BURGER ----------
  { id: "hotdog", cat: "hotdog", emoji: "🌭",
    name: T("Հոթ դոգ", "Хот-дог", "Hot Dog"),
    desc: T("Նրբերշիկ, սոուսներ", "Сосиска, соусы", "Sausage, sauces"),
    options: [
      { id: "bread",  label: T("Հացով", "В булке", "In a bun"), price: 600 },
      { id: "lavash", label: T("Լավաշով", "В лаваше", "In lavash"), price: 600 },
      { id: "double", label: T("Դաբլ", "Дабл", "Double"), price: 800 },
    ] },
  { id: "bomb-burger", cat: "hotdog", price: 1100, img: M + "burger.jpg",
    name: T("Բուրգեր", "Бургер", "Burger"),
    desc: T("Հյութեղ միս, թարմ բանջարեղեն, սոուս, փափուկ հացիկ", "Сочное мясо, свежие овощи, соус, мягкая булочка", "Juicy meat, fresh vegetables, sauce, soft bun") },

  // ---------- SALADS ----------
  { id: "salad-stolichny", cat: "salads", price: 1500, emoji: "🥗",
    name: T("Մայրաքաղաքային", "Столичный", "Stolichny Salad"),
    desc: T("Դասական մայրաքաղաքային աղցան", "Классический салат «Столичный»", "Classic Stolichny salad") },
  { id: "salad-caesar", cat: "salads", price: 1700, img: M + "salad-caesar.jpg",
    name: T("Կեսար", "Цезарь", "Caesar"),
    desc: T("Հավ, աղցանի տերևներ, կրուտոններ, պարմեզան, սոուս", "Курица, листья салата, крутоны, пармезан, соус", "Chicken, lettuce, croutons, parmesan, dressing") },
  { id: "salad-summer", cat: "salads", price: 1300, img: M + "salad-summer.jpg",
    name: T("Ամառային", "Летний", "Summer Salad"),
    desc: T("Թարմ բանջարեղեն", "Свежие овощи", "Fresh vegetables") },
  { id: "salad-carrot", cat: "salads", price: 900, emoji: "🥕",
    name: T("Կորեական գազար", "Морковь по-корейски", "Korean Carrot"),
    desc: T("Կծվահամ գազար", "Пикантная морковь", "Spicy carrot salad") },
  { id: "omelette", cat: "salads", price: 900, emoji: "🍳",
    name: T("Լոլիկով ձվածեղ", "Яичница с помидорами", "Tomato Omelette"),
    desc: T("Ձու, լոլիկ", "Яйца, помидоры", "Eggs, tomatoes") },

  // ---------- SAUCES ----------
  { id: "sauce-white", cat: "sauces", price: 250, emoji: "🥛",
    name: T("Սպիտակ սոուս", "Белый соус", "White Sauce"), desc: T("Սոուս", "Соус", "Sauce") },
  { id: "sauce-mayo", cat: "sauces", price: 250, emoji: "🥚",
    name: T("Մայոնեզ", "Майонез", "Mayonnaise"), desc: T("Սոուս", "Соус", "Sauce") },
  { id: "sauce-cheese", cat: "sauces", price: 250, emoji: "🧀",
    name: T("Պանրային սոուս", "Сырный соус", "Cheese Sauce"), desc: T("Սոուս", "Соус", "Sauce") },
  { id: "sauce-ketchup", cat: "sauces", price: 250, emoji: "🍅",
    name: T("Կետչուպ", "Кетчуп", "Ketchup"), desc: T("Սոուս", "Соус", "Sauce") },

  // ---------- BEER ----------
  { id: "beer", cat: "drinks", price: 1300, emoji: "🍺",
    name: T("Գարեջուր", "Пиво", "Beer"),
    desc: T("Ամենա ԲՈՄԲ գարեջուրը (18+)", "Самое «бомбовое» пиво (18+)", "The most BOMB beer in town (18+)") },
];

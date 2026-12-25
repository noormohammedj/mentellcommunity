/* =====================================================================
   Mentell site config — ONE place for settings shared by every page.
   physical.html, mental.html and financial.html all load this file.
   Edit values here only. Never put a secret key or password in this file:
   it is public. Payment links and webhook URLs are fine.
   ===================================================================== */
window.MENTELL_CONFIG = {
  /* Google Sheet lead logging: your Apps Script Web App URL (ends in /exec).
     New Sheet 'Mentell Leads' (owner noormohammed.j@gmail.com), set up 5 Oct 2026. */
  googleSheetWebhook: 'https://script.google.com/macros/s/AKfycbwejRkoIlj-fz2wxOke2rz2Hydr62ZZPhj-msQAWpRmxPqPQSjofa_iaAW79ezHn6H62g/exec',

  /* [v16] Mentell database (Supabase, Mumbai). Both values are public by design: the
     publishable key only does what the database's access rules allow (log a lead, check an
     order). The secret key and Razorpay secrets live only in Supabase, never here. */
  supabaseUrl: 'https://hghrmxpvmfxviwnmnskm.supabase.co',
  supabasePublishableKey: 'sb_publishable_eeEM_dV1x6TRXvkefUxdJQ_lxzBZ__x',
  /* [v40, 22 Dec 2026] API layer (supabase/functions/api). When set, every call the pages make to the
     database, payments and login goes through this one front door (input checks + rate limits) instead of
     straight to Supabase. Empty = off (pages call Supabase directly, as before). Turn on only after the
     "api" Edge Function is deployed:  'https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/api'  */
  apiUrl: '',
  /* [v19, 7 Nov 2026] Leads go only to the database (Supabase). true = also copy them to the old Sheet. */
  sheetLeads: false,
  /* ₹99 plan on financial.html: paid through Razorpay Checkout (create-order / verify-payment
     Edge Functions). false = no paywall, the whole plan stays free as in v15. */
  paywall: true,
  /* [v26, 22 Nov 2026] FREE TIER SWITCH. false = no free results anywhere (launch test):
       /financial/, /en/, /hi/: the ₹99 screen comes straight after the expenses; the 'where you
         stand' result, habits and cuts open only after paying.
       /physical/: the FREE diet chart card is hidden; only the ₹499 plan shows.
       home page: the 'Free' labels on the Money and Body cards switch to the paid wording.
     true = everything goes back to how it was before 22 Nov 2026 (free result, then ₹99).
     /mental/ and /business/ have no paid tier, so this switch does not touch them. */
  freeTier: false,
  /* [v36, 3 Dec 2026] JODI KURUVI (savings buddy on the tracker's Today tab, /jodi/jodi.js).
     false = the whole Jodi card disappears on every page at once (the kill switch). Data stays in the database. */
  jodi: true,
  /* [v16.2] Where the ₹99 is paid: the Mentell Razorpay Payment Page (full pages.razorpay.com address,
     so the phone can be pre-filled; the short link is rzp.io/rzp/bLStKNl3). The page's payment is matched
     to the buyer by phone through the Razorpay webhook. '' = pay inside the page with Razorpay Checkout. */
  /* [v23] the $2 page for buyers outside India (Razorpay Payment Page in USD). '' = not live yet: the page asks them to WhatsApp Noor.
     [v35, 2 Dec 2026] no longer used: buyers outside India pay on PayPal (paypalLink below). */
  paymentPageUrlUsd: '',
  /* [v35, 2 Dec 2026] GOING GLOBAL. Buyers outside India pay this PayPal pay link (US$2.99, set in PayPal).
     The price here MUST match the PayPal link: it is what the page shows and what the server expects.
     Which price a visitor sees: their WhatsApp number's country once typed (+91 = India), before that the
     country their phone/computer clock is set to. India only ever sees priceIndia, everyone else only priceAbroad.
     paypalLink '' = PayPal off: buyers abroad are asked to WhatsApp Noor (as before). */
  paypalLink: 'https://www.paypal.com/ncp/payment/YJ9SYCZPC6V8Y',
  /* true once the PayPal link has a buyer field named "WhatsApp number" (PayPal -> Pay links & buttons -> edit the
     link -> Customer notes). Then the page tells buyers which number to type there, and the payment opens their plan
     by number. false = matched by email/time, or by the Transaction ID from their PayPal receipt. */
  paypalAsksNumber: false,
  priceIndia: { minor: 9900, cur: 'INR', label: '\u20B999' },
  priceAbroad: { minor: 299, cur: 'USD', label: '$2.99' },
  paymentPageUrl: 'https://pages.razorpay.com/pl_Tuags50lJ7O4hm/view',

  /* [v40, 21 Dec 2026] THE OFFER: the ONE source of truth for what the money plan costs and what it includes.
     Noor confirmed 21 Dec 2026: one-time payment, 30 days, no auto-debit, no auto-renewal, 7-day full refund.
     The paywall, Terms, Refund, FAQ, checkout note and WhatsApp/receipt templates all read from here
     (window.MentellOffer below). The price itself comes from priceIndia / priceAbroad above.
     Change a value here only together with the server (grant_for_payment = accessDays) and Razorpay. */
  offer: {
    product: 'Mentell Money Plan',
    accessDays: 30,          // what the server grants per payment
    oneTime: true,           // true = no subscription
    autoDebit: false,        // true would need Razorpay Subscriptions / UPI AutoPay: NOT built
    autoRenew: false,
    refundDays: 7,           // full refund if asked within this many days of paying
    refundStartDays: 2,      // working days for us to start a refund
    refundReachDays: '5–7',  // working days for the bank to show it
    merchantName: 'Mentell',            // the name the Rs99 Razorpay payment page / UPI approval shows (Noor confirmed 21 Dec 2026)
    legalName: 'Mentell Community',     // registered business name (Noor, 21 Dec 2026). NOT Thedayzero: that is a separate Razorpay account
    lending: false,          // Mentell never gives loans
    unpaidDeleteDays: 30     // [v41] Noor, 21 Dec 2026: unpaid / not-renewed data is deleted after 30 days by public.run_retention (supabase/migrations/20261221_retention*.sql). Set 0 if that nightly job is ever stopped.
  },

  /* [v40] TRUST BLOCK on the result + Rs99 screens. Only TRUE, confirmed lines.
     A line with ok:false is never shown. Noor must confirm before switching one on. */
  trust: {
    photo: '/noor-mohammed-mentell-founder.jpg',
    name: 'Noor Mohammed J',
    mission: true,                                    // "Mission: 100,000 men loan-free by end of 2027"
    ownLoans: { ok: true },                           // Noor confirmed 21 Dec 2026
    career: { ok: true, years: 16, firms: 'EY / Accenture' },    // Noor confirmed 21 Dec 2026: 16 years
    onTrack: { ok: false }   // 21 Dec 2026: the '450 on track' line is replaced by the live buyer counter (salesCount)
  },
 
  /* Razorpay Payment Links (public links, not keys) */
  loanPlanPaymentLink: 'https://rzp.io/rzp/bLStKNl3',      // ₹99 Mentell plan: Razorpay Payment Page "Close EMI soon with plan" (31 Oct 2026)

 
  /* [v41, 21 Dec 2026] SALES PROOF + FLIP COUNTER: total people who bought the Rs99 plan, ALL TIME.
     n = the latest true total (Noor: 353 on 21 Dec 2026). The site also asks the database for the live total
     (public.buyer_count(), supabase/migrations/20261221_buyer_count.sql) and shows whichever is higher, so the
     number grows by itself after every sale. {n} = the number, **words** = bold, '' = hidden for that language. */
  salesProof: {
    ta: 'Ippo varaikkum **{n}+ per** indha ₹99 EMI-free plan vaanginaanga.',
    en: '**{n}+ people** have bought this ₹99 EMI-free plan so far.',
    hi: 'अब तक **{n}+ लोगों** ने यह ₹99 EMI-मुक्त प्लान लिया है।',
    ja: 'これまでに**{n}人以上**がこの完済プランを購入しました。',
    zh: '至今已有**{n}多人**购买了这份还清贷款计划。',
    es: '**Más de {n} personas** ya compraron este plan para salir de deudas.',
    fr: '**Plus de {n} personnes** ont déjà acheté ce plan de remboursement.',
    de: '**Über {n} Menschen** haben diesen Schuldenfrei-Plan schon gekauft.',
    ar: 'اشترى **أكثر من {n} شخصًا** خطة سداد الديون هذه حتى الآن.'
  },

  salesCount: {
    n: 353,
    asOf: '21 Dec 2026',
    live: true,   // false = never ask the database, show n only
    words: {
      ta: 'Ippo varaikkum **{n}+ per** ₹99 plan vaanginaanga.',
      en: '**{n}+ people** have bought the ₹99 plan so far.',
      hi: 'अब तक **{n}+ लोगों** ने ₹99 प्लान लिया है।',
      ja: 'これまでに**{n}人以上**が購入しました。',
      zh: '至今已有**{n}多位**用户购买。',
      es: '**Más de {n} personas** ya lo compraron.',
      fr: '**Plus de {n} personnes** l’ont déjà acheté.',
      de: 'Schon von **über {n} Menschen** gekauft.',
      ar: 'اشتراه **أكثر من {n} شخصًا** حتى الآن.'
    }
  },

  /* Contact + community */
  whatsappNumber: '919629843122',
  communityLink: 'https://chat.whatsapp.com/Jqjs0nPE7RY7Rt5lJ3nIKo',
  youtubeLink: 'https://www.youtube.com/@Noormohammed.j',
  instagramLink: 'https://www.instagram.com/mentell.community/',
 
  /* Gate: name + WhatsApp are always required. Set true to ALSO require tapping
     Community + YouTube (taps can't be verified; YouTube policy risk; see handover). */
  requireSocialTaps: false,
 
  /* Social proof: real "can free up" amounts users sent you (₹/month). Amounts only,
     never names or numbers. Empty array = strip hidden. */
  recentResults: [608, 1308, 1824, 3709],
 
  /* [v40] Proof inside the money funnel: ONLY entries with permission:true are shown, first name + city only,
     never a phone number. */
  funnelProof: [
    // Noor confirmed 21 Dec 2026 that these people gave permission (a third, about coaching, was dropped when coaching was removed). First initial + city only; no savings amounts
    // in the funnel (results differ, nothing is guaranteed).
    { name: 'K., Chennai', ta: 'Leak calculator paathu shock aayitten, evalo kaasu waste pannitu irundhu irukkean. Thanks bro.', permission: true },
    { name: 'A., Coimbatore', ta: 'Eppo paaru tension-aave irukkum, ippo dhaan konjam nimmadhiya irukku.', permission: true }
  ],

 
  /* ₹99 payment check + "Restore my plan" (/financial/). Paste the /exec URL of the
     SEPARATE 'Mentell Payments Endpoint' script here (see PAYMENTS-SETUP.md).
     '' = off: the page works exactly as before (unlock on ?paid=1, no restore box). */
  paymentCheckUrl: '',

  /* Optional: extra webhook (Make / Pabbly / Zapier) for instant alerts. '' = off.
     The Apps Script already emails you on every lead; see handover. */
  notifyWebhook: '',
 
  /* Daily money tracker on financial.html: on Supabase since v19 (WhatsApp number + password).
     false = tracker off (page ends at the PDF). The old Apps Script tracker is retired. */
  tracker: true,

  /* GA4 ID (the tag in each page's <head> uses this same ID) */
  analyticsMeasurementId: 'G-CYPL2VHDKP',

  /* Products sold through Razorpay Payment Links, keyed by the link's last part.
     Used by the analytics layer below to send begin_checkout / purchase with the
     right ₹ value on pages that don't track payments themselves (/physical/).
     financial.html tracks its own ₹99 payments, so it is not listed.
     If you change a price on Razorpay, change it here too. */
  analyticsProducts: {
    'jfq9RaF': { id: 'diet_plan_499', name: 'Custom Diet Chart', price: 499, page: 'physical' }
  }
};
 
/* =====================================================================
   [v35, 2 Dec 2026] GOING GLOBAL: country, price and language (window.MentellGeo).
   - country: from the clock's time zone (no network call, no IP lookup), then the browser's
     language region. Only used to pick the price and the first language; nothing is sent anywhere.
   - price: India sees only priceIndia, everyone else only priceAbroad (see above). Once the buyer
     types a WhatsApp number, its country code decides instead (the money pages do that).
   - language: the phone's own language first (a Japanese phone gets /ja/), then the country.
     Visitors are moved only from the home page and /en/, only on their first visit, never search
     engine bots, and never again after they pick a language in the switcher.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.MENTELL_CONFIG || {};
  // language -> page. Codes are the standard ISO ones (Japanese = ja, Chinese = zh); /jp/ and /ch/ forward here.
  var LANGS = {
    ta: { path: '/financial/', name: 'Tanglish' }, en: { path: '/en/', name: 'English' }, hi: { path: '/hi/', name: 'हिन्दी' },
    ja: { path: '/ja/', name: '日本語' }, zh: { path: '/zh/', name: '中文' }, es: { path: '/es/', name: 'Español' },
    fr: { path: '/fr/', name: 'Français' }, de: { path: '/de/', name: 'Deutsch' }, ar: { path: '/ar/', name: 'العربية', rtl: true }
  };
  var ORDER = ['en', 'ta', 'hi', 'es', 'fr', 'de', 'ar', 'zh', 'ja'];
  // time zone -> country (zones not listed fall back to the language region)
  var TZ = {
    'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN', 'Asia/Chongqing': 'CN', 'Asia/Chungking': 'CN',
    'Asia/Harbin': 'CN', 'Asia/Urumqi': 'CN', 'Asia/Kashgar': 'CN', 'PRC': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Macau': 'MO', 'Asia/Taipei': 'TW',
    'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Colombo': 'LK', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA',
    'Asia/Kuwait': 'KW', 'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH', 'Asia/Amman': 'JO', 'Asia/Beirut': 'LB', 'Asia/Baghdad': 'IQ',
    'Africa/Cairo': 'EG', 'Africa/Casablanca': 'MA', 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Europe/London': 'GB',
    'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Africa/Ceuta': 'ES', 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Luxembourg': 'LU',
    'Europe/Monaco': 'MC', 'Europe/Berlin': 'DE', 'Europe/Busingen': 'DE', 'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH', 'Europe/Vaduz': 'LI',
    'America/Mexico_City': 'MX', 'America/Monterrey': 'MX', 'America/Cancun': 'MX', 'America/Tijuana': 'MX', 'America/Bogota': 'CO',
    'America/Lima': 'PE', 'America/Santiago': 'CL', 'America/Caracas': 'VE', 'America/Guayaquil': 'EC', 'America/La_Paz': 'BO',
    'America/Asuncion': 'PY', 'America/Montevideo': 'UY', 'America/Guatemala': 'GT', 'America/Havana': 'CU', 'America/Santo_Domingo': 'DO',
    'America/Tegucigalpa': 'HN', 'America/El_Salvador': 'SV', 'America/Managua': 'NI', 'America/Costa_Rica': 'CR', 'America/Panama': 'PA'
  };
  // country -> language, used only when the phone's own language is one we don't have (e.g. Catalan in Spain).
  // Gulf countries are left out on purpose: most Mentell users there are Tamil/Indian, so they keep English unless the phone is in Arabic.
  var C2L = { JP: 'ja', CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh', ES: 'es', MX: 'es', CO: 'es', PE: 'es', CL: 'es', VE: 'es', EC: 'es', BO: 'es',
    PY: 'es', UY: 'es', GT: 'es', CU: 'es', DO: 'es', HN: 'es', SV: 'es', NI: 'es', CR: 'es', PA: 'es', AR: 'es', FR: 'fr', BE: 'fr', LU: 'fr',
    MC: 'fr', DE: 'de', AT: 'de', CH: 'de', LI: 'de', EG: 'ar', JO: 'ar', LB: 'ar', IQ: 'ar', MA: 'ar', DZ: 'ar', TN: 'ar' };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function tz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function langs() { return (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).map(function (l) { return String(l || ''); }); }
  function country() {
    var z = tz();
    if (TZ[z]) return TZ[z];
    if (/^America\/Argentina\//.test(z)) return 'AR';
    var l = langs();
    for (var i = 0; i < l.length; i++) { var m = /[-_]([A-Za-z]{2})$/.exec(l[i]); if (m) return m[1].toUpperCase(); }
    if (z && !/^(UTC|Etc\/|GMT)/.test(z)) return 'XX';   // a real zone we don't list: abroad
    return 'IN';                                          // no clock zone at all (rare): the home market, as before
  }
  var CC = country();
  var INDIA = CC === 'IN';
  function suggestLang() {
    var p = (langs()[0] || '').toLowerCase().split(/[-_]/)[0];
    if (LANGS[p]) return p;
    return C2L[CC] || 'en';
  }
  var BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|lighthouse|headless/i.test(navigator.userAgent || '') || navigator.webdriver;
  var path = location.pathname.replace(/index\.html$/, '');
  var here = null; for (var k in LANGS) if (LANGS[k].path === path) here = k;
  var qs = (function () { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
  if (qs && LANGS[qs.get('lang')]) lsSet('mentell_lang', qs.get('lang'));   // ?lang=xx pins a language (links Noor shares)
  // First visit of the home page or /en/: open the visitor's language. Never bots, never after a pick.
  if (!BOT && (path === '/' || path === '/en/') && !(qs && qs.get('nolang'))) {
    var saved = lsGet('mentell_lang');
    // In India nobody is moved unless they picked a language themselves (a phone set to French in Chennai stays on /en/)
    var want = saved && LANGS[saved] ? saved : INDIA ? 'en' : suggestLang();
    // only the new world languages move people; Tamil/Hindi visitors keep the page they opened
    if (want !== 'en' && want !== 'ta' && want !== 'hi' && LANGS[want] && LANGS[want].path !== path) {
      if (!saved) lsSet('mentell_lang_auto', want);
      location.replace(LANGS[want].path + location.search + location.hash);
      return;
    }
  }
  function priceFor(phone) {
    var p = String(phone || '').replace(/\D/g, '');
    var india = phone ? /^91[6-9]\d{9}$/.test(p) : INDIA;
    return india ? (C.priceIndia || { minor: 9900, cur: 'INR', label: '₹99' }) : (C.priceAbroad || { minor: 299, cur: 'USD', label: '$2.99' });
  }
  window.MentellGeo = {
    country: CC, india: INDIA, langs: LANGS, order: ORDER, here: here, suggest: suggestLang,
    price: priceFor,
    // picked in a switcher: remembered, so the home page and /en/ never move them again
    pick: function (l) { if (LANGS[l]) lsSet('mentell_lang', l); }
  };
  // Pages with <span data-price></span> (terms, refund, shipping…): only this visitor's own price.
  function fill() {
    var p = priceFor(''), els = document.querySelectorAll('[data-price]');
    for (var i = 0; i < els.length; i++) els[i].textContent = els[i].getAttribute('data-price') === 'cur' ? (p.cur === 'INR' ? 'Indian rupees (INR)' : 'US dollars (USD)') : p.label;
    var only = document.querySelectorAll('[data-only]');
    for (var j = 0; j < only.length; j++) only[j].hidden = only[j].getAttribute('data-only') !== (INDIA ? 'in' : 'abroad');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();

/* [v27] free tier off: the shared header button says what it costs */
(function () {
  if ((window.MENTELL_CONFIG || {}).freeTier !== false) return;
  function swap() { var b = document.querySelectorAll('.x-btn'); for (var i = 0; i < b.length; i++) if (/^\s*Free plan\s*$/.test(b[i].textContent)) b[i].textContent = '\u20B999 plan'; }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', swap); else swap();
})();

/* Backward compatibility: older code on physical/mental reads these globals. */
window.MENTELL_LEADS_URL = window.MENTELL_CONFIG.googleSheetWebhook;
window.MENTELL_ROADMAP_PAY_URL = window.MENTELL_CONFIG.loanPlanPaymentLink;

/* [v16] Leads → Mentell database. Every page sends its lead rows with fetch() to the Sheet URL
   above; this copies each row to the database (public.log_lead) as well, so no page needed
   changing. With sheetLeads: false the Sheet copy is skipped. A failed copy never blocks a page. */
(function () {
  'use strict';
  var C = window.MENTELL_CONFIG || {};
  var SHEET = C.googleSheetWebhook, SB = C.supabaseUrl, KEY = C.supabasePublishableKey;
  if (!window.fetch || !SHEET || !SB || !KEY) return;
  var send = window.fetch.bind(window);

  function payload(d) {
    var p = {}, utm = {}, k;
    for (k in d) {
      if (!Object.prototype.hasOwnProperty.call(d, k) || d[k] === '' || d[k] === null || d[k] === undefined) continue;
      if (/^utm_(source|medium|campaign|term|content)$/.test(k)) utm[k] = String(d[k]).slice(0, 60);
      else p[k] = d[k];
    }
    if ('paid' in p) {               // pages send 1/0, true/false or 'yes'/'no'
      var v = String(p.paid).toLowerCase();
      if (/^(1|true|yes)$/.test(v)) p.paid = true; else if (/^(0|false|no)$/.test(v)) p.paid = false; else delete p.paid;
    }
    if (Object.keys(utm).length) p.utm = utm;
    var s = JSON.stringify(p);
    if (s.length > 7000) {           // the database takes up to ~8 KB: drop the biggest fields first
      Object.keys(p).sort(function (a, b) { return JSON.stringify(p[b]).length - JSON.stringify(p[a]).length; })
        .forEach(function (key) { if (JSON.stringify(p).length > 7000 && !/^(event|source|leadId|name|phone|number|page)$/.test(key)) delete p[key]; });
    }
    return p;
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url === SHEET && init && typeof init.body === 'string' && String(init.method || 'GET').toUpperCase() === 'POST') {
      try {
        var d = JSON.parse(init.body);
        if (d && typeof d === 'object') {
          send(window.MentellAPI ? window.MentellAPI.url('/rest/v1/rpc/log_lead') : SB + '/rest/v1/rpc/log_lead', {
            method: 'POST', keepalive: true,
            headers: { 'Content-Type': 'application/json', apikey: KEY },
            body: JSON.stringify({ payload: payload(d) })
          }).catch(function () {});
        }
      } catch (e) { /* not JSON: leave it to the Sheet */ }
      if (C.sheetLeads === false) return Promise.resolve(new Response(null, { status: 204 }));
    }
    return send(input, init);
  };
})();

/* =====================================================================
   Mentell analytics layer (v1, 8 Oct 2026). Runs on every page that loads
   this file. Load this file BEFORE the GA tag in <head> so the settings
   below reach the first page_view. Nothing here sends name, phone or email.

   What it does:
   1. Same lead event everywhere: physical/mental 'whatsapp_lead_captured'
      also sends GA4's standard 'generate_lead' (financial already does).
   2. ₹499 diet plan: 'begin_checkout' on Pay click, 'purchase' (₹499) on
      the ?paid=1 return. Values come from analyticsProducts above.
   3. A purchase is counted once per device (same transaction_id = skipped).
   4. Your own devices: open any page with ?internal=1 once → GA is switched
      off on that browser for good (a small "GA off" tag shows bottom-left).
      ?internal=0 switches it back on. ?ga_debug=1 = send this visit to
      GA DebugView tagged as internal, to check tracking.
   5. Razorpay returns (?paid=1 / ?coaching=1, or a razorpay referrer) keep
      the visitor's original source (Instagram, reel…) instead of "rzp.io".
   6. The Lead ID (random, e.g. L1abc…) is sent as GA user_id, so one person
      across physical / mental / financial counts as one user.
   7. Every site event (leads, checkout, purchase, tool events) carries
      page_pillar (home / physical / mental / financial / about). GA's own
      automatic page_view/scroll don't; use the page path for those.
   ===================================================================== */
(function () {
  'use strict';
  var CFG = window.MENTELL_CONFIG || {};
  var GA_ID = CFG.analyticsMeasurementId || 'G-CYPL2VHDKP';
  var PRODUCTS = CFG.analyticsProducts || {};

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function qp(k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } }

  /* Which page are we on? */
  var file = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  var PILLAR = { index: 'home', physical: 'physical', mental: 'mental', financial: 'financial', about: 'about' }[file] || file;

  /* 4. Internal devices */
  if (qp('internal') === '1') lsSet('mentell_internal', '1');
  if (qp('internal') === '0') lsDel('mentell_internal');
  var DEBUG = qp('ga_debug') === '1';
  var INTERNAL = lsGet('mentell_internal') === '1';
  if (INTERNAL && !DEBUG) window['ga-disable-' + GA_ID] = true;

  /* 8. "Open in Chrome" hand-off (/financial/). The Instagram browser sends the
     visitor's calculator answers in ?mh=…; we save them here and remove ?mh from the
     address bar BEFORE the GA tag reads the URL, so the numbers never reach GA.
     Name, phone and saved-plan keys are never carried or accepted. [v12] The ₹99 "paid"
     flag is carried (same trust level as ?paid=1) so a buyer who moves to Chrome keeps
     the plan and can download the PDF; it never fires a second purchase event. */
  (function handoff() {
    var raw = qp('mh');
    if (!raw) return;
    try {
      if (raw.length <= 20000) {
        var json = decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/'))));
        var d = clean(JSON.parse(json), 0);
        if (d && typeof d === 'object') {
          if (d.l && typeof d.l === 'object' && d.l.leaks) { delete d.l.name; delete d.l.phone; lsSet('mentell_leak_v2', JSON.stringify(d.l)); }
          if (d.n && typeof d.n === 'object' && Array.isArray(d.n.loans)) lsSet('mentell_loans_v1', JSON.stringify(d.n));
          if (d.p === true) lsSet('mentell_roadmap_paid', '1'); // [v12]
          if (d.m && typeof d.m === 'object' && d.m.v === 15) { delete d.m.name; delete d.m.phone; lsSet('mentell_money_v15', JSON.stringify(d.m)); } // [v15] new money-plan answers
          if (typeof d.id === 'string' && /^L[a-z0-9]{6,20}$/.test(d.id) && !lsGet('mentell_lead_id')) lsSet('mentell_lead_id', d.id);
          try {
            if (d.g === true) sessionStorage.setItem('mentell_gate_ok', '1');
            if (d.a === true) sessionStorage.setItem('mentell_analyzed', '1');
            sessionStorage.setItem('mentell_handoff', '1');
          } catch (e) {}
        }
      }
    } catch (e) {}
    try {
      var u = new URL(location.href);
      var target = (u.searchParams.get('mt') || '').replace(/[^a-zA-Z0-9_-]/g, '');
      u.searchParams.delete('mh'); u.searchParams.delete('mt');
      history.replaceState(null, '', u.pathname + (u.searchParams.toString() ? '?' + u.searchParams : '') + (target ? '#' + target : u.hash));
    } catch (e) {}
  })();
  /* [v21] WhatsApp follow-up link: ?r=<token> is kept for this tab only and removed before GA. */
  (function followup() {
    // [v22] ?g=<id> = give-access link, same handling
    var t = qp('r'), g = qp('g'), a = qp('a'); if (!t && !g && !a) return;
    var uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    try { if (t && uuid.test(t)) sessionStorage.setItem('mm_rt', t.toLowerCase()); if (g && uuid.test(g)) sessionStorage.setItem('mm_gift', g.toLowerCase()); if (a && uuid.test(a)) sessionStorage.setItem('mm_access', a.toLowerCase()); } catch (e) {}
    try { var u = new URL(location.href); u.searchParams.delete('r'); u.searchParams.delete('g'); u.searchParams.delete('a'); history.replaceState(null, '', u.pathname + (u.searchParams.toString() ? '?' + u.searchParams : '') + u.hash); } catch (e) {}
  })();
  /* Keep only plain numbers / short safe text / booleans, a few levels deep. */
  function clean(v, depth) {
    if (depth > 6) return undefined;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (typeof v === 'boolean' || v === null) return v;
    if (typeof v === 'string') return v.replace(/[<>"'`&\\]/g, '').slice(0, 80);
    if (Array.isArray(v)) return v.slice(0, 30).map(function (x) { return clean(x, depth + 1); });
    if (typeof v === 'object') {
      var o = {}, n = 0;
      for (var k in v) {
        if (!Object.prototype.hasOwnProperty.call(v, k) || n++ > 60) continue;
        if (!/^[A-Za-z0-9_]{1,30}$/.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        var c = clean(v[k], depth + 1);
        if (c !== undefined) o[k] = c;
      }
      return o;
    }
    return undefined;
  }
  window.MentellClean = function (v) { return clean(v, 0); };

  /* Commands queued straight into dataLayer run before the page's own
     gtag('config') when this file loads first in <head>. */
  window.dataLayer = window.dataLayer || [];
  function dl() { window.dataLayer.push(arguments); }

  var base = { page_pillar: PILLAR };
  if (DEBUG) { base.debug_mode = true; base.traffic_type = 'internal'; }

  /* 5. Razorpay returns: don't let rzp.io / razorpay.com take credit */
  var ref = document.referrer || '';
  var PAID_RETURN = qp('paid') === '1' || qp('coaching') === '1' || !!qp('razorpay_payment_id');
  if (PAID_RETURN || /(^|\.)(rzp\.io|razorpay\.com|razorpay\.me)(\/|:|$)/i.test(ref.replace(/^https?:\/\//, ''))) {
    base.ignore_referrer = 'true';
  }

  /* 6. user_id = Lead ID (random, not personal data) */
  var userIdSent = null;
  function leadId() { return lsGet('mentell_lead_id'); }
  var lid = leadId();
  if (lid) { base.user_id = lid; userIdSent = lid; }

  dl('set', base);

  /* 3. One purchase per transaction_id per device */
  function txSeen(tx) {
    var list = (lsGet('mentell_ga_tx') || '').split('|');
    return list.indexOf(tx) !== -1;
  }
  function txRemember(tx) {
    var list = (lsGet('mentell_ga_tx') || '').split('|').filter(Boolean);
    list.push(tx);
    lsSet('mentell_ga_tx', list.slice(-50).join('|'));
  }

  /* Wrap the page's gtag() once it exists, so every page's events pass through here */
  function wrapGtag() {
    var orig = window.gtag;
    if (typeof orig !== 'function' || orig.__mentell) return typeof orig === 'function';
    var wrapped = function (cmd, name, params) {
      if (cmd !== 'event') return orig.apply(this, arguments);
      var p = {}, skip = false, extraLead = null;
      try {
        if (params && typeof params === 'object') for (var k in params) p[k] = params[k];
        if (!('page_pillar' in p)) p.page_pillar = PILLAR;
        if (DEBUG) { p.debug_mode = true; p.traffic_type = 'internal'; }
        /* Lead ID may have been created just now (at the lead form) */
        var id = leadId();
        if (id && id !== userIdSent) { userIdSent = id; orig('set', { user_id: id }); }
        if (name === 'purchase' && p.transaction_id) {
          var tx = String(p.transaction_id);
          if (txSeen(tx)) skip = true; else txRemember(tx);
        }
        if (name === 'whatsapp_lead_captured') {
          extraLead = { method: 'whatsapp_form', lead_source: PILLAR, item: p.item || '', page_pillar: PILLAR };
          if (DEBUG) { extraLead.debug_mode = true; extraLead.traffic_type = 'internal'; }
        }
      } catch (e) { p = params; }
      if (skip) return;
      var r = orig.call(this, 'event', name, p);
      if (extraLead) orig('event', 'generate_lead', extraLead);
      return r;
    };
    wrapped.__mentell = true;
    window.gtag = wrapped;
    return true;
  }
  wrapGtag();

  function track(name, params) { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); }
  function today() { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
  function deviceId() {
    var d = lsGet('mentell_ga_device');
    if (!d) { d = 'D' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); lsSet('mentell_ga_device', d); }
    return d;
  }
  function productFromHref(href) {
    var m = /rzp\.io\/(?:rzp\/|l\/)?([A-Za-z0-9]+)/.exec(href || '');
    return m && PRODUCTS[m[1]] ? PRODUCTS[m[1]] : null;
  }
  function item(pr) { return [{ item_id: pr.id, item_name: pr.name, price: pr.price, quantity: 1 }]; }

  /* 2a. begin_checkout when a listed payment link is tapped (pages that don't track it themselves) */
  if (PILLAR !== 'financial') {
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="rzp.io"]') : null;
      var pr = a && productFromHref(a.getAttribute('href'));
      if (!pr) return;
      wrapGtag();
      track('begin_checkout', { currency: 'INR', value: pr.price, items: item(pr), link_location: a.closest('[id]') ? a.closest('[id]').id : '' });
    }, true);
  }

  /* 2b. purchase on the ?paid=1 return, for products whose page is this one */
  var pendingPurchase = null;
  if (qp('paid') === '1') {
    for (var key in PRODUCTS) if (PRODUCTS[key].page === PILLAR) { pendingPurchase = PRODUCTS[key]; break; }
  }

  function onReady() {
    wrapGtag();
    if (pendingPurchase) {
      var pr = pendingPurchase; pendingPurchase = null;
      track('purchase', { currency: 'INR', value: pr.price, transaction_id: pr.id + '-' + (leadId() || deviceId()) + '-' + today(), items: item(pr) });
    }
    if (INTERNAL && document.body && !document.getElementById('mentellGaOff')) {
      var tag = document.createElement('div');
      tag.id = 'mentellGaOff';
      tag.textContent = DEBUG ? 'GA debug (internal)' : 'GA off · internal';
      tag.title = 'This browser is marked as Mentell internal. Open any page with ?internal=0 to switch GA back on.';
      tag.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;font:600 11px/1 system-ui,sans-serif;padding:5px 8px;border-radius:99px;background:rgba(26,19,48,.78);color:#fff;pointer-events:none;';
      document.body.appendChild(tag);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();

  window.MentellAnalytics = { version: 1, pillar: PILLAR, internal: INTERNAL, debug: DEBUG };
})();

/* =====================================================================
   [v40, 22 Dec 2026] Mentell API client. Every page's backend call goes through MentellAPI.url(path):
   with MENTELL_CONFIG.apiUrl set, a Supabase path is turned into its API route (the same list as
   supabase/functions/api/routes.ts); with it empty, the path goes straight to Supabase as before.
   Paths with no route (the admin page) always go straight to Supabase.
   ===================================================================== */
(function () {
  var C = window.MENTELL_CONFIG || {};
  var SB = String(C.supabaseUrl || '');
  var A = String(C.apiUrl || '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(A) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(A.split('/').slice(0, 3).join('/'))) A = '';
  var RPC = {
    buyer_count: 'stats/buyers', recent_buyers: 'stats/recent-buyers', notify_live: 'notify/live',
    log_lead: 'leads', log_funnel_event: 'events',
    start_page_order: 'orders/page', start_paypal_order: 'orders/paypal', claim_paypal: 'orders/paypal/claim',
    order_status: 'orders/status', my_access_link: 'orders/link', tag_order: 'orders/tag',
    restore_access: 'access/restore', request_my_link: 'access/request-link', redeem_gift: 'access/gift', resume_plan: 'access/resume',
    tracker_state: 'me/state', tracker_save_plan: 'me/plan', tracker_log: 'me/log', tracker_delete: 'me/delete', tracker_launch: 'me/launch',
    jodi_get: 'jodi/get', jodi_invite: 'jodi/invite', jodi_accept: 'jodi/accept', jodi_chirp: 'jodi/chirp',
    jodi_push: 'jodi/push', jodi_leave: 'jodi/leave', jodi_report: 'jodi/report'
  };
  var FN = { account: 'account', 'create-order': 'orders/razorpay', 'verify-payment': 'orders/verify' };
  function route(path) {
    var m;
    if ((m = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(path))) return RPC[m[1]] || null;
    if ((m = /^\/functions\/v1\/([a-z-]+)$/.exec(path))) return FN[m[1]] || null;
    if (path === '/auth/v1/token?grant_type=refresh_token') return 'auth/refresh';
    if (path === '/auth/v1/logout') return 'auth/logout';
    return null;
  }
  window.MentellAPI = {
    on: !!A,
    route: route,
    url: function (path) { var r = A && route(path); return r ? A + '/v1/' + r : SB + path; }
  };
})();

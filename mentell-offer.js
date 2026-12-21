/* =====================================================================
   [v40, 21 Dec 2026] Mentell offer + script toggle (one file, no build step).

   1. window.MentellOffer: every sentence about the price, duration, renewal, auto-debit,
      refund and the Razorpay business name is built HERE from MENTELL_CONFIG.offer and
      priceIndia / priceAbroad. Pages never hard-code "30 days" or "refund" again: they put
        <span data-offer="once"></span>            one line, in the visitor's script
        <div data-offer-box></div>                 the full "before you pay" box
      and this file fills them. Tests (tests/pricing.test.js) check that no page contradicts it.

   2. window.MentellScript: Tanglish (Roman) <-> Tamil script toggle.
        <h2 data-tam="தமிழ் text">Tanglish text</h2>          plain text swap
        <p data-tam-html="<b>தமிழ்</b> text">...</p>          swap with markup (our own strings only)
        <div data-script-toggle></div>                         the toggle buttons
      The choice is kept in localStorage 'mentell_script' ('tl' or 'ta'). Pages listen for the
      'mentell:script' event to redraw their own dynamic text.
   Nothing here sends data anywhere.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.MENTELL_CONFIG || {};
  var O = C.offer || {};
  var DAYS = O.accessDays || 30, REF = O.refundDays || 7, MERCHANT = O.merchantName || 'Mentell', LEGAL = O.legalName || 'Mentell Community';
  var CONT = O.continueLabel || '₹299', DEL = O.unpaidDeleteDays || 0;   // [v41] optional continuation price; unpaid-lead deletion (0 = not promised)
  var WA = String(C.whatsappNumber || '');
  var WA_SHOW = WA.length === 12 ? '+' + WA.slice(0, 2) + ' ' + WA.slice(2, 7) + ' ' + WA.slice(7) : '+' + WA;

  function price(phone) {
    try { if (window.MentellGeo) return window.MentellGeo.price(phone || '').label; } catch (e) {}
    return (C.priceIndia && C.priceIndia.label) || '\u20B999';
  }

  // Every offer sentence, in three scripts. tl = Tanglish (Roman Tamil), ta = Tamil script, en = English.
  // {p} = price label, {d} = access days, {r} = refund days, {m} = merchant name, {w} = support WhatsApp.
  var T = {
    once: {
      tl: '{p} · ore oru thadavai pay · {d} naal access',
      ta: '{p} · ஒரே ஒரு முறை கட்டணம் · {d} நாள் அணுகல்',
      en: '{p} · one-time payment · {d} days access'
    },
    per: {   // the short line next to the big price
      tl: '· {d} naal · Ore oru thadavai · Auto-debit illa',
      ta: '· {d} நாள் · ஒரே முறை · ஆட்டோ-டெபிட் இல்லை',
      en: '· {d} days · One-time · No auto-debit'
    },
    renew: {
      tl: 'Auto-debit illa. Thaanaa renew aagaadhu. {d} naal apram {c}-ku continue pannalaam, neenga venumnu choose panna mattum.',
      ta: 'ஆட்டோ-டெபிட் இல்லை. தானாக புதுப்பிக்கப்படாது. {d} நாள் முடிந்ததும் {c} கட்டி தொடரலாம், நீங்கள் விரும்பினால் மட்டும்.',
      en: 'No auto-debit. No auto-renewal. After {d} days you can continue for {c}, only if you choose to.'
    },
    // [v41] Rs99 FAQ above the form (Noor, 21 Dec 2026)
    faqDaysQ: { tl: '{p} evlo naal?', ta: '{p} எத்தனை நாள்?', en: 'How long is {p}?' },
    faqDaysA: { tl: '{d} naal. Ore oru thadavai pay.', ta: '{d} நாள். ஒரே ஒரு முறை கட்டணம்.', en: '{d} days. One-time payment.' },
    faqAutoQ: { tl: 'Auto-debit irukka?', ta: 'ஆட்டோ-டெபிட் இருக்கா?', en: 'Is there auto-debit?' },
    faqAutoA: { tl: 'Illa. Subscription illa.', ta: 'இல்லை. சந்தா இல்லை.', en: 'No. No subscription.' },
    faqContQ: { tl: '{c} kattayama?', ta: '{c} கட்டாயமா?', en: 'Is {c} compulsory?' },
    faqContA: { tl: 'Illa. {d} naal apram venumna mattum continue pannalaam. Thaanaa edhuvum cut aagaadhu.', ta: 'இல்லை. {d} நாள் கழித்து வேண்டுமென்றால் மட்டும் தொடரலாம். தானாக எதுவும் கழிக்கப்படாது.', en: 'No. After {d} days, continue only if you want. Nothing is charged automatically.' },
    faqRefQ: { tl: 'Refund eppadi?', ta: 'பணம் திரும்ப எப்படி?', en: 'How do refunds work?' },
    faqRefA: { tl: '{r} naal-kulla WhatsApp {w}-ku message pannunga, full {p} refund.', ta: '{r} நாட்களுக்குள் WhatsApp {w}-க்கு செய்தி அனுப்புங்கள், முழு {p} திரும்பக் கிடைக்கும்.', en: 'Message WhatsApp {w} within {r} days for a full {p} refund.' },
    faqNameQ: { tl: 'Razorpay-la enna name varum?', ta: 'Razorpay-ல் என்ன பெயர் வரும்?', en: 'What name shows on Razorpay?' },
    faqNameA: { tl: '"{m}" nu varum. Adhu Mentell dhaan; registered business name {l}.', ta: '"{m}" என்று வரும். அது Mentell தான்; பதிவு செய்யப்பட்ட வணிகப் பெயர் {l}.', en: 'It shows "{m}". That is Mentell; the registered business name is {l}.' },
    // [v41] one line above the pay button: what is saved, when (P0-9)
    saveLine: {
      tl: 'Continue panna peyar / WhatsApp + unga answers save aagum. Spam illa. Loan call illa.',
      ta: 'தொடர்ந்தால் பெயர் / WhatsApp + உங்கள் பதில்கள் சேமிக்கப்படும். ஸ்பேம் இல்லை. கடன் அழைப்பு இல்லை.',
      en: 'When you continue, your name / WhatsApp + answers are saved. No spam. No loan calls.'
    },
    saveLineDel: {
      tl: 'Continue panna peyar / WhatsApp + unga answers save aagum. Pay pannalana {x} naal-la delete aagidum. Spam illa. Loan call illa.',
      ta: 'தொடர்ந்தால் பெயர் / WhatsApp + உங்கள் பதில்கள் சேமிக்கப்படும். பணம் செலுத்தவில்லை என்றால் {x} நாளில் நீக்கப்படும். ஸ்பேம் இல்லை. கடன் அழைப்பு இல்லை.',
      en: 'When you continue, your name / WhatsApp + answers are saved. If you do not pay, they are deleted in {x} days. No spam. No loan calls.'
    },
    // [v41] sticky pay bar on the Rs99 screen
    sticky: { tl: '{p} · {d} naal · Auto-debit illa', ta: '{p} · {d} நாள் · ஆட்டோ-டெபிட் இல்லை', en: '{p} · {d} days · No auto-debit' },
    refund: {
      tl: 'Pidikkalana {r} naal-kulla WhatsApp pannunga, full {p} refund. Kelvi illa.',
      ta: 'பிடிக்கவில்லை என்றால் {r} நாட்களுக்குள் WhatsApp செய்யுங்கள், முழு {p} திரும்பக் கிடைக்கும். கேள்வி இல்லை.',
      en: 'Not happy? WhatsApp us within {r} days for a full {p} refund. No questions.'
    },
    merchant: {
      tl: 'Razorpay payment page-la "{m}" nu varum. Registered business name: {l}.',
      ta: 'Razorpay பணம் செலுத்தும் பக்கத்தில் "{m}" என்று வரும். பதிவு செய்யப்பட்ட வணிகப் பெயர்: {l}.',
      en: 'The Razorpay payment page shows "{m}". Registered business name: {l}.'
    },
    support: {
      tl: 'Help venumna: WhatsApp {w}',
      ta: 'உதவி வேண்டுமா: WhatsApp {w}',
      en: 'Need help? WhatsApp {w}'
    },
    notLoan: {
      tl: 'Loan thara maaten. Close panna plan tharen.',
      ta: 'கடன் தர மாட்டேன். கடனை மூட திட்டம் தருவேன்.',
      en: 'I don\u2019t give loans. I give you a plan to close them.'
    },
    notAdvice: {
      tl: 'Mentell loan kudukaadhu, investment advice-um illa. Idhu habits + planning education mattum. Dates ellam estimate.',
      ta: 'Mentell கடன் தருவதில்லை; முதலீட்டு ஆலோசனையும் அல்ல. இது பழக்கங்கள் + திட்டமிடல் கல்வி மட்டும். தேதிகள் எல்லாம் கணிப்பு.',
      en: 'Mentell does not lend money and is not investment advice. It is habits + planning education. All dates are estimates.'
    },
    free: {
      tl: 'Ippo irukura maari pona unga EMI-free date, maasam evlo short / left, habits-la evlo leak.',
      ta: 'இப்படியே போனால் உங்கள் EMI முடியும் தேதி, மாதம் எவ்வளவு குறைவு / மீதம், பழக்கங்களில் எவ்வளவு கசிவு.',
      en: 'Your EMI-free date at today\u2019s pace, how much you are short or left each month, and your habit leak.'
    },
    paid: {
      tl: 'Seekiram mudiyura date, edha first close pannanum (loan order), edhai cut pannanum, {d} naal tracker, PDF plan, Noor-kitta WhatsApp support.',
      ta: 'சீக்கிரம் முடியும் தேதி, எந்த கடனை முதலில் மூடணும், எதைக் குறைக்கணும், {d} நாள் டிராக்கர், PDF திட்டம், Noor-இடம் WhatsApp உதவி.',
      en: 'Your sooner date, which loan to close first, what to cut, a {d}-day tracker, the PDF plan and WhatsApp support from Noor.'
    }
  };
  // Labels for the "before you pay" box
  var L = {
    head: { tl: 'Pay pannradhukku munnaadi', ta: 'பணம் செலுத்தும் முன்', en: 'Before you pay' },
    amount: { tl: 'Amount', ta: 'தொகை', en: 'Amount' },
    time: { tl: 'Evlo naal', ta: 'எத்தனை நாள்', en: 'Duration' },
    autodebit: { tl: 'Auto-debit / renewal', ta: 'ஆட்டோ-டெபிட் / புதுப்பித்தல்', en: 'Auto-debit / renewal' },
    no: { tl: 'Illa. Ore oru thadavai.', ta: 'இல்லை. ஒரே ஒரு முறை.', en: 'No. One-time only.' },
    days: { tl: '{d} naal', ta: '{d} நாள்', en: '{d} days' },
    refund: { tl: 'Refund', ta: 'பணம் திரும்ப', en: 'Refund' },
    refundV: { tl: '{r} naal-kulla, full amount', ta: '{r} நாட்களுக்குள், முழு தொகை', en: 'Within {r} days, full amount' },
    name: { tl: 'Payment page-la peyar', ta: 'பணம் செலுத்தும் பக்கத்தில் பெயர்', en: 'Name on payment page' },
    help: { tl: 'Help', ta: 'உதவி', en: 'Help' },
    after: { tl: '{d} naal apram', ta: '{d} நாள் கழித்து', en: 'After {d} days' },
    afterV: { tl: 'Venumna mattum {c}', ta: 'வேண்டுமென்றால் மட்டும் {c}', en: '{c} only if you choose' }
  };

  var LABEL = '';   // set by a page that knows the buyer's own price (fill(root, label))
  function sub(s, phone, label) {
    return String(s).replace(/\{p\}/g, label || LABEL || price(phone)).replace(/\{d\}/g, DAYS).replace(/\{r\}/g, REF)
      .replace(/\{m\}/g, MERCHANT).replace(/\{l\}/g, LEGAL).replace(/\{w\}/g, WA_SHOW).replace(/\{c\}/g, CONT).replace(/\{x\}/g, DEL);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- script toggle ---------- */
  var KEY = 'mentell_script';
  function script() { try { return localStorage.getItem(KEY) === 'ta' ? 'ta' : 'tl'; } catch (e) { return 'tl'; } }

  function text(key, sc, phone, label) {
    var t = T[key] || L[key]; if (!t) return '';
    sc = sc || script();
    return sub(t[sc] || t.tl || t.en, phone, label);
  }
  function box(sc, phone, label) {
    sc = sc || script();
    function row(k, v) { return '<div class="mo-row"><span>' + esc(sub(L[k][sc] || L[k].en)) + '</span><b>' + esc(v) + '</b></div>'; }
    return '<div class="mo-box" role="group" aria-label="' + esc(L.head[sc]) + '">' +
      '<b class="mo-head">' + esc(L.head[sc]) + '</b>' +
      row('amount', label || LABEL || price(phone)) +
      row('time', sub(L.days[sc])) +
      row('autodebit', sub(L.no[sc])) +
      row('after', sub(L.afterV[sc])) +
      row('refund', sub(L.refundV[sc])) +
      row('name', MERCHANT) +
      row('help', 'WhatsApp ' + WA_SHOW) +
      '<p class="mo-note">' + esc(text('merchant', sc, phone, label)) + '</p>' +
      '</div>';
  }
  function fill(root, label) {
    if (label) LABEL = label;
    root = root || document;
    var sc = script(), els = root.querySelectorAll('[data-offer]'), i;
    for (i = 0; i < els.length; i++) {
      var force = els[i].getAttribute('data-offer-lang');
      els[i].textContent = text(els[i].getAttribute('data-offer'), force || sc);
    }
    var bx = root.querySelectorAll('[data-offer-box]');
    for (i = 0; i < bx.length; i++) bx[i].innerHTML = box(bx[i].getAttribute('data-offer-lang') || sc);
  }

  function applyScript(sc) {
    var els = document.querySelectorAll('[data-tam],[data-tam-html]'), i, el;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      var html = el.hasAttribute('data-tam-html');
      if (!el.hasAttribute('data-tl')) el.setAttribute('data-tl', html ? el.innerHTML : el.textContent);
      if (sc === 'ta') { if (html) el.innerHTML = el.getAttribute('data-tam-html'); else el.textContent = el.getAttribute('data-tam'); }
      else { if (html) el.innerHTML = el.getAttribute('data-tl'); else el.textContent = el.getAttribute('data-tl'); }
    }
    document.documentElement.classList.toggle('script-ta', sc === 'ta');
    var tg = document.querySelectorAll('[data-script-toggle] button');
    for (i = 0; i < tg.length; i++) tg[i].setAttribute('aria-pressed', String(tg[i].getAttribute('data-sc') === sc));
    fill();
  }
  function setScript(sc) {
    sc = sc === 'ta' ? 'ta' : 'tl';
    try { localStorage.setItem(KEY, sc); } catch (e) {}
    applyScript(sc);
    try { document.dispatchEvent(new CustomEvent('mentell:script', { detail: { script: sc } })); } catch (e) {}
    try { if (window.MentellFunnel) window.MentellFunnel.track('script_toggle', { script: sc }); } catch (e) {}
  }
  function mountToggles() {
    var hosts = document.querySelectorAll('[data-script-toggle]');
    for (var i = 0; i < hosts.length; i++) {
      if (hosts[i].childElementCount) continue;
      hosts[i].className += ' mo-toggle';
      hosts[i].setAttribute('role', 'group');
      hosts[i].setAttribute('aria-label', 'Script / எழுத்து');
      hosts[i].innerHTML = '<button type="button" data-sc="tl" lang="ta-Latn">Tanglish</button><button type="button" data-sc="ta" lang="ta">தமிழ்</button>';
      hosts[i].addEventListener('click', function (e) { var b = e.target.closest('button[data-sc]'); if (b) setScript(b.getAttribute('data-sc')); });
    }
  }
  function css() {
    if (document.getElementById('mo-css')) return;
    var s = document.createElement('style'); s.id = 'mo-css';
    s.textContent =
      '.mo-box{border:1.5px solid var(--m-line,#c9d6e6);border-radius:14px;padding:12px 14px;margin:12px 0;background:var(--m-tint,#fff);font-size:15px;line-height:1.4}' +
      '.mo-head{display:block;font-size:16px;margin:0 0 6px}' +
      '.mo-row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid var(--m-line,#e3e9f1)}' +
      '.mo-row span{color:var(--m-muted,#4b5d73)}.mo-row b{text-align:right}' +
      '.mo-note{margin:8px 0 0;font-size:14px;color:var(--m-muted,#4b5d73)}' +
      '.mo-toggle{display:inline-flex;border:1.5px solid currentColor;border-radius:999px;overflow:hidden}' +
      '.mo-toggle button{appearance:none;border:0;background:transparent;color:inherit;font:inherit;font-weight:700;font-size:14px;min-height:40px;min-width:44px;padding:6px 12px;cursor:pointer}' +
      '.mo-toggle button[aria-pressed="true"]{background:var(--m-ink,#0E2A47);color:var(--m-cream,#FFF7E6)}' +
      '.mo-toggle button:focus-visible{outline:3px solid var(--m-yellow,#FFC233);outline-offset:-3px}';
    document.head.appendChild(s);
  }
  function boot() {
    // [v41] ?script=ta (from the language menu on other pages) opens the Tamil-script version
    try { var q = new URLSearchParams(location.search).get('script'); if (q === 'ta' || q === 'tl') localStorage.setItem(KEY, q); } catch (e) {}
    css(); mountToggles(); applyScript(script());
  }

  /* Tracker savings reward (Noor's decision, 21 Dec 2026; replaces the old "50% off the app subscription"):
     save and log the target (Rs2,000) in a calendar month -> the next 30 days free. Noor sends the gift link by
     hand from /admin/ (the "Earned 30 free days" list). {t} = target, {l} = amount left. */
  var RW = {
    tl: { big: '30 naal free', join: 'Indha maasam <b class="saveTarget">{t}</b> save panni inga log pannunga. Adutha 30 naal plan <b>free</b>: Noor unga WhatsApp-ku link anuppuvaar. Adhu neenga save pannura real panam.', label: 'Track daily, 30 naal free', left: 'Innum {l} save panna adutha 30 naal free.', done: 'Adutha 30 naal free unlocked. Fire-a anaiya vidaadheenga.', today: 'Inniku-um fire on. Adutha 30 naal free already unga kaila.', qualified: '<b>Adutha 30 naal free unlocked.</b> Noor unga WhatsApp-ku renew link anuppuvaar.', goal: 'Indha maasam <b>{t}</b> save panni log pannunga, adutha <b>30 naal free</b>. Innum {l}.' },
    ta: { big: '30 நாள் இலவசம்', join: 'இந்த மாதம் <b class="saveTarget">{t}</b> சேமித்து இங்கே பதிவு செய்யுங்கள். அடுத்த 30 நாள் <b>இலவசம்</b>: Noor உங்கள் WhatsApp-க்கு லிங்க் அனுப்புவார். இது நீங்கள் சேமிக்கும் உண்மையான பணம்.', label: 'தினமும் பதிவு, 30 நாள் இலவசம்', left: 'இன்னும் {l} சேமித்தால் அடுத்த 30 நாள் இலவசம்.', done: 'அடுத்த 30 நாள் இலவசம் கிடைத்துவிட்டது. தொடர்ந்து பதிவு செய்யுங்கள்.', today: 'இன்றும் பதிவு செய்தீர்கள். அடுத்த 30 நாள் ஏற்கனவே இலவசம்.', qualified: '<b>அடுத்த 30 நாள் இலவசம் கிடைத்துவிட்டது.</b> Noor உங்கள் WhatsApp-க்கு லிங்க் அனுப்புவார்.', goal: 'இந்த மாதம் <b>{t}</b> சேமித்து பதிவு செய்தால் <b>அடுத்த 30 நாள் இலவசம்</b>. இன்னும் {l}.' },
    en: { big: '30 days free', join: 'Save <b class="saveTarget">{t}</b> this month and log it here. Your next 30 days are <b>free</b>: Noor sends the link to your WhatsApp. That is real money you save.', label: 'Track daily, earn 30 free days', left: 'Save {l} more to earn your next 30 days free.', done: 'Next 30 days free: unlocked. Don\u2019t let the fire go out.', today: 'Fire on today too. Your next 30 days are already free.', qualified: '<b>Next 30 days free: unlocked.</b> Noor will send your renewal link on WhatsApp.', goal: 'Save and log <b>{t}</b> this month and your <b>next 30 days are free</b>. {l} to go.' },
    hi: { big: '30 दिन मुफ़्त', join: 'इस महीने <b class="saveTarget">{t}</b> बचाकर यहाँ लिखें। अगले 30 दिन <b>मुफ़्त</b>: Noor लिंक आपके WhatsApp पर भेजेंगे। यह असली पैसा है जो आप बचाते हैं।', label: 'रोज़ लिखें, 30 दिन मुफ़्त', left: '{l} और बचाएँ, अगले 30 दिन मुफ़्त।', done: 'अगले 30 दिन मुफ़्त खुल गए। आग बुझने न दें।', today: 'आज भी आग जल रही है। अगले 30 दिन मुफ़्त आपके हो चुके।', qualified: '<b>अगले 30 दिन मुफ़्त खुल गए।</b> Noor रिन्यू लिंक WhatsApp पर भेजेंगे।', goal: 'इस महीने <b>{t}</b> बचाकर लिखें, <b>अगले 30 दिन मुफ़्त</b>। बाकी {l}।' },
    de: { big: '30 Tage gratis', join: 'Spare diesen Monat <b class="saveTarget">{t}</b> und trag es hier ein. Deine nächsten 30 Tage sind <b>gratis</b>: Noor schickt dir den Link per WhatsApp. Das ist echtes gespartes Geld.', label: 'Täglich eintragen, 30 Tage gratis', left: 'Spare noch {l}, dann sind deine nächsten 30 Tage gratis.', done: 'Nächste 30 Tage gratis: freigeschaltet. Lass die Serie nicht abreißen.', today: 'Auch heute dabei. Deine nächsten 30 Tage sind schon gratis.', qualified: '<b>Nächste 30 Tage gratis: freigeschaltet.</b> Noor schickt dir den Verlängerungslink per WhatsApp.', goal: 'Spare und trag <b>{t}</b> diesen Monat ein, dann sind deine <b>nächsten 30 Tage gratis</b>. Noch {l}.' },
    es: { big: '30 días gratis', join: 'Ahorra <b class="saveTarget">{t}</b> este mes y regístralo aquí. Tus próximos 30 días son <b>gratis</b>: Noor te envía el enlace por WhatsApp. Es dinero real que ahorras.', label: 'Registra a diario, 30 días gratis', left: 'Ahorra {l} más y tus próximos 30 días serán gratis.', done: 'Próximos 30 días gratis: desbloqueado. No dejes que se apague la racha.', today: 'Racha encendida también hoy. Tus próximos 30 días ya son gratis.', qualified: '<b>Próximos 30 días gratis: desbloqueado.</b> Noor te enviará el enlace de renovación por WhatsApp.', goal: 'Ahorra y registra <b>{t}</b> este mes y tus <b>próximos 30 días son gratis</b>. Faltan {l}.' },
    fr: { big: '30 jours offerts', join: 'Économisez <b class="saveTarget">{t}</b> ce mois-ci et notez-le ici. Vos 30 prochains jours sont <b>offerts</b> : Noor vous envoie le lien sur WhatsApp. C\u2019est de l\u2019argent bien réel économisé.', label: 'Suivi quotidien, 30 jours offerts', left: 'Encore {l} à économiser pour 30 jours offerts.', done: '30 prochains jours offerts : débloqués. Ne laissez pas la flamme s\u2019éteindre.', today: 'La flamme continue aujourd\u2019hui aussi. Vos 30 prochains jours sont déjà offerts.', qualified: '<b>30 prochains jours offerts : débloqués.</b> Noor vous enverra le lien de renouvellement sur WhatsApp.', goal: 'Économisez et notez <b>{t}</b> ce mois-ci : vos <b>30 prochains jours sont offerts</b>. Encore {l}.' },
    ja: { big: '30日間無料', join: '今月 <b class="saveTarget">{t}</b> を貯めてここに記録しましょう。次の30日間が<b>無料</b>になります（NoorがWhatsAppでリンクを送ります）。本当に節約できるお金です。', label: '毎日記録して30日間無料', left: 'あと {l} 貯めると次の30日間が無料に。', done: '次の30日間無料を獲得。連続記録を続けましょう。', today: '今日も連続記録継続。次の30日間はもう無料です。', qualified: '<b>次の30日間無料を獲得。</b> NoorがWhatsAppで更新リンクを送ります。', goal: '今月 <b>{t}</b> を節約・記録すると<b>次の30日間が無料</b>。あと {l}。' },
    zh: { big: '30天免费', join: '本月存下 <b class="saveTarget">{t}</b> 并在这里记录。你接下来的30天<b>免费</b>：Noor会通过WhatsApp发链接给你。这是实实在在省下的钱。', label: '每天记录，赢30天免费', left: '再存 {l}，接下来30天免费。', done: '已解锁接下来30天免费。别让连续记录中断。', today: '今天也在坚持。接下来30天已经免费。', qualified: '<b>已解锁接下来30天免费。</b> Noor会通过WhatsApp发送续期链接。', goal: '本月存下并记录 <b>{t}</b>，<b>接下来30天免费</b>。还差 {l}。' },
    ar: { big: '30 يومًا مجانًا', join: 'وفّر <b class="saveTarget">{t}</b> هذا الشهر وسجّله هنا. أيامك الثلاثون التالية <b>مجانية</b>: يرسل لك Noor الرابط على WhatsApp. هذا مال حقيقي توفّره.', label: 'تابع يوميًا واحصل على 30 يومًا مجانًا', left: 'وفّر {l} إضافية لتحصل على 30 يومًا مجانًا.', done: 'تم فتح 30 يومًا مجانًا. لا تدع الشعلة تنطفئ.', today: 'الشعلة مستمرة اليوم أيضًا. أيامك الثلاثون التالية مجانية بالفعل.', qualified: '<b>تم فتح 30 يومًا مجانًا.</b> سيرسل لك Noor رابط التجديد على WhatsApp.', goal: 'وفّر وسجّل <b>{t}</b> هذا الشهر لتحصل على <b>30 يومًا مجانًا</b>. بقي {l}.' }
  };
  // lang: page language ('ta' on the Tamil page = Tanglish, or Tamil script when the toggle says so)
  function reward(lang, key, t, l) {
    var k = lang === 'ta' ? (script() === 'ta' ? 'ta' : 'tl') : lang;
    var d = RW[k] || RW.en;
    return String(d[key] || RW.en[key] || '').replace(/\{t\}/g, t == null ? '' : t).replace(/\{l\}/g, l == null ? '' : l);
  }

  window.MentellOffer = { cont: CONT, deleteDays: DEL, text: text, box: box, fill: fill, price: price, reward: reward, days: DAYS, refundDays: REF, merchant: MERCHANT, legal: LEGAL, strings: T, rewards: RW };
  window.MentellScript = { get: script, set: setScript, apply: function () { applyScript(script()); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

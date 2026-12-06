/* =====================================================================
   Mentell Money Audit + nightly Skip check-in (v1, 6 Dec 2026), on /financial/ (ta), /en/ and /hi/.
   Why: 248 Rs99 buyers, only 4 ever logged on two days. Most are short every month, so "log a save"
   felt like failing. Plan doc: https://claude.ai/artifact/4nULvm4WwaS6DJCgcXwqCm
     Money Audit  three steps: needs (from the plan), unnecessary habits (count + price), report
                  with three buckets (needs, unnecessary, saving or shortfall), what is going wrong, what to fix.
     Check-in     once a night, steppers for each habit skipped. Each skip is saved as a normal "save"
                  log ("Skipped Smoking ×5"), so the server, the streak, the road date and the wellbeing
                  counts all work as before. "Nothing today" keeps the streak (a rest day).
     Honest date  the loan-free date moves at once, labelled "if this money reaches your loan"; at the
                  start of a month Kuruvi asks where last month's jar went.
     Body + mind  cigarettes not smoked with the WHO timeline, and a weekly 1-10 money-worry score.
   Phase 1 keeps per-device notes in localStorage: sk_audit, sk_days, sk_loan, sk_worry, sk_jar.
   Statement upload is phase 2 (read on the phone only, never uploaded).
   Use: <script src="/today/skip.js?v=1" data-lang="ta|en|hi" defer></script> before /today/today.js
   ===================================================================== */
(function () {
  'use strict';
  if (window.MentellSkip) return;
  var me = document.currentScript;
  var LANG = (me && me.getAttribute('data-lang')) || 'ta';
  if (!/^(ta|en|hi)$/.test(LANG)) return;
  var reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsJSON(k, d) { try { var v = JSON.parse(lsGet(k)); return v == null || typeof v !== typeof d ? d : v; } catch (e) { return d; } }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n, a) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n, a); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function A() { return window.MENTELL_API || {}; }
  function call(fn) { var a = A(), args = [].slice.call(arguments, 1); try { return typeof a[fn] === 'function' ? a[fn].apply(null, args) : undefined; } catch (e) { return undefined; } }
  function inr(n) { var v = call('inr', Math.round(n || 0)); return v != null ? v : '₹' + Math.round(n || 0).toLocaleString('en-IN'); }
  function day(o) { return call('istDay', o || 0) || new Date(Date.now() + (o || 0) * 864e5).toISOString().slice(0, 10); }
  function dnum(d) { return Math.round(Date.parse(d + 'T00:00:00Z') / 864e5); }
  function dstr(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function weekKey(d) { var n = dnum(d), dow = (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; return dstr(n - dow); }

  /* ---------- words ---------- */
  var HN = {
    ta: { smoke: 'Cigarette', drink: 'Drinks', tea: 'Veliya tea / coffee', food: 'Swiggy / Zomato order', quick: 'Zepto / Blinkit order', ott: 'OTT app', movie: 'Movie', shop: 'Plan illadha shopping', other: 'Innoru selavu' },
    en: { smoke: 'Cigarettes', drink: 'Drinks', tea: 'Tea / coffee outside', food: 'Swiggy / Zomato orders', quick: 'Zepto / Blinkit orders', ott: 'OTT apps', movie: 'Movies', shop: 'Unplanned shopping', other: 'One more thing' },
    hi: { smoke: 'सिगरेट', drink: 'ड्रिंक्स', tea: 'बाहर की चाय / कॉफ़ी', food: 'स्विगी / ज़ोमैटो ऑर्डर', quick: 'ज़ेप्टो / ब्लिंकिट ऑर्डर', ott: 'OTT ऐप', movie: 'फ़िल्म', shop: 'बिना प्लान की शॉपिंग', other: 'एक और खर्च' }
  };
  var HA = {   /* what the count means, in the audit */
    ta: { smoke: 'Oru naalukku', drink: 'Vaarathukku', tea: 'Oru naalukku', food: 'Vaarathukku', quick: 'Vaarathukku', ott: 'Ethana app', movie: 'Maasathukku', shop: 'Maasathukku', other: '' },
    en: { smoke: 'A day', drink: 'A week', tea: 'A day', food: 'A week', quick: 'A week', ott: 'Apps', movie: 'A month', shop: 'A month', other: '' },
    hi: { smoke: 'रोज़', drink: 'हफ़्ते में', tea: 'रोज़', food: 'हफ़्ते में', quick: 'हफ़्ते में', ott: 'कितने ऐप', movie: 'महीने में', shop: 'महीने में', other: '' }
  };
  var W = {
    ta: {
      auditCta: 'Unga Money Audit start pannunga', auditSub: '2 nimisham · edhai cut pannalaam nu kandupidikalaam',
      auditAgain: 'Unga Money Audit', step: function (n) { return 'Step ' + n + ' / 3'; },
      needsH: 'Thevaiyaana selavu', needsP: 'Vaazhradhukku kandippa venum: rent, saapadu, current, school, EMI. Idhai judge panna maattom.',
      emiL: 'Ella EMI-um', expL: 'Maasa selavu', totalL: 'Mottham', editNeeds: 'Maathanum', next: 'Adutha step', back: 'Pinnaadi',
      noNeeds: 'Selavu innum podala. "Maathanum" press panni podunga.',
      wasteH: 'Thevai illadha selavu', wasteP: 'Edhellam cut pannalaam nu tick pannunga. Ovvonnoda alavu, vilai sari pannunga.',
      countL: 'Ethana', priceL: 'Vilai', perMonth: function (a) { return a + ' / maasam'; },
      reportH: 'Unga audit report', see: 'Report paarunga',
      bNeeds: 'Thevai', bWaste: 'Thevai illadhadhu', bSave: 'Save bucket', bShort: 'Kuraiyudhu',
      salaryL: function (a) { return 'Sambalam ' + a; },
      wrongH: 'Enna thappa pogudhu', fixH: 'Enna maathalaam',
      w: {
        emi: function (p) { return 'Unga EMI sambalathula ' + p + '%. 50%-ku mela danger line.'; },
        short: function (a) { return 'Ovvoru maasamum ' + a + ' kuraiyudhu. Andha gap-a pudhu loan vechu dhaan fill panreenga.'; },
        rate: function (n, r) { return n + '-ku ' + r + '% vatti. Idhu dhaan unga costly panam.'; },
        waste: function (a, p) { return 'Thevai illadhadhukku maasam ' + a + (p ? ' (unga gap-la ' + p + '%)' : '') + '.'; },
        ok: 'Periya thappu edhuvum illa. Skip panra ovvoru rupaayum loan-a seekiram mudikkum.'
      },
      f: {
        noNew: 'EMI 50%-ku keela varra varai pudhu EMI, pay-later edhuvum vaanga vendaam.',
        gap: 'Mudhalla gap-a close pannunga: skip panra panam mudhalla andha gap-ku.',
        rate: function (n) { return 'Skip panra ovvoru rupaayum mudhalla ' + n + '-ku.'; },
        half: function (a) { return 'Thevai illadhadhula paadhi skip panna maasam ' + a + ' michham.'; },
        ott: function (a) { return 'Oru OTT app mattum vechukonga, matha cancel: maasam ' + a + '.'; },
        food: function (a) { return 'Vaarathula 2 naal kooda veetla samainga: maasam sumaar ' + a + '.'; }
      },
      startCheck: 'Inniku raathiri check-in pannunga',
      dateL: 'Loan-free date', dateSub: function (d) { return d + ' naal kitta vandhuchu, unga skips-aala'; },
      dateIf: 'Skip panna panam loan-ku pona', jarL: 'Indha maasa Kuruvi jar',
      check: 'Inniku raathiri check-in', checkSub: '10 second · inniku edhai skip panneenga?',
      checkDone: 'Inniku check-in aachu', checkDoneSub: 'Innum skip add pannunga',
      checkY: 'Nethu-ku check-in pannunga',
      sheetH: 'Inniku edhai skip panneenga?', sheetP: 'Skip panna ovvonnum oru rupaay-a Kuruvi jar-ku podum.',
      nothing: 'Inniku edhuvum illa', loanQ: 'Inniku pudhu loan illa pay-later eduthingala?', no: 'Illa', yes: 'Aamaa',
      todayL: 'Inniku', yestL: 'Nethu', done: 'Mudinjudhu', cancel: 'Venaam', total: function (a) { return a + ' save'; },
      addAudit: 'Edhai cut pannanum nu innum sollala. Audit-la add pannunga.',
      rewH: function (a) { return 'Inniku ' + a + ' save aachu.'; }, rewNone: 'Check-in aachu. Nermaiyana naalum count aagum.',
      rewDate: function (d, n) { return 'Loan-free date ' + n + ' kitta: ' + d; }, rewHours: function (h) { return h + ' mani kitta'; },
      rewStreak: function (n) { return n + ' naal thodarchi'; }, rewLoan: function (n) { return n + ' naal pudhu loan illa'; },
      rewLoanYes: 'Pudhu loan eduthadhu paravaa illa. Naalaiku thirumba start. Indha loan-a Way out tab-la add pannunga.',
      ok: 'Sari', tell: 'Friend-kitta sollunga',
      share: 'Naan Mentell-la ovvoru naalum skip panni en loan-a seekiram mudikkiren. Neengalum try pannunga: ',
      more: 'Vera save illa selavu log pannunga', noLoanChip: function (n) { return n + ' naal pudhu loan illa'; },
      streak: function (n) { return n === 1 ? '1 naal' : n + ' naal thodarchi'; },
      jarQ: function (a) { return 'Pona maasa jar: ' + a + '. Adhu enga ponadhu?'; }, jarPaid: 'Loan-ku kattinen', jarGap: 'Maasa gap-ku', jarNot: 'Innum illa',
      jarThanks: { paid: 'Super. Andha date ippo lock aachu.', gap: 'Nalladhu. Pudhu loan illama gap fill aachu.', no: 'Paravaa illa. Indha maasam try pannunga.' },
      worryQ: 'Indha vaaram panam pathi evlo worry? (1 kammi, 10 romba)', sleepQ: 'Indha vaaram nalla thoongineengala?',
      worryDone: function (n) { return 'Indha vaaram worry: ' + n + '/10'; }, worryTrend: 'Kadandha vaarangal',
      smokeH: function (n) { return 'Indha maasam ' + n + ' cigarette kammi'; },
      who: ['20 nimishathula heart rate, BP kuraiyum', '12 mani neerathula ratham-la carbon monoxide normal aagum', '2-12 vaarathula ratha ottam, lung function better aagum', '1-9 maasathula irumal, moochu thinaral kuraiyum', '1 varushathula heart disease risk smoker-a vida paadhi'],
      whoNote: 'Source: WHO. Health information mattum, medical advice illa.',
      note: 'Date estimate mattum: skip panna panam unga loan-ku pona dhaan unmaiyaa nadakkum. Mentell panam vaangaadhu, kadan kudukkaadhu.'
    },
    en: {
      auditCta: 'Start your Money Audit', auditSub: '2 minutes · find what you can cut',
      auditAgain: 'Your Money Audit', step: function (n) { return 'Step ' + n + ' of 3'; },
      needsH: 'Needs', needsP: 'What you need to live: rent, food, power, school, EMIs. We never judge these.',
      emiL: 'All EMIs', expL: 'Monthly spends', totalL: 'Total', editNeeds: 'Change', next: 'Next', back: 'Back',
      noNeeds: 'No monthly spends yet. Tap "Change" to add them.',
      wasteH: 'Unnecessary', wasteP: 'Tick what you could cut. Set how much and how often.',
      countL: 'How many', priceL: 'Price', perMonth: function (a) { return a + ' a month'; },
      reportH: 'Your audit report', see: 'See my report',
      bNeeds: 'Needs', bWaste: 'Unnecessary', bSave: 'Saving bucket', bShort: 'Short',
      salaryL: function (a) { return 'Salary ' + a; },
      wrongH: 'What is going wrong', fixH: 'What to fix',
      w: {
        emi: function (p) { return 'Your EMIs take ' + p + '% of your salary. Above 50% is the danger line.'; },
        short: function (a) { return 'You are ' + a + ' short every month. That gap is usually filled with a new loan.'; },
        rate: function (n, r) { return 'You pay ' + r + '% on your ' + n + '. This is your costliest money.'; },
        waste: function (a, p) { return a + ' a month goes on things you marked unnecessary' + (p ? ' (' + p + '% of your gap)' : '') + '.'; },
        ok: 'Nothing big is going wrong. Every rupee you skip closes your loans sooner.'
      },
      f: {
        noNew: 'No new EMI or pay-later until your EMIs are under 50% of salary.',
        gap: 'Close the monthly gap first: your skips go to the gap before anything else.',
        rate: function (n) { return 'Every rupee you skip goes to your ' + n + ' first.'; },
        half: function (a) { return 'Skipping half of the unnecessary frees ' + a + ' a month.'; },
        ott: function (a) { return 'Keep one OTT app and cancel the rest: ' + a + ' a month.'; },
        food: function (a) { return 'Cook at home 2 more days a week: about ' + a + ' a month.'; }
      },
      startCheck: 'Check in tonight',
      dateL: 'Loan-free date', dateSub: function (d) { return d + (d === 1 ? ' day' : ' days') + ' closer from your skips'; },
      dateIf: 'if the money you skip reaches your loan', jarL: 'This month’s Kuruvi jar',
      check: 'Tonight’s check-in', checkSub: '10 seconds · what did you skip today?',
      checkDone: 'Checked in today', checkDoneSub: 'Add more skips',
      checkY: 'Check in for yesterday',
      sheetH: 'What did you skip today?', sheetP: 'Every skip puts its rupees in Kuruvi’s jar.',
      nothing: 'Nothing today', loanQ: 'Did you take a new loan or pay-later today?', no: 'No', yes: 'Yes',
      todayL: 'Today', yestL: 'Yesterday', done: 'Done', cancel: 'Cancel', total: function (a) { return a + ' saved'; },
      addAudit: 'You have not picked what to cut yet. Add it in your audit.',
      rewH: function (a) { return a + ' saved today.'; }, rewNone: 'Checked in. Honest days count too.',
      rewDate: function (d, n) { return 'Loan-free date ' + n + ' closer: ' + d; }, rewHours: function (h) { return h + ' hours'; },
      rewStreak: function (n) { return n + ' days in a row'; }, rewLoan: function (n) { return n + ' days with no new loan'; },
      rewLoanYes: 'A new loan happens. Start again tomorrow, and add it in the Way out tab.',
      ok: 'OK', tell: 'Tell a friend',
      share: 'I am closing my loans faster with Mentell, one skip a day. Try it: ',
      more: 'Log another save or a spend', noLoanChip: function (n) { return n === 1 ? '1 day no new loan' : n + ' days no new loan'; },
      streak: function (n) { return n === 1 ? '1 day' : n + ' days in a row'; },
      jarQ: function (a) { return 'Last month’s jar: ' + a + '. Where did it go?'; }, jarPaid: 'Paid to a loan', jarGap: 'Covered the gap', jarNot: 'Not yet',
      jarThanks: { paid: 'Great. That date is locked in now.', gap: 'Good. The gap was filled without a new loan.', no: 'That is OK. Try this month.' },
      worryQ: 'How much did money worry you this week? (1 low, 10 high)', sleepQ: 'Did you sleep well this week?',
      worryDone: function (n) { return 'Money worry this week: ' + n + '/10'; }, worryTrend: 'Past weeks',
      smokeH: function (n) { return n + ' cigarettes not smoked this month'; },
      who: ['In 20 minutes heart rate and blood pressure drop', 'In 12 hours carbon monoxide in the blood falls to normal', 'In 2 to 12 weeks circulation and lung function improve', 'In 1 to 9 months coughing and shortness of breath decrease', 'In 1 year heart disease risk is about half a smoker’s'],
      whoNote: 'Source: WHO. General health information, not medical advice.',
      note: 'An estimate: the date only moves for real when the money you skip reaches your loan. Mentell never takes money or lends.'
    },
    hi: {
      auditCta: 'अपना मनी ऑडिट शुरू करें', auditSub: '2 मिनट · जानें क्या काट सकते हैं',
      auditAgain: 'आपका मनी ऑडिट', step: function (n) { return 'स्टेप ' + n + ' / 3'; },
      needsH: 'ज़रूरी खर्च', needsP: 'जीने के लिए ज़रूरी: किराया, खाना, बिजली, स्कूल, EMI. इन्हें हम कभी गलत नहीं कहते.',
      emiL: 'सभी EMI', expL: 'महीने का खर्च', totalL: 'कुल', editNeeds: 'बदलें', next: 'आगे', back: 'पीछे',
      noNeeds: 'अभी कोई खर्च नहीं डाला. "बदलें" दबाकर डालें.',
      wasteH: 'गैर-ज़रूरी खर्च', wasteP: 'जो काट सकते हैं उस पर टिक करें. कितना और कितनी बार, सही करें.',
      countL: 'कितना', priceL: 'कीमत', perMonth: function (a) { return a + ' / महीना'; },
      reportH: 'आपकी ऑडिट रिपोर्ट', see: 'रिपोर्ट देखें',
      bNeeds: 'ज़रूरी', bWaste: 'गैर-ज़रूरी', bSave: 'बचत बकेट', bShort: 'कमी',
      salaryL: function (a) { return 'सैलरी ' + a; },
      wrongH: 'क्या गलत हो रहा है', fixH: 'क्या सुधारें',
      w: {
        emi: function (p) { return 'आपकी EMI सैलरी का ' + p + '% है. 50% से ऊपर खतरे की लाइन है.'; },
        short: function (a) { return 'हर महीने ' + a + ' कम पड़ता है. यह कमी अक्सर नए लोन से भरी जाती है.'; },
        rate: function (n, r) { return 'आप ' + n + ' पर ' + r + '% ब्याज देते हैं. यह आपका सबसे महंगा पैसा है.'; },
        waste: function (a, p) { return 'हर महीने ' + a + ' गैर-ज़रूरी चीज़ों पर जाता है' + (p ? ' (आपकी कमी का ' + p + '%)' : '') + '.'; },
        ok: 'कोई बड़ी गलती नहीं. हर बचाया रुपया लोन जल्दी खत्म करेगा.'
      },
      f: {
        noNew: 'जब तक EMI सैलरी के 50% से नीचे न आए, कोई नई EMI या पे-लेटर नहीं.',
        gap: 'सबसे पहले हर महीने की कमी भरें: आपकी बचत पहले उसी में जाएगी.',
        rate: function (n) { return 'बचाया हर रुपया सबसे पहले ' + n + ' में.'; },
        half: function (a) { return 'गैर-ज़रूरी का आधा छोड़ें तो हर महीने ' + a + ' बचेंगे.'; },
        ott: function (a) { return 'एक OTT ऐप रखें, बाकी बंद करें: ' + a + ' / महीना.'; },
        food: function (a) { return 'हफ़्ते में 2 दिन और घर पर खाना बनाएं: लगभग ' + a + ' / महीना.'; }
      },
      startCheck: 'आज रात चेक-इन करें',
      dateL: 'लोन-फ़्री तारीख', dateSub: function (d) { return 'आपकी बचत से ' + d + ' दिन पास'; },
      dateIf: 'अगर बचाया पैसा लोन में जाए', jarL: 'इस महीने का कुरुवी जार',
      check: 'आज रात का चेक-इन', checkSub: '10 सेकंड · आज क्या छोड़ा?',
      checkDone: 'आज चेक-इन हो गया', checkDoneSub: 'और जोड़ें',
      checkY: 'कल का चेक-इन करें',
      sheetH: 'आज क्या छोड़ा?', sheetP: 'हर बार छोड़ने पर उसके रुपये कुरुवी के जार में जाते हैं.',
      nothing: 'आज कुछ नहीं', loanQ: 'क्या आज कोई नया लोन या पे-लेटर लिया?', no: 'नहीं', yes: 'हाँ',
      todayL: 'आज', yestL: 'कल', done: 'हो गया', cancel: 'रहने दें', total: function (a) { return a + ' बचे'; },
      addAudit: 'आपने अभी तय नहीं किया कि क्या काटना है. ऑडिट में जोड़ें.',
      rewH: function (a) { return 'आज ' + a + ' बचे.'; }, rewNone: 'चेक-इन हो गया. ईमानदार दिन भी गिने जाते हैं.',
      rewDate: function (d, n) { return 'लोन-फ़्री तारीख ' + n + ' पास: ' + d; }, rewHours: function (h) { return h + ' घंटे'; },
      rewStreak: function (n) { return 'लगातार ' + n + ' दिन'; }, rewLoan: function (n) { return n + ' दिन कोई नया लोन नहीं'; },
      rewLoanYes: 'नया लोन हो जाता है. कल फिर शुरू करें, और इसे Way out टैब में जोड़ें.',
      ok: 'ठीक है', tell: 'दोस्त को बताएं',
      share: 'मैं Mentell से रोज़ थोड़ा छोड़कर अपना लोन जल्दी खत्म कर रहा/रही हूँ. आप भी आज़माएं: ',
      more: 'और बचत या खर्च लिखें', noLoanChip: function (n) { return n + ' दिन नया लोन नहीं'; },
      streak: function (n) { return n === 1 ? '1 दिन' : 'लगातार ' + n + ' दिन'; },
      jarQ: function (a) { return 'पिछले महीने का जार: ' + a + '. वह कहाँ गया?'; }, jarPaid: 'लोन में भरा', jarGap: 'कमी पूरी की', jarNot: 'अभी नहीं',
      jarThanks: { paid: 'बढ़िया. वह तारीख अब पक्की है.', gap: 'अच्छा. कमी बिना नए लोन के भरी.', no: 'कोई बात नहीं. इस महीने कोशिश करें.' },
      worryQ: 'इस हफ़्ते पैसों की कितनी चिंता रही? (1 कम, 10 बहुत)', sleepQ: 'इस हफ़्ते नींद अच्छी आई?',
      worryDone: function (n) { return 'इस हफ़्ते चिंता: ' + n + '/10'; }, worryTrend: 'पिछले हफ़्ते',
      smokeH: function (n) { return 'इस महीने ' + n + ' सिगरेट कम'; },
      who: ['20 मिनट में दिल की धड़कन और BP कम होते हैं', '12 घंटे में खून में कार्बन मोनोऑक्साइड सामान्य होती है', '2 से 12 हफ़्ते में ब्लड सर्कुलेशन और फेफड़े बेहतर होते हैं', '1 से 9 महीने में खांसी और सांस फूलना कम होता है', '1 साल में दिल की बीमारी का खतरा स्मोकर से लगभग आधा'],
      whoNote: 'स्रोत: WHO. सामान्य स्वास्थ्य जानकारी, डॉक्टर की सलाह नहीं.',
      note: 'यह अनुमान है: तारीख सच में तभी बदलती है जब बचाया पैसा लोन में जाए. Mentell पैसा नहीं लेता, लोन नहीं देता.'
    }
  };
  var T = W[LANG];
  var LOANN = {
    ta: { home: 'Home loan', personal: 'Personal loan', vehicle: 'Vehicle loan', credit: 'Credit card', gold: 'Gold loan', education: 'Education loan', app: 'App loan', business: 'Business loan', other: 'Other loan' },
    en: { home: 'home loan', personal: 'personal loan', vehicle: 'vehicle loan', credit: 'credit card', gold: 'gold loan', education: 'education loan', app: 'app loan', business: 'business loan', other: 'other loan' },
    hi: { home: 'होम लोन', personal: 'पर्सनल लोन', vehicle: 'वाहन लोन', credit: 'क्रेडिट कार्ड', gold: 'गोल्ड लोन', education: 'एजुकेशन लोन', app: 'ऐप लोन', business: 'बिज़नेस लोन', other: 'अन्य लोन' }
  };
  var FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.5 5.6 4.5 10.2A4.5 4.5 0 0 1 12 17a4.5 4.5 0 0 1-4.5-4.6c0-2 .9-3.4 2-4.5.2 1.6 1 2.6 2.1 3.1C11.2 8.5 11 5.3 12 2z" fill="currentColor"/></svg>';
  var SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5l8-3z" fill="currentColor" opacity=".25"/><path d="M8 12l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- the plan's numbers ---------- */
  function audit() { return call('audit') || null; }
  var NIGHT = { smoke: 1, drink: 1, tea: 1, food: 1, quick: 1, movie: 1, shop: 1, other: 1 };   // ott is a monthly cancel, not a nightly skip
  var STEP_MAX = { smoke: 40, drink: 5, tea: 10, food: 6, quick: 6, movie: 3, shop: 5, other: 1 };
  function unitPrice(h) { return h.other ? Math.max(1, Math.round((+h.b || 0) / 30)) : Math.max(1, +h.b || 0); }
  function skipItems() {
    var a = audit(); if (!a) return [];
    var on = a.habits.filter(function (h) { return h.on && NIGHT[h.id] && (+h.b || 0) > 0; });
    return on.map(function (h) { return { id: h.id, n: h.n, name: h.other && a.otherName ? a.otherName : HN[LANG][h.id], unit: unitPrice(h), max: STEP_MAX[h.id] || 5 }; });
  }
  function report() {
    var a = audit(); if (!a) return null;
    var waste = a.habits.filter(function (h) { return h.on; }).reduce(function (s, h) { return s + (+h.spend || 0); }, 0);
    var needs = a.emi + a.exp, save = a.salary - needs - waste;
    var gap = save < 0 ? -save : 0;   /* the same shortfall the bucket bar shows: needs + unnecessary over salary */
    var wrong = [], fix = [];
    var pct = a.salary ? Math.round(a.emi / a.salary * 100) : 0;
    if (pct >= 50) { wrong.push(T.w.emi(pct)); fix.push(T.f.noNew); }
    if (gap > 0) { wrong.push(T.w.short(inr(gap))); fix.push(T.f.gap); }
    var hi = a.loans.filter(function (l) { return l.rate >= 24 && l.balance > 0; }).sort(function (x, y) { return y.rate - x.rate; })[0];
    if (hi) { var ln = LOANN[LANG][hi.type] || LOANN[LANG].other; wrong.push(T.w.rate(ln, hi.rate)); fix.push(T.f.rate(ln)); }
    if (waste > 0) { wrong.push(T.w.waste(inr(waste), gap ? Math.min(999, Math.round(waste / gap * 100)) : 0)); fix.push(T.f.half(inr(waste / 2))); }
    var ott = a.habits.filter(function (h) { return h.id === 'ott' && h.on && h.a >= 2; })[0];
    if (ott) fix.push(T.f.ott(inr((ott.a - 1) * ott.b)));
    var food = a.habits.filter(function (h) { return h.id === 'food' && h.on && h.a >= 3; })[0];
    if (food) fix.push(T.f.food(inr(2 * food.b * 52 / 12)));
    if (!wrong.length) wrong.push(T.w.ok);
    return { a: a, needs: needs, waste: waste, save: save, gap: gap, wrong: wrong.slice(0, 3), fix: fix.slice(0, 4) };
  }

  /* ---------- per-device notes ---------- */
  function skDays() { var d = lsJSON('sk_days', []); return Array.isArray(d) ? d : []; }
  function markDay(d) { var a = skDays(); if (a.indexOf(d) < 0) a.push(d); lsSet('sk_days', JSON.stringify(a.slice(-120))); }
  function loanMap() { return lsJSON('sk_loan', {}); }
  function noLoanRun() {
    var m = loanMap(), n = 0, t = dnum(day(0));
    if (m[day(0)] == null) t--;   // today not answered yet: count up to yesterday
    for (var i = t; i > t - 400; i--) { var v = m[dstr(i)]; if (v === 0) n++; else break; }
    return n;
  }
  function checkedIn(G, d) {
    if (skDays().indexOf(d) >= 0) return true;
    var logs = call('myLogs') || [];
    return logs.some(function (l) { return l && String(l.date).slice(0, 10) === d && l.kind === 'save' && /^Skipped /.test(l.cat || l.category || ''); });
  }
  function monthSkips(key) {
    var m = day(0).slice(0, 7), n = 0;
    (call('myLogs') || []).forEach(function (l) {
      if (!l || String(l.date).slice(0, 7) !== m || l.kind !== 'save') return;
      var c = /^Skipped (.+?)(?: ×(\d+))?$/.exec(String(l.cat || l.category || ''));
      if (c && c[1] === key) n += Math.max(1, +(c[2] || 1));
    });
    return n;
  }
  function road() {
    var R = call('roadState'); if (!R) return null;
    return { date: call('roadDate', R.start, R.now.months) || '', gain: R.gain || 0 };
  }

  /* ---------- Today pane (called by today.js render) ---------- */
  function on() { return !!window.MENTELL_API && !!audit(); }
  function html(G, parts) {
    var t = day(0), done = checkedIn(G, t), y = day(-1);
    var yMiss = !done && !checkedIn(G, y) && (call('myLogs') || []).length > 0 && G.todayState === 'empty';
    var aud = !!lsGet('sk_audit'), rd = road(), jar = call('monthSaved') || 0, nl = noLoanRun();
    var h = '<div class="td-chips"><span class="td-chip' + (G.streak ? ' on' : '') + '">' + FLAME + esc(T.streak(G.streak)) + '</span>' +
      (nl ? '<span class="td-chip on sk-shield">' + SHIELD + esc(T.noLoanChip(nl)) + '</span>' : '') + '</div>';
    if (!aud) h += '<button type="button" class="td-log sk-audit-cta" data-sk="audit">' + esc(T.auditCta) + '<small>' + esc(T.auditSub) + '</small></button>';
    h += parts.scene;
    if (rd && rd.date) {
      h += '<div class="sk-date"><small>' + esc(T.dateL) + '</small><b>' + esc(rd.date) + '</b>' +
        (rd.gain >= 1 ? '<em>' + esc(T.dateSub(Math.round(rd.gain))) + '</em>' : '') +
        '<span>' + esc(T.dateIf) + '</span><div class="sk-jar"><small>' + esc(T.jarL) + '</small><b>' + esc(inr(jar)) + '</b></div></div>';
    }
    h += jarCard();
    h += parts.week;
    h += '<button type="button" class="td-log' + (done ? ' sk-done' : '') + (aud ? '' : ' sk-second') + '" data-sk="check">' + esc(done ? T.checkDone : T.check) + '<small>' + esc(done ? T.checkDoneSub : T.checkSub) + '</small></button>';
    if (yMiss) h += '<button type="button" class="td-btn ghost" data-sk="checky">' + esc(T.checkY) + '</button>';
    h += worryCard();
    h += smokeCard();
    if (aud) h += '<button type="button" class="td-btn ghost" data-sk="report">' + esc(T.auditAgain) + '</button>';
    h += '<button type="button" class="sk-link" data-sk="more">' + esc(T.more) + '</button>';
    h += '<p class="td-note">' + esc(T.note) + '</p>';
    return h;
  }
  function jarCard() {
    var t = day(0); if (+t.slice(8, 10) > 10) return '';
    var d = new Date(t + 'T00:00:00Z'); d.setUTCDate(0); var pm = d.toISOString().slice(0, 7);
    var J = lsJSON('sk_jar', {}); if (J[pm]) return '';
    var sum = (call('myLogs') || []).filter(function (l) { return l && l.kind === 'save' && String(l.date).slice(0, 7) === pm; }).reduce(function (s, l) { return s + (+l.amount || 0); }, 0);
    if (!(sum > 0)) return '';
    return '<div class="sk-card"><p><b>' + esc(T.jarQ(inr(sum))) + '</b></p><div class="sk-row3">' +
      '<button type="button" class="td-btn" data-skjar="paid" data-m="' + pm + '">' + esc(T.jarPaid) + '</button>' +
      '<button type="button" class="td-btn" data-skjar="gap" data-m="' + pm + '">' + esc(T.jarGap) + '</button>' +
      '<button type="button" class="td-btn ghost" data-skjar="no" data-m="' + pm + '">' + esc(T.jarNot) + '</button></div></div>';
  }
  function worryCard() {
    var W2 = lsJSON('sk_worry', {}), wk = weekKey(day(0)), cur = W2[wk] || {};
    var weeks = Object.keys(W2).sort().slice(-6);
    var bars = weeks.length > 1 ? '<div class="sk-trend" aria-label="' + esc(T.worryTrend) + '"><small>' + esc(T.worryTrend) + '</small><div>' + weeks.map(function (k) { var v = +(W2[k] || {}).w || 0; return '<i style="height:' + (v * 10) + '%" title="' + k + ': ' + v + '/10"></i>'; }).join('') + '</div></div>' : '';
    if (cur.w && cur.s != null) return '<div class="sk-card sk-mind"><p>' + esc(T.worryDone(cur.w)) + '</p>' + bars + '</div>';
    var h = '<div class="sk-card sk-mind">';
    if (!cur.w) {
      h += '<p><b>' + esc(T.worryQ) + '</b></p><div class="sk-scale" role="group">';
      for (var i = 1; i <= 10; i++) h += '<button type="button" data-skw="' + i + '">' + i + '</button>';
      h += '</div>';
    } else {
      h += '<p>' + esc(T.worryDone(cur.w)) + '</p><p><b>' + esc(T.sleepQ) + '</b></p><div class="sk-row2"><button type="button" class="td-btn" data-sks="1">' + esc(T.yes) + '</button><button type="button" class="td-btn" data-sks="0">' + esc(T.no) + '</button></div>';
    }
    return h + bars + '</div>';
  }
  function smokeCard() {
    var a = audit(); if (!a) return '';
    var sm = a.habits.filter(function (h) { return h.id === 'smoke' && h.on; })[0]; if (!sm) return '';
    var n = monthSkips(sm.n); if (!n) return '';
    return '<details class="sk-card sk-body"><summary><b>' + esc(T.smokeH(n)) + '</b></summary><ol>' + T.who.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol><p class="td-small">' + esc(T.whoNote) + '</p></details>';
  }

  /* ---------- sheets ---------- */
  var sh = null, mode = '', step = 1, dayOff = 0, qty = {}, loanAns = null;
  function ensure() {
    if (sh) return;
    sh = document.createElement('div'); sh.className = 'td-sheet sk-sheet'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML = '<div class="td-sheet-in" id="skIn"></div>';
    document.body.appendChild(sh);
    sh.addEventListener('click', onSheet);
    sh.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function open(m, opt) {
    ensure(); mode = m; step = 1; dayOff = opt && opt.y ? -1 : 0; qty = {}; loanAns = null;
    draw(); sh.hidden = false; document.documentElement.classList.add('td-lock');
    setTimeout(function () { try { var b = sh.querySelector('button'); b && b.focus({ preventScroll: true }); } catch (e) {} }, 60);
    track(m === 'check' ? 'sk_check_open' : 'sk_audit_open', { step: opt && opt.step || 1, y: dayOff ? 1 : 0 });
  }
  function close() { if (sh) sh.hidden = true; document.documentElement.classList.remove('td-lock'); }
  function draw() {
    var box = $('#skIn', sh);
    if (mode === 'check') { box.innerHTML = checkHTML(); return; }
    if (step === 3) { box.innerHTML = reportHTML(); return; }
    var a = audit(); if (!a) { close(); return; }
    var h = '<p class="sk-step">' + esc(T.step(step)) + '</p>';
    if (step === 1) {
      h += '<h3>' + esc(T.needsH) + '</h3><p class="td-small">' + esc(T.needsP) + '</p><div class="sk-list">';
      h += '<div class="sk-li"><span>' + esc(T.emiL) + '</span><b>' + esc(inr(a.emi)) + '</b></div>';
      if (a.expList.length) a.expList.forEach(function (e) { h += '<div class="sk-li"><span>' + esc(e[1]) + '</span><b>' + esc(inr(e[2])) + '</b></div>'; });
      else h += '<p class="td-small">' + esc(T.noNeeds) + '</p>';
      h += '<div class="sk-li sk-tot"><span>' + esc(T.totalL) + '</span><b>' + esc(inr(a.emi + a.exp)) + '</b></div></div>';
      h += '<div class="td-sheet-b"><button type="button" class="td-btn ghost" data-sk="needsedit">' + esc(T.editNeeds) + '</button><button type="button" class="td-btn main" data-sk="step2">' + esc(T.next) + '</button></div>';
    } else {
      h += '<h3>' + esc(T.wasteH) + '</h3><p class="td-small">' + esc(T.wasteP) + '</p><div class="sk-habits">';
      a.habits.forEach(function (x) {
        var nm = x.other && a.otherName ? a.otherName : HN[LANG][x.id];
        h += '<div class="sk-hab' + (x.on ? ' on' : '') + '"><button type="button" class="sk-tick" data-skh="' + x.id + '" aria-pressed="' + x.on + '"><i aria-hidden="true"></i><span>' + esc(nm) + '</span><em>' + (x.on ? esc(T.perMonth(inr(x.spend))) : '') + '</em></button>';
        if (x.on) {
          if (!x.other) h += stepper(x.id, 'a', HA[LANG][x.id] || T.countL, x.a, x.amin, x.amax, 1, false);
          h += stepper(x.id, 'b', T.priceL, x.b, x.bmin, x.bmax, x.bstep || 1, true);
        }
        h += '</div>';
      });
      h += '</div><div class="td-sheet-b"><button type="button" class="td-btn ghost" data-sk="step1">' + esc(T.back) + '</button><button type="button" class="td-btn main" data-sk="step3">' + esc(T.see) + '</button></div>';
    }
    box.innerHTML = h;
  }
  function stepper(id, k, label, v, min, max, st, money) {
    return '<div class="sk-stp"><span>' + esc(label) + '</span><button type="button" data-skst="' + id + '|' + k + '|-' + st + '|' + min + '|' + max + '" aria-label="-">−</button><b>' + esc(money ? inr(v) : v) + '</b><button type="button" data-skst="' + id + '|' + k + '|' + st + '|' + min + '|' + max + '" aria-label="+">+</button></div>';
  }
  function reportHTML() {
    var r = report(); if (!r) return '';
    var a = r.a, base = Math.max(a.salary, r.needs + r.waste, 1);
    var seg = function (v, cls) { return v > 0 ? '<i class="' + cls + '" style="width:' + (v / base * 100).toFixed(1) + '%"></i>' : ''; };
    var saveV = Math.max(0, r.save), shortV = Math.max(0, -r.save);
    var h = '<p class="sk-step">' + esc(T.step(3)) + '</p><h3>' + esc(T.reportH) + '</h3><p class="td-small">' + esc(T.salaryL(inr(a.salary))) + '</p>' +
      '<div class="sk-bucket" aria-hidden="true">' + seg(r.needs, 'n') + seg(r.waste, 'w') + seg(saveV, 's') + '</div>' +
      '<div class="sk-legend"><span><i class="n"></i>' + esc(T.bNeeds) + ' <b>' + esc(inr(r.needs)) + '</b></span><span><i class="w"></i>' + esc(T.bWaste) + ' <b>' + esc(inr(r.waste)) + '</b></span>' +
      (shortV ? '<span class="short"><i class="x"></i>' + esc(T.bShort) + ' <b>' + esc(inr(shortV)) + '</b></span>' : '<span><i class="s"></i>' + esc(T.bSave) + ' <b>' + esc(inr(saveV)) + '</b></span>') + '</div>' +
      '<h4 class="td-h4">' + esc(T.wrongH) + '</h4><ul class="sk-wrong">' + r.wrong.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      (r.fix.length ? '<h4 class="td-h4">' + esc(T.fixH) + '</h4><ul class="sk-fix">' + r.fix.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="td-sheet-b"><button type="button" class="td-btn ghost" data-sk="step2">' + esc(T.back) + '</button><button type="button" class="td-btn main" data-sk="tocheck">' + esc(T.startCheck) + '</button></div>';
    return h;
  }
  function checkHTML() {
    var items = skipItems(), sum = 0;
    items.forEach(function (it) { sum += (qty[it.id] || 0) * it.unit; });
    var h = '<h3>' + esc(T.sheetH) + '</h3><p class="td-small">' + esc(T.sheetP) + '</p>' +
      '<div class="td-day" role="group"><button type="button" data-skday="0" aria-pressed="' + (dayOff === 0) + '">' + esc(T.todayL) + '</button><button type="button" data-skday="-1" aria-pressed="' + (dayOff === -1) + '">' + esc(T.yestL) + '</button></div>';
    if (!items.length) h += '<p class="sk-card">' + esc(T.addAudit) + '</p><button type="button" class="td-btn" data-sk="audit2">' + esc(T.auditAgain) + '</button>';
    h += '<div class="sk-items">' + items.map(function (it) {
      var q = qty[it.id] || 0;
      return '<div class="sk-item' + (q ? ' on' : '') + '"><span>' + esc(it.name) + '<small>' + esc(inr(it.unit)) + '</small></span>' +
        '<button type="button" data-skq="' + it.id + '|-1" aria-label="-"' + (q ? '' : ' disabled') + '>−</button><b>' + q + '</b><button type="button" data-skq="' + it.id + '|1" aria-label="+"' + (q >= it.max ? ' disabled' : '') + '>+</button></div>';
    }).join('') + '</div>';
    h += '<p class="sk-sum" aria-live="polite">' + esc(T.total(inr(sum))) + '</p>';
    h += '<div class="sk-q"><p>' + esc(T.loanQ) + '</p><div class="sk-row2"><button type="button" class="td-btn" data-skl="0" aria-pressed="' + (loanAns === 0) + '">' + esc(T.no) + '</button><button type="button" class="td-btn" data-skl="1" aria-pressed="' + (loanAns === 1) + '">' + esc(T.yes) + '</button></div></div>';
    h += '<div class="td-sheet-b"><button type="button" class="td-btn ghost" data-sk="' + (sum ? 'close' : 'nothing') + '">' + esc(sum ? T.cancel : T.nothing) + '</button><button type="button" class="td-btn main" data-sk="commit"' + (sum ? '' : ' disabled') + '>' + esc(T.done) + '</button></div>';
    return h;
  }
  function onSheet(e) {
    if (e.target === sh) return close();
    var q = e.target.closest('[data-skq]');
    if (q) { var p = q.getAttribute('data-skq').split('|'), it = skipItems().filter(function (x) { return x.id === p[0]; })[0]; if (it) { qty[it.id] = Math.max(0, Math.min(it.max, (qty[it.id] || 0) + (+p[1]))); sfx('tick'); } draw(); return; }
    var dd = e.target.closest('[data-skday]'); if (dd) { dayOff = +dd.getAttribute('data-skday'); draw(); return; }
    var la = e.target.closest('[data-skl]'); if (la) { loanAns = +la.getAttribute('data-skl'); draw(); return; }
    var hb = e.target.closest('[data-skh]');
    if (hb) { var id = hb.getAttribute('data-skh'), x = (audit().habits.filter(function (h) { return h.id === id; })[0]) || {}; call('setHabit', id, !x.on); track('sk_audit_habit', { id: id, on: x.on ? 0 : 1 }); draw(); return; }
    var st = e.target.closest('[data-skst]');
    if (st) {
      var s = st.getAttribute('data-skst').split('|'), y = (audit().habits.filter(function (h) { return h.id === s[0]; })[0]) || {};
      var v = Math.max(+s[3], Math.min(+s[4], (+y[s[1]] || 0) + (+s[2])));
      call('setHabit', s[0], true, s[1] === 'a' ? v : null, s[1] === 'b' ? v : null); draw(); return;
    }
    var b = e.target.closest('[data-sk]'); if (!b) return;
    var w = b.getAttribute('data-sk');
    if (w === 'close') close();
    else if (w === 'step1') { step = 1; draw(); }
    else if (w === 'step2') { step = 2; draw(); }
    else if (w === 'step3') { step = 3; lsSet('sk_audit', day(0)); var r = report(); track('sk_audit_done', { gap: r && r.gap ? 1 : 0, waste: r ? Math.round(r.waste) : 0, habits: skipItems().length }); draw(); rerender(); }
    else if (w === 'needsedit') { close(); call('goTo', 'expenses'); }
    else if (w === 'tocheck' || w === 'audit2') { if (w === 'audit2') { mode = 'audit'; step = 2; } else { mode = 'check'; } draw(); }
    else if (w === 'nothing') commit(true);
    else if (w === 'commit') commit(false);
  }
  function rerender() { try { window.MentellToday && window.MentellToday.render(); } catch (e) {} }

  /* ---------- the check-in ---------- */
  function commit(nothing) {
    var items = skipItems(), d = day(dayOff), sum = 0, bits = [];
    var R0 = road(), G0 = window.MentellToday ? window.MentellToday.game() : null;
    close();
    if (loanAns != null) { var m = loanMap(); m[d] = loanAns; var ks = Object.keys(m).sort().slice(-400), m2 = {}; ks.forEach(function (k) { m2[k] = m[k]; }); lsSet('sk_loan', JSON.stringify(m2)); track('sk_newloan', { yes: loanAns }); }
    markDay(d);
    if (window.MentellToday) window.MentellToday.quiet = true;
    try {
      items.forEach(function (it) {
        var q = qty[it.id] || 0; if (!q || nothing) return;
        var amt = q * it.unit; sum += amt; bits.push([it, q]);
        call('commitEntry', 'save', 'Skipped ' + it.n + (q > 1 ? ' ×' + q : ''), amt, dayOff, '', 'skip');
      });
    } finally { if (window.MentellToday) window.MentellToday.quiet = false; }
    if (!sum && window.MentellToday && window.MentellToday.rest) window.MentellToday.rest(d);   // an honest "nothing" keeps the streak
    rerender();
    var R1 = road(), G1 = window.MentellToday ? window.MentellToday.game() : null;
    track('sk_checkin', { amount: sum, items: bits.length, nothing: sum ? 0 : 1, y: dayOff ? 1 : 0, newloan: loanAns == null ? -1 : loanAns });
    reward(sum, R0, R1, G1);
  }
  var rw = null;
  function reward(sum, R0, R1, G) {
    if (!rw) {
      rw = document.createElement('div'); rw.className = 'td-rw'; rw.setAttribute('role', 'dialog'); rw.setAttribute('aria-modal', 'true'); document.body.appendChild(rw);
      rw.addEventListener('click', function (e) { if (e.target === rw || e.target.closest('[data-skrw="ok"]')) rw.hidden = true; if (e.target.closest('[data-skrw="tell"]')) track('td_share', { from: 'skip' }); });
    }
    var g = [], closer = R0 && R1 ? Math.max(0, R1.gain - R0.gain) : 0;
    if (sum && R1 && R1.date && closer > 0.04) g.push('<span><b>' + esc(T.rewDate(R1.date, closer >= 1 ? Math.round(closer) + (LANG === 'hi' ? ' दिन' : LANG === 'ta' ? ' naal' : Math.round(closer) === 1 ? ' day' : ' days') : T.rewHours(Math.max(1, Math.round(closer * 24))))) + '</b></span>');
    if (G && G.streak > 1) g.push('<span>' + FLAME + esc(T.rewStreak(G.streak)) + '</span>');
    var nl = noLoanRun(); if (loanAns === 0 && nl > 1) g.push('<span>' + SHIELD + esc(T.rewLoan(nl)) + '</span>');
    var SHARE = 'https://mentell.co.in' + (LANG === 'ta' ? '/financial/' : '/' + LANG + '/');
    rw.innerHTML = '<div class="td-rw-in"><div class="td-burst full"><span class="td-bird big" aria-hidden="true"></span></div>' +
      '<h3>' + esc(sum ? T.rewH(inr(sum)) : T.rewNone) + '</h3>' +
      (loanAns === 1 ? '<p>' + esc(T.rewLoanYes) + '</p>' : '') +
      '<div class="td-gain">' + g.join('') + '</div>' +
      '<div class="td-rw-b"><a class="td-btn y" data-skrw="tell" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(T.share + SHARE) + '">' + esc(T.tell) + '</a><button type="button" class="td-btn ghostd" data-skrw="ok">' + esc(T.ok) + '</button></div></div>';
    rw.hidden = false;
    sfx(sum ? 'song' : 'chirp', 2); if (sum) sfx('clink');
    try { rw.querySelector('[data-skrw="ok"]').focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------- clicks on the Today pane ---------- */
  document.addEventListener('click', function (e) {
    if (sh && sh.contains(e.target)) return;
    var t = e.target.closest('.td [data-sk], .td [data-skw], .td [data-sks], .td [data-skjar]'); if (!t) return;
    if (t.hasAttribute('data-skw') || t.hasAttribute('data-sks')) {
      var W2 = lsJSON('sk_worry', {}), wk = weekKey(day(0)), cur = W2[wk] || {};
      if (t.hasAttribute('data-skw')) { cur.w = +t.getAttribute('data-skw'); track('sk_worry', { score: cur.w }); }
      else { cur.s = +t.getAttribute('data-sks'); track('sk_sleep', { ok: cur.s }); }
      W2[wk] = cur; var keep = {}; Object.keys(W2).sort().slice(-26).forEach(function (k) { keep[k] = W2[k]; }); lsSet('sk_worry', JSON.stringify(keep));
      rerender(); return;
    }
    if (t.hasAttribute('data-skjar')) {
      var J = lsJSON('sk_jar', {}), v = t.getAttribute('data-skjar'); J[t.getAttribute('data-m')] = v; lsSet('sk_jar', JSON.stringify(J));
      track('sk_jar', { where: v }); sfx(v === 'paid' ? 'unlock' : 'chime');
      var box = t.closest('.sk-card'); if (box) box.innerHTML = '<p><b>' + esc(T.jarThanks[v]) + '</b></p>';
      return;
    }
    var w = t.getAttribute('data-sk');
    if (w === 'audit') open('audit');
    else if (w === 'report') { open('audit'); step = 3; draw(); }
    else if (w === 'check') open(lsGet('sk_audit') || skipItems().length ? 'check' : 'audit');
    else if (w === 'checky') open('check', { y: 1 });
    else if (w === 'more') { if (window.MentellToday && window.MentellToday.open) window.MentellToday.open('save', false); }
  });

  window.MentellSkip = { v: 1, lang: LANG, on: on, html: html, open: open, report: report };
})();

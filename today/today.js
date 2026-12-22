/* =====================================================================
   Mentell "Today" (v1, 1 Dec 2026): the tracker's new home, the same on /financial/ (ta), /en/ and /hi/.
   Built from the Habitica research (https://claude.ai/artifact/Rq2cdxoWZAXix44vWBgFm1):
     Today    one scene (sky by time of day, brass cage, Kuruvi), freedom %, streak, grains,
              flight level, a 7-day strip, ONE Log button that opens a bottom sheet, rest days.
     Way out  the concrete payoff plan: which loan to attack first, what to do this month,
              when each loan closes, and one-off "freedom tasks" (each worth 50 grains).
     Progress everything the tracker had before (30-day bar, month meter, 14 days, wellbeing, links).
   After each log a reward card shows what changed: grains, streak, days closer to EMI-free, level.
   It reuses the page's own tracker functions (commitEntry, myLogs, roadState, plans, inr, istDay...),
   so saving, syncing and the date maths stay exactly as they were. It only draws and calls them.
   Rules: real numbers only, colours from /mentell-theme.css, no emoji, no shaming, no cash value
   on grains, reduced motion gets a still state. Rest days live in localStorage (td_rest), so they
   are per device for now.
   Use: <link rel="stylesheet" href="/today/today.css?v=3">
        <script src="/today/today.js?v=1" data-lang="ta|en|hi" defer></script>
   ===================================================================== */
(function () {
  'use strict';
  if (window.MentellToday) return;
  var me = document.currentScript;
  var LANG = (me && me.getAttribute('data-lang')) || 'ta';
  var reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsJSON(k, d) { try { var v = JSON.parse(lsGet(k)); return v == null ? d : v; } catch (e) { return d; } }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n, a) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n, a); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bold(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  /* the page's own tracker functions, through window.MENTELL_API (set in the page's script) */
  function A() { return window.MENTELL_API || {}; }
  function call(fn) { var a = A(), args = [].slice.call(arguments, 1); try { return typeof a[fn] === 'function' ? a[fn].apply(null, args) : undefined; } catch (e) { return undefined; } }
  function P() {
    return {
      inr: function (n) { var v = call('inr', n); return v != null ? v : '₹' + Math.round(n || 0).toLocaleString('en-IN'); },
      today: function (o) { var v = call('istDay', o || 0); if (v) return v; var d = new Date(Date.now() + (o || 0) * 864e5); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); },
      logs: function () { return call('myLogs') || []; }
    };
  }
  function dnum(d) { return Math.round(Date.parse(d + 'T00:00:00Z') / 864e5); }
  function dstr(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }

  /* ---------- words ---------- */
  var W = {
    ta: {
      tabs: ['Inniku', 'Veliya vara vazhi', 'Progress'],
      hello: function (n) { return n ? 'Vanakkam ' + n : 'Vanakkam'; },
      streak: function (n) { return n === 1 ? '1 naal' : n + ' naal thodarchi'; },
      grains: 'thaaniyam', freedom: 'Kuruvi-yoda viduthalai',
      level: ['Hop', 'Sirage asaivu', 'Chinna parappu', 'Jannal varai', 'Free'],
      levelL: function (n, name) { return 'Level ' + n + ' · ' + name; },
      week: ['Ny', 'Th', 'Se', 'Bu', 'Vi', 'Ve', 'Sa'],
      log: 'Inniku log pannunga', logSub: function (h, m) { return 'Save illa selavu · innum ' + h + 'h ' + m + 'm'; },
      logDone: 'Innoru entry podunga', logDoneSub: 'Save + selavu rendum = full naal',
      say: {
        empty: 'Inniku innum log pannala. Kuruvi wait pannudhu.',
        half: 'Paadhi naal. Innoru entry (save illa selavu) podunga, full aagum.',
        full: 'Inniku full naal. Kuruvi romba happy.',
        missed: 'Nethu miss aachu. Rest day use pannalaam, illa nethu-a ippo log pannalaam.',
        free: 'Kuruvi free! 30 naal mudinjudhu. Adutha 30 naal start.'
      },
      rest: 'Nethu-ku rest day use pannunga', restFree: 'Indha vaaram free', restCost: '50 thaaniyam',
      restHint: 'Udambu sari illa, travel, festival: rest day-la Kuruvi edhuvum izhakkaadhu.',
      fixY: 'Nethu-a log pannunga',
      next: 'Adutha step', seePlan: 'Full plan',
      sheetH: 'Inniku enna aachu?', saved: 'Save panninen', spent: 'Selavu panninen',
      amount: 'Evlo?', yest: 'Nethu', todayL: 'Inniku', save: 'Log pannunga', cancel: 'Venaam',
      err: function (a, b) { return a + ' mudhal ' + b + ' varai podunga.'; },
      rew: {
        savedH: function (a) { return a + ' save aachu.'; }, spentH: function (a) { return a + ' selavu log aachu.'; },
        full: 'Inniku full naal.', half: 'Paadhi naal. Innoru entry full aakkum.',
        closer: function (d) { return 'EMI-free date ' + d + ' kitta vandhuchu'; },
        streak: function (n) { return n + ' naal thodarchi'; }, grains: function (n) { return '+' + n + ' thaaniyam'; },
        levelUp: function (n) { return 'Level ' + n + '! Kuruvi-yoda sirage innum strong.'; },
        toNext: function (n) { return 'Adutha level-ku innum ' + n + ' naal'; },
        mate: 'Kuruvi-yoda jodi paarka vandhuchu',
        tell: 'Friend-kitta sollunga', done: 'Sari',
        share: function (n) { return 'Naan Mentell-la en loan cage-la irundhu Kuruvi-a free pannitu irukken. ' + n + ' naal aachu. Neengalum try pannunga: '; }
      },
      way: {
        h: 'Veliya vara unga vazhi',
        none: 'Unga loan details illa. Mudhalla unga EMI-galai add pannunga.',
        edit: 'Loans add pannunga',
        nowL: 'Ippo irukura maari', planL: 'Unga cuts-oda', saveL: 'Interest michham',
        stepsH: 'Endha loan mudhalla',
        first: 'Mudhalla idhai adinga. Save panna ovvoru rupaayum idhula part-prepayment.',
        then: 'Ippo EMI-a correct-a time-ku kattunga podhum.',
        roll: 'Oru loan mudinjadhum adhoda EMI-a selavu pannaadheenga. List-la adutha loan-ku serunga. Indha dates adha vechu dhaan.',
        roadL: 'Unga savings-oda', closerL: 'Kitta vandhadhu', daysU: 'naal',
        closes: function (d) { return 'Mudiyum: ' + d; }, left: 'baaki', rate: 'vatti',
        monthH: 'Indha maasam',
        month: function (sv, tg) { return sv + ' / ' + tg + ' save aachu'; },
        move: function (name) { return 'Indha maasa savings-a ' + name + '-la part-prepayment-a kattunga. Bank-kitta "tenure kuraiyunga, EMI illa" nu sollunga, adhu dhaan adhiga interest michham.'; },
        moveCard: 'Credit card-la minimum due mattum kattaadheenga. Save pannadhu ellam card bill-ku.',
        tasksH: 'Freedom tasks', tasksSub: 'Ovvonnum 50 thaaniyam. Oru thadavai pannaa podhum.',
        tasks: [
          ['list', 'Ella loan, card, app EMI-um vatti-oda list pannunga'],
          ['pot', 'Loan-ku thaniya oru savings account illa RD open pannunga'],
          ['ask', 'Bank-kitta part-prepayment charge evlo nu ezhuthi kelunga'],
          ['nonew', '30 naal pudhu EMI, pay-later vaanga maatten'],
          ['card', 'Credit card: minimum due mattum illa, full bill illa adhigama kattunga'],
          ['prepay', 'Mudhal part-prepayment kattunga, adhai inga log pannunga'],
          ['noor', 'Stuck-a? Noor-kitta WhatsApp-la unga plan pathi pesunga']
        ],
        note: 'Estimate mattum. Prepay pannumpodhu unga bank terms check pannunga. Mentell panam vaangaadhu, kadan kudukkaadhu.',
        ask: 'Noor-kitta WhatsApp'
      }
    },
    en: {
      tabs: ['Today', 'Way out', 'Progress'],
      hello: function (n) { return n ? 'Hello ' + n : 'Hello'; },
      streak: function (n) { return n === 1 ? '1 day' : n + ' days in a row'; },
      grains: 'grains', freedom: 'Kuruvi’s freedom',
      level: ['Hop', 'Flutter', 'Short flight', 'Window sill', 'Free'],
      levelL: function (n, name) { return 'Level ' + n + ' · ' + name; },
      week: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
      log: 'Log today', logSub: function (h, m) { return 'A save or a spend · ' + h + 'h ' + m + 'm left'; },
      logDone: 'Add another entry', logDoneSub: 'A save and a spend make a full day',
      say: {
        empty: 'Nothing logged yet today. Kuruvi is waiting.',
        half: 'Half a day. One more entry (a save or a spend) makes it full.',
        full: 'A full day. Kuruvi is happy.',
        missed: 'Yesterday was missed. Use a rest day, or log yesterday now.',
        free: 'Kuruvi is free! 30 days done. The next 30 start now.'
      },
      rest: 'Use a rest day for yesterday', restFree: 'Free this week', restCost: '50 grains',
      restHint: 'Ill, travelling, a festival: on a rest day Kuruvi loses nothing.',
      fixY: 'Log yesterday',
      next: 'Next step', seePlan: 'Full plan',
      sheetH: 'What happened today?', saved: 'I saved', spent: 'I spent',
      amount: 'How much?', yest: 'Yesterday', todayL: 'Today', save: 'Log it', cancel: 'Cancel',
      err: function (a, b) { return 'Type an amount from ' + a + ' to ' + b + '.'; },
      rew: {
        savedH: function (a) { return 'Saved ' + a + '.'; }, spentH: function (a) { return 'Spend of ' + a + ' logged.'; },
        full: 'Today is a full day.', half: 'Half a day. One more entry makes it full.',
        closer: function (d) { return 'EMI-free date ' + d + ' closer'; },
        streak: function (n) { return n + ' in a row'; }, grains: function (n) { return '+' + n + ' grains'; },
        levelUp: function (n) { return 'Level ' + n + '! Kuruvi’s wings are stronger.'; },
        toNext: function (n) { return n === 1 ? '1 more day to the next level' : n + ' more days to the next level'; },
        mate: 'Kuruvi’s mate came to visit',
        tell: 'Tell a friend', done: 'Done',
        share: function (n) { return 'I’m freeing Kuruvi from my loan cage with Mentell. Day ' + n + '. Try it: '; }
      },
      way: {
        h: 'Your way out',
        none: 'We don’t have your loans yet. Add your EMIs first.',
        edit: 'Add my loans',
        nowL: 'If nothing changes', planL: 'With your cuts', saveL: 'Interest you avoid',
        stepsH: 'Which loan first',
        first: 'Attack this first. Everything you save goes here as a part-prepayment.',
        then: 'For now, just pay the EMI on time.',
        roll: 'When a loan closes, don’t spend its EMI: add it to the next loan on this list. These dates assume you do.',
        roadL: 'With your savings', closerL: 'Moved closer', daysU: 'days',
        closes: function (d) { return 'Closes ' + d; }, left: 'left', rate: 'a year',
        monthH: 'This month',
        month: function (sv, tg) { return sv + ' of ' + tg + ' saved'; },
        move: function (name) { return 'Pay this month’s savings into ' + name + ' as a part-prepayment. Ask the bank to cut the tenure, not the EMI: that saves the most interest.'; },
        moveCard: 'On the credit card, never pay only the minimum due. Everything you save goes to the card bill.',
        tasksH: 'Freedom tasks', tasksSub: 'Each one is worth 50 grains. You only do them once.',
        tasks: [
          ['list', 'List every loan, card and app EMI with its interest rate'],
          ['pot', 'Open a separate savings account or RD just for loan money'],
          ['ask', 'Ask your bank in writing what part-prepayment costs'],
          ['nonew', 'No new EMI or pay-later for 30 days'],
          ['card', 'Credit card: pay the full bill, or at least more than the minimum'],
          ['prepay', 'Make your first part-prepayment and log it here'],
          ['noor', 'Stuck? Talk to Noor on WhatsApp about your plan']
        ],
        note: 'Estimates only. Check your bank’s terms before you prepay. Mentell never takes your money or lends money.',
        ask: 'WhatsApp Noor'
      }
    },
    hi: {
      tabs: ['आज', 'कर्ज़ से निकलने का रास्ता', 'प्रगति'],
      hello: function (n) { return n ? 'नमस्ते ' + n : 'नमस्ते'; },
      streak: function (n) { return n === 1 ? '1 दिन' : 'लगातार ' + n + ' दिन'; },
      grains: 'दाने', freedom: 'कुरुवी की आज़ादी',
      level: ['फुदकना', 'पंख फड़फड़ाना', 'छोटी उड़ान', 'खिड़की तक', 'आज़ाद'],
      levelL: function (n, name) { return 'लेवल ' + n + ' · ' + name; },
      week: ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'],
      log: 'आज लिखें', logSub: function (h, m) { return 'बचत या खर्च · ' + h + 'घं ' + m + 'मि बचे'; },
      logDone: 'एक और एंट्री', logDoneSub: 'बचत + खर्च = पूरा दिन',
      say: {
        empty: 'आज अभी कुछ नहीं लिखा। कुरुवी इंतज़ार कर रही है।',
        half: 'आधा दिन। एक और एंट्री (बचत या खर्च) से पूरा होगा।',
        full: 'आज पूरा दिन। कुरुवी बहुत खुश है।',
        missed: 'कल छूट गया। रेस्ट डे लें, या कल की एंट्री अभी लिखें।',
        free: 'कुरुवी आज़ाद! 30 दिन पूरे। अगले 30 दिन अभी शुरू।'
      },
      rest: 'कल के लिए रेस्ट डे लें', restFree: 'इस हफ़्ते मुफ़्त', restCost: '50 दाने',
      restHint: 'बीमार, सफ़र, त्योहार: रेस्ट डे पर कुरुवी कुछ नहीं खोती।',
      fixY: 'कल की एंट्री लिखें',
      next: 'अगला कदम', seePlan: 'पूरा प्लान',
      sheetH: 'आज क्या हुआ?', saved: 'मैंने बचाया', spent: 'मैंने खर्च किया',
      amount: 'कितना?', yest: 'कल', todayL: 'आज', save: 'लिखें', cancel: 'रहने दें',
      err: function (a, b) { return a + ' से ' + b + ' तक लिखें।'; },
      rew: {
        savedH: function (a) { return a + ' बचाए।'; }, spentH: function (a) { return a + ' खर्च लिखा।'; },
        full: 'आज पूरा दिन।', half: 'आधा दिन। एक और एंट्री से पूरा।',
        closer: function (d) { return 'EMI-मुक्त तारीख ' + d + ' पास आई'; },
        streak: function (n) { return 'लगातार ' + n; }, grains: function (n) { return '+' + n + ' दाने'; },
        levelUp: function (n) { return 'लेवल ' + n + '! कुरुवी के पंख और मज़बूत।'; },
        toNext: function (n) { return 'अगले लेवल तक ' + n + ' दिन और'; },
        mate: 'कुरुवी का साथी मिलने आया',
        tell: 'दोस्त को बताएं', done: 'ठीक है',
        share: function (n) { return 'मैं Mentell के साथ कुरुवी को अपने लोन के पिंजरे से आज़ाद कर रहा/रही हूँ। दिन ' + n + '। आप भी आज़माएं: '; }
      },
      way: {
        h: 'कर्ज़ से निकलने का आपका रास्ता',
        none: 'आपके लोन की जानकारी नहीं है। पहले अपनी EMI जोड़ें।',
        edit: 'मेरे लोन जोड़ें',
        nowL: 'अगर कुछ न बदले', planL: 'आपकी कटौती के साथ', saveL: 'ब्याज की बचत',
        stepsH: 'पहले कौन सा लोन',
        first: 'पहले इसे खत्म करें। बचाया हर पैसा इसमें पार्ट-प्रीपेमेंट जाएगा।',
        then: 'अभी बस EMI समय पर भरें।',
        roll: 'कोई लोन खत्म हो तो उसकी EMI खर्च न करें: लिस्ट के अगले लोन में जोड़ें। ये तारीखें यही मानकर हैं।',
        roadL: 'आपकी बचत के साथ', closerL: 'पास आई', daysU: 'दिन',
        closes: function (d) { return 'खत्म: ' + d; }, left: 'बाकी', rate: 'सालाना',
        monthH: 'इस महीने',
        month: function (sv, tg) { return tg + ' में से ' + sv + ' बचाए'; },
        move: function (name) { return 'इस महीने की बचत ' + name + ' में पार्ट-प्रीपेमेंट के रूप में भरें। बैंक से कहें कि EMI नहीं, अवधि (tenure) घटाएं: इसमें सबसे ज़्यादा ब्याज बचता है।'; },
        moveCard: 'क्रेडिट कार्ड पर सिर्फ़ मिनिमम ड्यू कभी न भरें। जो बचे, सब कार्ड बिल में।',
        tasksH: 'आज़ादी के काम', tasksSub: 'हर काम 50 दाने का। बस एक बार करना है।',
        tasks: [
          ['list', 'हर लोन, कार्ड और ऐप EMI को ब्याज दर के साथ लिखें'],
          ['pot', 'लोन के पैसों के लिए अलग सेविंग्स खाता या RD खोलें'],
          ['ask', 'बैंक से लिखित में पूछें कि पार्ट-प्रीपेमेंट का कितना चार्ज है'],
          ['nonew', '30 दिन कोई नई EMI या पे-लेटर नहीं'],
          ['card', 'क्रेडिट कार्ड: पूरा बिल, या कम से कम मिनिमम से ज़्यादा भरें'],
          ['prepay', 'पहला पार्ट-प्रीपेमेंट करें और यहाँ लिखें'],
          ['noor', 'अटक गए? अपने प्लान पर Noor से WhatsApp पर बात करें']
        ],
        note: 'सिर्फ़ अनुमान। प्रीपे करने से पहले बैंक की शर्तें देखें। Mentell न आपका पैसा रखता है, न कर्ज़ देता है।',
        ask: 'Noor को WhatsApp'
      }
    }
  };
  var I18N = window.MENTELL_I18N || {};
  var T = W[LANG] || I18N.today || W.en;   // [v35] other languages: /i18n/<lang>.js
  var NOOR = '919629843122';
  var SHARE_URL = 'https://mentell.co.in' + (LANG === 'ta' ? '/financial/' : '/' + LANG + '/');

  function css() {
    if (document.querySelector('link[href*="/today/today.css"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/today/today.css?v=3'; document.head.appendChild(l);
  }

  /* ---------- game state, all derived from the logs (so every device agrees) ---------- */
  function rests() { var r = lsJSON('td_rest', []); return Array.isArray(r) ? r.filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }) : []; }
  function tasksDone() { var t = lsJSON('td_tasks', {}); return t && typeof t === 'object' ? t : {}; }
  function byDay(logs) {
    var by = {};
    logs.forEach(function (l) {
      if (!l || !l.date) return; var d = String(l.date).slice(0, 10);
      var o = by[d] = by[d] || { save: 0, spend: 0, n: 0, amt: 0 };
      o[l.kind === 'spend' ? 'spend' : 'save']++; o.n++; if (l.kind !== 'spend') o.amt += (+l.amount || 0);
      if (l.kind !== 'spend' && /^Skipped /.test(l.cat || '')) o.skip = 1;   // [v5] a nightly Skip check-in is a full day
    });
    return by;
  }
  function dayState(o) { return !o ? null : (o.skip || o.n >= 3 || (o.save && o.spend)) ? 'full' : 'half'; }
  var MILES = { 3: 20, 7: 50, 14: 100, 21: 150, 30: 300 };
  function game() {
    var p = P(), logs = p.logs(), today = p.today(0), by = byDay(logs), rs = {};
    rests().forEach(function (d) { rs[d] = 1; });
    var days = Object.keys(by).sort(), first = days[0] || today;
    /* streak + grains, walking from the first log to today */
    var g = 0, run = 0, best = 0;
    for (var n = dnum(first), t = dnum(today); n <= t; n++) {
      var d = dstr(n), s = dayState(by[d]);
      if (s) { g += s === 'full' ? 15 : 10; run++; if (MILES[run]) g += MILES[run]; }
      else if (rs[d]) { /* a rest day keeps the run, earns nothing */ }
      else if (n < t) run = 0;
      if (run > best) best = run;
    }
    var td = tasksDone(); g += Object.keys(td).length * 50;
    g -= (+lsGet('td_spent') || 0);
    /* 30-day cycle: the same one the freedom bar uses (companion.js, mc_start) */
    var st = lsGet('mc_start'); if (!/^\d{4}-\d{2}-\d{2}$/.test(st || '')) st = null;
    var start = first && (!st || first < st) ? first : (st || today); if (start > today) start = today;
    var since = dnum(today) - dnum(start), c0 = dnum(start) + Math.floor(since / 30) * 30, di = dnum(today) - c0;
    var pts = 0, logged = 0, missed = 0;
    for (var i = 0; i <= di; i++) {
      var dd = dstr(c0 + i), ss = dayState(by[dd]);
      if (ss) { pts += ss === 'full' ? 1 : .5; logged++; }
      else if (i < di && !rs[dd]) { pts -= .5; missed++; }
    }
    var week = [];
    for (var k = -6; k <= 0; k++) {
      var wd = p.today(k), ws = dayState(by[wd]);
      week.push({ d: wd, s: ws || (rs[wd] ? 'rest' : k < 0 && logs.length && wd >= first ? 'miss' : 'empty'), today: k === 0, dow: new Date(wd + 'T00:00:00Z').getUTCDay() });
    }
    var y = p.today(-1), yMissed = !by[y] && !rs[y] && dnum(y) >= dnum(first) && logs.length > 0;
    var lvl = Math.min(5, 1 + Math.floor(logged / 6));
    return {
      today: today, by: by, todayState: dayState(by[today]) || 'empty', streak: run, best: best,
      grains: Math.max(0, g), pct: Math.max(0, Math.min(1, pts / 30)), day: di + 1, logged: logged, missed: missed,
      week: week, yMissed: yMissed, level: lvl, toNext: lvl >= 5 ? 0 : (lvl * 6 - logged), tasks: td
    };
  }
  function weekKey(d) { var n = dnum(d), dow = (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7; return dstr(n - dow); }   // Monday of that week
  function restCost(G) {
    var wk = weekKey(G.today);
    return rests().some(function (d) { return weekKey(d) === wk; }) ? 50 : 0;
  }
  function useRest() {
    var G = game(), cost = restCost(G), y = P().today(-1);
    if (cost && G.grains < cost) return;
    var r = rests(); if (r.indexOf(y) < 0) r.push(y); lsSet('td_rest', JSON.stringify(r.slice(-60)));
    if (cost) lsSet('td_spent', String((+lsGet('td_spent') || 0) + cost));
    track('td_rest', { paid: cost ? 1 : 0 }); sfx('chime');
    rerender();
  }
  function msLeftIST() { var d = new Date(), end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return end - d; }   // [v35] the person's own midnight (was IST)
  function sky() { var h = new Date().getHours(); return h >= 5 && h < 10 ? 'dawn' : h < 16 && h >= 10 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night'; }

  /* ---------- loans and the way-out plan, from the page's own maths ---------- */
  var HI_LOAN = { home: 'होम लोन', personal: 'पर्सनल लोन', vehicle: 'कार / बाइक लोन', credit: 'क्रेडिट कार्ड', gold: 'गोल्ड लोन', education: 'एजुकेशन लोन', app: 'ऐप लोन / पे-लेटर', business: 'बिज़नेस लोन', other: 'अन्य / दोस्तों से' };
  var HI_CHIP = { 'Tea skip': 'चाय छोड़ी', 'Walked, no auto': 'पैदल गए, ऑटो नहीं', 'Cooked at home': 'घर पर खाना बनाया', 'Other saving': 'अन्य बचत', 'Food outside': 'बाहर खाना', 'Shopping': 'शॉपिंग', 'Other spend': 'अन्य खर्च' };
  function chipName(n) { var C = LANG === 'hi' ? HI_CHIP : I18N.chips || {}; return C[n] || n; }   // the name shown; the saved category stays English
  function loanName(l) {
    if (LANG === 'hi' && l && HI_LOAN[l.type]) return HI_LOAN[l.type];
    try { var LT = A().LT; if (l && l.type && LT && LT[l.type]) return LT[l.type].n; } catch (e) {}
    return (l && l.name) || 'Loan';
  }
  function plan() {
    var pl = null, R = null;
    pl = call('plans') || null; R = call('roadState') || null;
    return { pl: pl, R: R };
  }
  function when(m) { return call('dateIn', m) || ''; }
  function locksLeft(R) {
    if (R) return R.emis.length - R.now.ends.filter(function (e) { return e != null && e <= R.elapsed; }).length;
    return (call('validEmis') || []).length;
  }

  /* ---------- drawing ---------- */
  var FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.5 5.6 4.5 10.2A4.5 4.5 0 0 1 12 17a4.5 4.5 0 0 1-4.5-4.6c0-2 .9-3.4 2-4.5.2 1.6 1 2.6 2.1 3.1C11.2 8.5 11 5.3 12 2z" fill="currentColor"/><path d="M12 22c4 0 7-2.9 7-7 0-2.5-1.1-4.6-2.6-6.2.1 3.6-2 6.2-4.4 6.2-1.5 0-2.6-.8-3.1-2.2C7.6 14 7 15.2 7 16.5 7 19.6 9.2 22 12 22z" fill="currentColor" opacity=".55"/></svg>';
  var GRAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="9" cy="13" rx="3.2" ry="5.4" transform="rotate(-25 9 13)" fill="currentColor"/><ellipse cx="15.5" cy="11" rx="3" ry="5" transform="rotate(20 15.5 11)" fill="currentColor" opacity=".6"/></svg>';
  function cageSVG(pct, locks, open) {
    var NB = 9, keep = Math.round(NB * (1 - pct)), s = '';
    for (var i = 0; i < NB; i++) {
      var x = 22 + i * 15.75, top = (x > 45 && x < 125) ? 40 : 58;
      s += '<line class="td-bar' + (i >= keep ? ' gone' : '') + '" x1="' + x + '" y1="' + top + '" x2="' + x + '" y2="168"/>';
    }
    var L = '', n = Math.max(0, Math.min(6, locks)), w = n * 16 - 4, x0 = 85 - w / 2;
    for (var j = 0; j < n; j++) L += '<g transform="translate(' + (x0 + j * 16) + ',170)"><path d="M3 4V2.5a3 3 0 0 1 6 0V4" fill="none" stroke="var(--m-ink)" stroke-width="1.6"/><rect x="0" y="4" width="12" height="10" rx="2" fill="var(--m-yellow)" stroke="var(--m-ink)" stroke-width="1.4"/></g>';
    return '<svg class="td-cage' + (open ? ' open' : '') + '" viewBox="0 0 170 190" aria-hidden="true"><defs><linearGradient id="tdBrass" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="170" y2="0"><stop offset="0" stop-color="#A8781F"/><stop offset=".45" stop-color="#F3D27A"/><stop offset="1" stop-color="#8A5F14"/></linearGradient></defs>' +
      '<g stroke="url(#tdBrass)" fill="none"><circle cx="85" cy="10" r="6" stroke-width="3"/><path d="M14 74 Q14 20 85 18 Q156 20 156 74" stroke-width="4"/>' + s +
      '<line x1="14" y1="118" x2="156" y2="118" stroke-width="2"/></g><rect x="6" y="164" width="158" height="12" rx="4" fill="url(#tdBrass)"/>' + L + '</svg>';
  }
  function birdHTML(cls) { return '<span class="td-bird ' + (cls || '') + '" aria-hidden="true"></span>'; }

  var root = null, sec = null, tab = lsGet('td_tab') || 'today', sheetKind = 'save', lastG = null;
  var LEGACY_HIDE = ['.t-head', '#tNudge', '#tRoad', '.t-btns', '#tQuick', '.t-today'];
  /* [v6, 22 Dec 2026] the simple home (/today/home.js): journey, two buttons, last entries. Off = the 6 Dec screen below. */
  function H() { var h = window.MentellHome; return h && h.on() ? h : null; }
  function mount() {
    sec = document.querySelector('[data-s="tracker"]'); if (!sec) return false;
    if (root && root.isConnected) return true;
    css();
    sec.classList.add('td-on');
    root = document.createElement('div'); root.className = 'td'; root.setAttribute('data-lang', LANG);
    root.innerHTML =
      '<div class="td-tabs" role="tablist">' + T.tabs.map(function (t, i) { var k = ['today', 'way', 'progress'][i]; return '<button type="button" role="tab" data-tdtab="' + k + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
      '<div class="td-pane" data-pane="today"></div><div class="td-pane" data-pane="way"></div>';
    if (H()) {
      root.classList.add('sh'); sec.classList.add('sh-on');
      $('.td-tabs', root).insertAdjacentHTML('afterend', '<div class="td-pane" data-pane="progress" hidden></div>');
      if (tab === 'progress') tab = 'today';   // always open on Home, never deep in History
    }
    var hello = sec.querySelector('p.small'); (hello && hello.parentNode === sec ? hello : sec.firstElementChild).insertAdjacentElement('afterend', root);
    LEGACY_HIDE.forEach(function (s) { var e = sec.querySelector(s); if (e) e.classList.add('td-legacy'); });
    /* everything else the tracker had is the Progress tab */
    [].slice.call(sec.children).forEach(function (c) { if (c !== root && !c.classList.contains('td-legacy') && c.tagName !== 'H2' && !(c === hello)) c.setAttribute('data-tdp', ''); });
    var undo = sec.querySelector('#tUndoRow'); if (undo) { undo.removeAttribute('data-tdp'); root.querySelector('[data-pane="today"]').insertAdjacentElement('afterend', undo); }
    root.addEventListener('click', onClick);
    sheet();
    return true;
  }
  function setTab(k) {
    tab = k; lsSet('td_tab', k);
    $$('[data-tdtab]', root).forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tdtab') === k)); });
    $$('.td-pane', root).forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== k; });
    sec.classList.toggle('td-prog', k === 'progress');
    sec.classList.toggle('td-way', k === 'way');
  }
  function rerender() { if (root) render(); }
  function render() {
    if (!mount()) return;
    var G = game(), pw = plan(), R = pw.R, p = P();
    var free = G.pct >= 1, cost = restCost(G);
    var ms = msLeftIST(), h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3);
    var lvlName = T.level[G.level - 1];
    var say = free ? T.say.free : G.todayState === 'full' ? T.say.full : G.todayState === 'half' ? T.say.half : G.yMissed ? T.say.missed : T.say.empty;
    var first = null;
    if (pw.pl && pw.pl.order && pw.pl.order.length) { var l0 = pw.pl.emis[pw.pl.order[0]]; first = loanName(l0) + ' · ' + (+l0.rate) + '%'; }
    var weekHTML = G.week.map(function (w) {
      return '<span class="td-d"><i class="' + w.s + (w.today ? ' now' : '') + '" title="' + w.d + '"></i>' + esc(T.week[w.dow]) + '</span>';
    }).join('');
    var pane = $('[data-pane="today"]', root);
    /* [v5] ta/en/hi: the Today tab is the Money Audit + nightly Skip check-in (/today/skip.js). No grains or levels there. */
    var SK = window.MentellSkip;
    var SH = H();
    if (SH) {
      pane.innerHTML = SH.html(G, { sky: sky(), loanName: loanName, chipName: chipName, yest: p.today(-1), first: pw.pl && pw.pl.order && pw.pl.order.length ? loanName(pw.pl.emis[pw.pl.order[0]]) : '' });
      if (SK && SK.on()) { $('[data-pane="progress"]', root).innerHTML = SH.history(G, { chipName: chipName, yest: p.today(-1) }) + SK.extras(); }
    }
    else if (SK && SK.on()) pane.innerHTML = SK.html(G, { scene: '<div class="td-scene sky-' + sky() + (G.todayState === 'empty' && !free ? ' sad' : '') + '">' +
        '<span class="td-sun" aria-hidden="true" style="top:' + Math.round(150 - Math.max(0, Math.min(100, G.pct || 0)) * 1.3) + 'px"></span>' +
        '<div class="td-pct"><span>' + Math.round(G.pct * 100) + '<small>%</small></span><em>' + esc(T.freedom) + '</em></div>' +
        cageSVG(G.pct, locksLeft(R), free) + birdHTML(free ? 'out' : '') + '</div>', flame: FLAME, week: '<div class="td-week" aria-label="7 days">' + weekHTML + '</div>' });
    else pane.innerHTML =
      '<div class="td-chips"><span class="td-chip' + (G.streak ? ' on' : '') + '">' + FLAME + esc(T.streak(G.streak)) + '</span><span class="td-chip">' + GRAIN + '<b>' + G.grains + '</b> ' + esc(T.grains) + '</span></div>' +
      '<div class="td-scene sky-' + sky() + (G.todayState === 'empty' && !free ? ' sad' : '') + '">' +
        '<span class="td-sun" aria-hidden="true" style="top:' + Math.round(150 - Math.max(0, Math.min(100, G.pct || 0)) * 1.3) + 'px"></span>' +   // [v2] the sun climbs as freedom grows
        '<div class="td-pct"><span>' + Math.round(G.pct * 100) + '<small>%</small></span><em>' + esc(T.freedom) + '</em></div>' +
        cageSVG(G.pct, locksLeft(R), free) + birdHTML(free ? 'out' : '') +
        '<span class="td-lvl">' + esc(T.levelL(G.level, lvlName)) + '</span>' +
      '</div>' +
      '<div class="td-week" aria-label="7 days">' + weekHTML + '</div>' +
      '<p class="td-say" aria-live="polite">' + esc(say) + '</p>' +
      '<button type="button" class="td-log" data-td="log">' + esc(G.todayState === 'empty' ? T.log : T.logDone) + '<small>' + esc(G.todayState === 'empty' ? T.logSub(h, m) : T.logDoneSub) + '</small></button>' +
      (G.yMissed ? '<div class="td-rest"><p>' + esc(T.restHint) + '</p><div><button type="button" class="td-btn" data-td="rest"' + (cost && G.grains < cost ? ' disabled' : '') + '>' + esc(T.rest) + '<small>' + esc(cost ? T.restCost : T.restFree) + '</small></button><button type="button" class="td-btn ghost" data-td="yest">' + esc(T.fixY) + '</button></div></div>' : '') +
      (first ? '<button type="button" class="td-next" data-tdtab="way"><span><em>' + esc(T.next) + '</em>' + esc(first) + '</span><b>' + esc(T.seePlan) + ' &rarr;</b></button>' : '');
    renderWay(pw, G);
    setTab(tab);
    if (SH && SK && SK.sync) SK.sync();
    if (lastG && !reduced) { var sc = $('.td-scene', pane); if (G.pct > lastG.pct && sc) { sc.classList.add('gain'); setTimeout(function () { sc.classList.remove('gain'); }, 900); } }
    lastG = G;
  }
  function renderWay(pw, G) {
    var p = P(), w = T.way, pl = pw.pl, R = pw.R, pane = $('[data-pane="way"]', root), html = '<h3 class="td-h">' + esc(w.h) + '</h3>';
    if (!pl) {
      var SH0 = H();
      if (SH0 && (call('validEmis') || []).length) html += '<p class="td-say">' + esc(SH0.T.stuck) + '</p>';   // the loans are there, the EMI just never closes them
      else html += '<p class="td-say">' + esc(w.none) + '</p><button type="button" class="td-btn" data-td="edit">' + esc(w.edit) + '</button>';
    } else {
      /* dates: with the road (savings logged so far, EMIs of closed loans rolled on) when we have it, else the plan's cuts */
      var road = R ? roadDateSafe(R) : '', avoid = Math.max(0, pl.now.totalInterest - pl.cuts.totalInterest);
      var third = R && !(pl.x > 0) ? [w.closerL, Math.round(R.gain) + ' ' + w.daysU] : [w.saveL, p.inr(avoid)];
      html += '<div class="td-dates"><div><small>' + esc(w.nowL) + '</small><b>' + esc(when(pl.now.months)) + '</b></div>' +
        '<div class="hi"><small>' + esc(R ? w.roadL : w.planL) + '</small><b>' + esc(road || when(pl.cuts.months)) + '</b></div>' +
        '<div><small>' + esc(third[0]) + '</small><b>' + esc(third[1]) + '</b></div></div>';
      html += '<h4 class="td-h4">' + esc(w.stepsH) + '</h4><ol class="td-steps">';
      pl.order.forEach(function (idx, k) {
        var l = pl.emis[idx], pe = pl.cuts.perEmi[idx] || {};
        var end = R && R.now.ends && R.now.ends[idx] != null && R.emis.length === pl.emis.length ? call('roadDate', R.start, R.now.ends[idx]) : (pe.months ? when(pe.months) : '');
        html += '<li class="' + (k === 0 ? 'first' : '') + '"><div class="td-loan"><b>' + esc(loanName(l)) + '</b><span>' + esc(p.inr(+l.balance)) + ' ' + esc(w.left) + ' · ' + (+l.rate) + '% ' + esc(w.rate) + '</span></div>' +
          '<p>' + esc(k === 0 ? w.first : w.then) + '</p>' +
          (end ? '<small>' + esc(w.closes(end)) + '</small>' : '') + '</li>';
      });
      html += '</ol><p class="td-small">' + esc(w.roll) + '</p>';
      var l0 = pl.emis[pl.order[0]], target = pl.x > 0 ? pl.x : (A().SAVE_TARGET || 2000);
      var sv = call('monthSaved') || 0;
      html += '<div class="td-month"><h4 class="td-h4">' + esc(w.monthH) + '</h4><div class="td-meter"><i style="width:' + Math.min(100, sv / Math.max(1, target) * 100).toFixed(1) + '%"></i></div>' +
        '<p class="td-small"><b>' + esc(w.month(p.inr(sv), p.inr(target))) + '</b></p><p>' + esc(l0.type === 'credit' ? w.moveCard : w.move(loanName(l0))) + '</p></div>';
    }
    var hasCard = pl && pl.emis.some(function (l) { return l.type === 'credit'; });
    var SH = H();   // simple home: the tasks fold away, and carry no points
    html += SH ? '<details class="sh-tasks"' + (tasksOpen ? ' open' : '') + '><summary>' + esc(w.tasksH) + '</summary><ul class="td-tasks">' : '<h4 class="td-h4">' + esc(w.tasksH) + '</h4><p class="td-small">' + esc(w.tasksSub) + '</p><ul class="td-tasks">';
    w.tasks.forEach(function (t) {
      if (t[0] === 'card' && !hasCard) return;
      var done = !!G.tasks[t[0]];
      html += '<li><button type="button" data-tdtask="' + t[0] + '" aria-pressed="' + done + '"><i aria-hidden="true"></i><span>' + esc(t[1]) + '</span>' + (SH ? '' : '<em>+50</em>') + '</button></li>';
    });
    html += '</ul>' + (SH ? '</details>' : '') + '<a class="td-btn ghost" data-td="noor" target="_blank" rel="noopener" href="https://wa.me/' + NOOR + '?text=' + encodeURIComponent('Hi Noor, ' + w.h + ' (Mentell)') + '">' + esc(w.ask) + '</a>';
    html += '<p class="td-note">' + esc(w.note) + '</p>';
    pane.innerHTML = (SH && window.MentellSkip && window.MentellSkip.jar ? window.MentellSkip.jar() : '') + html;
    var det = $('.sh-tasks', pane); if (det) det.addEventListener('toggle', function () { tasksOpen = det.open; });
  }
  var tasksOpen = false;
  function roadDateSafe(R) { return call('roadDate', R.start, R.now.months) || ''; }

  /* ---------- the log sheet ---------- */
  var sh = null;
  function sheet() {
    if (sh) return;
    sh = document.createElement('div'); sh.className = 'td-sheet'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'tdSheetH');
    sh.innerHTML = '<div class="td-sheet-in"><h3 id="tdSheetH">' + esc(T.sheetH) + '</h3>' +
      '<div class="td-kind" role="group"><button type="button" data-tdk="save">' + esc(T.saved) + '</button><button type="button" data-tdk="spend">' + esc(T.spent) + '</button></div>' +
      '<div class="td-cats" id="tdCats"></div>' +
      '<label class="td-amt"><span>₹</span><input id="tdAmt" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="' + esc(T.amount) + '" aria-label="' + esc(T.amount) + '"></label>' +
      '<div class="td-day" role="group"><button type="button" data-tdday="0" aria-pressed="true">' + esc(T.todayL) + '</button><button type="button" data-tdday="-1" aria-pressed="false">' + esc(T.yest) + '</button></div>' +
      '<p class="td-err" id="tdErr" role="alert"></p>' +
      '<div class="td-sheet-b"><button type="button" class="td-btn ghost" data-td="close">' + esc(T.cancel) + '</button><button type="button" class="td-btn main" data-td="commit">' + esc(T.save) + '</button></div></div>';
    document.body.appendChild(sh);
    try { var cur = A().cur; if (cur) sh.querySelector('.td-amt span').textContent = cur; } catch (e) {}
    sh.addEventListener('click', function (e) {
      if (e.target === sh) return closeSheet();
      var k = e.target.closest('[data-tdk]'); if (k) return setKind(k.getAttribute('data-tdk'));
      var c = e.target.closest('[data-tdcat]'); if (c) { $$('[data-tdcat]', sh).forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); }); var ai = $('#tdAmt'); if (H() && ai.value && ai.value !== ai.getAttribute('data-auto')) return;   /* never replace an amount the person typed */ if (+c.getAttribute('data-ta')) { ai.value = c.getAttribute('data-ta'); ai.setAttribute('data-auto', ai.value); } return; }
      var d = e.target.closest('[data-tdday]'); if (d) { $$('[data-tdday]', sh).forEach(function (x) { x.setAttribute('aria-pressed', String(x === d)); }); return; }
      var a = e.target.closest('[data-td]'); if (!a) return;
      if (a.getAttribute('data-td') === 'close') closeSheet();
      if (a.getAttribute('data-td') === 'commit') commit();
    });
    /* keep the amount and the button above the phone keyboard */
    var vv = window.visualViewport; if (vv && H()) { var fit = function () { sh.style.bottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px'; }; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    sh.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); if (e.key === 'Enter' && e.target.id === 'tdAmt') commit(); });
  }
  function setKind(k) {
    sheetKind = k;
    $$('[data-tdk]', sh).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tdk') === k)); });
    var SH = H(); if (SH) return setKindSimple(SH, k);
    var chips = call('chipsFor', k) || [[k === 'save' ? 'Saving' : 'Spend', 0]];
    $('#tdCats').innerHTML = chips.slice(0, 7).map(function (c, i) { return '<button type="button" data-tdcat="' + esc(c[0]) + '" data-ta="' + (+c[1] || 0) + '" aria-pressed="' + (i === 0) + '">' + (+c[1] ? '<b>+' + esc(P().inr(+c[1])) + '</b> ' : '') + esc(chipName(c[0])) + '</button>'; }).join('');
    $('#tdAmt').value = chips[0] && +chips[0][1] ? chips[0][1] : '';
    $('#tdErr').textContent = '';
  }
  /* [v6] one question per sheet: the amount first, then what it was for (optional, nothing ticked beforehand:
     "Rent" used to be ticked, so quick entries were saved as rent). Everyday spends come first. */
  function setKindSimple(SH, k) {
    var all = call('chipsFor', k) || [], TT = SH.T, i;
    if (k === 'spend' && all.length === 9) all = [6, 1, 2, 7, 3, 0, 8].map(function (n) { return all[n]; });   // food outside, groceries, travel, shopping, power, rent, other
    sh.classList.add('sh-sheet'); sh.setAttribute('data-kind', k);
    $('#tdSheetH').textContent = k === 'save' ? TT.qSave : TT.qSpend;
    var lab = $('.sh-what', sh); if (!lab) { lab = document.createElement('p'); lab.className = 'sh-what'; $('#tdCats').insertAdjacentElement('beforebegin', lab); }
    lab.textContent = k === 'save' ? TT.whatSave : TT.whatSpend;
    $('#tdCats').innerHTML = all.slice(0, k === 'save' ? 6 : 7).map(function (c) { return '<button type="button" data-tdcat="' + esc(c[0]) + '" data-ta="' + (+c[1] || 0) + '" aria-pressed="false">' + esc(SH.catName(c[0], chipName)) + (+c[1] ? ' <b>' + esc(P().inr(+c[1])) + '</b>' : '') + '</button>'; }).join('');
    var cnt = $('.sh-count', sh); if (!cnt) { cnt = document.createElement('button'); cnt.type = 'button'; cnt.className = 'sk-link sh-count'; cnt.setAttribute('data-sh', 'count'); $('#tdErr').insertAdjacentElement('beforebegin', cnt); }
    cnt.textContent = TT.count; cnt.hidden = k !== 'save' || !window.MentellSkip;
    $('#tdAmt').value = ''; $('#tdAmt').removeAttribute('data-auto'); $('#tdErr').textContent = '';
  }
  function openSheet(kind, yest) {
    sheet(); setKind(kind || 'save');
    $$('[data-tdday]', sh).forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-tdday') === (yest ? '-1' : '0'))); });
    sh.hidden = false; document.documentElement.classList.add('td-lock');
    setTimeout(function () { try { $('#tdAmt').focus({ preventScroll: true }); } catch (e) {} }, 60);
    track('td_sheet_open', { yest: yest ? 1 : 0 });
  }
  function closeSheet() { if (sh) sh.hidden = true; document.documentElement.classList.remove('td-lock'); }
  function commit() {
    var amt = Math.round(+String($('#tdAmt').value).replace(/[^\d.]/g, '') || 0), max = 100000;
    max = call('AMT', 100000, 5000) || max;
    if (!(amt > 0) || amt > max) { $('#tdErr').textContent = T.err(P().inr(1), P().inr(max)); return; }
    var c = sh.querySelector('[data-tdcat][aria-pressed="true"]'), d = sh.querySelector('[data-tdday][aria-pressed="true"]');
    closeSheet();
    call('commitEntry', sheetKind, c ? c.getAttribute('data-tdcat') : H() ? (sheetKind === 'save' ? 'Other saving' : 'Other spend') : 'Other', amt, d ? +d.getAttribute('data-tdday') : 0, '', 'today');
  }

  /* ---------- the reward card, after every log ---------- */
  var rw = null;
  function reward(before, entry) {
    var A = game(), p = P(), r = T.rew, R = plan().R;
    var gain = A.grains - before.g, closer = (R && before.road != null) ? Math.max(0, R.gain - before.road) : 0;
    var lvlUp = A.level > before.lvl;
    var isSave = entry.kind === 'save';
    var head = isSave ? r.savedH(p.inr(entry.amount)) : r.spentH(p.inr(entry.amount));
    var sub = A.todayState === 'full' ? r.full : r.half;
    var mate = isSave && lsGet('td_mate_day') !== A.today && entry.date === A.today;
    if (mate) lsSet('td_mate_day', A.today);
    var bits = [];
    if (gain > 0) bits.push('<span><b>' + esc(r.grains(gain)) + '</b></span>');
    if (A.streak > 1) bits.push('<span>' + FLAME + esc(r.streak(A.streak)) + '</span>');
    if (closer >= 0.05) bits.push('<span><b>' + esc(r.closer(closer >= 1 ? Math.round(closer) + (LANG === 'hi' ? ' दिन' : LANG === 'ta' ? ' naal' : T.daysW || ' days') : Math.max(1, Math.round(closer * 24)) + (LANG === 'hi' ? ' घंटे' : LANG === 'ta' ? ' mani' : ' hours'))) + '</b></span>');
    if (!rw) { rw = document.createElement('div'); rw.className = 'td-rw'; rw.setAttribute('role', 'dialog'); rw.setAttribute('aria-modal', 'true'); document.body.appendChild(rw); rw.addEventListener('click', function (e) { if (e.target === rw || e.target.closest('[data-tdrw="done"]')) { rw.hidden = true; } if (e.target.closest('[data-tdrw="tell"]')) track('td_share'); }); }
    var url = 'https://wa.me/?text=' + encodeURIComponent(r.share(A.day) + SHARE_URL);
    rw.innerHTML = '<div class="td-rw-in"><div class="td-burst' + (A.todayState === 'full' ? ' full' : '') + '">' + birdHTML('big') + (mate ? '<span class="td-mate" aria-hidden="true"></span><em class="td-visit">' + esc(r.mate) + '</em>' : '') + '</div>' +
      '<h3>' + esc(head) + ' ' + esc(sub) + '</h3>' +
      (lvlUp ? '<p class="td-up">' + esc(r.levelUp(A.level)) + '</p>' : (A.toNext > 0 ? '<p>' + esc(r.toNext(A.toNext)) + '</p>' : '')) +
      '<div class="td-gain">' + bits.join('') + '</div>' +
      '<div class="td-rw-b"><a class="td-btn y" data-tdrw="tell" target="_blank" rel="noopener" href="' + esc(url) + '">' + esc(r.tell) + '</a><button type="button" class="td-btn ghostd" data-tdrw="done">' + esc(r.done) + '</button></div></div>';
    rw.hidden = false;
    sfx(lvlUp ? 'unlock' : A.todayState === 'full' ? 'song' : 'chirp', 2);
    if (isSave) sfx('clink');
    try { var b = rw.querySelector('[data-tdrw="done"]'); b.focus({ preventScroll: true }); } catch (e) {}
    track('td_reward', { full: A.todayState === 'full' ? 1 : 0, lvl: A.level, up: lvlUp ? 1 : 0, mate: mate ? 1 : 0 });
  }

  /* ---------- clicks ---------- */
  function onClick(e) {
    var t = e.target.closest('[data-tdtab]'); if (t) { setTab(t.getAttribute('data-tdtab')); track('td_tab', { tab: t.getAttribute('data-tdtab') }); try { root.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); } catch (x) {} return; }
    var k = e.target.closest('[data-tdtask]');
    if (k) {
      var id = k.getAttribute('data-tdtask'), td = tasksDone();
      if (td[id]) delete td[id]; else { td[id] = P().today(0); sfx('chime'); track('td_task', { id: id }); }
      lsSet('td_tasks', JSON.stringify(td)); rerender(); return;
    }
    var a = e.target.closest('[data-td]'); if (!a) return;
    var what = a.getAttribute('data-td');
    if (what === 'log') openSheet('save', false);
    else if (what === 'yest') openSheet('save', true);
    else if (what === 'rest') useRest();
    else if (what === 'edit') call('goTo', 'emis');
    else if (what === 'noor') { var td2 = tasksDone(); if (!td2.noor) { td2.noor = P().today(0); lsSet('td_tasks', JSON.stringify(td2)); setTimeout(rerender, 300); } }
  }

  /* ---------- wire into the page: the page calls render() after drawing the tracker, before()/after() around each log ---------- */
  function before() { var G = game(), R = plan().R; return { g: G.grains, lvl: G.level, road: R ? R.gain : null }; }
  function after(b, entry) { if (window.MentellToday && window.MentellToday.quiet) return; var SH = H(); if (SH && entry) { try { SH.after(b, entry); } catch (e) {} return; } try { if (entry) reward(b, entry); } catch (e) {} }
  function boot() {
    /* the old "log yesterday" button (Progress tab) opens the new sheet */
    document.addEventListener('mentell:log-yesterday', function (e) { e.stopImmediatePropagation(); openSheet('save', true); }, true);
    var s = document.querySelector('[data-s="tracker"]');
    if (s && s.offsetParent && window.MENTELL_API) render();
    setInterval(function () { if (root && sec && sec.offsetParent && !(sh && !sh.hidden)) render(); }, 60000);
  }
  window.MentellToday = { v: 6, lang: LANG, render: function () { try { render(); } catch (e) { if (window.console) console.warn('today', e); } }, before: before, after: after, game: game, open: openSheet, close: closeSheet, rest: function (d) { var r = rests(); if (r.indexOf(d) < 0) r.push(d); lsSet('td_rest', JSON.stringify(r.slice(-60))); }, quiet: false };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* =====================================================================
   Mentell Money Audit + Skip check-in (v2, 6 Dec 2026), on all nine money pages
   (/financial/ ta, /en/, /hi/, /es/, /fr/, /de/, /ar/, /zh/, /ja/). Words: /today/skip-words.js.
   Why: 248 Rs99 buyers, only 4 ever logged on two days. Most are short every month, so "log a save"
   felt like failing. Plan doc: https://claude.ai/artifact/4nULvm4WwaS6DJCgcXwqCm
     Money Audit  three steps: needs (from the plan), unnecessary habits (count + price), report
                  with three buckets (needs, unnecessary, saving or shortfall), what is going wrong, what to fix.
     Check-in     every night (daily) or once a week (weekly, sk_mode = 'w'). Steppers for each habit skipped;
                  each skip is a normal "save" log ("Skipped Smoking ×5"), so the server, the streak, the road
                  date and the wellbeing counts all work as before. Weekly also takes "other savings this week"
                  and "spent this week" as one save and one spend log (note 'week').
     Honest date  the loan-free date moves at once, labelled "if this money reaches your loan"; at the
                  start of a month Kuruvi asks where last month's jar went.
     Body + mind  cigarettes not smoked with the WHO timeline, and a weekly 1-10 money-worry score.
     Game feel    count-up, coins, confetti, flash, floating +amount, vibration, streak badges (sk_badges).
                  Everything still works with prefers-reduced-motion; only the motion is skipped.
     Phone bar    at 720px and below, on the tracker screen: Savings, Expense, Loans, Audit, Profile.
   Per-device notes in localStorage: sk_audit, sk_days, sk_loan, sk_worry, sk_jar, sk_mode, sk_badges, sk_seen.
   Use: <script src="/today/skip-words.js?v=1" defer></script>
        <script src="/today/skip.js?v=2" data-lang="xx" defer></script> before /today/today.js
   ===================================================================== */
(function () {
  'use strict';
  if (window.MentellSkip) return;
  var me = document.currentScript;
  var LANG = (me && me.getAttribute('data-lang')) || 'ta';
  var reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsJSON(k, d) { try { var v = JSON.parse(lsGet(k)); return v == null || typeof v !== typeof d ? d : v; } catch (e) { return d; } }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n, a) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n, a); } catch (e) {} }
  function buzz(p) { try { if (!reduced && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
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

  /* ---------- words: the page's language over English ---------- */
  var WD = window.MENTELL_SKIP_WORDS || {}, EN = WD.en || {}, MY = WD[LANG] || {};
  var T = Object.assign({}, EN, MY);
  ['hn', 'ha', 'loan'].forEach(function (k) { T[k] = Object.assign({}, EN[k] || {}, MY[k] || {}); });
  function f(s, o) { return String(s == null ? '' : s).replace(/\{(\w+)\}/g, function (m, k) { return o && o[k] != null ? o[k] : m; }); }
  function daysW(n) { return n === 1 ? T.days1 : f(T.days, { n: n }); }
  function streakW(n) { return n === 1 ? T.streak1 : f(T.streak, { n: n }); }
  function weeksW(n) { return n === 1 ? T.weeks1 : f(T.weeks, { n: n }); }
  function noLoanW(n) { return n === 1 ? T.noLoanChip1 : f(T.noLoanChip, { n: n }); }

  var FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 4.5 5.6 4.5 10.2A4.5 4.5 0 0 1 12 17a4.5 4.5 0 0 1-4.5-4.6c0-2 .9-3.4 2-4.5.2 1.6 1 2.6 2.1 3.1C11.2 8.5 11 5.3 12 2z" fill="currentColor"/></svg>';
  var SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5l8-3z" fill="currentColor" opacity=".25"/><path d="M8 12l3 3 5-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MEDAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h4l1 5-3 1zM17 2h-4l-1 5 3 1z" fill="currentColor" opacity=".45"/><circle cx="12" cy="15" r="6.5" fill="currentColor"/><path d="M12 11.3l1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z" fill="#fff"/></svg>';
  var ICON = {
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10.5C5 7 8 5 12 5s7 2 7 5.5c0 2-1 3.4-2.4 4.3V18h-2.4v-1.7a10 10 0 0 1-4.4 0V18H7.4v-3.2C6 13.9 5 12.5 5 10.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 7.5h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15.5" cy="10" r="1.1" fill="currentColor"/></svg>',
    spend: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18" stroke="currentColor" stroke-width="2"/><path d="M7 15h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    loan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19c4-1 5-6 8-8s6-2 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 3"/><circle cx="4.5" cy="18.5" r="2" fill="currentColor"/><path d="M17 3h4v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v8.5a1 1 0 0 1-1 1h-4.5V15h-5v5.5H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
    hist: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 9h6M9 13h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    audit: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 9h6M9 13h6M9 17h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    me: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 20c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  function simple() { var h = window.MentellHome; return h && h.on() ? h : null; }   // [v3] the simple home (/today/home.js)

  /* ---------- the audit, from the plan ---------- */
  function audit() { return call('audit') || null; }
  var NIGHT = { smoke: 1, drink: 1, tea: 1, food: 1, quick: 1, movie: 1, shop: 1, other: 1 };   // ott is a monthly cancel, not a nightly skip
  var STEP_MAX = { smoke: 40, drink: 5, tea: 10, food: 6, quick: 6, movie: 3, shop: 5, other: 1 };
  function unitPrice(h) { return h.other ? Math.max(1, Math.round((+h.b || 0) / 30)) : Math.max(1, +h.b || 0); }
  function hname(h, a) { return h.other && a && a.otherName ? a.otherName : (T.hn[h.id] || h.n); }
  function skipItems() {
    var a = audit(); if (!a) return [];
    var wk = weekly();
    var on = a.habits.filter(function (h) { return h.on && NIGHT[h.id] && (+h.b || 0) > 0; });
    return on.map(function (h) {
      var mx = STEP_MAX[h.id] || 5, st = 1;
      if (wk) { mx = h.other ? 7 : mx * 7; st = h.id === 'smoke' ? 5 : h.id === 'tea' ? 2 : 1; }
      return { id: h.id, n: h.n, name: hname(h, a), unit: unitPrice(h), max: mx, st: st };
    });
  }
  function report() {
    var a = audit(); if (!a) return null;
    var waste = a.habits.filter(function (h) { return h.on; }).reduce(function (s, h) { return s + (+h.spend || 0); }, 0);
    var needs = a.emi + a.exp, save = a.salary - needs - waste;
    var gap = save < 0 ? -save : 0;   /* the same shortfall the bucket bar shows: needs + unnecessary over salary */
    var wrong = [], fix = [];
    var pct = a.salary ? Math.round(a.emi / a.salary * 100) : 0;
    if (pct >= 50) { wrong.push(f(T.wEmi, { p: pct })); fix.push(T.fNoNew); }
    if (gap > 0) { wrong.push(f(T.wShort, { a: inr(gap) })); fix.push(T.fGap); }
    var hi = a.loans.filter(function (l) { return l.rate >= 24 && l.balance > 0; }).sort(function (x, y) { return y.rate - x.rate; })[0];
    if (hi) { var ln = T.loan[hi.type] || T.loan.other; wrong.push(f(T.wRate, { n: ln, r: hi.rate })); fix.push(f(T.fRate, { n: ln })); }
    if (waste > 0) { var wp = gap ? Math.min(999, Math.round(waste / gap * 100)) : 0; wrong.push(f(wp ? T.wWasteP : T.wWaste, { a: inr(waste), p: wp })); fix.push(f(T.fHalf, { a: inr(waste / 2) })); }
    var ott = a.habits.filter(function (h) { return h.id === 'ott' && h.on && h.a >= 2; })[0];
    if (ott) fix.push(f(T.fOtt, { a: inr((ott.a - 1) * ott.b) }));
    var food = a.habits.filter(function (h) { return h.id === 'food' && h.on && h.a >= 3; })[0];
    if (food) fix.push(f(T.fFood, { a: inr(2 * food.b * 52 / 12) }));
    if (!wrong.length) wrong.push(T.wOk);
    return { a: a, needs: needs, waste: waste, save: save, gap: gap, wrong: wrong.slice(0, 3), fix: fix.slice(0, 4) };
  }

  /* ---------- per-device notes ---------- */
  function weekly() { return lsGet('sk_mode') === 'w'; }
  function skDays() { var d = lsJSON('sk_days', []); return Array.isArray(d) ? d : []; }
  function markDay(d) { var a = skDays(); if (a.indexOf(d) < 0) a.push(d); lsSet('sk_days', JSON.stringify(a.slice(-120))); }
  function loanMap() { return lsJSON('sk_loan', {}); }
  function noLoanRun() {
    var m = loanMap(), n = 0, t = dnum(day(0));
    if (weekly()) {   /* weekly answers cover their whole week */
      var wk = dnum(weekKey(day(0)));
      if (m['w' + dstr(wk)] == null) wk -= 7;
      for (var j = 0; j < 60; j++) { var v2 = m['w' + dstr(wk)]; if (v2 === 0) { n += j === 0 ? (t - wk + 1) : 7; wk -= 7; } else break; }
      return n;
    }
    if (m[day(0)] == null) t--;   // today not answered yet: count up to yesterday
    for (var i = t; i > t - 400; i--) { var v = m[dstr(i)]; if (v === 0) n++; else break; }
    return n;
  }
  function isSkip(l) { return l && l.kind === 'save' && /^Skipped /.test(l.cat || l.category || ''); }
  function checkedIn(G, d) {
    if (skDays().indexOf(d) >= 0) return true;
    return (call('myLogs') || []).some(function (l) { return isSkip(l) && String(l.date).slice(0, 10) === d; });
  }
  /* weeks (Monday keys) with any log or check-in */
  function activeWeeks() {
    var s = {};
    skDays().forEach(function (d) { s[weekKey(d)] = 1; });
    (call('myLogs') || []).forEach(function (l) { if (l && l.date) s[weekKey(String(l.date).slice(0, 10))] = 1; });
    return s;
  }
  function weekDone() { return !!activeWeeks()[weekKey(day(0))] && skDays().some(function (d) { return weekKey(d) === weekKey(day(0)); }); }
  function weekStreak() {
    var s = activeWeeks(), k = dnum(weekKey(day(0))), n = 0;
    if (!s[dstr(k)]) k -= 7;
    while (s[dstr(k)] && n < 520) { n++; k -= 7; }
    return n;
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

  /* ---------- badges: earned once, kept on this phone ---------- */
  var BD = [3, 7, 14, 30, 60, 100], BW = [2, 4, 8, 12, 26, 52];
  function badges() { var b = lsJSON('sk_badges', []); return Array.isArray(b) ? b : []; }
  function newBadge(G) {
    var have = badges(), got = null, wk = weekly(), n = wk ? weekStreak() : (G ? G.streak : 0), L = wk ? BW : BD;
    for (var i = 0; i < L.length; i++) {
      var id = (wk ? 'w' : 'd') + L[i];
      if (n >= L[i] && have.indexOf(id) < 0) { have.push(id); got = { id: id, i: i }; }
    }
    if (got) { lsSet('sk_badges', JSON.stringify(have)); track('sk_badge', { id: got.id }); }
    return got;
  }
  function badgeName(id) { var n = +id.slice(1), i = (id[0] === 'w' ? BW : BD).indexOf(n); return (T.badges || [])[i] || id; }
  function badgeSub(id) { var n = +id.slice(1); return id[0] === 'w' ? weeksW(n) : streakW(n); }

  /* ---------- Today pane (called by today.js render) ---------- */
  function on() { return !!window.MENTELL_API && !!audit(); }
  function html(G, parts) {
    navSync();
    var wk = weekly(), t = day(0), done = wk ? weekDone() : checkedIn(G, t), y = day(-1);
    var yMiss = !wk && !done && !checkedIn(G, y) && (call('myLogs') || []).length > 0 && G.todayState === 'empty';
    var aud = !!lsGet('sk_audit'), rd = road(), jar = call('monthSaved') || 0, nl = noLoanRun();
    var ws = wk ? weekStreak() : 0, n = wk ? ws : G.streak;
    var h = '<div class="td-chips"><span class="td-chip' + (n ? ' on sk-flame' : '') + '">' + FLAME + esc(wk ? weeksW(ws) : streakW(G.streak)) + '</span>' +
      (nl ? '<span class="td-chip on sk-shield">' + SHIELD + esc(noLoanW(nl)) + '</span>' : '') +
      (badges().length ? '<span class="td-chip on sk-medal">' + MEDAL + '<b>' + badges().length + '</b></span>' : '') + '</div>';
    if (!aud) h += '<button type="button" class="td-log sk-audit-cta" data-sk="audit">' + esc(T.auditCta) + '<small>' + esc(T.auditSub) + '</small></button>';
    h += parts.scene;
    if (rd && rd.date) {
      var seen = +lsGet('sk_seen') || 0, moved = rd.gain - seen >= 0.5;
      if (Math.abs(rd.gain - seen) > 0.01) lsSet('sk_seen', String(rd.gain));
      var g = Math.round(rd.gain);
      h += '<div class="sk-date' + (moved ? ' sk-moved' : '') + '"><small>' + esc(T.dateL) + '</small><b>' + esc(rd.date) + '</b>' +
        (rd.gain >= 1 ? '<em>' + esc(g === 1 ? T.dateSub1 : f(T.dateSub, { d: g })) + '</em>' : '') +
        '<span>' + esc(T.dateIf) + '</span><div class="sk-jar"><small>' + esc(T.jarL) + '</small><b>' + esc(inr(jar)) + '</b></div></div>';
    }
    h += jarCard();
    h += '<div class="sk-mode" role="group" aria-label="' + esc(T.modeQ) + '"><button type="button" data-skmode="d" aria-pressed="' + !wk + '">' + esc(T.modeD) + '</button><button type="button" data-skmode="w" aria-pressed="' + wk + '">' + esc(T.modeW) + '</button></div>';
    h += wk ? weekStrip() : parts.week;
    var main = wk ? (done ? T.weekDone : T.week) : (done ? T.checkDone : T.check);
    var sub = wk ? (done ? T.weekDoneSub : T.weekSub) : (done ? T.checkDoneSub : T.checkSub);
    h += '<button type="button" class="td-log sk-go' + (done ? ' sk-done' : '') + (aud ? '' : ' sk-second') + '" data-sk="check">' + esc(main) + '<small>' + esc(sub) + '</small></button>';
    if (yMiss) h += '<button type="button" class="td-btn ghost" data-sk="checky">' + esc(T.checkY) + '</button>';
    h += worryCard();
    h += smokeCard();
    if (aud) h += '<button type="button" class="td-btn ghost" data-sk="report">' + esc(T.auditAgain) + '</button>';
    h += '<button type="button" class="sk-link" data-sk="more">' + esc(T.more) + '</button>';
    h += '<p class="td-note">' + esc(T.note) + '</p>';
    return h;
  }
  function weekStrip() {
    var s = activeWeeks(), k = dnum(weekKey(day(0))), out = '';
    for (var i = 7; i >= 0; i--) {
      var key = dstr(k - i * 7), cls = s[key] ? 'full' : i === 0 ? 'empty' : 'empty';
      out += '<span class="td-d"><i class="' + cls + (i === 0 ? ' now' : '') + '" title="' + key + '"></i>' + esc(key.slice(8) + '/' + key.slice(5, 7)) + '</span>';
    }
    return '<div class="td-week sk-weeks">' + out + '</div>';
  }
  function jarCard() {
    var d = +day(0).slice(8); if (d > 10) return '';
    var J = lsJSON('sk_jar', {}), pm = dstr(dnum(day(0).slice(0, 7) + '-01') - 1).slice(0, 7);
    if (J[pm]) return '';
    var sum = 0; (call('myLogs') || []).forEach(function (l) { if (l && l.kind === 'save' && String(l.date).slice(0, 7) === pm) sum += +l.amount || 0; });
    if (!sum) return '';
    return '<div class="sk-card"><p><b>' + esc(f(T.jarQ, { a: inr(sum) })) + '</b></p><div class="sk-row3">' +
      '<button type="button" class="td-btn" data-skjar="paid" data-m="' + pm + '">' + esc(T.jarPaid) + '</button>' +
      '<button type="button" class="td-btn" data-skjar="gap" data-m="' + pm + '">' + esc(T.jarGap) + '</button>' +
      '<button type="button" class="td-btn ghost" data-skjar="no" data-m="' + pm + '">' + esc(T.jarNot) + '</button></div></div>';
  }
  function worryCard() {
    var W2 = lsJSON('sk_worry', {}), wk = weekKey(day(0)), cur = W2[wk] || {};
    var weeks = Object.keys(W2).sort().slice(-8);
    var bars = weeks.length > 1 ? '<div class="sk-trend" aria-label="' + esc(T.worryTrend) + '"><small>' + esc(T.worryTrend) + '</small><div>' + weeks.map(function (k) { var v = +(W2[k] || {}).w || 0; return '<i style="height:' + (v * 10) + '%" title="' + k + ': ' + v + '/10"></i>'; }).join('') + '</div></div>' : '';
    if (cur.w && cur.s != null) return '<div class="sk-card sk-mind"><p>' + esc(f(T.worryDone, { n: cur.w })) + '</p>' + bars + '</div>';
    var h = '<div class="sk-card sk-mind">';
    if (!cur.w) {
      h += '<p><b>' + esc(T.worryQ) + '</b></p><div class="sk-scale" role="group">';
      for (var i = 1; i <= 10; i++) h += '<button type="button" data-skw="' + i + '">' + i + '</button>';
      h += '</div>';
    } else {
      h += '<p>' + esc(f(T.worryDone, { n: cur.w })) + '</p><p><b>' + esc(T.sleepQ) + '</b></p><div class="sk-row2"><button type="button" class="td-btn" data-sks="1">' + esc(T.yes) + '</button><button type="button" class="td-btn" data-sks="0">' + esc(T.no) + '</button></div>';
    }
    return h + bars + '</div>';
  }
  function smokeCard() {
    var a = audit(); if (!a) return '';
    var sm = a.habits.filter(function (h) { return h.id === 'smoke' && h.on; })[0]; if (!sm) return '';
    var n = monthSkips(sm.n); if (!n) return '';
    return '<details class="sk-card sk-body"><summary><b>' + esc(f(T.smokeH, { n: n })) + '</b></summary><ol>' + (T.who || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol><p class="td-small">' + esc(T.whoNote) + '</p></details>';
  }

  /* ---------- sheets ---------- */
  var sh = null, mode = '', step = 1, dayOff = 0, qty = {}, loanAns = null, extra = { s: '', p: '' }, lastSum = 0;
  function ensure() {
    if (sh) return;
    sh = document.createElement('div'); sh.className = 'td-sheet sk-sheet'; sh.hidden = true; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    sh.innerHTML = '<div class="td-sheet-in" id="skIn"></div>';
    document.body.appendChild(sh);
    sh.addEventListener('click', onSheet);
    sh.addEventListener('input', onInput);
    sh.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  function open(m, opt) {
    ensure(); mode = m; step = opt && opt.step || 1; dayOff = opt && opt.y ? -1 : 0; qty = {}; loanAns = null; extra = { s: '', p: '' }; lastSum = 0;
    draw(); sh.hidden = false; document.documentElement.classList.add('td-lock');
    setTimeout(function () { try { var b = sh.querySelector('button'); b && b.focus({ preventScroll: true }); } catch (e) {} }, 60);
    track(m === 'check' ? 'sk_check_open' : m === 'prof' ? 'sk_profile_open' : 'sk_audit_open', { step: step, y: dayOff ? 1 : 0, mode: weekly() ? 'w' : 'd' });
  }
  function close() { if (sh) sh.hidden = true; document.documentElement.classList.remove('td-lock'); }
  function draw() {
    var box = $('#skIn', sh);
    if (mode === 'check') { box.innerHTML = checkHTML(); return; }
    if (mode === 'prof') { box.innerHTML = profHTML(); return; }
    if (step === 3) { box.innerHTML = reportHTML(); return; }
    var a = audit(); if (!a) { close(); return; }
    var h = '<p class="sk-step">' + esc(f(T.step, { n: step })) + '</p>';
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
        h += '<div class="sk-hab' + (x.on ? ' on' : '') + '"><button type="button" class="sk-tick" data-skh="' + x.id + '" aria-pressed="' + x.on + '"><i aria-hidden="true"></i><span>' + esc(hname(x, a)) + '</span><em>' + (x.on ? esc(f(T.perMonth, { a: inr(x.spend) })) : '') + '</em></button>';
        if (x.on) {
          if (!x.other) h += stepper(x.id, 'a', T.ha[x.id] || '', x.a, x.amin, x.amax, 1, false);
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
    var seg = function (v, cls, i) { return v > 0 ? '<i class="' + cls + '" style="width:' + (v / base * 100).toFixed(1) + '%;--d:' + (i * 0.18) + 's"></i>' : ''; };
    var saveV = Math.max(0, r.save), shortV = Math.max(0, -r.save);
    var h = '<p class="sk-step">' + esc(f(T.step, { n: 3 })) + '</p><h3>' + esc(T.reportH) + '</h3><p class="td-small">' + esc(f(T.salaryL, { a: inr(a.salary) })) + '</p>' +
      '<div class="sk-bucket" aria-hidden="true">' + seg(r.needs, 'n', 0) + seg(r.waste, 'w', 1) + seg(saveV, 's', 2) + '</div>' +
      '<div class="sk-legend"><span><i class="n"></i>' + esc(T.bNeeds) + ' <b>' + esc(inr(r.needs)) + '</b></span><span><i class="w"></i>' + esc(T.bWaste) + ' <b>' + esc(inr(r.waste)) + '</b></span>' +
      (shortV ? '<span class="short"><i class="x"></i>' + esc(T.bShort) + ' <b>' + esc(inr(shortV)) + '</b></span>' : '<span><i class="s"></i>' + esc(T.bSave) + ' <b>' + esc(inr(saveV)) + '</b></span>') + '</div>' +
      '<h4 class="td-h4">' + esc(T.wrongH) + '</h4><ul class="sk-wrong">' + r.wrong.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      (r.fix.length ? '<h4 class="td-h4">' + esc(T.fixH) + '</h4><ul class="sk-fix">' + r.fix.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="td-sheet-b"><button type="button" class="td-btn ghost" data-sk="step2">' + esc(T.back) + '</button><button type="button" class="td-btn main" data-sk="tocheck">' + esc(T.startCheck) + '</button></div>';
    return h;
  }
  function amt(v) { var n = Math.round(+String(v || '').replace(/[^\d.]/g, '') || 0); return n > 0 && n < 1e8 ? n : 0; }
  function sumNow() { var s = 0; skipItems().forEach(function (it) { s += (qty[it.id] || 0) * it.unit; }); return s; }
  function checkHTML() {
    var wk = weekly(), items = skipItems(), sum = sumNow(), any = sum || amt(extra.s) || amt(extra.p);
    var h = '<h3>' + esc(wk ? T.sheetHW : T.sheetH) + '</h3><p class="td-small">' + esc(T.sheetP) + '</p>';
    if (!wk) h += '<div class="td-day" role="group"><button type="button" data-skday="0" aria-pressed="' + (dayOff === 0) + '">' + esc(T.todayL) + '</button><button type="button" data-skday="-1" aria-pressed="' + (dayOff === -1) + '">' + esc(T.yestL) + '</button></div>';
    if (!items.length) h += '<p class="sk-card">' + esc(T.addAudit) + '</p><button type="button" class="td-btn" data-sk="audit2">' + esc(T.auditAgain) + '</button>';
    h += '<div class="sk-items">' + items.map(function (it) {
      var q = qty[it.id] || 0;
      return '<div class="sk-item' + (q ? ' on' : '') + '" data-skit="' + it.id + '"><span>' + esc(it.name) + '<small>' + esc(inr(it.unit)) + (it.st > 1 ? ' · ×' + it.st : '') + '</small></span>' +
        '<button type="button" data-skq="' + it.id + '|-1" aria-label="-"' + (q ? '' : ' disabled') + '>−</button><b>' + q + '</b><button type="button" data-skq="' + it.id + '|1" aria-label="+"' + (q >= it.max ? ' disabled' : '') + '>+</button></div>';
    }).join('') + '</div>';
    if (wk) h += '<div class="sk-wk"><label><span>' + esc(T.savedWL) + '</span><input type="text" inputmode="numeric" data-skx="s" placeholder="' + esc(T.amountPh) + '" value="' + esc(extra.s) + '"></label>' +
      '<label><span>' + esc(T.spentWL) + '</span><input type="text" inputmode="numeric" data-skx="p" placeholder="' + esc(T.amountPh) + '" value="' + esc(extra.p) + '"></label></div>';
    var tot = sum + (wk ? amt(extra.s) : 0);
    h += '<p class="sk-sum' + (tot > lastSum ? ' up' : '') + '" aria-live="polite">' + esc(f(T.total, { a: inr(tot) })) + '</p>';
    lastSum = tot;
    h += '<div class="sk-q"><p>' + esc(wk ? T.loanQW : T.loanQ) + '</p><div class="sk-row2"><button type="button" class="td-btn" data-skl="0" aria-pressed="' + (loanAns === 0) + '">' + esc(T.no) + '</button><button type="button" class="td-btn" data-skl="1" aria-pressed="' + (loanAns === 1) + '">' + esc(T.yes) + '</button></div></div>';
    h += '<div class="td-sheet-b"><button type="button" class="td-btn ghost" data-sk="' + (any ? 'close' : 'nothing') + '">' + esc(any ? T.cancel : (wk ? T.nothingW : T.nothing)) + '</button><button type="button" class="td-btn main" data-sk="commit"' + (any ? '' : ' disabled') + '>' + esc(T.done) + '</button></div>';
    return h;
  }
  function onInput(e) {
    var x = e.target.closest('[data-skx]'); if (!x) return;
    extra[x.getAttribute('data-skx')] = x.value.slice(0, 9);
    var wk = weekly(), tot = sumNow() + (wk ? amt(extra.s) : 0), any = sumNow() || amt(extra.s) || amt(extra.p);
    var s = $('.sk-sum', sh); if (s) s.textContent = f(T.total, { a: inr(tot) });
    lastSum = tot;
    var c = $('[data-sk="commit"]', sh); if (c) c.disabled = !any;
    var g = $('.td-sheet-b .ghost', sh); if (g) { g.setAttribute('data-sk', any ? 'close' : 'nothing'); g.textContent = any ? T.cancel : (wk ? T.nothingW : T.nothing); }
  }
  function floatUp(el, text) {
    if (reduced || !el) return;
    var r = el.getBoundingClientRect(), s = document.createElement('span');
    s.className = 'sk-float'; s.textContent = text; s.style.left = (r.left + r.width / 2) + 'px'; s.style.top = r.top + 'px';
    document.body.appendChild(s); setTimeout(function () { s.remove(); }, 900);
  }
  function onSheet(e) {
    if (e.target === sh) return close();
    var q = e.target.closest('[data-skq]');
    if (q) {
      var p = q.getAttribute('data-skq').split('|'), it = skipItems().filter(function (x) { return x.id === p[0]; })[0];
      if (it) {
        var before = qty[it.id] || 0; qty[it.id] = Math.max(0, Math.min(it.max, before + (+p[1]) * it.st));
        var d = qty[it.id] - before;
        if (d > 0) { sfx('tick'); buzz(12); floatUp(q, '+' + inr(d * it.unit)); }
      }
      draw();
      if (it && !reduced) { var row = $('[data-skit="' + it.id + '"] b', sh); if (row) row.classList.add('pop'); }
      return;
    }
    var dd = e.target.closest('[data-skday]'); if (dd) { dayOff = +dd.getAttribute('data-skday'); draw(); return; }
    var la = e.target.closest('[data-skl]'); if (la) { loanAns = +la.getAttribute('data-skl'); buzz(8); draw(); return; }
    var hb = e.target.closest('[data-skh]');
    if (hb) { var id = hb.getAttribute('data-skh'), x = (audit().habits.filter(function (h) { return h.id === id; })[0]) || {}; call('setHabit', id, !x.on); track('sk_audit_habit', { id: id, on: x.on ? 0 : 1 }); buzz(8); draw(); return; }
    var st = e.target.closest('[data-skst]');
    if (st) {
      var s = st.getAttribute('data-skst').split('|'), y = (audit().habits.filter(function (h) { return h.id === s[0]; })[0]) || {};
      var v = Math.max(+s[3], Math.min(+s[4], (+y[s[1]] || 0) + (+s[2])));
      call('setHabit', s[0], true, s[1] === 'a' ? v : null, s[1] === 'b' ? v : null); draw(); return;
    }
    var pm = e.target.closest('[data-skmode]'); if (pm) { setMode(pm.getAttribute('data-skmode')); draw(); return; }
    var b = e.target.closest('[data-sk]'); if (!b) return;
    var w = b.getAttribute('data-sk');
    if (w === 'close') close();
    else if (w === 'step1') { step = 1; draw(); }
    else if (w === 'step2') { step = 2; draw(); }
    else if (w === 'step3') { step = 3; lsSet('sk_audit', day(0)); var r = report(); track('sk_audit_done', { gap: r && r.gap ? 1 : 0, waste: r ? Math.round(r.waste) : 0, habits: skipItems().length }); sfx('chime'); draw(); rerender(); }
    else if (w === 'needsedit') { close(); call('goTo', 'expenses'); }
    else if (w === 'tocheck' || w === 'audit2') { if (w === 'audit2') { mode = 'audit'; step = 2; } else { mode = 'check'; } draw(); }
    else if (w === 'meaudit') open('audit', lsGet('sk_audit') ? { step: 3 } : null);
    else if (w === 'nothing') commit(true);
    else if (w === 'commit') commit(false);
    else if (w === 'pdf' || w === 'plan') { close(); var el = $(w === 'pdf' ? '#tPdf' : '#tPlan'); if (el) el.click(); }
    else if (w === 'out') {
      if (b.getAttribute('data-c') !== '1') { b.setAttribute('data-c', '1'); b.textContent = T.outSure; setTimeout(function () { if (b.isConnected) { b.removeAttribute('data-c'); b.textContent = T.out; } }, 4000); return; }
      close(); var lo = $('#tLogout'); if (lo) { lo.click(); lo.click(); }
    }
  }
  function rerender() { try { window.MentellToday && window.MentellToday.render(); } catch (e) {} }
  function setMode(m) { lsSet('sk_mode', m === 'w' ? 'w' : 'd'); track('sk_mode', { mode: m }); buzz(8); rerender(); }

  /* ---------- the check-in ---------- */
  function commit(nothing) {
    var wk = weekly(), items = skipItems(), d = day(dayOff), sum = 0, bits = [], xs = wk && !nothing ? amt(extra.s) : 0, xp = wk && !nothing ? amt(extra.p) : 0;
    var R0 = road(), G0 = window.MentellToday ? window.MentellToday.game() : null;
    close();
    if (loanAns != null) {
      var m = loanMap(); m[wk ? 'w' + weekKey(d) : d] = loanAns;
      var ks = Object.keys(m).sort().slice(-400), m2 = {}; ks.forEach(function (k) { m2[k] = m[k]; }); lsSet('sk_loan', JSON.stringify(m2)); track('sk_newloan', { yes: loanAns, mode: wk ? 'w' : 'd' });
    }
    markDay(d);
    if (window.MentellToday) window.MentellToday.quiet = true;
    try {
      items.forEach(function (it) {
        var q = qty[it.id] || 0; if (!q || nothing) return;
        var a = q * it.unit; sum += a; bits.push([it, q]);
        call('commitEntry', 'save', 'Skipped ' + it.n + (q > 1 ? ' ×' + q : ''), a, dayOff, wk ? 'week' : '', 'skip');
      });
      if (xs) { sum += xs; call('commitEntry', 'save', 'Other', xs, 0, 'week', 'week'); }
      if (xp) call('commitEntry', 'spend', 'Other', xp, 0, 'week', 'week');
    } finally { if (window.MentellToday) window.MentellToday.quiet = false; }
    if (!sum && window.MentellToday && window.MentellToday.rest) window.MentellToday.rest(d);   // an honest "nothing" keeps the streak
    rerender();
    var R1 = road(), G1 = window.MentellToday ? window.MentellToday.game() : null;
    track('sk_checkin', { amount: sum, items: bits.length, nothing: sum ? 0 : 1, y: dayOff ? 1 : 0, newloan: loanAns == null ? -1 : loanAns, mode: wk ? 'w' : 'd', spent: xp ? 1 : 0 });
    reward(sum, xp, R0, R1, G1);
  }
  var rw = null;
  function countUp(el, to) {
    if (!el) return;
    if (reduced || to <= 0) { el.textContent = inr(to); return; }
    var t0 = 0, dur = Math.min(1400, 500 + to / 8);
    function step(ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = inr(Math.round(to * e)); if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  function flash() {
    if (reduced) return;
    var fl = document.createElement('div'); fl.className = 'sk-flash'; document.body.appendChild(fl); setTimeout(function () { fl.remove(); }, 700);
  }
  function confetti(n) {
    if (reduced) return '';
    var c = ['#FFC233', '#2E9E5B', '#7CC4F4', '#C8553D', '#ffffff'], s = '';
    for (var i = 0; i < n; i++) s += '<i style="--x:' + (Math.random() * 100).toFixed(1) + '%;--r:' + Math.round(Math.random() * 720 - 360) + 'deg;--t:' + (0.9 + Math.random() * 0.9).toFixed(2) + 's;--dl:' + (Math.random() * 0.35).toFixed(2) + 's;background:' + c[i % c.length] + '"></i>';
    return '<div class="sk-conf" aria-hidden="true">' + s + '</div>';
  }
  function coins(n) {
    if (reduced) return '';
    var s = ''; for (var i = 0; i < n; i++) s += '<i style="--x:' + (30 + Math.random() * 40).toFixed(1) + '%;--dl:' + (0.15 + i * 0.12).toFixed(2) + 's"></i>';
    return '<div class="sk-coins" aria-hidden="true">' + s + '</div>';
  }
  function reward(sum, spent, R0, R1, G) {
    if (!rw) {
      rw = document.createElement('div'); rw.className = 'td-rw sk-rw'; rw.setAttribute('role', 'dialog'); rw.setAttribute('aria-modal', 'true'); document.body.appendChild(rw);
      rw.addEventListener('click', function (e) { if (e.target === rw || e.target.closest('[data-skrw="ok"]')) rw.hidden = true; if (e.target.closest('[data-skrw="tell"]')) track('td_share', { from: 'skip' }); });
    }
    var wk = weekly(), g = [], closer = R0 && R1 ? Math.max(0, R1.gain - R0.gain) : 0;
    if (sum && R1 && R1.date && closer > 0.04) g.push('<span class="sk-gd"><b>' + esc(f(T.rewDate, { n: closer >= 1 ? daysW(Math.round(closer)) : f(T.hours, { n: Math.max(1, Math.round(closer * 24)) }), d: R1.date })) + '</b></span>');
    if (wk) { var ws = weekStreak(); if (ws > 1) g.push('<span>' + FLAME + esc(f(T.rewWeeks, { n: ws })) + '</span>'); }
    else if (G && G.streak > 1) g.push('<span>' + FLAME + esc(f(T.rewStreak, { n: G.streak })) + '</span>');
    var nl = noLoanRun(); if (loanAns === 0 && nl > 1) g.push('<span>' + SHIELD + esc(f(T.rewLoan, { n: nl })) + '</span>');
    if (spent) g.push('<span>' + esc(f(T.rewSpent, { a: inr(spent) })) + '</span>');
    var nb = newBadge(G);
    var SHARE = 'https://mentell.co.in' + (LANG === 'ta' ? '/financial/' : '/' + LANG + '/');
    var head = sum ? f(wk ? T.rewHW : T.rewH, { a: '\u0001' }) : T.rewNone;
    var hh = esc(head).replace('\u0001', '<span class="sk-cnt">' + esc(inr(0)) + '</span>');
    rw.innerHTML = '<div class="td-rw-in">' + confetti(sum ? 36 : 14) +
      '<div class="td-burst full sk-burst"><span class="td-bird big" aria-hidden="true"></span>' + coins(sum ? Math.min(8, 3 + Math.round(sum / 100)) : 0) + '</div>' +
      '<h3>' + hh + '</h3>' +
      (loanAns === 1 ? '<p>' + esc(T.rewLoanYes) + '</p>' : '') +
      '<div class="td-gain">' + g.join('') + '</div>' +
      (nb ? '<div class="sk-badge-new">' + MEDAL + '<span><small>' + esc(f(T.badgeNew, { b: '' }).replace(/[:：]\s*$/, '')) + '</small><b>' + esc(badgeName(nb.id)) + '</b><em>' + esc(badgeSub(nb.id)) + '</em></span></div>' : '') +
      '<div class="td-rw-b"><a class="td-btn y" data-skrw="tell" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(T.share + SHARE) + '">' + esc(T.tell) + '</a><button type="button" class="td-btn ghostd" data-skrw="ok">' + esc(T.ok) + '</button></div></div>';
    rw.hidden = false;
    if (sum) { countUp($('.sk-cnt', rw), sum); flash(); buzz([30, 40, 60]); } else buzz(20);
    sfx(sum ? 'song' : 'chirp', 2); if (sum) sfx('clink'); if (nb) setTimeout(function () { sfx('unlock'); }, 700);
    try { rw.querySelector('[data-skrw="ok"]').focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------- profile sheet ---------- */
  var PAGES = [['ta', '/financial/', 'Tamil (Tanglish)'], ['en', '/en/', 'English'], ['hi', '/hi/', 'हिन्दी'], ['es', '/es/', 'Español'], ['fr', '/fr/', 'Français'], ['de', '/de/', 'Deutsch'], ['ar', '/ar/', 'العربية'], ['zh', '/zh/', '中文'], ['ja', '/ja/', '日本語']];
  function profHTML() {
    var nm = (A().name || '').split(' ')[0], wk = weekly(), have = badges(), L = (wk ? BW : BD).map(function (n) { return (wk ? 'w' : 'd') + n; });
    var all = have.slice(); L.forEach(function (id) { if (all.indexOf(id) < 0) all.push(id); });
    var h = '<h3>' + esc(nm ? f(T.hello, { n: nm }) : T.profH) + '</h3>';
    var links = '<div class="sk-list sk-plinks">' + (simple() ? '<button type="button" class="sk-li" data-sk="meaudit"><span>' + esc(T.auditAgain) + '</span><b>&rsaquo;</b></button><button type="button" class="sk-li" data-sk="tocheck"><span>' + esc(wk ? T.week : T.check) + '</span><b>&rsaquo;</b></button>' : '') + '<button type="button" class="sk-li" data-sk="pdf"><span>' + esc(T.pdf) + '</span><b>&rsaquo;</b></button><button type="button" class="sk-li" data-sk="plan"><span>' + esc(T.plan) + '</span><b>&rsaquo;</b></button></div>';
    if (simple()) h += links;
    h += '<p class="sk-step">' + esc(T.modeL) + '</p><div class="sk-mode" role="group"><button type="button" data-skmode="d" aria-pressed="' + !wk + '">' + esc(T.modeD) + '</button><button type="button" data-skmode="w" aria-pressed="' + wk + '">' + esc(T.modeW) + '</button></div>';
    h += '<p class="sk-step">' + esc(T.badgesL) + '</p><div class="sk-badges">' + all.map(function (id) {
      var got = have.indexOf(id) >= 0;
      return '<span class="sk-bdg' + (got ? ' got' : '') + '">' + MEDAL + '<b>' + esc(badgeName(id)) + '</b><small>' + esc(badgeSub(id)) + '</small></span>';
    }).join('') + '</div>' + (have.length ? '' : '<p class="td-small">' + esc(T.noBadges) + '</p>');
    if (!simple()) h += links;
    h += '<p class="sk-step">' + esc(T.langL) + '</p><div class="sk-langs">' + PAGES.map(function (p) { return '<a href="' + p[1] + '"' + (p[0] === LANG ? ' aria-current="page"' : '') + ' lang="' + (p[0] === 'ta' ? 'en' : p[0]) + '">' + esc(p[2]) + '</a>'; }).join('') + '</div>';
    h += '<div class="td-sheet-b"><button type="button" class="td-btn ghost sk-out" data-sk="out">' + esc(T.out) + '</button><button type="button" class="td-btn main" data-sk="close">' + esc(T.close) + '</button></div>';
    return h;
  }

  /* ---------- phone bottom bar (720px and below, tracker screen only) ---------- */
  var nav = null;
  function navMake() {
    if (nav || !document.body) return;
    var SH = simple(), K = SH ? ['save', 'loan', 'hist', 'me'] : ['save', 'spend', 'loan', 'audit', 'me'], L = SH ? SH.T.nav : T.nav || EN.nav || [];
    nav = document.createElement('nav'); nav.className = 'sk-nav'; nav.setAttribute('aria-label', 'Mentell');
    nav.innerHTML = K.map(function (k, i) { return '<button type="button" data-sknav="' + k + '">' + ICON[SH && k === 'save' ? 'home' : k] + '<span>' + esc(L[i] || k) + '</span></button>'; }).join('');
    if (SH) nav.classList.add('sh-nav');
    document.body.appendChild(nav);
    nav.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sknav]'); if (!b) return;
      var k = b.getAttribute('data-sknav'); buzz(8); track('sk_nav', { to: k });
      if (k === 'save') { tab('today'); }
      else if (k === 'loan') { tab('way'); }
      else if (k === 'hist') { tab('progress'); }
      else if (k === 'spend') { if (window.MentellToday && window.MentellToday.open) window.MentellToday.open('spend', false); }
      else if (k === 'audit') { if (lsGet('sk_audit')) open('audit', { step: 3 }); else open('audit'); }
      else if (k === 'me') open('prof');
      navSync();
    });
    var sec = document.querySelector('[data-s="tracker"]');
    if (sec && window.MutationObserver) new MutationObserver(navSync).observe(sec, { attributes: true, attributeFilter: ['class'] });
  }
  function tab(k) {
    var b = document.querySelector('.td [data-tdtab="' + k + '"]'); if (b) b.click();
    try { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); } catch (e) {}
  }
  function navSync() {
    navMake(); if (!nav) return;
    var sec = document.querySelector('[data-s="tracker"]'), show = !!(sec && sec.classList.contains('on') && sec.classList.contains('td-on'));
    document.documentElement.classList.toggle('sk-navon', show);
    var t = lsGet('td_tab') || 'today';
    $$('[data-sknav]', nav).forEach(function (b) { var k = b.getAttribute('data-sknav'); b.setAttribute('aria-current', String((k === 'save' && t === 'today') || (k === 'loan' && t === 'way') || (k === 'hist' && t === 'progress'))); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', navMake); else navMake();

  /* ---------- clicks on the Today pane ---------- */
  document.addEventListener('click', function (e) {
    if (sh && sh.contains(e.target)) return;
    if (e.target.closest('.td [data-tdtab]')) setTimeout(navSync, 0);
    var t = e.target.closest('.td [data-sk], .td [data-skw], .td [data-sks], .td [data-skjar], .td [data-skmode]'); if (!t) return;
    if (t.hasAttribute('data-skmode')) { setMode(t.getAttribute('data-skmode')); return; }
    if (t.hasAttribute('data-skw') || t.hasAttribute('data-sks')) {
      var W2 = lsJSON('sk_worry', {}), wk = weekKey(day(0)), cur = W2[wk] || {};
      if (t.hasAttribute('data-skw')) { cur.w = +t.getAttribute('data-skw'); track('sk_worry', { score: cur.w }); }
      else { cur.s = +t.getAttribute('data-sks'); track('sk_sleep', { ok: cur.s }); }
      W2[wk] = cur; var keep = {}; Object.keys(W2).sort().slice(-26).forEach(function (k) { keep[k] = W2[k]; }); lsSet('sk_worry', JSON.stringify(keep));
      buzz(8); rerender(); return;
    }
    if (t.hasAttribute('data-skjar')) {
      var J = lsJSON('sk_jar', {}), v = t.getAttribute('data-skjar'); J[t.getAttribute('data-m')] = v; lsSet('sk_jar', JSON.stringify(J));
      track('sk_jar', { where: v }); sfx(v === 'paid' ? 'unlock' : 'chime'); if (v === 'paid') { flash(); buzz([20, 30, 40]); }
      var box = t.closest('.sk-card'); if (box) box.innerHTML = '<p><b>' + esc(v === 'paid' ? T.jarPaidT : v === 'gap' ? T.jarGapT : T.jarNotT) + '</b></p>';
      return;
    }
    var w = t.getAttribute('data-sk');
    if (w === 'audit') open('audit');
    else if (w === 'report') open('audit', { step: 3 });
    else if (w === 'check') open(lsGet('sk_audit') || skipItems().length ? 'check' : 'audit');
    else if (w === 'checky') open('check', { y: 1 });
    else if (w === 'more') { if (window.MentellToday && window.MentellToday.open) window.MentellToday.open('save', false); }
  });

  window.MentellSkip = { v: 3, lang: LANG, on: on, html: html, sync: navSync, jar: jarCard, extras: function () { return worryCard() + smokeCard(); }, open: open, report: report, weekly: weekly };
})();

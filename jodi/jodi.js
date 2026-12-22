/* Jodi Kuruvi: a savings buddy on the tracker's Today tab, on all 9 money pages (/financial/ ta, /en/, /hi/ and the
 * generated /ja/ /zh/ /es/ /fr/ /de/ /ar/). v2, 3 Dec 2026.
 *
 * Two tracker members pair up with an invite link (?jodi=CODE). Each sees only the other's first name, today's tick,
 * streak, freedom %, level, and together: a shared flight streak, a weekly nest quest and chirps.
 * Chirps are preset phrases sent as CODES and shown in each phone's own language (/jodi/words.js), so nothing typed
 * (phone numbers, links, scams) can travel. Never amounts, loans or phone numbers. Nothing about money is pooled.
 *
 * Server: supabase/migrations/20261201_jodi.sql + 20261203_jodi_chirps.sql (jodi_* RPCs, signed-in only).
 * Reaches the page through window.MENTELL_API.db / signedIn and window.MentellToday.game.
 * Off switch: MENTELL_CONFIG.jodi = false. If the RPCs are not deployed yet, the card stays hidden.
 */
(function () {
  'use strict';
  var me = document.currentScript, LANG = (me && me.getAttribute('data-lang')) || document.documentElement.lang || 'en';
  var CFG = window.MENTELL_CONFIG || {};
  if (CFG.jodi === false) return;
  var ALL = window.MENTELL_JODI_WORDS || {};
  var W = ALL[LANG] || ALL.en;
  if (!W) return;
  var LOC = { ta: 'en-IN', en: 'en-IN', hi: 'hi-IN', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', ar: 'ar', zh: 'zh-CN', ja: 'ja-JP' }[LANG] || 'en';

  /* chirp codes by tray group: must match public.jodi_code_ok() */
  var GROUPS = [
    ['cheer', [1, 2, 3, 4, 5, 6]],
    ['nudge', [10, 11, 12]],
    ['win', [20, 21, 22, 23, 24, 25, 26]],
    ['tough', [30, 31, 32, 33]],
    ['reply', [40, 41, 42, 43, 44, 45]]
  ];

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n); } catch (e) {} }
  function A() { return window.MENTELL_API || {}; }
  function chirpText(c) { var t = W.C[c.code] || (ALL.en && ALL.en.C[c.code]) || ''; return t.replace('{n}', c.n == null ? '' : String(+c.n)); }
  function when(at) {
    try { var d = new Date(at); if (isNaN(d)) return ''; return new Intl.DateTimeFormat(LOC, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(d); } catch (e) { return ''; }
  }

  var BIRD = function (fill) { return '<svg viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="13" cy="14" rx="9" ry="7" fill="' + fill + '"/><circle cx="20" cy="8" r="5" fill="' + fill + '"/><path d="M25 7l4 1.5-4 1.5z" fill="var(--m-yellow)"/><circle cx="21.5" cy="7" r="1" fill="#fff"/><path d="M5 12 0 9l3 6z" fill="' + fill + '"/></svg>'; };
  var TWO = '<svg viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="10" cy="14" rx="7" ry="6" fill="var(--m-purple)"/><circle cx="14" cy="8" r="4" fill="var(--m-purple)"/><ellipse cx="20" cy="15" rx="7" ry="6" fill="var(--m-aqua-deep)"/><circle cx="17" cy="9" r="4" fill="var(--m-aqua-deep)"/><path d="M18 8l-3 1 3 1z" fill="var(--m-yellow)"/><path d="M13 7l3 1-3 1z" fill="var(--m-yellow)"/></svg>';
  var SHIELD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5z" fill="var(--m-aqua-deep)"/><path d="m8 12 3 3 5-6" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- incoming invite: remember the code, clean the address ---------- */
  (function () {
    try {
      var u = new URL(location.href), c = u.searchParams.get('jodi');
      if (c && /^[a-z0-9]{6,16}$/i.test(c)) { lsSet('jd_code', c); track('jodi_land'); }
      if (c != null) { u.searchParams.delete('jodi'); history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash); }
    } catch (e) {}
  })();

  function css() {
    if (document.querySelector('link[href*="/jodi/jodi.css"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/jodi/jodi.css?v=2'; document.head.appendChild(l);
  }
  function db(fn, args) {
    var f = A().db; if (typeof f !== 'function') return Promise.resolve({ ok: false, err: 'none' });
    return Promise.resolve().then(function () { return f(fn, args || {}); }).then(function (r) { return r || { ok: false, err: 'server' }; }, function () { return { ok: false, err: 'net' }; });
  }
  function signedIn() { try { return typeof A().signedIn === 'function' && !!A().signedIn(); } catch (e) { return false; } }
  function firstName() { var n = String(A().name || '').trim().split(/\s+/)[0] || ''; return n.slice(0, 24); }
  function link(code) { return location.origin + location.pathname + '?jodi=' + encodeURIComponent(code); }
  function game() { var MT = window.MentellToday; try { return MT && MT.game ? MT.game() : null; } catch (e) { return null; } }

  var card = null, S = null, busy = false, lastGet = 0, msg = '', leaveArmed = false, off = false;
  var tray = false, tab = 'cheer', reportOpen = false, timer = null;

  function place() {
    var root = document.querySelector('.td'); if (!root) return false;
    if (card && card.isConnected) return true;
    var way = root.querySelector('.td-pane[data-pane="way"]'); if (!way) return false;
    css();
    card = document.createElement('section'); card.className = 'jd'; card.hidden = true; card.setAttribute('aria-live', 'polite');
    if (LANG === 'ar') card.setAttribute('dir', 'rtl');
    way.insertAdjacentElement('beforebegin', card);
    card.addEventListener('click', onClick);
    return true;
  }

  /* share my tick, streak, freedom, level and the DATES I logged this week (never amounts), in my own time zone */
  function push(force) {
    if (!S || S.state === 'none' || S.state === 'paused') return Promise.resolve();
    var G = game(); if (!G) return Promise.resolve();
    var days = (G.week || []).filter(function (w) { return w.s === 'half' || w.s === 'full'; }).map(function (w) { return w.d; });
    var a = { p_name: firstName() || null, p_day: G.today, p_logged: G.todayState !== 'empty', p_full: G.todayState === 'full', p_streak: G.streak,
      p_freedom: Math.round(G.pct * 100), p_level: G.level, p_tz: -new Date().getTimezoneOffset(), p_lang: LANG, p_days: days };
    var sig = JSON.stringify(a);
    if (!force && lsGet('jd_sig') === sig) return Promise.resolve();
    return db('jodi_push', a).then(function (r) {
      if (r && r.ok) { lsSet('jd_sig', sig); return; }
      if (r && r.err === 'server') {   // the 3 Dec database step is not run yet: the 1 Dec push still works
        var b = { p_name: a.p_name, p_day: a.p_day, p_logged: a.p_logged, p_full: a.p_full, p_streak: a.p_streak, p_freedom: a.p_freedom, p_level: a.p_level };
        return db('jodi_push', b).then(function (q) { if (q && q.ok) lsSet('jd_sig', sig); });
      }
    });
  }

  function refresh(force) {
    if (off || busy || !signedIn() || !place()) { if (card && !signedIn()) card.hidden = true; return; }
    if (!force && Date.now() - lastGet < 40e3) { draw(); return; }
    busy = true; lastGet = Date.now();
    var code = lsGet('jd_code');
    var step = code ? db('jodi_accept', { p_code: code }).then(function (r) {
      if (r && (r.err === 'net' || r.err === 'auth')) return;
      lsDel('jd_code');
      if (r && r.ok) { msg = W.joined(r.name); sfx('free'); track('jodi_join'); }
      else if (r && W.err[r.err]) { msg = W.err[r.err]; track('jodi_join_fail', { err: r.err }); }
    }) : Promise.resolve();
    step.then(function () { return db('jodi_get'); }).then(function (r) {
      busy = false;
      if (!r || !r.ok) { if (r && (r.err === 'server' || r.err === 'none')) { off = true; if (card) card.hidden = true; } return; }   // not deployed: stay out of the way
      var was = S && S.state; S = r; if (was !== r.state) { lsDel('jd_sig'); tray = false; reportOpen = false; }
      draw(); push();
    });
  }

  function newCount() {
    var seen = +lsGet('jd_seen') || 0;
    return (S.chirps || []).filter(function (c) { return !c.me && c.id > seen; }).length;
  }
  function markSeen() {
    var ids = (S && S.chirps || []).filter(function (c) { return !c.me; }).map(function (c) { return c.id; });
    if (ids.length) lsSet('jd_seen', String(Math.max.apply(null, ids)));
  }

  function dots(n, goal) {
    var h = ''; for (var i = 0; i < goal; i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return h;
  }

  function drawPaired() {
    var p = S.partner || {}, nm = p.name || W.mate, st = p.full ? W.full : p.logged ? W.logged : W.not;
    var q = S.quest || { me: 0, mate: 0, goal: 5, twigs: 0 }, goal = q.goal || 5, fl = +S.flight || 0;
    var h = '';
    if (!lsGet('jd_safe')) {
      h += '<div class="jd-safe">' + SHIELD + '<div><b>' + esc(W.safetyH) + '</b><p>' + esc(W.safety) + '</p>' +
        '<button type="button" class="td-btn" data-jd="safe">' + esc(W.gotIt) + '</button></div></div>';
    }
    h += '<div class="jd-mate"><span class="jd-av' + (p.logged ? ' on' : '') + (p.full ? ' full' : '') + '" aria-hidden="true">' + esc((nm[0] || '?').toUpperCase()) + '</span>' +
      '<div class="jd-who"><b>' + esc(nm) + '</b><span>' + esc(st) + '</span></div></div>' +
      '<div class="jd-chips"><span>' + esc(W.streak(+p.streak || 0)) + '</span><span>' + esc(W.free(+p.freedom || 0)) + '</span><span>' + esc(W.lvl(+p.level || 1)) + '</span></div>';

    /* flying together: the shared streak */
    h += '<div class="jd-box jd-flight"><div class="jd-birds">' + BIRD('var(--m-purple)') + BIRD('var(--m-aqua-deep)') + '</div><div>' +
      '<small>' + esc(W.flightH) + '</small><b>' + esc(fl ? W.flight(fl) : W.flight0) + '</b>' +
      (fl ? '<span class="jd-rest' + (S.rest_used ? ' used' : '') + '">' + esc(S.rest_used ? W.restUsed : W.restLeft) + '</span>' : '') + '</div></div>';

    /* this week's nest */
    var done = q.me >= goal && q.mate >= goal;
    h += '<div class="jd-box jd-nest' + (done ? ' done' : '') + '"><small>' + esc(W.nestH) + '</small>' +
      '<div class="jd-q"><span>' + esc(W.you) + '</span><span class="jd-dots">' + dots(q.me, goal) + '</span></div>' +
      '<div class="jd-q"><span>' + esc(nm) + '</span><span class="jd-dots">' + dots(q.mate, goal) + '</span></div>' +
      '<p>' + esc(done ? W.questDone : W.questGoal(goal)) + '</p><span class="jd-twigs">' + esc(W.twigs(+q.twigs || 0)) + '</span></div>';

    /* chirps */
    var list = (S.chirps || []).slice(-6), nc = newCount();
    h += '<div class="jd-box jd-feed"><small>' + esc(W.chirpsH) + (nc ? ' <em class="jd-new">' + esc(W.newC(nc)) + '</em>' : '') + '</small>';
    if (!list.length) h += '<p class="jd-empty">' + esc(W.none) + '</p>';
    list.forEach(function (c) {
      h += '<div class="jd-c' + (c.me ? ' me' : '') + '"><span>' + esc(chirpText(c)) + '</span><time>' + esc(when(c.at)) + '</time></div>';
    });
    h += '</div>';

    if (tray) {
      var G = game(), streak = G ? +G.streak || 0 : 0;
      h += '<div class="jd-tray" role="group" aria-label="' + esc(W.send) + '"><div class="jd-tabs" role="tablist">' + GROUPS.map(function (g) {
        return '<button type="button" role="tab" aria-selected="' + (tab === g[0]) + '" data-jd="tab" data-t="' + g[0] + '"' + (tab === g[0] ? ' class="on"' : '') + '>' + esc(W.groups[g[0]]) + '</button>';
      }).join('') + '</div><div class="jd-phr">';
      var grp = GROUPS.filter(function (g) { return g[0] === tab; })[0] || GROUPS[0];
      if (tab === 'nudge' && (S.nudged || p.logged)) h += '<p class="jd-hint">' + esc(S.nudged ? W.nudgeOff : W.nudgeDone) + '</p>';
      else grp[1].forEach(function (code) {
        if (code === 21 && streak < 2) return;
        var n = code === 21 ? streak : null;
        h += '<button type="button" data-jd="chirp" data-c="' + code + '"' + (n != null ? ' data-n="' + n + '"' : '') + '>' + esc(chirpText({ code: code, n: n })) + '</button>';
      });
      h += '</div><button type="button" class="jd-link" data-jd="tray">' + esc(W.close) + '</button></div>';
    } else {
      h += '<button type="button" class="td-btn y" data-jd="tray">' + esc(W.send) + '</button>';
    }

    if (reportOpen) {
      h += '<div class="jd-report"><b>' + esc(W.reportH) + '</b><p>' + esc(W.reportSub) + '</p>' +
        ['money', 'rude', 'spam', 'other'].map(function (k) { return '<button type="button" class="td-btn" data-jd="rep" data-r="' + k + '">' + esc(W.reasons[k]) + '</button>'; }).join('') +
        '<button type="button" class="td-btn" data-jd="rep" data-r="">' + esc(W.justBlock) + '</button>' +
        '<button type="button" class="jd-link" data-jd="repback">' + esc(W.back) + '</button></div>';
    } else {
      h += '<div class="jd-foot"><button type="button" class="jd-link" data-jd="leave">' + esc(leaveArmed ? W.leave2 : W.leave) + '</button>' +
        '<button type="button" class="jd-link" data-jd="report">' + esc(W.report) + '</button></div>';
    }
    return h;
  }

  function draw() {
    if (!card || !S) return;
    card.hidden = false;
    card.setAttribute('data-state', msg ? 'msg' : S.state);   // the simple home shows a pair or an invite, not the empty offer
    var h = '<h3 class="jd-h">' + TWO + esc(W.h) + '</h3>' + (msg ? '<div class="jd-msg">' + esc(msg) + '</div>' : '');
    if (S.state === 'none') {
      h += '<p>' + esc(W.intro) + '</p><button type="button" class="td-btn main" data-jd="invite">' + esc(W.invite) + '</button><p class="jd-note">' + esc(W.note) + '</p>';
    } else if (S.state === 'invite') {
      h += '<p>' + esc(W.waiting) + '</p><div class="jd-row"><button type="button" class="td-btn main" data-jd="invite">' + esc(W.resend) + '</button><button type="button" class="td-btn" data-jd="leave">' + esc(W.cancel) + '</button></div>';
    } else if (S.state === 'paused') {
      h += '<p>' + esc(W.paused) + '</p>';
    } else {
      h += drawPaired();
      if (newCount() && document.visibilityState === 'visible') setTimeout(function () { markSeen(); }, 4000);
    }
    card.innerHTML = h;
  }

  function onClick(e) {
    var b = e.target.closest('[data-jd]'); if (!b || busy) return;
    var k = b.getAttribute('data-jd');
    if (k === 'invite') {
      /* open WhatsApp in the tap itself (popup rules), then fill the link once the server answers */
      var w = null; try { w = window.open('', '_blank'); } catch (x) {}
      busy = true;
      db('jodi_invite').then(function (r) {
        busy = false;
        if (r && r.ok && r.code) {
          var url = 'https://wa.me/?text=' + encodeURIComponent(W.share(link(r.code)));
          if (w && !w.closed) w.location.href = url; else location.href = url;
          track('jodi_invite'); msg = '';
          if (!S || S.state !== 'invite') { S = { ok: true, state: 'invite', code: r.code }; lsDel('jd_sig'); push(true); }
        } else { if (w) try { w.close(); } catch (x) {} msg = (r && W.err[r.err]) || W.err.net; }
        draw();
      });
    } else if (k === 'safe') {
      lsSet('jd_safe', '1'); track('jodi_safety_ok'); draw();
    } else if (k === 'tray') {
      tray = !tray; reportOpen = false; leaveArmed = false; if (tray) { markSeen(); track('jodi_tray'); } draw();
    } else if (k === 'tab') {
      tab = b.getAttribute('data-t') || 'cheer'; draw();
    } else if (k === 'chirp') {
      var code = +b.getAttribute('data-c'), n = b.hasAttribute('data-n') ? +b.getAttribute('data-n') : null;
      busy = true;
      db('jodi_chirp', { p_code: code, p_n: n }).then(function (r) {
        busy = false;
        if (r && r.ok) {
          (S.chirps = S.chirps || []).push({ id: r.id, code: code, n: n, me: true, at: new Date().toISOString() });
          if (code >= 10 && code < 20) S.nudged = true;
          tray = false; msg = ''; sfx('pop'); track('jodi_chirp', { code: code });
        } else msg = (r && W.err[r.err]) || W.err.net;
        draw();
      });
    } else if (k === 'report') {
      reportOpen = true; tray = false; leaveArmed = false; draw();
    } else if (k === 'repback') {
      reportOpen = false; draw();
    } else if (k === 'rep') {
      var why = b.getAttribute('data-r') || null;
      busy = true;
      db('jodi_report', { p_reason: why }).then(function (r) {
        busy = false; reportOpen = false;
        if (r && r.ok) { S = { ok: true, state: 'none' }; msg = W.reported; track('jodi_report', { reason: why || 'block' }); }
        else msg = (r && W.err[r.err]) || W.err.net;
        draw();
      });
    } else if (k === 'leave') {
      if (S && S.state === 'paired' && !leaveArmed) { leaveArmed = true; draw(); return; }
      busy = true;
      db('jodi_leave').then(function (r) { busy = false; leaveArmed = false; if (r && r.ok) { S = { ok: true, state: 'none' }; msg = ''; track('jodi_leave'); } else msg = W.err.net; draw(); });
    }
  }

  /* hook into the Today screen: it calls MentellToday.render() after every tracker change */
  function hook() {
    var MT = window.MentellToday; if (!MT || MT._jodi) return !!MT;
    var r = MT.render; MT._jodi = true;
    MT.render = function () { r.apply(MT, arguments); if (place()) { if (S) { draw(); push(); } refresh(false); } };
    return true;
  }
  function boot() {
    if (!hook()) { setTimeout(boot, 300); return; }
    refresh(true);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refresh(false); });
    /* new chirps while the page is open: a light check every 45 s, only when visible and paired (no open sockets) */
    timer = setInterval(function () { if (document.visibilityState === 'visible' && S && S.state === 'paired' && !tray && !reportOpen) refresh(false); }, 45e3);
  }
  window.MentellJodi = { v: 2, refresh: function () { refresh(true); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

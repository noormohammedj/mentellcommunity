/* Jodi: a savings buddy on the Rs99 tracker (Today tab), for /financial/ (ta), /en/ and /hi/.
 *
 * Two tracker members pair up with an invite link (?jodi=CODE). Each sees only the other's first name,
 * whether they logged today, streak, freedom % and flight level. Never amounts, loans or phone numbers.
 * Nothing about money is pooled: this is company, not a chit.
 *
 * Server: supabase/migrations/20261201_jodi.sql (jodi_* RPCs, signed-in only). Reaches the page through
 * window.MENTELL_API.db / signedIn and window.MentellToday.game. If the RPCs are not there yet, the card stays hidden.
 */
(function () {
  'use strict';
  var me = document.currentScript, LANG = (me && me.getAttribute('data-lang')) || document.documentElement.lang || 'ta';
  if (LANG !== 'en' && LANG !== 'hi') LANG = 'ta';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n); } catch (e) {} }
  function A() { return window.MENTELL_API || {}; }

  var W = {
    ta: {
      h: 'Ungal jodi',
      intro: 'Oru friend kooda save panna easy-a irukkum. Loan irukka oru friend-a koopidunga. Rendu perum, innoruthar inniku log pannangala, streak, freedom % mattum paarpinga. Amount, loan details edhuvum share aagadhu.',
      invite: 'WhatsApp-la friend-a koopidunga',
      share: function (u) { return 'Mentell-la en savings jodi-a irukkiya? Naama rendu perum dhinamum log pannuvom, innoruthar log pannangala nu paakalam. Amount edhuvum share aagadhu. Indha link-a open pannu: ' + u; },
      waiting: 'Invite anuppiyaachu. Unga friend link-a open panni login pannadhum inga varuvaanga.',
      resend: 'Thirumba anuppu', cancel: 'Invite cancel',
      mate: 'Ungal jodi',
      logged: 'Inniku log pannittaanga', full: 'Inniku full day!', not: 'Inniku innum log pannala',
      streak: function (n) { return n === 1 ? '1 naal' : n + ' naal thodarchi'; }, free: function (n) { return n + '% freedom'; }, lvl: function (n) { return 'Level ' + n; },
      cheer: 'Cheer pannunga', nudge: 'Nudge pannunga', sent: 'Anuppiyaachu',
      cheeredMe: function (n) { return n + ' ungalai inniku cheer pannanga. Neengalum log pannunga!'; },
      leave: 'Share panradhai niruthu', leave2: 'Uruthiyaa? Thirumba tap pannunga',
      joined: function (n) { return 'Neengalum ' + (n || 'unga friend') + '-um ippo jodi!'; },
      err: { code: 'Indha invite link expire aayiduchu illa cancel aayiduchu.', taken: 'Indha invite-a vera yaaro use pannittaanga.', paired: 'Ungalukku already oru jodi irukku. Pudhusa join panna, mudhalla share-a niruthunga.', self: 'Idhu unga sondha invite link. Friend-ku anuppunga.', net: 'Internet illa. Konja neram kazhichu try pannunga.' },
      note: 'Rendu perukkum oru jodi mattum. Eppo venaalum niruthalam.'
    },
    en: {
      h: 'Your jodi',
      intro: 'Saving is easier with one friend. Invite someone who also has a loan. You will each see if the other logged today, their streak and freedom %. Never amounts or loan details.',
      invite: 'Invite a friend on WhatsApp',
      share: function (u) { return 'Be my savings jodi on Mentell? We both log every day and can see if the other did. No amounts are shared. Open this link: ' + u; },
      waiting: 'Invite sent. When your friend opens the link and logs in, they will show up here.',
      resend: 'Send again', cancel: 'Cancel invite',
      mate: 'Your jodi',
      logged: 'Logged today', full: 'Full day today!', not: 'Not logged yet today',
      streak: function (n) { return n === 1 ? '1 day' : n + ' days in a row'; }, free: function (n) { return n + '% free'; }, lvl: function (n) { return 'Level ' + n; },
      cheer: 'Cheer', nudge: 'Nudge', sent: 'Sent',
      cheeredMe: function (n) { return n + ' cheered you on today. Your turn to log!'; },
      leave: 'Stop sharing', leave2: 'Sure? Tap again to stop',
      joined: function (n) { return 'You and ' + (n || 'your friend') + ' are now a jodi!'; },
      err: { code: 'That invite link has expired or was cancelled.', taken: 'Someone else already used that invite.', paired: 'You already have a jodi. Stop sharing first to join a new one.', self: 'That is your own invite link. Send it to a friend.', net: 'No internet. Try again in a bit.' },
      note: 'One jodi each. You can stop any time.'
    },
    hi: {
      h: 'आपका जोड़ीदार',
      intro: 'एक दोस्त के साथ बचत आसान होती है। किसी ऐसे दोस्त को बुलाएं जिस पर भी लोन हो। दोनों बस यह देखेंगे कि दूसरे ने आज लिखा या नहीं, लगातार दिन और आज़ादी %। रकम या लोन की कोई जानकारी नहीं दिखेगी।',
      invite: 'WhatsApp पर दोस्त को बुलाएं',
      share: function (u) { return 'Mentell पर मेरे बचत जोड़ीदार बनोगे? हम दोनों रोज़ लिखेंगे और देख पाएंगे कि दूसरे ने लिखा या नहीं। कोई रकम शेयर नहीं होती। यह लिंक खोलो: ' + u; },
      waiting: 'न्योता भेज दिया। दोस्त लिंक खोलकर लॉग इन करेंगे तो यहां दिखेंगे।',
      resend: 'फिर भेजें', cancel: 'न्योता रद्द करें',
      mate: 'आपका जोड़ीदार',
      logged: 'आज लिख दिया', full: 'आज पूरा दिन!', not: 'आज अभी नहीं लिखा',
      streak: function (n) { return n === 1 ? '1 दिन' : 'लगातार ' + n + ' दिन'; }, free: function (n) { return n + '% आज़ाद'; }, lvl: function (n) { return 'लेवल ' + n; },
      cheer: 'शाबाशी दें', nudge: 'याद दिलाएं', sent: 'भेज दिया',
      cheeredMe: function (n) { return n + ' ने आज आपको शाबाशी भेजी। अब आप भी लिखें!'; },
      leave: 'शेयर करना बंद करें', leave2: 'पक्का? बंद करने के लिए फिर दबाएं',
      joined: function (n) { return 'आप और ' + (n || 'आपके दोस्त') + ' अब जोड़ीदार हैं!'; },
      err: { code: 'यह न्योता लिंक पुराना हो गया या रद्द हो गया।', taken: 'यह न्योता किसी और ने इस्तेमाल कर लिया।', paired: 'आपका पहले से एक जोड़ीदार है। नया जोड़ने के लिए पहले शेयर करना बंद करें।', self: 'यह आपका अपना न्योता लिंक है। इसे किसी दोस्त को भेजें।', net: 'इंटरनेट नहीं है। थोड़ी देर बाद कोशिश करें।' },
      note: 'हर किसी का एक ही जोड़ीदार। कभी भी बंद कर सकते हैं।'
    }
  }[LANG];

  var TWO = '<svg viewBox="0 0 30 24" aria-hidden="true"><ellipse cx="10" cy="14" rx="7" ry="6" fill="var(--m-purple)"/><circle cx="14" cy="8" r="4" fill="var(--m-purple)"/><ellipse cx="20" cy="15" rx="7" ry="6" fill="var(--m-aqua-deep)"/><circle cx="17" cy="9" r="4" fill="var(--m-aqua-deep)"/><path d="M18 8l-3 1 3 1z" fill="var(--m-yellow)"/><path d="M13 7l3 1-3 1z" fill="var(--m-yellow)"/></svg>';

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
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/jodi/jodi.css?v=1'; document.head.appendChild(l);
  }
  function db(fn, args) {
    var f = A().db; if (typeof f !== 'function') return Promise.resolve({ ok: false, err: 'none' });
    return Promise.resolve().then(function () { return f(fn, args || {}); }).then(function (r) { return r || { ok: false, err: 'server' }; }, function () { return { ok: false, err: 'net' }; });
  }
  function signedIn() { try { return typeof A().signedIn === 'function' && !!A().signedIn(); } catch (e) { return false; } }
  function firstName() { var n = String(A().name || '').trim().split(/\s+/)[0] || ''; return n.slice(0, 24); }
  function link(code) { return location.origin + location.pathname + '?jodi=' + encodeURIComponent(code); }

  var card = null, S = null, busy = false, lastGet = 0, msg = '', leaveArmed = false, sentNow = false, off = false;

  function place() {
    var root = document.querySelector('.td'); if (!root) return false;
    if (card && card.isConnected) return true;
    var way = root.querySelector('.td-pane[data-pane="way"]'); if (!way) return false;
    css();
    card = document.createElement('section'); card.className = 'jd'; card.hidden = true; card.setAttribute('aria-live', 'polite');
    way.insertAdjacentElement('beforebegin', card);
    card.addEventListener('click', onClick);
    return true;
  }

  /* share my own tick, streak, freedom and level: only while I have an invite out or a jodi */
  function push(force) {
    var MT = window.MentellToday; if (!MT || !MT.game || !S || S.state === 'none') return Promise.resolve();
    var G; try { G = MT.game(); } catch (e) { return Promise.resolve(); }
    var a = { p_name: firstName() || null, p_day: G.today, p_logged: G.todayState !== 'empty', p_full: G.todayState === 'full', p_streak: G.streak, p_freedom: Math.round(G.pct * 100), p_level: G.level };
    var sig = JSON.stringify(a);
    if (!force && lsGet('jd_sig') === sig) return Promise.resolve();
    return db('jodi_push', a).then(function (r) { if (r && r.ok) lsSet('jd_sig', sig); });
  }

  function refresh(force) {
    if (off || busy || !signedIn() || !place()) { if (card && !signedIn()) card.hidden = true; return; }
    if (!force && Date.now() - lastGet < 60e3) { draw(); return; }
    busy = true; lastGet = Date.now();
    var code = lsGet('jd_code');
    var step = code ? db('jodi_accept', { p_code: code }).then(function (r) {
      if (r && r.err === 'net') return;
      if (r && r.err === 'auth') return;
      lsDel('jd_code');
      if (r && r.ok) { msg = W.joined(r.name); sfx('free'); track('jodi_join'); }
      else if (r && W.err[r.err]) { msg = W.err[r.err]; track('jodi_join_fail', { err: r.err }); }
    }) : Promise.resolve();
    step.then(function () { return db('jodi_get'); }).then(function (r) {
      busy = false;
      if (!r || !r.ok) { if (r && (r.err === 'server' || r.err === 'none')) { off = true; if (card) card.hidden = true; } return; }   // not deployed: stay out of the way
      var was = S && S.state; S = r; if (was !== r.state) lsDel('jd_sig');
      draw(); push();
    });
  }

  function draw() {
    if (!card || !S) return;
    card.hidden = false;
    var h = '<h3 class="jd-h">' + TWO + esc(W.h) + '</h3>' + (msg ? '<div class="jd-msg">' + esc(msg) + '</div>' : '');
    if (S.state === 'none') {
      h += '<p>' + esc(W.intro) + '</p><button type="button" class="td-btn main" data-jd="invite">' + esc(W.invite) + '</button><p class="jd-note">' + esc(W.note) + '</p>';
    } else if (S.state === 'invite') {
      h += '<p>' + esc(W.waiting) + '</p><div class="jd-row"><button type="button" class="td-btn main" data-jd="invite">' + esc(W.resend) + '</button><button type="button" class="td-btn" data-jd="leave">' + esc(W.cancel) + '</button></div>';
    } else {
      var p = S.partner || {}, nm = p.name || W.mate, st = p.full ? W.full : p.logged ? W.logged : W.not;
      var did = S.i_cheered || sentNow;
      h += (S.cheered_me ? '<div class="jd-cheer">' + esc(W.cheeredMe(p.name || W.mate)) + '</div>' : '') +
        '<div class="jd-mate"><span class="jd-av' + (p.logged ? ' on' : '') + (p.full ? ' full' : '') + '" aria-hidden="true">' + esc((nm[0] || '?').toUpperCase()) + '</span>' +
        '<div class="jd-who"><b>' + esc(nm) + '</b><span>' + esc(st) + '</span></div></div>' +
        '<div class="jd-chips"><span>' + esc(W.streak(+p.streak || 0)) + '</span><span>' + esc(W.free(+p.freedom || 0)) + '</span><span>' + esc(W.lvl(+p.level || 1)) + '</span></div>' +
        '<button type="button" class="td-btn y" data-jd="cheer"' + (did ? ' disabled' : '') + '>' + esc(did ? W.sent : p.logged ? W.cheer : W.nudge) + '</button>' +
        '<button type="button" class="jd-link" data-jd="leave">' + esc(leaveArmed ? W.leave2 : W.leave) + '</button>';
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
    } else if (k === 'cheer') {
      busy = true;
      db('jodi_cheer').then(function (r) { busy = false; if (r && r.ok) { sentNow = true; sfx('pop'); track('jodi_cheer'); } else msg = W.err.net; draw(); });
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
  }
  window.MentellJodi = { v: 1, refresh: function () { refresh(true); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* =====================================================================
   Mentell companion layer (v1, 30 Nov 2026)
   Turns the money pages from words into moving pictures, in the page's language:
     1. Flip counter: "150+" buyers in November as split-flap calendar digits, with the line under it.
        The number comes from mentell-config.js (salesCount). Keep it TRUE: no number, no counter.
     2. Paywall story: a short looping scene of what the Rs99 plan does. Log a saving, a cage bar breaks,
        the freedom bar fills; miss a day and a bar comes back; 30 days and Kuruvi flies out.
     3. Tracker "Kuruvi's freedom": the 30-day bar that logging fills. Saved + Spent in a day = a full
        bar, one of them = half, a missed day costs half a bar and the cage closes in. A live countdown
        to midnight (IST) while today is still empty, and one tap to win yesterday back.
   Use on a page (before intro.js):
     <script src="/companion/companion.js?v=1" data-lang="ta|en|hi" defer></script>
   API: MentellCompanion.proofHTML(dark)  -> markup for the flip counter (intro overlay)
        MentellCompanion.proof(el)        -> fill an element with the flip counter
        MentellCompanion.story(el)        -> mount the paywall story before el
        MentellCompanion.tracker(o)       -> draw the freedom panel; o = {logs, today:'YYYY-MM-DD', mount:el}
   Scroll-craft rules followed: real numbers only, motion on transform/opacity, one green accent,
   no emoji, no scroll cue, reduced-motion gets a still, readable state.
   ===================================================================== */
(function () {
  'use strict';
  if (window.MentellCompanion) return;
  var me = document.currentScript;
  var LANG = (me && me.getAttribute('data-lang')) || 'ta';
  var CFG = window.MENTELL_CONFIG || {};
  var reduced = false; try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n, a) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n, a); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function bold(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- words ---------- */
  var W = {
    ta: {
      buyers: 'November maasam mattum **150+ per** nambi vaanginaanga.',
      storyH: '₹99-la Kuruvi eppadi free aagum',
      beats: [
        'Naal 1: save panna amount podunga, tap. Oru cage kambi udaiyum.',
        'Selavum log pannunga. Oru naal-la save + selavu = full bar.',
        'Oru naal miss pannina Kuruvi-ku dhaan kashtam: kambi thirumba varum, cage irukkum.',
        '30 naal log pannunga: cage thirakkum, Kuruvi parakkum. Unga EMI-free date kitta varum.'
      ],
      demoAmt: '₹50', saved: 'Save', spent: 'Selavu', missedTag: 'Miss',
      title: 'Kuruvi-yoda viduthalai',
      day: function (d) { return d + ' / 30 naal'; },
      stats: function (l, m) { return l + ' naal log · ' + m + ' miss'; },
      left: function (h, m) { return 'Inniku log panna innum ' + h + 'h ' + m + 'm'; },
      none: 'Inniku innum edhuvum log pannala. Kuruvi wait pannudhu.',
      risk: 'Inniku miss aanaa nadu raathiri Kuruvi paadhi bar izhakkum.',
      halfMood: 'Inniku paadhi bar. Meedhi paadhi-kaaga Kuruvi wait pannudhu.',
      late: 'Kuruvi wait pannudhu. Inniku mudiya 3 mani neram kooda illa.',
      half: 'Innoru entry (selavu illa save) podunga, inniku full bar aagum.',
      full: 'Inniku full bar. Kuruvi romba happy.',
      missed1: 'Nethu miss aachu. Kuruvi paadhi bar izhandhuchu, cage irukkiduchu.',
      missedN: function (n) { return 'Indha 30 naal-la ' + n + ' naal miss. Cage innum irukkam.'; },
      fix: 'Nethu-a ippo log panni thirumba vaangunga',
      free: 'Kuruvi free! 30 naal mudinjudhu. Thodarndhu log pannunga.',
      legend: ['Full', 'Paadhi', 'Miss'],
      rule: 'Oru naal-la save + selavu rendum = full bar. Onnu mattum = paadhi. Miss panna paadhi bar pochu.',
      gain: 'Oru kambi udanjuchu!', lost: 'Oru kambi thirumba vandhuchu'
    },
    en: {
      buyers: 'Trusted and bought by **150+ buyers** in November alone.',
      storyH: 'How ₹99 frees Kuruvi',
      beats: [
        'Day 1: type what you saved, tap. One cage bar breaks.',
        'Log your spends too. Saved + spent in a day fills the whole bar.',
        'Skip a day and Kuruvi pays for it: a bar comes back, the cage closes in.',
        '30 days of logging: the cage opens, Kuruvi flies free and your EMI-free date moves closer.'
      ],
      demoAmt: '₹50', saved: 'Saved', spent: 'Spent', missedTag: 'Missed',
      title: 'Kuruvi’s freedom',
      day: function (d) { return 'Day ' + d + ' of 30'; },
      stats: function (l, m) { return l + ' days logged · ' + m + ' missed'; },
      left: function (h, m) { return h + 'h ' + m + 'm left to log today'; },
      none: 'Nothing logged yet today. Kuruvi is waiting.',
      risk: 'Miss today and Kuruvi loses half a bar at midnight.',
      halfMood: 'Half a bar today. Kuruvi is waiting for the other half.',
      late: 'Kuruvi is waiting. Less than 3 hours before today is lost.',
      half: 'One more entry today (a spend or a saving) makes it a full bar.',
      full: 'Full bar today. Kuruvi felt that.',
      missed1: 'Yesterday was missed. Kuruvi lost half a bar and the cage closed in.',
      missedN: function (n) { return n + ' days missed in these 30. The cage is tighter.'; },
      fix: 'Log yesterday now and win it back',
      free: 'Kuruvi is free! 30 days done. Keep logging to keep it that way.',
      legend: ['Full', 'Half', 'Missed'],
      rule: 'Saved + spent in a day = full bar. Only one = half. A missed day costs half a bar.',
      gain: 'A bar just broke!', lost: 'A bar came back'
    },
    hi: {
      buyers: 'सिर्फ़ नवंबर में **150+ ख़रीदारों** ने भरोसा करके लिया।',
      storyH: '₹99 से कुरुवी कैसे आज़ाद होगी',
      beats: [
        'दिन 1: जो बचाया वो लिखें, टैप करें। पिंजरे की एक सलाख टूटती है।',
        'खर्च भी लिखें। एक दिन में बचत + खर्च = पूरी पट्टी।',
        'एक दिन छोड़ा तो कुरुवी को सज़ा: सलाख वापस आती है, पिंजरा कसता है।',
        '30 दिन लिखिए: पिंजरा खुलता है, कुरुवी उड़ जाती है, और आपकी EMI-मुक्त तारीख पास आती है।'
      ],
      demoAmt: '₹50', saved: 'बचाया', spent: 'खर्च', missedTag: 'छूटा',
      title: 'कुरुवी की आज़ादी',
      day: function (d) { return 'दिन ' + d + ' / 30'; },
      stats: function (l, m) { return l + ' दिन लिखा · ' + m + ' छूटे'; },
      left: function (h, m) { return 'आज लिखने के लिए ' + h + 'घं ' + m + 'मि बचे'; },
      none: 'आज अभी तक कुछ नहीं लिखा। कुरुवी इंतज़ार कर रही है।',
      risk: 'आज छूटा तो आधी रात को कुरुवी आधी पट्टी खो देगी।',
      halfMood: 'आज आधी पट्टी। कुरुवी बाकी आधी का इंतज़ार कर रही है।',
      late: 'कुरुवी इंतज़ार कर रही है। आज खत्म होने में 3 घंटे से कम।',
      half: 'एक और एंट्री (खर्च या बचत) लिखें, आज पूरी पट्टी होगी।',
      full: 'आज पूरी पट्टी। कुरुवी बहुत खुश है।',
      missed1: 'कल छूट गया। कुरुवी ने आधी पट्टी खोई, पिंजरा कस गया।',
      missedN: function (n) { return 'इन 30 दिनों में ' + n + ' दिन छूटे। पिंजरा और कसा है।'; },
      fix: 'कल का अभी लिखें और वापस पाएँ',
      free: 'कुरुवी आज़ाद! 30 दिन पूरे। लिखते रहिए।',
      legend: ['पूरा', 'आधा', 'छूटा'],
      rule: 'एक दिन में बचत + खर्च = पूरी पट्टी। एक = आधी। छूटा दिन = आधी पट्टी कम।',
      gain: 'एक सलाख टूटी!', lost: 'एक सलाख वापस आई'
    }
  };
  var T = W[LANG] || W.ta;

  /* ---------- styles ---------- */
  var INK = '#2A231D', PAPER = '#F4EEE3', GREEN = '#2E6B4A', BRASS = '#A8823E';
  var CSS = '' +
    /* flip counter */
    '.mc-proof{display:flex;align-items:center;gap:12px;margin:0 0 18px;text-align:left}' +
    '.mc-flip{display:flex;gap:3px;flex:none;font-family:var(--f,Archivo,system-ui,sans-serif);font-weight:800;font-stretch:75%;font-size:40px;line-height:1}' +
    '.mc-d{position:relative;width:.66em;height:1.12em;perspective:240px;color:' + PAPER + ';background:' + INK + '}' +
    '.mc-d>i{position:absolute;left:0;right:0;height:50%;overflow:hidden;background:' + INK + ';backface-visibility:hidden}' +
    '.mc-d>i>s{display:block;height:1.12em;line-height:1.12em;text-align:center;text-decoration:none}' +
    '.mc-d .u,.mc-d .fu{top:0;transform-origin:50% 100%}' +
    '.mc-d .l,.mc-d .fl{bottom:0;transform-origin:50% 0}' +
    '.mc-d .l>s,.mc-d .fl>s{margin-top:-.56em}' +
    '.mc-d .fu{z-index:2}.mc-d .fl{z-index:2;transform:rotateX(90deg)}' +
    '.mc-d:after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;margin-top:-.5px;background:rgba(0,0,0,.55);z-index:3}' +
    '.mc-plus{align-self:center;margin-left:2px;color:' + GREEN + ';font-size:.9em;transform:scale(0);transition:transform .45s cubic-bezier(.2,1.6,.4,1)}' +
    '.mc-proof.done .mc-plus{transform:scale(1)}' +
    '.mc-proof.done.tick .mc-plus{animation:mcTick 3.2s ease-in-out infinite}' +
    '@keyframes mcTick{0%,80%,100%{transform:scale(1)}88%{transform:scale(1.35)}}' +
    '.mc-words{margin:0;font-size:15px;line-height:1.35;max-width:26ch}.mc-words b{font-weight:800}' +
    '.mc-words small{display:block;color:var(--muted,#7A6F64);font-size:13px;margin-top:2px}' +
    '.mc-dark .mc-d,.mc-dark .mc-d>i{background:' + PAPER + ';color:' + INK + '}' +
    '.mc-dark .mc-d:after{background:rgba(42,35,29,.45)}' +
    '.mc-dark .mc-plus{color:#5FD19B}.mc-dark .mc-words{color:rgba(244,238,227,.9)}.mc-dark .mc-words b{color:' + PAPER + '}' +
    '.mc-proof[hidden]{display:none}.mc-host{display:block}.mc-host>i{display:none}' +
    '.mc-host .mc-d>i{width:auto;height:50%;margin:0;border-radius:0;box-shadow:none;background:' + INK + '}' +   /* the page styles .proof i as a dot */
    /* cage (shared by story + tracker) */
    '.mc-cage{position:relative;width:132px;height:156px;flex:none;transition:transform .6s cubic-bezier(.3,1.4,.5,1)}' +
    '.mc-cage .mc-dome{position:absolute;left:6px;right:6px;top:0;height:46px;border:3px solid ' + BRASS + ';border-bottom:0;border-radius:60px 60px 0 0}' +
    '.mc-cage .mc-ring{position:absolute;left:50%;top:-12px;width:14px;height:14px;margin-left:-7px;border:3px solid ' + BRASS + ';border-radius:50%}' +
    '.mc-cage .mc-base{position:absolute;left:0;right:0;bottom:0;height:12px;background:' + BRASS + '}' +
    '.mc-cage .mc-rim{position:absolute;left:6px;right:6px;top:44px;height:4px;background:' + BRASS + '}' +
    '.mc-cage .mc-bars{position:absolute;left:10px;right:10px;top:46px;bottom:12px;z-index:3}' +
    '.mc-cage .mc-k{position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;background:' + BRASS + ';transition:transform .7s cubic-bezier(.5,0,.75,.4),opacity .7s,width .4s}' +
    '.mc-cage .mc-k.gone{transform:translate(18px,80px) rotate(38deg);opacity:0}' +
    '.mc-cage.tight{transform:scaleX(.84)}.mc-cage.tight .mc-k{width:5px;background:#7E6230}' +
    '.mc-cage .mc-door{position:absolute;left:14px;bottom:12px;width:30px;height:46px;border:3px solid ' + BRASS + ';border-bottom:0;transform-origin:0 50%;transition:transform .8s cubic-bezier(.3,1.4,.5,1);z-index:1}' +
    '.mc-cage.open .mc-door{transform:perspective(200px) rotateY(-70deg)}' +
    '.mc-bird{position:absolute;left:50%;bottom:12px;width:56px;height:90px;margin-left:-28px;z-index:2;background:url(/kuruvi/perch.webp) 0 0/1848px 90px no-repeat;transition:filter .6s,transform .6s}' +
    '.mc-bird.live{animation:mcPerch 3.6s steps(32) infinite alternate}' +
    '@keyframes mcPerch{to{background-position:-1792px 0}}' +
    '.mc-cage.sad .mc-bird{filter:grayscale(.75) brightness(.85);transform:translateY(6px) scale(.94)}' +
    '.mc-bird.top{transform:translate(34px,-112px)}' +
    '.mc-bird.fly{width:80px;height:80px;margin-left:-40px;background:url(/kuruvi/fly.webp) 0 0/1440px 80px no-repeat;animation:mcFly .6s steps(17) infinite}' +
    '@keyframes mcFly{to{background-position:-1360px 0}}' +
    '.mc-bird.out{transition:transform 1.6s cubic-bezier(.4,0,.2,1),opacity 1.6s;transform:translate(150px,-170px) scale(.7);opacity:0}' +
    '.mc-pop{position:absolute;left:50%;top:30px;transform:translateX(-50%);font-weight:800;font-size:15px;white-space:nowrap;color:' + GREEN + ';pointer-events:none;opacity:0;z-index:4}' +
    '.mc-pop.bad{color:#A8432F}' +
    '.mc-pop.on{animation:mcPop 1.4s ease-out}' +
    '@keyframes mcPop{0%{opacity:0;transform:translate(-50%,8px)}15%{opacity:1;transform:translate(-50%,0)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-22px)}}' +
    /* 30-day freedom bar */
    '.mc-segs{display:grid;grid-template-columns:repeat(30,1fr);gap:2px;height:22px;margin:0}' +
    '.mc-seg{position:relative;background:var(--surface,#EADFCC);overflow:hidden}' +
    '.mc-seg:before{content:"";position:absolute;left:0;right:0;bottom:0;height:0;background:' + GREEN + ';transition:height .5s cubic-bezier(.3,1.4,.5,1)}' +
    '.mc-seg.half:before{height:50%}.mc-seg.full:before{height:100%}' +
    '.mc-seg.miss{background:' + INK + '}.mc-seg.miss:after{content:"";position:absolute;left:50%;top:-2px;bottom:-2px;width:2px;background:#A8432F;transform:rotate(30deg)}' +
    '.mc-seg.today{outline:2px solid ' + INK + ';outline-offset:1px}' +
    '.mc-seg.today.empty{animation:mcBlink 1.2s steps(2) infinite}' +
    '@keyframes mcBlink{50%{background:' + INK + '}}' +
    '.mc-seg.pop{animation:mcSegPop .6s cubic-bezier(.3,1.6,.5,1)}' +
    '@keyframes mcSegPop{0%{transform:scaleY(1)}40%{transform:scaleY(1.5)}100%{transform:scaleY(1)}}' +
    /* paywall story */
    '.mc-story{margin:6px 0 20px;padding:16px 14px 14px;background:var(--surface,#EADFCC);border:2px solid ' + INK + '}' +
    '.mc-story h3{margin:0 0 12px;font-weight:800;font-stretch:75%;font-size:26px;line-height:1;letter-spacing:-.01em}' +
    '.mc-scene{display:flex;align-items:flex-end;gap:14px;justify-content:center;margin:0 0 14px}' +
    '.mc-phone{position:relative;width:132px;padding:10px;background:' + PAPER + ';border:2px solid ' + INK + '}' +
    '.mc-phone .mc-amt{font-weight:800;font-size:22px;padding:6px 8px;border:1.5px solid ' + INK + ';margin:0 0 8px;background:#fff}' +
    '.mc-phone .b{display:block;width:100%;text-align:center;padding:8px 0;margin:0 0 6px;border:0;font:inherit;font-weight:800;font-size:14px;color:#fff;background:' + GREEN + ';transition:transform .15s}' +
    '.mc-phone .b.sp{background:' + INK + ';margin:0}' +
    '.mc-phone .b.press{transform:scale(.92)}' +
    '.mc-phone .finger{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:rgba(42,35,29,.35);border:2px solid ' + INK + ';left:80%;top:120%;opacity:0;transition:left .5s cubic-bezier(.4,0,.2,1),top .5s cubic-bezier(.4,0,.2,1),opacity .3s,transform .15s;z-index:3}' +
    '.mc-phone .finger.tap{transform:scale(.7)}' +
    '.mc-phone.off{opacity:.45;transition:opacity .4s}' +
    '.mc-cap{min-height:3.9em;margin:10px 0 8px;font-size:16px;line-height:1.3;font-weight:600}' +
    '.mc-dots{display:flex;gap:6px}' +
    '.mc-dots button{appearance:none;border:0;padding:0;width:28px;height:6px;background:rgba(42,35,29,.22);cursor:pointer;position:relative}' +
    '.mc-dots button:before{content:"";position:absolute;left:0;right:0;top:-10px;bottom:-10px}' +
    '.mc-dots button[aria-current="true"]{background:' + INK + '}' +
    '.mc-legend{display:flex;gap:14px;margin:8px 0 0;font-size:12px;color:var(--muted,#7A6F64)}' +
    '.mc-legend i{display:inline-block;width:10px;height:10px;margin-right:5px;vertical-align:-1px;background:' + GREEN + '}' +
    '.mc-legend i.h{background:linear-gradient(to top,' + GREEN + ' 50%,var(--surface,#EADFCC) 50%);outline:1px solid rgba(42,35,29,.2)}' +
    '.mc-legend i.m{background:' + INK + '}' +
    /* tracker freedom panel */
    '.mc-free{margin:4px 0 18px;padding:14px 14px 12px;border:2px solid ' + INK + ';background:' + PAPER + '}' +
    '.mc-free-top{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin:0 0 4px}' +
    '.mc-free-top h3{margin:0;font-size:15px;font-weight:700}' +
    '.mc-pct{font-weight:800;font-stretch:75%;font-size:52px;line-height:.9;letter-spacing:-.02em}' +
    '.mc-pct small{font-size:24px}' +
    '.mc-free-mid{display:flex;align-items:center;gap:14px;margin:20px 0 12px}' +
    '.mc-free .t-fast{margin:12px 0 0}' +
    '.mc-free-mid .mc-cage{transform-origin:50% 100%}' +
    '.mc-free-say{flex:1;min-width:0}' +
    '.mc-free-say p{margin:0 0 6px;font-size:15px;line-height:1.35;font-weight:600}' +
    '.mc-free-say .mc-meta{font-size:13px;font-weight:500;color:var(--muted,#7A6F64)}' +
    '.mc-alarm{display:flex;gap:10px;align-items:center;margin:12px 0 0;padding:12px;background:' + INK + ';color:' + PAPER + '}' +
    '.mc-alarm svg{flex:none;width:26px;height:26px}' +
    '.mc-alarm b{display:block;font-size:17px;font-variant-numeric:tabular-nums}' +
    '.mc-alarm span{font-size:14px;line-height:1.3;opacity:.9}' +
    '.mc-alarm.late{animation:mcShake 4s ease-in-out infinite}' +
    '.mc-alarm.ok{background:' + GREEN + '}' +
    '@keyframes mcShake{0%,90%,100%{transform:none}92%{transform:translateX(-5px)}94%{transform:translateX(5px)}96%{transform:translateX(-3px)}98%{transform:translateX(2px)}}' +
    '.mc-fix{display:block;width:100%;margin:10px 0 0;padding:12px;border:2px solid ' + INK + ';background:transparent;color:' + INK + ';font:inherit;font-weight:800;font-size:15px;cursor:pointer;min-height:48px}' +
    '.mc-rule{margin:8px 0 0;font-size:12px;line-height:1.35;color:var(--muted,#7A6F64)}' +
    '@media (prefers-reduced-motion:reduce){.mc-bird.live,.mc-bird.fly,.mc-alarm.late,.mc-seg.today.empty,.mc-proof.done.tick .mc-plus{animation:none}.mc-cage,.mc-cage .bar,.mc-seg:before{transition:none}}';
  function css() { if (document.getElementById('mcCss')) return; var s = document.createElement('style'); s.id = 'mcCss'; s.textContent = CSS; document.head.appendChild(s); }

  /* ================= 1. flip counter ================= */
  var SC = CFG.salesCount || { n: 150 };
  var COUNT = Math.max(0, +SC.n || 0);
  function words() { var w = (SC.words && SC.words[LANG]) || T.buyers; return bold(w); }
  function digitHTML(ch) { var s = '<s>' + ch + '</s>'; return '<span class="mc-d" data-v="' + ch + '"><i class="u">' + s + '</i><i class="l">' + s + '</i><i class="fu">' + s + '</i><i class="fl">' + s + '</i></span>'; }
  function proofHTML(dark) {
    if (!COUNT) return '';
    var n = String(COUNT), d = '';
    for (var i = 0; i < n.length; i++) d += digitHTML('0');
    return '<div class="mc-proof' + (dark ? ' mc-dark' : '') + '" data-mc-n="' + n + '" role="img" aria-label="' + esc(COUNT + '+ ' + String((SC.words && SC.words[LANG]) || T.buyers).replace(/\*\*/g, '')) + '">' +
      '<div class="mc-flip" aria-hidden="true">' + d + '<span class="mc-plus">+</span></div><p class="mc-words" aria-hidden="true"><span>' + words() + '</span></p></div>';
  }
  function setDigit(el, v, animate) {
    var old = el.getAttribute('data-v'); if (old === v) return;
    el.setAttribute('data-v', v);
    var u = el.querySelector('.u s'), l = el.querySelector('.l s'), fu = el.querySelector('.fu'), fl = el.querySelector('.fl');
    if (!animate || !fu.animate) { u.textContent = l.textContent = fu.firstChild.textContent = fl.firstChild.textContent = v; return; }
    u.textContent = v;                       // new number waits behind the top flap
    fu.firstChild.textContent = old;         // the top flap still shows the old one and falls
    fl.firstChild.textContent = v;           // the bottom flap brings the new one down
    l.textContent = old;
    fu.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
    fl.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: 110, delay: 110, easing: 'ease-out', fill: 'forwards' })
      .finished.then(function () { l.textContent = v; fu.firstChild.textContent = v; }).catch(function () {});
  }
  function runFlip(box) {
    if (!box || box.__mc) return; box.__mc = 1;
    var ds = [].slice.call(box.querySelectorAll('.mc-d')), target = box.getAttribute('data-mc-n');
    function show(n, anim) { var s = String(n); while (s.length < target.length) s = '0' + s; ds.forEach(function (d, i) { setDigit(d, s[i], anim); }); }
    function finish() { show(+target, false); box.classList.add('done'); setTimeout(function () { box.classList.add('tick'); }, 600); }
    if (reduced) return finish();
    var steps = 24, i = 0, N = +target;
    (function step() {
      i++; var t = i / steps, e = 1 - Math.pow(1 - t, 3);   // fast at first, settling on the real number
      show(Math.round(N * e), true);
      if (i < steps) setTimeout(step, 40 + 120 * t * t); else setTimeout(function () { box.classList.add('done'); sfx('clink'); setTimeout(function () { box.classList.add('tick'); }, 600); }, 260);
    })();
  }
  function whenSeen(el, fn) {
    if (!('IntersectionObserver' in window)) return fn();
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && e.intersectionRatio > .4) { io.disconnect(); fn(); } }); }, { threshold: [0, .4, .8] });
    io.observe(el);
  }
  function arm(root) {
    [].slice.call((root || document).querySelectorAll('.mc-proof')).forEach(function (b) {
      if (b.__armed) return; b.__armed = 1;
      whenSeen(b, function () { setTimeout(function () { runFlip(b); }, 250); });
    });
  }
  /* fills a [data-proof] element; keeps any live "this week" line the page adds after */
  function proof(el) {
    if (!el) return;
    if (!COUNT) return false;
    css();
    var live = [].slice.call(el.querySelectorAll('small'));   // the page's live "this week" line, if it came first
    el.innerHTML = proofHTML(false); el.hidden = false; el.classList.add('mc-host');
    var sp = el.querySelector('.mc-words span'); live.forEach(function (x) { sp.appendChild(x); });
    arm(el);
    return true;
  }

  /* ================= 2. paywall story ================= */
  var NB = 7;   // cage bars
  function cageHTML() {
    var b = ''; for (var i = 0; i < NB; i++) b += '<i class="mc-k" style="left:' + ((i + .5) / NB * 100).toFixed(2) + '%"></i>';
    return '<div class="mc-cage"><i class="mc-ring"></i><i class="mc-dome"></i><i class="mc-rim"></i><div class="mc-bars">' + b + '</div><i class="mc-door"></i><i class="mc-bird live"></i><i class="mc-base"></i><span class="mc-pop"></span></div>';
  }
  function segsHTML() { var s = ''; for (var i = 0; i < 30; i++) s += '<i class="mc-seg"></i>'; return '<div class="mc-segs" aria-hidden="true">' + s + '</div>'; }
  function story(before) {
    if (!before || document.querySelector('.mc-story')) return;
    css();
    var box = document.createElement('div'); box.className = 'mc-story';
    box.setAttribute('role', 'region'); box.setAttribute('aria-label', T.storyH);
    var dots = ''; for (var i = 0; i < 4; i++) dots += '<button type="button" aria-label="' + (i + 1) + '/4"></button>';
    box.innerHTML = '<h3>' + esc(T.storyH) + '</h3>' +
      '<div class="mc-scene" aria-hidden="true">' + cageHTML() +
      '<div class="mc-phone"><div class="mc-amt">' + T.demoAmt + '</div><span class="b">' + esc(T.saved) + '</span><span class="b sp">' + esc(T.spent) + '</span><i class="finger"></i></div></div>' +
      segsHTML() +
      '<div class="mc-legend" aria-hidden="true"><span><i></i>' + esc(T.legend[0]) + '</span><span><i class="h"></i>' + esc(T.legend[1]) + '</span><span><i class="m"></i>' + esc(T.legend[2]) + '</span></div>' +
      '<p class="mc-cap" aria-live="off"></p><div class="mc-dots">' + dots + '</div>';
    before.parentNode.insertBefore(box, before);
    var cage = box.querySelector('.mc-cage'), bars = [].slice.call(box.querySelectorAll('.mc-k')), bird = box.querySelector('.mc-bird'),
      segs = [].slice.call(box.querySelectorAll('.mc-seg')), cap = box.querySelector('.mc-cap'), phone = box.querySelector('.mc-phone'),
      finger = box.querySelector('.finger'), btnS = phone.querySelector('.b'), btnP = phone.querySelector('.b.sp'), pop = box.querySelector('.mc-pop'),
      dotB = [].slice.call(box.querySelectorAll('.mc-dots button'));
    var run = 0, beat = 0, seen = false, playing = false;

    function reset() {
      bars.forEach(function (b) { b.classList.remove('gone'); });
      segs.forEach(function (s) { s.className = 'mc-seg'; });
      cage.classList.remove('tight', 'sad', 'open');
      bird.className = 'mc-bird live'; bird.style.cssText = '';
      phone.classList.remove('off'); finger.style.opacity = 0;
    }
    function caption(i) { beat = i; cap.textContent = T.beats[i]; dotB.forEach(function (d, k) { d.setAttribute('aria-current', String(k === i)); }); }
    function popTxt(t, bad) { pop.textContent = t; pop.classList.toggle('bad', !!bad); pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on'); }
    function tap(btn) {
      var r = btn.getBoundingClientRect(), p = phone.getBoundingClientRect();
      finger.style.opacity = 1; finger.style.left = (r.left - p.left + r.width * .7) + 'px'; finger.style.top = (r.top - p.top + r.height / 2) + 'px';
      return sleep(550).then(function () { finger.classList.add('tap'); btn.classList.add('press'); return sleep(160); })
        .then(function () { finger.classList.remove('tap'); btn.classList.remove('press'); });
    }
    function breakBar(i) { if (bars[i]) bars[i].classList.add('gone'); sfx('clink'); }
    /* the four beats; each checks `my` so a tap on a dot cancels the running one cleanly */
    function play(from) {
      var my = ++run; playing = true;
      function alive() { return my === run; }
      reset();
      var seq = Promise.resolve();
      if (from > 0) {   // jump: show the state the earlier beats leave behind
        segs[0].classList.add('full'); breakBar(0); breakBar(1);
        if (from > 1) { segs[1].classList.add('miss'); bars[1].classList.remove('gone'); cage.classList.add('tight', 'sad'); }
      }
      if (from <= 0) seq = seq.then(function () {
        caption(0); return sleep(700);
      }).then(function () { if (!alive()) throw 0; return tap(btnS); })
        .then(function () { if (!alive()) throw 0; segs[0].classList.add('half', 'pop'); breakBar(0); popTxt('+' + T.demoAmt); sfx('chirp', 2); return sleep(1900); });
      if (from <= 1) seq = seq.then(function () {
        if (!alive()) throw 0; caption(1); return sleep(600);
      }).then(function () { if (!alive()) throw 0; return tap(btnP); })
        .then(function () { if (!alive()) throw 0; segs[0].classList.remove('pop'); segs[0].classList.add('full'); void segs[0].offsetWidth; segs[0].classList.add('pop'); breakBar(1); popTxt(T.gain); return sleep(2200); });
      if (from <= 2) seq = seq.then(function () {
        if (!alive()) throw 0; caption(2); phone.classList.add('off'); finger.style.opacity = 0; return sleep(900);
      }).then(function () {
        if (!alive()) throw 0; segs[1].classList.add('miss', 'pop'); bars[1].classList.remove('gone'); cage.classList.add('tight', 'sad'); popTxt(T.lost, true); sfx('peep', 2); return sleep(2800);
      });
      seq = seq.then(function () {
        if (!alive()) throw 0; caption(3); phone.classList.remove('off'); cage.classList.remove('tight', 'sad');
        var k = 2, j = 0;
        return new Promise(function (res) {
          (function fill() {
            if (!alive()) return res();
            if (k < 30) { segs[k].classList.add('full'); k++; if (k % 4 === 0 && j < NB) breakBar(j++); setTimeout(fill, 70); }
            else { bars.forEach(function (b) { b.classList.add('gone'); }); res(); }
          })();
        });
      }).then(function () {
        if (!alive()) throw 0; cage.classList.add('open'); sfx('unlock'); return sleep(500);
      }).then(function () {
        if (!alive()) throw 0; bird.className = 'mc-bird fly'; sfx('song'); void bird.offsetWidth; bird.classList.add('out'); return sleep(3200);
      }).then(function () { if (alive()) play(0); }).catch(function () {});
    }
    function still() {   // reduced motion: the end state and every beat as text
      reset(); segs.forEach(function (s, i) { s.classList.add(i === 1 ? 'miss' : 'full'); });
      bars.forEach(function (b) { b.classList.add('gone'); }); cage.classList.add('open');
      cap.innerHTML = T.beats.map(esc).join('<br>'); box.querySelector('.mc-dots').hidden = true;
    }
    dotB.forEach(function (d, i) { d.addEventListener('click', function () { track('mc_story_dot', { beat: i + 1 }); play(i); }); });
    if (reduced) { still(); return; }
    caption(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !playing) { if (!seen) { seen = true; track('mc_story_view'); } play(0); }
          else if (!e.isIntersecting && playing) { run++; playing = false; }   // pause off screen
        });
      }, { threshold: .35 }).observe(box);
    } else play(0);
  }

  /* ================= 3. tracker freedom panel ================= */
  var BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  function dnum(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5; }
  function dstr(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  var panel = null, last = null, timer = null;
  function compute(logs, today) {
    var by = {}, first = null;
    (logs || []).forEach(function (l) {
      if (!l || !l.date) return; var d = String(l.date).slice(0, 10);
      var o = by[d] = by[d] || { save: 0, spend: 0, n: 0 };
      o[l.kind === 'spend' ? 'spend' : 'save']++; o.n++;
      if (!first || d < first) first = d;
    });
    var t = dnum(today);
    var st = lsGet('mc_start'); if (!/^\d{4}-\d{2}-\d{2}$/.test(st || '')) st = null;
    var start = first && (!st || first < st) ? first : (st || today);
    if (start > today) start = today;
    if (start !== st) lsSet('mc_start', start);
    var since = t - dnum(start), cyc = Math.floor(since / 30), c0 = dnum(start) + cyc * 30;   // a new 30-day cycle every 30 days
    var dayIdx = t - c0, cells = [], pts = 0, logged = 0, missed = 0;
    for (var i = 0; i < 30; i++) {
      var d = dstr(c0 + i), o = by[d], st2;
      if (i > dayIdx) st2 = 'future';
      else if (o && (o.n >= 3 || (o.save && o.spend))) { st2 = 'full'; pts += 1; logged++; }
      else if (o) { st2 = 'half'; pts += .5; logged++; }
      else if (i < dayIdx) { st2 = 'miss'; pts -= .5; missed++; }
      else st2 = 'empty';
      cells.push(st2);
    }
    var yd = dayIdx > 0 ? cells[dayIdx - 1] : null;
    return { cells: cells, day: dayIdx + 1, pts: Math.max(0, pts), pct: Math.max(0, Math.min(1, pts / 30)), logged: logged, missed: missed,
      todayState: cells[dayIdx], yesterdayMissed: yd === 'miss', cycle: cyc };
  }
  function msLeftIST() { var n = Date.now() + 5.5 * 3600e3, end = (Math.floor(n / 864e5) + 1) * 864e5; return end - n; }
  function tracker(o) {
    o = o || {};
    var host = o.mount; if (!host) return;
    css();
    if (!panel || !panel.isConnected) {
      panel = document.createElement('div'); panel.className = 'mc-free'; panel.setAttribute('aria-live', 'polite');
      panel.innerHTML = '<div class="mc-free-top"><h3>' + esc(T.title) + '</h3><div class="mc-pct"><span>0</span><small>%</small></div></div>' +
        '<div class="mc-free-mid">' + cageHTML() + '<div class="mc-free-say"><p class="mc-msg"></p><span class="mc-meta"></span></div></div>' +
        segsHTML() +
        '<div class="mc-legend" aria-hidden="true"><span><i></i>' + esc(T.legend[0]) + '</span><span><i class="h"></i>' + esc(T.legend[1]) + '</span><span><i class="m"></i>' + esc(T.legend[2]) + '</span></div>' +
        '<div class="mc-alarm" hidden></div><button type="button" class="mc-fix" hidden>' + esc(T.fix) + '</button>' +
        '<p class="mc-rule">' + esc(T.rule) + '</p>';
      host.parentNode.insertBefore(panel, host);
      var fast = document.getElementById('tFast');   // the one-line logger sits right under the countdown
      if (fast) panel.insertBefore(fast, panel.querySelector('.mc-fix'));
      panel.querySelector('.mc-fix').addEventListener('click', function () {
        track('mc_fix_yesterday'); document.dispatchEvent(new CustomEvent('mentell:log-yesterday'));
      });
    }
    var s = compute(o.logs, o.today), P = panel;
    var cage = P.querySelector('.mc-cage'), bars = [].slice.call(P.querySelectorAll('.mc-k')), bird = P.querySelector('.mc-bird');
    var keep = Math.round(NB * (1 - s.pct));             // bars still standing
    bars.forEach(function (b, i) { b.classList.toggle('gone', i >= keep); });
    var free = s.pct >= 1;
    cage.classList.toggle('open', free);
    cage.classList.toggle('sad', !free && s.todayState === 'empty');   // happy again the moment today is logged
    cage.classList.toggle('tight', !free && s.missed > 0);
    cage.style.transform = !free && s.missed > 1 ? 'scaleX(' + Math.max(.72, .84 - (s.missed - 1) * .03).toFixed(2) + ')' : '';
    bird.className = 'mc-bird live' + (free ? ' top' : '');
    P.querySelector('.mc-pct span').textContent = Math.round(s.pct * 100);
    var segs = [].slice.call(P.querySelectorAll('.mc-seg'));
    segs.forEach(function (g, i) { var c = s.cells[i]; g.className = 'mc-seg' + (c === 'future' ? '' : ' ' + c) + (i === s.day - 1 ? ' today' : '') + (i === s.day - 1 && c === 'empty' ? ' empty' : ''); });
    var msg = free ? T.free : s.todayState === 'full' ? T.full : s.todayState === 'half' ? T.halfMood : s.yesterdayMissed ? T.missed1 : s.missed > 1 ? T.missedN(s.missed) : T.none;
    P.querySelector('.mc-msg').textContent = msg;
    P.querySelector('.mc-meta').textContent = T.day(s.day) + ' · ' + T.stats(s.logged, s.missed);
    P.querySelector('.mc-fix').hidden = !s.yesterdayMissed;
    /* the countdown: only while today is still empty */
    var al = P.querySelector('.mc-alarm');
    clearInterval(timer);
    function tick() {
      var ms = msLeftIST(), h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3);
      al.hidden = false;
      if (s.todayState === 'empty' && !free) {
        al.className = 'mc-alarm' + (h < 3 ? ' late' : '');
        al.innerHTML = BELL + '<div><b>' + esc(T.left(h, m)) + '</b><span>' + esc(h < 3 ? T.late + ' ' + T.risk : T.risk) + '</span></div>';
      } else if (s.todayState === 'half') {
        al.className = 'mc-alarm';
        al.innerHTML = BELL + '<div><b>' + esc(T.left(h, m)) + '</b><span>' + esc(T.half) + '</span></div>';
      } else al.hidden = true;
    }
    tick(); timer = setInterval(tick, 30000);
    /* moments: a bar breaks / comes back since the last draw */
    var key = s.cycle + ':' + s.pts;
    if (last && last.cycle === s.cycle && !reduced) {
      var pop = P.querySelector('.mc-pop');
      if (s.pts > last.pts) {
        pop.textContent = T.gain; pop.classList.remove('bad', 'on'); void pop.offsetWidth; pop.classList.add('on');
        var g = segs[s.day - 1]; if (g) { g.classList.remove('pop'); void g.offsetWidth; g.classList.add('pop'); }
        if (keep < last.keep) sfx('clink');
      }
    }
    var prevStored = lsGet('mc_seen');
    if (!last && prevStored) {   // first draw today: tell them what changed while they were away
      var p = prevStored.split(':');
      if (+p[0] === s.cycle && s.pts < +p[1] && !reduced) {
        var pop2 = P.querySelector('.mc-pop'); pop2.textContent = T.lost; pop2.classList.add('bad'); void pop2.offsetWidth; pop2.classList.add('on'); sfx('peep', 2);
        track('mc_lost_bar', { missed: s.missed });
      }
    }
    lsSet('mc_seen', key);
    if (free && lsGet('mc_free') !== String(s.cycle)) { lsSet('mc_free', String(s.cycle)); track('mc_free'); try { if (window.Kuruvi && window.Kuruvi.cheer) window.Kuruvi.cheer(); } catch (e) {} sfx('song'); }
    last = { cycle: s.cycle, pts: s.pts, keep: keep };
    return s;
  }

  window.MentellCompanion = { v: 1, lang: LANG, proofHTML: proofHTML, proof: proof, arm: arm, story: story, tracker: tracker, _compute: compute };
  css();
  function boot() {
    css();
    var pw = document.getElementById('pwWhat');
    if (pw) story(pw);
    [].slice.call(document.querySelectorAll('[data-proof]')).forEach(proof);   // welcome + Rs99 screen
    arm(document);
    if (window.MC_TRK) tracker(window.MC_TRK);   // the tracker drew before this file loaded
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

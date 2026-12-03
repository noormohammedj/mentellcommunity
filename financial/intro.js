/* Mentell money pages: the Kuruvi room on the welcome screen (v8, 2 Dec 2026).
   Same look as the home page (Noor's marked reference): a hand-drawn phone on the left with Kuruvi
   locked in a brass EMI cage, the words and one yellow button on the right, a gear top right
   (language, sound), a wall and a red-oxide floor. Kuruvi chirps while caged. "Free me" brings the
   Mentell key: the padlock drops, the door opens, Kuruvi flies out singing, and the calculator opens.
   Art: /img/home (drawn by /tools/home-art). Chirps: /kuruvi/c1-c5.mp3 + MentellFriends.sfx.
   Browsers block sound until the visitor touches the page, so the first tap anywhere turns it on.
   Used by /financial/ (ta), /en/ and /hi/: <script src="/financial/intro.js?v=8" data-lang="ta" defer></script>
   Keeps the old contract: fires 'kuruvi:intro-done', clicks #next when freed, paid link, Skip, GA names. */
(function () {
  'use strict';
  var me = document.currentScript;
  var LANG = (me && me.dataset.lang) || 'ta';
  var A = '/img/home/';
  var T = {
    ta: { sub: 'Kuruvi maadhiri neengalum loan trap-la maatikiteengala? Veliya varalaam.', free: 'Kuruvi-a free pannunga', loop: 'Free pannu', goal: 'Kuruvi-yoda goal', freed: 'Kuruvi free aachu!',
      tap: 'Sound-ku tap pannunga', skip: 'Skip', sound: 'Kuruvi sound', on: 'On', off: 'Off', lang: 'Mozhi', caged: 'Kuruvi loan trap-la maatikichu', paid: '₹99 already pay panniteengala? Plan open pannunga' },
    en: { sub: 'Stuck in a loan trap like Kuruvi? Let\'s get you out.', free: 'Free Kuruvi', loop: 'Free me', goal: 'Kuruvi\'s goal', freed: 'Kuruvi is free!',
      tap: 'Tap for sound', skip: 'Skip', sound: 'Kuruvi sound', on: 'On', off: 'Off', lang: 'Language', caged: 'Kuruvi is stuck in the loan trap', paid: 'Already paid ₹99? Open my plan' },
    hi: { sub: 'क्या आप भी कुरुवी की तरह लोन के जाल में फँसे हैं? चलिए बाहर निकलें।', free: 'कुरुवी को आज़ाद करें', loop: 'आज़ाद करो', goal: 'कुरुवी का लक्ष्य', freed: 'कुरुवी आज़ाद है!',
      tap: 'आवाज़ के लिए टैप करें', skip: 'छोड़ें', sound: 'कुरुवी की आवाज़', on: 'चालू', off: 'बंद', lang: 'भाषा', caged: 'कुरुवी लोन के जाल में फँस गई', paid: '₹99 दे चुके हैं? अपना प्लान खोलें' }
  }[LANG] || (window.MENTELL_I18N || {}).intro || null;   // [v35] ja zh es fr de ar: /i18n/<lang>.js
  if (!T) return;
  // [v34] outside India: the page's price and currency (window.MENTELL_MONEY) instead of ₹
  var MM = window.MENTELL_MONEY && !window.MENTELL_MONEY.india ? window.MENTELL_MONEY : null;
  if (MM) T = Object.assign({}, T, { paid: String(T.paid).replace('₹99', MM.price) });

  function track(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, Object.assign({ page: 'financial', lang: LANG }, p || {})); } catch (e) {} }
  function sfx(n, a) { try { var F = window.MentellFriends; if (F && F.sfx) F.sfx(n, a); } catch (e) {} }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // [v30] social proof (mentell-config.js salesProof); [v31] /companion/companion.js draws it as flip digits
  var SP = ((window.MENTELL_CONFIG || {}).salesProof || {})[LANG] || '';
  if (MM) SP = SP.replace('₹99', MM.price);
  var PROOF = SP ? '<p class="kr-proof">' + esc(SP).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + '</p>' : '';
  var MC = window.MentellCompanion || null;
  // [v34] currency picker on the intro too (the welcome one sits under it, out of sight)
  var MMA = window.MENTELL_MONEY || null;
  var CURSEL = MMA && MMA.regions ? '<label class="kr-cur"><span>' + esc({ ta: 'Currency', en: 'Currency', hi: 'मुद्रा' }[LANG] || T.cur || 'Currency') + '</span><select aria-label="Currency">' +
    MMA.regions.map(function (r) { return '<option value="' + esc(r[0]) + '"' + (r[0] === MMA.region ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join('') + '</select></label>' : '';

  var CSS = '' +
    '.kr{position:fixed;inset:0;z-index:100;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch;opacity:1;transition:opacity .45s;color:var(--m-ink,#0B2545);font-family:var(--m-font,Hind,system-ui,sans-serif);-webkit-tap-highlight-color:transparent;' +
      '--ph:min(80svh,760px);--pw:calc(var(--ph)*.475);background:#D3EAFA url(' + A + 'wall.webp) repeat;background-size:640px 640px}' +
    '.kr *{box-sizing:border-box}.kr.out{opacity:0;pointer-events:none}' +
    '.kr-room{position:relative;min-height:max(100svh,600px);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;overflow:hidden}' +
    '.kr-floor{position:absolute;left:0;right:0;top:calc(50% + var(--ph)*.14);bottom:0;background:url(' + A + 'floor-edge.webp) repeat-x 0 0/640px 36px,#C4552E url(' + A + 'floor.webp) repeat 0 0/360px 270px}' +
    '.kr-brand{position:absolute;top:16px;left:20px;z-index:5;font:700 28px/1 var(--m-font-display,Khand,sans-serif);color:var(--m-ink,#0B2545);text-decoration:none}' +
    '.kr-gear{position:absolute;top:14px;right:16px;z-index:6;width:50px;height:50px;border-radius:50%;border:0;background:#fff;color:var(--m-ink,#0B2545);display:grid;place-items:center;cursor:pointer;padding:0}' +
    '.kr-gear svg{width:25px;height:25px;transition:transform .5s}.kr-gear[aria-expanded=true] svg{transform:rotate(90deg)}' +
    '.kr-panel{position:absolute;top:74px;right:16px;z-index:7;width:min(290px,calc(100vw - 32px));background:#FFFBF0;border:2.5px solid var(--m-ink,#0B2545);border-radius:22px;padding:14px 14px 10px;font-size:16px}' +
    '.kr-panel[hidden]{display:none}.kr-panel h3{font:600 14px/1.2 var(--m-font,Hind,sans-serif);color:var(--m-ink-soft,#3D5878);margin:0 0 8px}' +
    '.kr-langs{display:flex;gap:6px;margin-bottom:12px}.kr-langs a{flex:1;text-align:center;font:600 15px/1 var(--m-font,Hind,sans-serif);padding:10px 4px;border-radius:999px;border:2px solid var(--m-ink,#0B2545);background:#fff;color:var(--m-ink,#0B2545);text-decoration:none}' +
    '.kr-langs a[aria-current=page]{background:var(--m-ink,#0B2545);color:#fff}' +
    '.kr-snd{display:flex;align-items:center;justify-content:space-between;width:100%;font:600 16px/1 var(--m-font,Hind,sans-serif);padding:12px 2px;border:0;border-top:1.5px dashed #C9DDEF;background:none;color:var(--m-ink,#0B2545);cursor:pointer}' +
    '.kr-snd b{color:var(--m-paddy,#1E7F48)}.kr-snd[aria-pressed=false] b{color:var(--m-brick,#B93C12)}' +
    '.kr-stage{position:relative;z-index:2;display:flex;justify-content:center}' +
    '.kr-phone{position:relative;width:var(--pw);height:var(--ph);flex:none}' +
    '.kr-frame{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none}' +
    '.kr-screen{position:absolute;left:6%;right:6%;top:10%;z-index:5;text-align:center}' +
    '.kr-big{font:700 calc(var(--pw)*.25)/.95 var(--m-font-display,Khand,sans-serif);color:transparent;-webkit-text-stroke:calc(var(--pw)*.0085) var(--m-paddy,#1E7F48);letter-spacing:.02em;filter:url(#krCrayon);white-space:nowrap}' +
    '.kr-goal{font:500 calc(var(--pw)*.058)/1.3 var(--m-font,Hind,sans-serif);margin-top:calc(var(--pw)*.035);min-height:1.4em}' +
    '.kr-loop{display:inline-grid;place-items:center;margin-top:calc(var(--pw)*.03);min-width:calc(var(--pw)*.5);height:calc(var(--pw)*.18);padding:0 calc(var(--pw)*.07);font:700 calc(var(--pw)*.068)/1 var(--m-font,Hind,sans-serif);color:var(--m-ink,#0B2545);background:url(' + A + 'loop.webp) center/100% 100% no-repeat;border:0;cursor:pointer;transition:transform .2s,opacity .4s}' +
    '.kr-loop:hover{transform:rotate(-2deg) scale(1.04)}.kr-loop[disabled]{opacity:.35;cursor:default}' +
    '.kr-tap{position:absolute;left:50%;top:-6px;transform:translate(-50%,-100%);z-index:9;white-space:nowrap;border:2px solid var(--m-ink,#0B2545);background:#fff;color:var(--m-ink,#0B2545);border-radius:999px;padding:8px 14px;font:700 14px/1 var(--m-font,Hind,sans-serif);display:flex;gap:6px;align-items:center;cursor:pointer;animation:krPulse 1.6s infinite}' +
    '.kr-tap svg{width:18px;height:18px}.kr-tap[hidden]{display:none}' +
    '@keyframes krPulse{0%,100%{transform:translate(-50%,-100%) scale(1)}50%{transform:translate(-50%,-100%) scale(1.06)}}' +
    '.kr-art{position:absolute;left:-14%;width:118%;top:37.1%;aspect-ratio:1000/1100;z-index:3;perspective:900px;cursor:pointer}' +
    '.kr-art img{position:absolute;inset:0;width:100%;height:100%;user-select:none;-webkit-user-drag:none}' +
    '.L-scene{z-index:1}.L-bird{z-index:2}.L-front{z-index:3}.L-door{z-index:4;transform-origin:45.2% 50%}.L-lock{z-index:5}.L-key{z-index:6}.L-fly{z-index:7;opacity:0}' +
    '.L-bird,.L-fly,.L-door,.L-lock,.L-key{transition:transform .6s cubic-bezier(.3,.7,.3,1),opacity .35s ease}' +
    '.kr-art[data-s=intro] .L-bird,.kr-art[data-s=flyin] .L-bird{opacity:0}' +
    '.kr-art[data-s=intro] .L-fly{transform:translate(-95%,-80%) rotate(-8deg) scale(.8)}' +
    '.kr-art[data-s=intro] .L-door,.kr-art[data-s=flyin] .L-door{transform:rotateY(-78deg)}' +
    '.kr-art[data-s=intro] .L-lock,.kr-art[data-s=flyin] .L-lock{opacity:0;transform:translateY(-6%)}' +
    '.kr-art .L-key{opacity:0;transform:translateX(14%)}' +
    '.kr-art[data-s=flyin] .L-fly{transition:transform 1.5s cubic-bezier(.25,.8,.35,1),opacity .2s;transform:none;opacity:1}' +
    '.kr-art[data-s=trapped] .L-bird{animation:krBob 2.6s ease-in-out infinite}' +
    '.kr-art.rattle .L-bird{animation:krRattle .45s ease}' +
    '@keyframes krBob{0%,100%{transform:none}50%{transform:translateY(-.5%) rotate(-1deg)}}' +
    '@keyframes krRattle{0%,100%{transform:none}20%{transform:translateX(-1.5%) rotate(-4deg)}50%{transform:translateX(1.5%) rotate(4deg)}80%{transform:translateX(-1%)}}' +
    '.kr-art[data-s=key] .L-key{opacity:1;transform:none}' +
    '.kr-art.wiggle .L-lock{animation:krWig .4s ease 2}@keyframes krWig{0%,100%{transform:none}30%{transform:rotate(-6deg)}70%{transform:rotate(6deg)}}' +
    '.kr-art[data-s=open] .L-key,.kr-art[data-s=out] .L-key,.kr-art[data-s=free] .L-key{opacity:0;transform:translate(0,40%) rotate(25deg);transition-duration:.9s}' +
    '.kr-art[data-s=open] .L-lock,.kr-art[data-s=out] .L-lock,.kr-art[data-s=free] .L-lock{opacity:0;transform:translate(2%,40%) rotate(35deg);transition-duration:.9s}' +
    '.kr-art[data-s=open] .L-door,.kr-art[data-s=out] .L-door,.kr-art[data-s=free] .L-door{transform:rotateY(-78deg)}' +
    '.kr-art[data-s=out] .L-bird,.kr-art[data-s=free] .L-bird{opacity:0;transition:none}' +
    '.kr-art[data-s=out] .L-fly{opacity:1;transition:none;animation:krOut 1.5s cubic-bezier(.3,.6,.3,1) forwards}' +
    '@keyframes krOut{0%{transform:none}28%{transform:translate(-5%,3%) scale(1.12)}62%{transform:translate(-24%,-28%) scale(1.04) rotate(-6deg)}100%{transform:translate(0,-37.5%)}}' +
    '.L-top{z-index:8;opacity:0;transform:translate(0,-37.5%)}' +
    '.kr-art[data-s=free] .L-top{opacity:1;animation:krHop 1.8s ease-in-out infinite}' +
    '@keyframes krHop{0%,100%{transform:translate(0,-37.5%)}12%{transform:translate(0,-39.5%) rotate(-4deg)}24%{transform:translate(0,-37.5%)}}' +
    '.kr-copy{position:relative;z-index:2;max-width:560px;padding:0 6vw 0 2vw;transform:translateY(-4%)}' +
    '.kr-h{font:700 clamp(56px,6.4vw,96px)/.92 var(--m-font-display,Khand,sans-serif);margin:0 0 14px;color:var(--m-ink,#0B2545)}' +
    ':lang(hi) .kr-h{line-height:1.15}' +
    '.kr-sub{font:500 clamp(18px,1.5vw,21px)/1.5 var(--m-font,Hind,sans-serif);margin:0 0 18px;max-width:30em}' +
    '.kr-proofbox{margin:0 0 18px}.kr-proofbox .mc-proof{margin:0}.kr-proof{font:500 15px/1.4 var(--m-font,Hind,sans-serif);margin:0}' +
    '.kr-cta{display:inline-flex;align-items:center;justify-content:center;gap:10px;background:var(--m-sun,#FFC233);color:var(--m-ink,#0B2545);border:2.5px solid var(--m-ink,#0B2545);border-radius:16px;padding:15px 24px;font:700 20px/1.1 var(--m-font,Hind,sans-serif);cursor:pointer;transition:transform .15s;min-height:58px}' +
    '.kr-cta:hover{transform:translateY(-2px) rotate(-1deg)}.kr-cta svg{width:26px;height:26px}' +
    '.kr-cur{position:absolute;top:22px;right:76px;z-index:6;display:block;font:600 14px/1.2 var(--m-font,Hind,sans-serif);color:var(--m-ink,#0B2545)}.kr-cur span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.kr-cur select{font:inherit;max-width:150px;border:2px solid var(--m-ink,#0B2545);border-radius:999px;background:#fff;color:inherit;padding:8px 10px;height:46px}' +
    '.kr-paid{display:block;margin:14px 0 0;padding:10px 0;border:0;background:none;color:var(--m-ink,#0B2545);font:600 15px/1.3 var(--m-font,Hind,sans-serif);text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left}' +
    '.kr-skip{position:absolute;right:16px;bottom:16px;z-index:6;background:#FFF6DE;color:var(--m-ink,#0B2545);border:2.5px solid var(--m-ink,#0B2545);border-radius:999px;padding:11px 18px;font:700 15px/1 var(--m-font,Hind,sans-serif);cursor:pointer}' +
    '@media (max-width:860px){' +
      '.kr{--ph:min(54svh,520px)}' +
      '.kr-room{grid-template-columns:1fr;align-items:start;padding:70px 0 84px;min-height:100svh}' +
      '.kr-floor{top:calc(70px + var(--ph)*.64)}' +
      '.kr-copy{transform:none;margin:18px 14px 0;padding:18px 18px 14px;background:#FFFBF0;border:2.5px solid var(--m-ink,#0B2545);border-radius:22px;max-width:none}' +
      '.kr-h{font-size:46px;margin-bottom:6px}.kr-sub{font-size:17px;margin-bottom:12px}.kr-proofbox{margin-bottom:12px}' +
      '.kr-cta{width:100%}.kr-paid{text-align:center;width:100%}.kr-skip{bottom:20px}' +
    '}' +
    '.kr-cur-m{display:none}@media (max-width:860px){.kr-cur{display:none}.kr-cur.kr-cur-m{display:flex;position:static;align-items:center;gap:8px;margin:2px 0 10px}.kr-cur-m span{position:static;width:auto;height:auto;clip:auto}.kr-cur-m select{height:40px;padding:4px 10px;max-width:none}}' +
    '@media (prefers-reduced-motion:reduce){.kr *{animation:none !important;transition:none !important}}';

  var GEAR = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M128 80a48 48 0 1 0 48 48 48 48 0 0 0-48-48Zm0 80a32 32 0 1 1 32-32 32 32 0 0 1-32 32Zm109.94-52.79a8 8 0 0 0-3.89-5.4l-29.83-17-.12-33.62a8 8 0 0 0-2.83-6.08 111.91 111.91 0 0 0-36.72-20.67 8 8 0 0 0-6.46.59L128 41.85 97.88 25a8 8 0 0 0-6.47-.6 111.92 111.92 0 0 0-36.68 20.75 8 8 0 0 0-2.83 6.07l-.15 33.65-29.83 17a8 8 0 0 0-3.89 5.4 106.47 106.47 0 0 0 0 41.56 8 8 0 0 0 3.89 5.4l29.83 17 .12 33.63a8 8 0 0 0 2.83 6.08 111.91 111.91 0 0 0 36.72 20.67 8 8 0 0 0 6.46-.59L128 214.15 158.12 231a7.91 7.91 0 0 0 3.9 1 8.09 8.09 0 0 0 2.57-.42 112.1 112.1 0 0 0 36.68-20.73 8 8 0 0 0 2.83-6.07l.15-33.65 29.83-17a8 8 0 0 0 3.89-5.4 106.47 106.47 0 0 0-.03-41.52Zm-15 34.91-28.57 16.25a8 8 0 0 0-3 3c-.58 1-1.19 2.06-1.81 3.06a7.94 7.94 0 0 0-1.22 4.21l-.15 32.25a95.89 95.89 0 0 1-25.37 14.3L134 199.13a8 8 0 0 0-3.91-1h-.19c-1.21 0-2.43 0-3.64 0a8.1 8.1 0 0 0-4.1 1l-28.84 16.1A96 96 0 0 1 67.88 201l-.11-32.2a8 8 0 0 0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.09 8.09 0 0 0-3-3.06l-28.6-16.29a90.49 90.49 0 0 1 0-28.26l28.52-16.28a8 8 0 0 0 3-3c.58-1 1.19-2.06 1.81-3.06a7.94 7.94 0 0 0 1.22-4.21l.15-32.25a95.89 95.89 0 0 1 25.37-14.3L122 56.87a8 8 0 0 0 4.1 1c1.21 0 2.43 0 3.64 0a8 8 0 0 0 4.1-1l28.84-16.1A96 96 0 0 1 188.12 55l.11 32.2a8 8 0 0 0 1.22 4.22c.62 1 1.23 2 1.8 3.06a8.09 8.09 0 0 0 3 3.06l28.6 16.29a90.49 90.49 0 0 1 .05 28.29Z"/></svg>';
  var SOUND = '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="M48 96h40l56-48v160l-56-48H48z" fill="currentColor"/><path d="M184 96a48 48 0 0 1 0 64M208 72a80 80 0 0 1 0 112" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round"/></svg>';
  var KEY = '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M216.57 39.43a80 80 0 0 0-132.66 81.35L28.69 176A15.86 15.86 0 0 0 24 187.31V216a16 16 0 0 0 16 16h32a8 8 0 0 0 8-8v-16h16a8 8 0 0 0 8-8v-16h16a8 8 0 0 0 5.66-2.34l9.56-9.57A79.73 79.73 0 0 0 160 176h.1a80 80 0 0 0 56.47-136.57ZM180 92a16 16 0 1 1 16-16 16 16 0 0 1-16 16Z"/></svg>';
  var LAYERS = ['scene', 'bird', 'front', 'door', 'lock', 'key'];

  var started = false;
  function start() {
    if (started) return; started = true;
    var wl = document.querySelector('.scr[data-s="welcome"]');
    var h1 = document.getElementById('hWelcome');
    var cn = navigator.connection || {};
    var lite = !!(cn.saveData || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));

    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var el = document.createElement('div');
    el.className = 'kr'; el.id = 'kIntro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T.caged);
    var G = window.MentellGeo, LL = G && G.langs && G.order ? G.order.map(function (k) { return [k, G.langs[k].path, G.langs[k].name]; }) : [['ta', '/financial/', 'Tanglish'], ['en', '/en/', 'English'], ['hi', '/hi/', 'हिन्दी']];
    var langs = LL.map(function (l) {
      return '<a href="' + l[1] + '?lang=' + l[0] + '" hreflang="' + l[0] + '"' + (l[0] === LANG ? ' aria-current="page"' : '') + '>' + l[2] + '</a>';
    }).join('');
    var imgs = LAYERS.map(function (n) { return '<img class="L-' + n + '" src="' + A + n + '.webp" alt="" width="1000" height="1100">'; }).join('') +
      '<img class="L-fly" src="' + A + 'bird-fly.webp" alt="" width="1000" height="1100"><img class="L-top" src="' + A + 'bird.webp" alt="" width="1000" height="1100">';
    var rs = document.getElementById('rsLink');
    el.innerHTML =
      '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="krCrayon"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/></filter></svg>' +
      '<div class="kr-room">' +
        '<a class="kr-brand" href="/">mentell</a>' +
        '<button type="button" class="kr-gear" aria-label="Settings" aria-expanded="false">' + GEAR + '</button>' +
        CURSEL +
        '<div class="kr-panel" hidden><h3>' + T.lang + '</h3><div class="kr-langs">' + langs + '</div><button type="button" class="kr-snd" aria-pressed="true"><span>' + T.sound + '</span> <b></b></button></div>' +
        '<div class="kr-floor" aria-hidden="true"></div>' +
        '<div class="kr-stage"><div class="kr-phone">' +
          '<button type="button" class="kr-tap" hidden>' + SOUND + '<span>' + T.tap + '</span></button>' +
          '<img class="kr-frame" src="' + A + 'phone.webp" alt="" width="760" height="1600">' +
          '<div class="kr-screen"><div class="kr-big" aria-hidden="true">' + esc(MM ? MM.cur.trim() : '₹') + '0 EMI</div><div class="kr-goal" aria-live="polite">' + T.goal + '</div>' +
          '<button type="button" class="kr-loop" disabled>' + T.loop + '</button></div>' +
          '<div class="kr-art" data-s="intro" role="img" aria-label="' + esc(T.caged) + '">' + imgs + '</div>' +
        '</div></div>' +
        '<div class="kr-copy"><h2 class="kr-h">' + esc(h1 ? h1.textContent : 'EMI?') + '</h2><p class="kr-sub">' + T.sub + '</p>' +
          CURSEL.replace('kr-cur', 'kr-cur kr-cur-m') +
          '<div class="kr-proofbox">' + ((MC && MC.proofHTML(false)) || PROOF) + '</div>' +
          '<button type="button" class="kr-cta">' + KEY + '<span>' + T.free + '</span></button>' +
          (rs && !rs.hidden ? '<button type="button" class="kr-paid">' + T.paid + '</button>' : '') + '</div>' +
        '<button type="button" class="kr-skip">' + T.skip + '</button>' +
      '</div>';
    document.body.appendChild(el);
    var root = document.documentElement, prevOv = root.style.overflow; root.style.overflow = 'hidden';

    var art = el.querySelector('.kr-art'), goal = el.querySelector('.kr-goal'), loop = el.querySelector('.kr-loop'), cta = el.querySelector('.kr-cta');
    var gear = el.querySelector('.kr-gear'), panel = el.querySelector('.kr-panel'), snd = el.querySelector('.kr-snd'), tap = el.querySelector('.kr-tap'), skip = el.querySelector('.kr-skip');
    var caged = false, busy = false, closed = false, timers = [];
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function set(s) { art.setAttribute('data-s', s); }

    /* ---- sound: real chirps (mp3) + the Web Audio key/flap from friends.js; shares the mute switch with kuruvi.js ---- */
    var muted = lsGet('mf_mute') === '1', unlocked = false, chirpT = null;
    var clips = [1, 2, 3, 4, 5].map(function (n) { var a = new Audio(); a.preload = 'auto'; a.src = '/kuruvi/c' + n + '.mp3'; return a; });
    function paintSound() { snd.setAttribute('aria-pressed', muted ? 'false' : 'true'); snd.querySelector('b').textContent = muted ? T.off : T.on; }
    function chirp(n) {
      if (muted || !unlocked) return;
      var a = clips[(n || (1 + Math.floor(Math.random() * 4))) - 1]; if (!a) return;
      try { a.currentTime = 0; a.volume = .8; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
    }
    /* while caged, Kuruvi calls out every few seconds */
    function callLoop() { clearTimeout(chirpT); if (closed || !caged || busy) return; chirp(); chirpT = setTimeout(callLoop, 3200 + Math.random() * 2600); }
    function unlock(fromTap) {
      if (unlocked) return;
      unlocked = true; tap.hidden = true;
      if (fromTap) track('mm_intro_sound', { at: caged ? 'caged' : 'flying' });
      if (caged) callLoop(); else chirp(3);
    }
    /* try sound straight away; browsers usually say no until the first touch */
    if (!muted) {
      try {
        var probe = clips[2]; probe.volume = .8;
        var pr = probe.play();
        if (pr && pr.then) pr.then(function () { unlocked = true; if (caged) callLoop(); }, function () { tap.hidden = false; });
      } catch (e) { tap.hidden = false; }
    }
    paintSound();
    snd.addEventListener('click', function (e) {
      e.stopPropagation(); muted = !muted; lsSet('mf_mute', muted ? '1' : '0'); paintSound();
      if (!muted) { tap.hidden = true; unlocked = true; chirp(2); if (caged) callLoop(); } else clearTimeout(chirpT);
    });
    tap.addEventListener('click', function (e) { e.stopPropagation(); muted = false; lsSet('mf_mute', '0'); paintSound(); unlock(true); });

    /* ---- the story ---- */
    function setCaged(why) {
      if (caged || busy) return; caged = true; set('trapped'); loop.disabled = false;
      if (MC && MC.arm) later(function () { MC.arm(el); }, 300);
      track('mm_freeme_show', { why: why });
      sfx('clink'); callLoop();
    }
    if (lite) setCaged('lite');
    else {
      var go = function () { requestAnimationFrame(function () { set('flyin'); later(function () { chirp(1); }, 300); }); later(function () { setCaged('caged'); }, 1650); };
      var first = art.querySelector('.L-scene');
      if (first.complete) later(go, 250); else { first.addEventListener('load', function () { later(go, 150); }, { once: true }); later(function () { setCaged('slow'); }, 4000); }
    }

    function close(toCalc) {
      if (closed) return; closed = true; clearTimeout(chirpT); timers.forEach(clearTimeout);
      try { document.dispatchEvent(new CustomEvent('kuruvi:intro-done', { detail: { freed: !!toCalc } })); } catch (e) {}
      if (toCalc) { var nx = document.getElementById('next'); if (nx) nx.click(); }
      el.classList.add('out'); root.style.overflow = prevOv;
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 500);
    }
    function free(from) {
      if (busy || closed) return;
      busy = true; caged = false; clearTimeout(chirpT); loop.disabled = true; unlocked = unlocked || !muted;
      track('cta_click', { location: 'welcome_freeme', from: from });
      if (lite) { sfx('unlock'); chirp(3); later(function () { close(true); }, 500); return; }
      set('key');
      later(function () { art.classList.add('wiggle'); sfx('unlock'); }, 450);
      later(function () { art.classList.remove('wiggle'); set('open'); sfx('clink'); }, 1200);
      later(function () { set('out'); sfx('flap', 700); chirp(1); }, 1800);
      later(function () { set('free'); goal.textContent = T.freed; sfx('song'); chirp(3); }, 3300);
      later(function () { close(true); }, 4600);
    }
    loop.addEventListener('click', function (e) { e.stopPropagation(); unlock(false); free('phone'); });
    cta.addEventListener('click', function (e) { e.stopPropagation(); unlock(false); free('button'); });
    /* tapping Kuruvi: turns the sound on; while caged it rattles the cage and chirps */
    art.addEventListener('click', function (e) {
      e.stopPropagation(); if (busy) return;
      if (!unlocked && !muted) { unlock(true); }
      if (caged) { art.classList.remove('rattle'); void art.offsetWidth; art.classList.add('rattle'); sfx('clink'); chirp(); track('mm_intro_rattle'); }
    });
    /* the first touch anywhere turns the sound on */
    el.addEventListener('pointerdown', function () { if (!muted) unlock(true); }, { once: true });

    gear.addEventListener('click', function (e) { e.stopPropagation(); var o = panel.hidden; panel.hidden = !o; gear.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    el.addEventListener('click', function (e) { if (!panel.hidden && !panel.contains(e.target) && !gear.contains(e.target)) { panel.hidden = true; gear.setAttribute('aria-expanded', 'false'); } });
    /* [v12] first visit: a small note with an arrow to the gear, in this page's language (/lang-hint.js) */
    var langHint = function () { if (!closed && window.MentellLangHint) window.MentellLangHint.attach(gear, LANG, { page: 'money', delay: lite ? 600 : 2400 }); };
    if (window.MentellLangHint) langHint(); else { var hs = document.createElement('script'); hs.src = '/lang-hint.js?v=1'; hs.onload = langHint; document.head.appendChild(hs); }

    [].slice.call(el.querySelectorAll('.kr-cur select')).forEach(function (cs) { cs.addEventListener('click', function (e) { e.stopPropagation(); }); cs.addEventListener('change', function (e) { e.stopPropagation(); if (MMA && MMA.set) MMA.set(cs.value); }); });
    var paidBtn = el.querySelector('.kr-paid');
    if (paidBtn) paidBtn.addEventListener('click', function (e) {
      e.stopPropagation(); if (busy) return;
      track('mm_intro_paid'); close(false);
      var r = document.getElementById('rsLink'); if (r) { r.hidden = false; r.click(); }
    });
    skip.addEventListener('click', function (e) { e.stopPropagation(); track('mm_intro_skip', { at: caged ? 'caged' : 'flying' }); close(false); });
    window.addEventListener('popstate', function () { if (!closed && !(wl && wl.classList.contains('on'))) close(false); });
    // something else took over the screen (resume jump, tracker login): get out of the way
    if (wl && window.MutationObserver) new MutationObserver(function () { if (!wl.classList.contains('on') && !busy) close(false); }).observe(wl, { attributes: true, attributeFilter: ['class'] });
  }

  function check() {
    var wl = document.querySelector('.scr[data-s="welcome"]');
    if (wl && wl.classList.contains('on')) start();
  }
  /* only on a fresh landing on the welcome screen */
  function boot() {
    check(); if (started) return;
    var n = 0, t = setInterval(function () { check(); if (started || ++n > 10) clearInterval(t); }, 100);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* Mentell first-visit language hint (3 Dec 2026).
   A small paper note under the gear with a hand-drawn arrow: "Pick your language. Tap the gear...".
   In the page's own language (all 9). Shown once per visitor (twice at most if it only timed out),
   never again after the visitor opens the gear, taps "Got it" or the x. Never blocks: tapping anywhere
   else just puts it away, and it fades by itself after 12 s.
   Use:  MentellLangHint.attach(gearButton, 'ja')    (the gear's parent must be position:relative/absolute/fixed)
   Used by the home page (/) and the money intro (/financial/intro.js -> /financial/ /en/ /hi/ /ja/ /zh/ /es/ /fr/ /de/ /ar/). */
(function () {
  'use strict';
  if (window.MentellLangHint) return;
  var KEY = 'mentell_lang_hint';   // 'done' = never again; '1' = shown once and timed out
  var T = {
    ta: ['Unga mozhi-la padikkalaam', 'Indha gear-a tap panni, unga comfort-ku etha mozhi-a choose pannunga.', 'Sari'],
    en: ['Read it in your language', 'Tap the gear to pick the language you are most comfortable with.', 'Got it'],
    hi: ['अपनी भाषा में पढ़ें', 'गियर पर टैप करें और वह भाषा चुनें जिसमें आप सहज हैं।', 'ठीक है'],
    es: ['Léelo en tu idioma', 'Toca el engranaje y elige el idioma en el que te sientas más cómodo.', 'Entendido'],
    fr: ['Lisez dans votre langue', 'Touchez l’engrenage pour choisir la langue qui vous convient le mieux.', 'Compris'],
    de: ['In Ihrer Sprache lesen', 'Tippen Sie auf das Zahnrad und wählen Sie die Sprache, die Ihnen am besten liegt.', 'Verstanden'],
    ar: ['اقرأ بلغتك', 'اضغط على رمز الترس واختر اللغة التي تريحك أكثر.', 'حسنًا'],
    zh: ['用您的语言阅读', '点击齿轮图标，选择您最习惯的语言。', '知道了'],
    ja: ['あなたの言語で読めます', '歯車アイコンをタップして、使いやすい言語を選んでください。', 'OK']
  };
  var CSS = '' +
    '.mlh{position:absolute;z-index:8;width:min(272px,calc(100vw - 32px));padding:14px 16px 12px;background:#FFFBF0;color:var(--m-ink,#0B2545);' +
      'border:2.5px solid var(--m-ink,#0B2545);border-radius:20px;box-shadow:4px 5px 0 rgba(11,37,69,.14);font:500 15px/1.45 var(--m-font,Hind,system-ui,sans-serif);' +
      'opacity:0;transform:translateY(8px) rotate(-1deg);transition:opacity .35s ease,transform .45s cubic-bezier(.3,.7,.3,1);pointer-events:auto;text-align:start}' +
    '.mlh.on{opacity:1;transform:none}' +
    '.mlh b{display:block;font:700 17px/1.2 var(--m-font,Hind,system-ui,sans-serif);margin:0 22px 4px 0}' +
    '.mlh[dir=rtl] b{margin:0 0 4px 22px}' +
    '.mlh p{margin:0 0 10px}' +
    '.mlh-ok{font:700 14px/1 var(--m-font,Hind,system-ui,sans-serif);padding:9px 16px;border-radius:999px;border:2px solid var(--m-ink,#0B2545);background:var(--m-sun,#FFC233);color:var(--m-ink,#0B2545);cursor:pointer}' +
    '.mlh-x{position:absolute;top:6px;right:6px;width:32px;height:32px;border:0;background:none;color:var(--m-ink-soft,#3D5878);font:400 22px/1 system-ui,sans-serif;cursor:pointer;border-radius:50%}' +
    '.mlh[dir=rtl] .mlh-x{right:auto;left:6px}' +
    '.mlh-x:hover{background:rgba(11,37,69,.07)}' +
    '.mlh-arrow{position:absolute;right:6px;bottom:100%;width:46px;height:50px;overflow:visible;pointer-events:none;color:var(--m-ink,#0B2545)}' +
    '.mlh-arrow path{fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:90;stroke-dashoffset:90;transition:stroke-dashoffset .7s ease .25s}' +
    '.mlh.on .mlh-arrow path{stroke-dashoffset:0}' +
    '.mlh-ring{position:absolute;z-index:5;border-radius:50%;pointer-events:none;box-shadow:0 0 0 0 rgba(255,194,51,.9);animation:mlhRing 1.8s ease-out 3}' +
    '@keyframes mlhRing{0%{box-shadow:0 0 0 0 rgba(255,194,51,.95)}100%{box-shadow:0 0 0 16px rgba(255,194,51,0)}}' +
    '@media (prefers-reduced-motion:reduce){.mlh,.mlh-arrow path{transition:none !important}.mlh-ring{animation:none;box-shadow:0 0 0 4px #FFC233}}';

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function ga(n, p) { try { if (typeof window.gtag === 'function') window.gtag('event', n, p || {}); } catch (e) {} }
  var BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview/i.test(navigator.userAgent || '');

  function attach(gear, lang, opts) {
    opts = opts || {};
    if (!gear || BOT) return null;
    if (/[?&]nohint\b/.test(location.search)) return null;
    var force = /[?&]langhint\b/.test(location.search);   // ?langhint shows it again (for checking)
    var seen = lsGet(KEY);
    if (!force && (seen === 'done' || seen === '2')) return null;
    var t = T[lang] || T.en, rtl = lang === 'ar';
    var host = gear.offsetParent || gear.parentNode, timers = [], gone = false;

    if (!document.getElementById('mlhCss')) { var st = document.createElement('style'); st.id = 'mlhCss'; st.textContent = CSS; document.head.appendChild(st); }
    var box = document.createElement('div');
    box.className = 'mlh'; box.setAttribute('role', 'status'); box.setAttribute('lang', lang === 'ta' ? 'en' : lang);
    if (rtl) box.setAttribute('dir', 'rtl');
    box.innerHTML =
      '<svg class="mlh-arrow" viewBox="0 0 46 50" aria-hidden="true"><path d="M8 48 C 10 30, 18 16, 33 8"/><path d="M22 7 L 34 7 L 31 19"/></svg>' +
      '<button type="button" class="mlh-x" aria-label="Close">×</button>' +
      '<b></b><p></p><button type="button" class="mlh-ok"></button>';
    box.querySelector('b').textContent = t[0];
    box.querySelector('p').textContent = t[1];
    box.querySelector('.mlh-ok').textContent = t[2];
    var ring = document.createElement('span'); ring.className = 'mlh-ring';

    function place() {
      var g = gear.getBoundingClientRect(), h = host.getBoundingClientRect();
      var top = g.bottom - h.top + host.scrollTop + 50;        // room for the arrow
      var right = h.right - g.right;                            // line up with the gear's right edge
      box.style.top = top + 'px'; box.style.right = Math.max(12, right) + 'px'; box.style.left = 'auto';
      // the arrow's tip lands just under the gear's centre
      var arrow = box.querySelector('.mlh-arrow');
      var gx = h.right - (g.left + g.width / 2) - Math.max(12, right);   // gear centre, measured from the box's right edge
      arrow.style.right = Math.max(0, gx - 12) + 'px';   // the tip sits 12px in from the svg's right edge
      ring.style.top = (g.top - h.top + host.scrollTop) + 'px'; ring.style.left = (g.left - h.left) + 'px';
      ring.style.width = g.width + 'px'; ring.style.height = g.height + 'px';
    }
    function hide(how) {
      if (gone) return; gone = true; timers.forEach(clearTimeout);
      if (how !== 'timeout') lsSet(KEY, 'done');
      else lsSet(KEY, seen === '1' ? '2' : '1');
      ga('lang_hint_close', { how: how, lang: lang, page: opts.page || location.pathname });
      box.classList.remove('on');
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', place);
      gear.removeEventListener('click', onGear, true);
      setTimeout(function () { [box, ring].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); }, 400);
    }
    function outside(e) { if (!box.contains(e.target) && !gear.contains(e.target)) hide('elsewhere'); }
    function onGear() { hide('gear'); }

    box.querySelector('.mlh-x').addEventListener('click', function (e) { e.stopPropagation(); hide('x'); });
    box.querySelector('.mlh-ok').addEventListener('click', function (e) { e.stopPropagation(); hide('ok'); });
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    gear.addEventListener('click', onGear, true);

    timers.push(setTimeout(function () {
      if (gone) return;
      if (!gear.offsetParent || gear.getAttribute('aria-expanded') === 'true') { gone = true; return; }   // gear hidden or already open
      host.appendChild(ring); host.appendChild(box); place();
      requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('on'); }); });
      window.addEventListener('resize', place);
      timers.push(setTimeout(function () { document.addEventListener('pointerdown', outside, true); }, 700));
      timers.push(setTimeout(function () { hide('timeout'); }, opts.stay || 12000));
      ga('lang_hint_show', { lang: lang, page: opts.page || location.pathname });
    }, opts.delay == null ? 1800 : opts.delay));

    return { hide: hide, lang: function (l) { if (T[l] && !gone) { t = T[l]; box.querySelector('b').textContent = t[0]; box.querySelector('p').textContent = t[1]; box.querySelector('.mlh-ok').textContent = t[2]; } } };
  }

  window.MentellLangHint = { attach: attach, words: T };
})();

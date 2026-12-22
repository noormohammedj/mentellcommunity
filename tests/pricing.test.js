// The money plan has ONE offer (Noor, 21 Dec 2026): Rs99 one-time, 30 days, no auto-debit, 7-day refund.
// These checks fail if any page says something else again.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT } = require('./helpers');

function files(dir, out = []) {
  for (const f of fs.readdirSync(dir)) {
    if (/^(\.git|node_modules|android|og|img|media|tests)$/.test(f)) continue;
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) files(p, out);
    else if (/\.(html|js)$/.test(f)) out.push(p);
  }
  return out;
}
const ALL = files(ROOT).map(p => ({ p: path.relative(ROOT, p), s: fs.readFileSync(p, 'utf8') }));

function loadConfig() {
  const ctx = { window: {}, document: { readyState: 'complete', querySelectorAll: () => [], addEventListener() {}, documentElement: {} },
    location: { pathname: '/x/', search: '', hostname: 'localhost', replace() {} }, navigator: { userAgent: '', language: 'en-IN' },
    localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} },
    Intl, URLSearchParams, Date, Math, JSON, String, Object, Array, RegExp, Promise, Response: function () {}, console };
  ctx.window = ctx; ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'mentell-config.js'), 'utf8'), ctx);
  return ctx.MENTELL_CONFIG;
}

test('the config holds the one confirmed offer', () => {
  const C = loadConfig();
  assert.strictEqual(C.offer.accessDays, 30);
  assert.strictEqual(C.offer.oneTime, true);
  assert.strictEqual(C.offer.autoDebit, false);
  assert.strictEqual(C.offer.autoRenew, false);
  assert.strictEqual(C.offer.refundDays, 7);
  assert.strictEqual(C.priceIndia.minor, 9900);
  assert.strictEqual(C.priceIndia.label, '\u20B999');
});

test('no page promises a subscription, Rs299/month, auto-debit or a 50%-off app deal', () => {
  // Noor, 21 Dec 2026: one and only ₹99. No ₹299 anywhere.
  const bad = [
    [/(₹|Rs\.?|INR)\s?299\b/i, 'Rs299'],
    [/299\s*\/\s*(month|mo|maasam)/i, '299 a month'],
    [/7 days?,? then/i, '7 days then'],
    [/subscription[^.]{0,40}(half|50|paadhi|आधी|Hälfte|mitad|moitié|半額|半价)/i, 'half-price subscription'],
    [/(half|paadhi) (price|vilai)/i, 'half price'],
    [/50% off/i, '50% off'],
    [/auto-?debit (yes|aagum|undu)/i, 'auto-debit yes'],
  ];
  const hits = [];
  for (const f of ALL) {
    for (const [re, what] of bad) {
      const lines = f.s.split('\n');
      lines.forEach((l, i) => {
        if (!re.test(l)) return;
        if (/id="pwOffer"/.test(l)) return;            // server-driven launch discount label, hidden unless the server sends offer_percent
        if (/^\s*(\/\/|\/\*|\*)/.test(l)) return;      // code comments
        hits.push(`${f.p}:${i + 1} (${what})`);
      });
    }
  }
  assert.deepStrictEqual(hits, []);
});

test('Terms and Refund pages say the same thing as the config', () => {
  const terms = fs.readFileSync(path.join(ROOT, 'terms/index.html'), 'utf8');
  const refund = fs.readFileSync(path.join(ROOT, 'refund/index.html'), 'utf8');
  assert.match(terms, /One-time payment for 30 days/);
  assert.match(terms.replace(/<[^>]+>/g, ''), /no auto-renewal and no auto-debit/);
  assert.match(refund, /within <b>7 days of payment<\/b>/);
  assert.match(refund, /no subscription and no auto-debit/);
  for (const p of [terms, refund]) assert.match(p, /data-offer-box|data-offer="/, 'legal page shows the shared offer summary');
});

test('every money page loads the shared offer file and uses it for the price line', () => {
  for (const d of ['financial', 'en', 'hi', 'de', 'es', 'fr', 'ja', 'zh', 'ar']) {
    const s = fs.readFileSync(path.join(ROOT, d, 'index.html'), 'utf8');
    assert.match(s, /mentell-offer\.js/, d + ' loads mentell-offer.js');
    assert.match(s, /MentellOffer\.reward\(/, d + ' uses the shared 30-free-days reward text');
  }
  // [v43] the price screen takes its words from /buy/buy.js, which reads the facts from MentellOffer
  for (const d of ['financial', 'en', 'hi', 'de', 'es', 'fr', 'ja', 'zh', 'ar']) {
    const s = fs.readFileSync(path.join(ROOT, d, 'index.html'), 'utf8');
    assert.match(s, /buy\/buy\.js/, d + ' loads the buying words');
    assert.match(s, /id="pwPer" data-buy="per"/); assert.match(s, /class="pw-refund-top" data-buy="refund"/);
  }
  const words = fs.readFileSync(path.join(ROOT, 'buy/buy.js'), 'utf8').replace(/^\s*(\/\*|\/\/).*$/gm, '');
  assert.doesNotMatch(words, /(\u20B9|\$)\d|\b(7|30) ?(days|naal|d\u00edas|jours|Tage)/, 'no price, days or refund period typed in by hand');
});

test('offer sentences render the same facts in Tanglish, Tamil script and English', () => {
  const C = loadConfig();
  const ctx = { window: { MENTELL_CONFIG: C }, document: { readyState: 'loading', addEventListener() {} }, localStorage: { getItem: () => null, setItem() {} } };
  ctx.window.window = ctx.window;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'mentell-offer.js'), 'utf8'), Object.assign(ctx.window, { document: ctx.document, localStorage: ctx.localStorage }));
  const O = ctx.window.MentellOffer;
  for (const sc of ['tl', 'ta', 'en']) {
    assert.match(O.text('once', sc, '', '₹99'), /₹99.*30/);
    assert.match(O.text('refund', sc, '', '₹99'), /7/);
    assert.match(O.text('merchant', sc), /Mentell Community/);
    const box = O.box(sc, '', '₹99');
    for (const want of ['₹99', '30', '7', 'Mentell Community', 'WhatsApp']) assert.ok(box.includes(want), sc + ' box has ' + want);
  }
  assert.match(O.reward('en', 'goal', '₹2,000', '₹500'), /next 30 days are free/);
  assert.doesNotMatch(JSON.stringify(O.rewards), /50%|half/i);
});

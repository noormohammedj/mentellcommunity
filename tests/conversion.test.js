// 21 Dec 2026 P0 conversion checks on real phone sizes (360x740 and 390x844):
// offer on the first screen, no Kuruvi over forms, sticky pay bar, trust + FAQ above the form, no "exact" promise.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, serve, playwright, walk } = require('./helpers');

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

const SIZES = [[360, 740], [390, 844]];
async function open(w, h, query) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
  const page = await ctx.newPage();
  await page.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)|checkout\.razorpay/, r => r.abort());
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '/financial/' + (query || ''));
  await page.waitForTimeout(700);
  return { ctx, page, errors };
}
// true when the element's centre is on screen and nothing else sits on top of it
const clear = (page, sel) => page.evaluate(s => {
  const el = document.querySelector(s); if (!el) return 'missing';
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 20);
  if (y < 0 || y > innerHeight) return 'offscreen';
  const top = document.elementFromPoint(x, y);
  return top && (top === el || el.contains(top)) ? true : (top ? top.className || top.tagName : 'none');
}, sel);

for (const [w, h] of SIZES) {
  test(`${w}x${h}: first screen shows the free offer and Start, no Kuruvi dialog, counter never 000`, async () => {
    const { ctx, page, errors } = await open(w, h, '?utm_source=instagram');
    assert.strictEqual(await page.locator('.kr-intro, .kr-skip').count(), 0, 'no intro dialog');
    const txt = await page.evaluate(() => { const r = []; document.querySelectorAll('.scr.on *').forEach(e => { const b = e.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight && e.children.length === 0) r.push(e.textContent); }); return r.join(' '); });
    for (const want of ['EMI eppo mudiyum?', 'Free EMI', '3 nimisham', 'WhatsApp thevai illa', 'Loan thara maaten. Close panna plan tharen.']) assert.ok(txt.includes(want), 'first viewport has ' + want);
    const b = await page.locator('#wStart').boundingBox();
    assert.ok(b && b.y + b.height <= h, 'Start is above the fold');
    assert.match(await page.textContent('#wStart'), /^Continue/, '[v45] big Continue button');
    assert.doesNotMatch(await page.textContent('#count'), /\d+\s*\/\s*\d+/, 'no 1/16-style step count');
    assert.strictEqual(await clear(page, '#wStart'), true, 'nothing covers Start');
    assert.ok(await page.isVisible('[data-script-toggle] button[data-sc="ta"]'), 'Tamil toggle in the first screen');
    assert.doesNotMatch((await page.locator('#wProof').textContent()) || '', /^\s*000/, 'counter does not start at 000');
    // reload: still no dialog
    await page.reload(); await page.waitForTimeout(500);
    assert.strictEqual(await page.locator('.kr-intro, .kr-skip').count(), 0);
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });

  test(`${w}x${h}: Rs99 screen has no mascot over the form, a sticky pay bar, price and Pay near the top, details folded below, tappable footer`, async () => {
    const { ctx, page, errors } = await open(w, h, '?paymock=paid');
    const { seen } = await walk(page, 'paywall');
    assert.ok(!seen.includes('snap_emi'), 'no extra no-input step');
    assert.strictEqual(await page.evaluate(() => { const l = document.querySelector('.kv-layer'); return !l || getComputedStyle(l).display === 'none'; }), true, 'Kuruvi bird/cage hidden on the Rs99 screen');
    assert.strictEqual(await page.evaluate(() => document.querySelector('#pwStoryAt').children.length), 0, '[v45] no Kuruvi story on the Rs99 screen');
    const nx = page.locator('#next');
    assert.ok(await nx.isVisible(), 'sticky bar has a pay button');
    assert.match(await nx.textContent(), /₹99 · 30 naal · Auto-debit illa/);
    // [v45, 25 Dec brief P0-3] date, what Rs99 unlocks, trust (Noor, not a loan, sample), price + refund, FAQ, name, total, Pay
    const order = await page.evaluate(() => ['#pwDates', '#pwWhat', '#pwTrust', '#pwBefore .pw-notloan', '#pwSample', '#pwPrice', '#pwBefore ~ #pwReady .pw-refund-top', '#pwFaq', '#pwName', '#pwTotal', '#pwPay', '#pwSteps', '#pwAsk', '#pwVoices'].map(s => document.querySelector(s).getBoundingClientRect().top + scrollY));
    for (let i = 1; i < order.length; i++) assert.ok(order[i - 1] < order[i], 'paywall order ' + i);
    assert.match(await page.textContent('#pwBefore .pw-notloan'), /Loan thara maaten\. Close panna plan tharen\./);
    assert.match(await page.textContent('#pwTotal'), /Motham: ₹99/, 'total shown before the tap');
    assert.match(await page.textContent('#pwPer'), /auto-debit illa · subscription illa/);
    assert.strictEqual(await page.locator('#pwSample[open]').count(), 0, 'sample starts closed');
    assert.strictEqual(await page.locator('#pwFaq details').count(), 5, 'every question can be read without opening anything');
    assert.strictEqual(await page.locator('#pwFaq details[open]').count(), 1, 'the first answer is open');
    assert.match(await page.textContent('#pwVs'), /₹[\d,]+ pogudhu.*₹99/);
    assert.match(decodeURIComponent(await page.getAttribute('#pwAsk', 'href')), /^https:\/\/wa\.me\/\d+\?text=Hi Noor/);
    assert.match(await page.textContent('#pwTrust'), /Naan en loan ellam close pannen/);
    assert.match(await page.textContent('#pwSample'), /SAMPLE/);
    assert.match(await page.textContent('#pwFaq'), /Idhu loan-aa\?[\s\S]*Illa\. Loan thara maaten[\s\S]*Auto-debit irukkaa\?[\s\S]*Subscription illa\.[\s\S]*Refund kidaikkumaa\?[\s\S]*7 naal[\s\S]*Yaarukku pay panren\?[\s\S]*"Mentell"[\s\S]*Mentell Community/);
    assert.ok((await page.locator('#pwVoices blockquote').count()) <= 2, 'max 2 testimonials');
    for (const sel of ['#pwName', '#pwPhone', '#pwPay', 'footer a[href="/terms/"]', 'footer a[href="/refund/"]', 'footer a[href="/privacy/"]', 'footer a[href="/contact/"]']) {
      await page.locator(sel).scrollIntoViewIfNeeded(); await page.waitForTimeout(80);
      assert.strictEqual(await clear(page, sel), true, sel + ' is not covered');
    }
    // the sticky button runs the same pay flow
    await page.fill('#pwName', 'Test'); await page.fill('#pwPhone', '9876543210');
    await nx.click();
    await page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });
}

test('sticky pay with an empty form points at the name box instead of paying', async () => {
  const { ctx, page } = await open(390, 844, '?paymock=paid');
  await walk(page, 'paywall');
  await page.click('#next');
  await page.waitForTimeout(400);
  assert.ok(await page.isHidden('#pwPaid'), 'no payment without a name');
  assert.ok((await page.textContent('#pwNameErr')).trim().length > 0 && await page.isVisible('#pwNameErr'), 'error shown under the name box');   // [v46]
  await ctx.close();
});

test('Tamil script: paywall heading, list, FAQ and sticky bar switch; numbers stay the same', async () => {
  const { ctx, page } = await open(390, 844, '?paymock=paid');
  await walk(page, 'paywall');
  await page.click('.scr.on [data-script-toggle] button[data-sc="ta"]');
  await page.waitForTimeout(300);
  assert.match(await page.textContent('#hPay'), /உங்கள் கடனை/);
  assert.match(await page.textContent('.pw-est'), /கணிப்பு/);
  assert.match(await page.textContent('#pwFaq'), /சந்தா இல்லை/);
  assert.match(await page.textContent('#next'), /₹99 · 30 நாள்/);
  assert.strictEqual(await page.inputValue('#langSel'), 'ta-script', 'language menu shows Tamil');
  await ctx.close();
});

test('money copy never promises an "exact" date', () => {
  const s = fs.readFileSync(path.join(ROOT, 'financial/index.html'), 'utf8');
  const hits = s.split('\n').map((l, i) => [l, i + 1]).filter(([l]) => /exact[^\n]{0,20}(EMI-free|date|amount)|exact-a kaat/i.test(l) && !/^\s*(\/\/|\/\*|\*)/.test(l) && !/PayPal illa unga bank/.test(l));   // a foreign-currency note, not a promise
  assert.deepStrictEqual(hits.map(x => x[1]), []);
});

test('homepage first screen sells the free date and the Rs99 offer; Instagram lands on /financial/', async () => {
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.route(/googletagmanager|google-analytics|jsdelivr|fonts\.|supabase\.co/, r => r.abort());
    await page.goto(base + '/'); await page.waitForTimeout(500);
    const cta = await page.locator('#cta').boundingBox();
    assert.ok(cta.y + cta.height <= h, 'CTA above the fold at ' + w);
    assert.ok(cta.x + cta.width <= w, 'CTA is not cut off on the right at ' + w);
    const card = await page.locator('.copy').boundingBox(); assert.ok(card.x + card.width <= w, 'sales card fits at ' + w);
    assert.strictEqual(await page.getAttribute('#cta', 'href'), '/financial/');
    assert.match(await page.textContent('.copy .offer'), /₹99 plan · 30 naal · Auto-debit illa · 7 naal refund/);
    await page.goto(base + '/?utm_source=instagram&reel=R1'); await page.waitForTimeout(300);
    assert.match(page.url(), /\/financial\/\?utm_source=instagram&reel=R1/);
    await ctx.close();
  }
});

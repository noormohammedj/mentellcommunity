// 22 Dec 2026: most visitors arrive inside Instagram's own browser. Nothing may cover the page or the
// Start button before they pay, and a buyer must still leave with their plan link.
const test = require('node:test');
const assert = require('node:assert');
const { serve, playwright, walk } = require('./helpers');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0.30.93 (iPhone16,2; iOS 18_1; en_IN; scale=3.00)';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A155F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 Instagram 360.0.0.30.93 Android';

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

async function open(url, userAgent) {   // 369 x 610: what Instagram leaves of an iPhone screen
  const ctx = await browser.newContext({ viewport: { width: 369, height: 610 }, userAgent, isMobile: true, hasTouch: true, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)|razorpay\.com|paypal\.com|wa\.me/, r => r.abort());
  await page.goto(url.startsWith('http') ? url : base + url); await page.waitForTimeout(400);
  return { ctx, page, errors };
}
const covers = p => p.evaluate(() => [...document.querySelectorAll('.modal.on, .ia.on')].map(e => e.id));

for (const dir of ['financial', 'en', 'hi', 'es', 'fr', 'de', 'ar', 'zh', 'ja']) {
  test(`/${dir}/ inside Instagram: nothing in the way of Start`, async () => {
    const { ctx, page, errors } = await open(`/${dir}/?paymock=paid&utm_source=instagram`, IPHONE);
    if (await page.locator('.kr-skip').isVisible().catch(() => false)) await page.click('.kr-skip');
    await page.waitForTimeout(1200);   // the old sheet came up after 0.7 s
    assert.deepStrictEqual(await covers(page), []);
    const start = await page.evaluate(() => { const r = document.querySelector('#wStart').getBoundingClientRect(); return { bottom: r.bottom, top: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#wStart') !== null }; });
    assert.ok(start.bottom <= 610 && start.top, 'Start is on the first screen and tappable: ' + JSON.stringify(start));
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });
}

for (const dir of ['financial', 'en', 'hi', 'ja']) for (const [name, ua] of [['iPhone', IPHONE], ['Android', ANDROID]]) {
  test(`/${dir}/ ${name} Instagram buyer: no pop-up to the end, then one tap keeps the plan`, async () => {
    const { ctx, page, errors } = await open(`/${dir}/?paymock=paid`, ua);
    await walk(page, 'paywall');
    assert.deepStrictEqual(await covers(page), [], 'nothing covers the price screen');
    await page.fill('#pwName', 'Test'); await page.fill('#pwPhone', '9876543210');
    await page.click('#pwPay');
    await page.waitForSelector('#pwPaid:not([hidden]) #pwKeep:not([hidden])', { timeout: 20000 });
    await page.waitForTimeout(500);
    assert.deepStrictEqual(await covers(page), [], 'no pop-up over the paid screen');
    const y = await page.evaluate(() => document.querySelector('#pwKeep .btn').getBoundingClientRect().bottom);
    assert.ok(y > 60 && y < 610, 'the save button is on screen right after paying, bottom at ' + Math.round(y));
    const k = await page.evaluate(() => { const b = [...document.querySelectorAll('#pwKeep .btn')]; return { head: document.querySelector('#pwKeepH').textContent, first: b[0].id, green: b.filter(x => x.classList.contains('green')).map(x => x.id), wa: decodeURIComponent(document.querySelector('#pwKeepWa').href), url: location.search }; });
    const want = name === 'iPhone' ? 'pwKeepWa' : 'pwKeepGo';
    assert.ok(k.head); assert.strictEqual(k.first, want); assert.deepStrictEqual(k.green, [want]);
    assert.match(k.wa, /^https:\/\/wa\.me\/919876543210\?text=[\s\S]*\?a=[0-9a-f-]{36}/, 'WhatsApp copy holds the personal link');
    assert.match(k.url, /[?&]a=[0-9a-f-]{36}/, "the page's own address holds the plan, for Open in browser");
    if (name === 'iPhone') {
      await page.click('#pwKeepGo');
      assert.deepStrictEqual(await covers(page), ['iaSheet'], 'the Safari steps open only when asked for');
      assert.ok(await page.isVisible('#iaSSteps')); await page.click('#iaSStay');
    }
    await page.click('#pwGo'); await page.waitForTimeout(300);
    assert.deepStrictEqual(await covers(page), ['inapp'], 'the reminder stays until the plan is saved');
    assert.ok(await page.evaluate(() => { const r = document.querySelector('#inappBtn').getBoundingClientRect(); return [.1, .5, .9].every(x => document.elementFromPoint(r.x + r.width * x, r.y + r.height / 2).id === 'inappBtn'); }), 'nothing sits on top of Save my plan');
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });
}

test('iPhone Instagram, payment app does not open: the way out keeps the answers and the same order', async () => {
  const { ctx, page } = await open('/en/?paymock=wait', IPHONE);
  await walk(page, 'paywall');
  await page.evaluate(() => { const k = 'mentell_money_v15', s = JSON.parse(localStorage.getItem(k)); s.pendingPay = { o: 'order_T1', t: Date.now(), pp: 1, amount: 9900 }; localStorage.setItem(k, JSON.stringify(s)); });
  await page.reload(); await page.waitForSelector('#pwPage:not([hidden])');
  const link = await page.textContent('#pwOutside');
  assert.match(link, /Safari/); assert.ok(await page.isVisible('#pwOutside'));
  await page.click('#pwOutside');
  const url = await page.inputValue('#iosUrl'); await ctx.close();
  assert.doesNotMatch(url, /9876543210/);
  const b = await open(url, IPHONE.replace(/ Instagram.*/, ' Version/18.1 Safari/604.1'));
  const s = await b.page.evaluate(() => { const m = JSON.parse(localStorage.getItem('mentell_money_v15')); return { scr: document.querySelector('.scr.on').dataset.s, o: m.pendingPay && m.pendingPay.o, loans: m.emis.length }; });
  assert.deepStrictEqual([s.scr, s.o, s.loans > 0], ['paywall', 'order_T1', true]);
  await b.ctx.close();
});

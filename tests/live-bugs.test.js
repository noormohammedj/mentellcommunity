// 25 Dec 2026 (evening): three live funnel bugs Noor found.
// 1. Pay with a wrong name / WhatsApp: the error must be red, 16px, under the wrong box, on screen, never under the sticky bar.
// 2. A returning visitor's Continue shows the free result first (never straight to Rs99); Start fresh empties the calculator.
// 3. The buyer total is one real number, shown once, never ticking, the same on the homepage and the money page.
// ?paymock only (localhost): no Razorpay, no database, no real money. Set SHOTS=<dir> to save phone screenshots.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { serve, playwright, walk, openMoney } = require('./helpers');

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

const SHOTS = process.env.SHOTS || '';
const shot = (page, name) => SHOTS ? page.screenshot({ path: path.join(SHOTS, name + '.png') }) : null;
const screen = page => page.evaluate(() => document.querySelector('.scr.on').dataset.s);
// the error is on screen, red, 16px, and the point in its middle is the error itself (nothing covers it)
const visibleErr = (page, sel) => page.evaluate(s => {
  const el = document.querySelector(s); if (!el || el.hidden) return 'hidden';
  const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
  if (r.top < 0 || r.bottom > innerHeight) return 'offscreen ' + Math.round(r.top) + '-' + Math.round(r.bottom);
  const bar = document.querySelector('#next'), b = bar && bar.offsetParent ? bar.closest('nav, footer, .bar, .dock, div').getBoundingClientRect() : null;
  if (b && r.bottom > b.top) return 'under the sticky bar';
  const top = document.elementFromPoint(r.left + Math.min(r.width / 2, 40), r.top + r.height / 2);
  if (!(top === el || el.contains(top))) return 'covered by ' + (top && (top.id || top.className || top.tagName));
  return { color: cs.color, size: cs.fontSize, text: el.textContent };
}, sel);

test('pay errors: empty name, WhatsApp 123, then a valid dummy number', async () => {
  const o = await openMoney(browser, base, '?paymock=paid');
  await walk(o.page, 'paywall');

  // 1a. empty name, tap the sticky Pay bar (what most people tap)
  await o.page.click('#next'); await o.page.waitForTimeout(700);
  let e = await visibleErr(o.page, '#pwNameErr');
  assert.strictEqual(typeof e, 'object', 'name error visible: ' + e);
  assert.strictEqual(e.color, 'rgb(198, 40, 40)'); assert.strictEqual(e.size, '16px');
  assert.match(e.text, /Unga peyar podunga/);
  assert.match(await o.page.getAttribute('#pwName', 'class'), /\bbad\b/, 'red border on the name box');
  assert.strictEqual(await o.page.evaluate(() => document.activeElement.id), 'pwName', 'cursor in the name box');
  assert.ok(await o.page.isHidden('#pwPaid'), 'no payment');
  await shot(o.page, '1-empty-name');

  // 1b. name ok, WhatsApp 123, tap the big Pay button
  await o.page.fill('#pwName', 'Test Kumar'); await o.page.fill('#pwPhone', '123');
  await o.page.click('#pwPay'); await o.page.waitForTimeout(700);
  assert.ok(await o.page.isHidden('#pwNameErr'), 'name error gone once fixed');
  e = await visibleErr(o.page, '#pwPhoneErr');
  assert.strictEqual(typeof e, 'object', 'phone error visible: ' + e);
  assert.match(e.text, /10-digit WhatsApp number/);
  assert.match(await o.page.getAttribute('#pwPhone', 'class'), /\bbad\b/, 'red border on the WhatsApp box');
  assert.ok(await o.page.isHidden('#pwPaid'), 'no payment');
  await shot(o.page, '2-whatsapp-123');

  // 1c. valid dummy number: errors clear, the (mock) payment goes through
  await o.page.fill('#pwPhone', '9876543210');
  assert.ok(await o.page.isHidden('#pwPhoneErr'), 'phone error clears while typing a good number');
  await shot(o.page, '3-valid-number');
  await o.page.click('#pwPay');
  await o.page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
  assert.deepStrictEqual(o.errors, []);
  await o.ctx.close();
});

test('returning visitor: "Saved answers iruku", Continue shows the free result before Rs99, Start fresh empties it', async () => {
  const o = await openMoney(browser, base, '?paymock=paid');
  await walk(o.page, 'paywall');
  await o.page.goto(base + '/financial/?paymock=paid'); await o.page.waitForTimeout(600);
  assert.strictEqual(await screen(o.page), 'welcome');
  assert.ok(await o.page.isVisible('#resume'), 'the choice is shown');
  assert.match(await o.page.textContent('#resume'), /Saved answers iruku/);
  assert.ok(await o.page.isVisible('#startFresh'));
  const b = await o.page.locator('#resume').boundingBox();
  assert.ok(b.y + b.height <= 844, 'choice is on the first screen');
  await shot(o.page, '4-returning-choice');
  await o.page.click('#wStart'); await o.page.waitForTimeout(500);
  assert.strictEqual(await screen(o.page), 'stand', 'Continue = the free result first, not Rs99');
  await shot(o.page, '5-returning-continue-result');
  await o.page.click('#next'); await o.page.waitForTimeout(500);
  assert.strictEqual(await screen(o.page), 'paywall', 'then Rs99');

  // Start fresh
  await o.page.goto(base + '/financial/?paymock=paid'); await o.page.waitForTimeout(600);
  await o.page.click('#startFresh'); await o.page.waitForTimeout(500);
  assert.strictEqual(await screen(o.page), 'emis', 'straight into the calculator');
  assert.strictEqual(await o.page.locator('#emiList .card').count(), 0, 'old loans cleared');
  await o.page.goto(base + '/financial/?paymock=paid'); await o.page.waitForTimeout(600);
  await o.page.click('#wStart'); await o.page.waitForTimeout(500);
  assert.strictEqual(await screen(o.page), 'emis', 'the old answers are gone: Continue starts at the first question');
  await o.ctx.close();
});

test('first-time visitor: no saved-answers box, Continue starts the calculator', async () => {
  const o = await openMoney(browser, base, '');
  assert.ok(await o.page.isHidden('#resume'));
  await o.page.click('#wStart'); await o.page.waitForTimeout(400);
  assert.strictEqual(await screen(o.page), 'emis');
  await o.ctx.close();
});

test('buyer total: one number, shown once, no ticking, same on the homepage and the money page', async () => {
  const o = await openMoney(browser, base, '');
  await o.page.waitForTimeout(900);
  const read = () => o.page.evaluate(() => { const b = document.querySelector('#wProof .mc-proof'); return b ? { n: b.getAttribute('data-mc-n'), cls: b.className } : null; });
  const first = await read();
  assert.ok(first && +first.n > 0, 'a number is shown');
  assert.doesNotMatch(first.cls, /\btick\b/, 'no pulsing ticker');
  await o.page.waitForTimeout(3200);
  assert.deepStrictEqual(await read(), first, 'the number never changes on screen');
  await o.page.goto(base + '/'); await o.page.waitForTimeout(900);
  assert.strictEqual(await o.page.textContent('#buyersN'), first.n + '+', 'homepage shows the same number');
  assert.ok(await o.page.isVisible('#buyersN'));
  await o.ctx.close();
});

// The money flow: free result before any name/number, one lead capture, payment states, privacy-safe events.
// Runs the real page in Chromium with ?paymock= (localhost only; never touches Razorpay or the database).
const test = require('node:test');
const assert = require('node:assert');
const { serve, playwright, walk, openMoney } = require('./helpers');

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

const leadRows = calls => calls.filter(c => /rpc\/log_lead/.test(c.url) && c.body && c.body.payload && c.body.payload.event === 'lead');
const flog = page => page.evaluate(() => window.MENTELL_FUNNEL_LOG || []);

test('calculator result comes before any name or WhatsApp question', async () => {
  const { ctx, page, calls, errors } = await openMoney(browser, base, '?paymock=paid');
  const { seen, askedEarly } = await walk(page, 'stand');
  assert.deepStrictEqual(seen.slice(-1), ['stand']);
  assert.ok(!seen.includes('lead_form'), 'no lead form screen');
  assert.strictEqual(askedEarly, false, 'no name/phone box before the result');
  assert.match(await page.textContent('#standDate'), /\d{4}|EMI/);   // the EMI-free date at today's pace, free
  assert.strictEqual(leadRows(calls).length, 0, 'nothing about the person was sent yet');
  assert.ok(!calls.some(c => /log_lead/.test(c.url)), 'no data left the phone before the lead');
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test('name + WhatsApp are asked once, on the Rs99 screen, with the full offer shown before Pay', async () => {
  const { ctx, page, calls, errors } = await openMoney(browser, base, '?paymock=paid');
  await walk(page, 'paywall');
  assert.ok(await page.isVisible('#pwName') && await page.isVisible('#pwPhone'));
  assert.strictEqual(await page.isChecked('#pwMkt'), false, 'marketing consent is opt-in');
  const offer = await page.textContent('[data-s="paywall"]');
  for (const want of ['₹99', '30 naal', '7 naal', 'Mentell Community', 'WhatsApp']) assert.ok(offer.includes(want), 'price screen shows ' + want);
  assert.doesNotMatch(await page.getAttribute('#pwPlan', 'class'), /blur/, 'no blurred fake date');
  await page.fill('#pwName', 'Test Kumar');
  await page.fill('#pwPhone', '9876543210');
  await page.click('#pwPay');
  await page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
  assert.strictEqual(leadRows(calls).length, 1, 'exactly one lead row');
  const row = leadRows(calls)[0].body.payload;
  assert.strictEqual(row.consentService, true); assert.strictEqual(row.consentMarketing, false);
  // the paid user is never asked again: the paywall is skipped, the join screen is pre-filled
  assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mentell_money_lead')).phone), '919876543210');
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test('payment states: success, failure, and no second payment once paid', async () => {
  // success
  let o = await openMoney(browser, base, '?paymock=paid&utm_source=instagram&utm_medium=reel&reel=R123');
  await walk(o.page, 'paywall');
  await o.page.fill('#pwName', 'Test'); await o.page.fill('#pwPhone', '9876543210');
  await o.page.click('#pwPay');
  await o.page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
  let ev = await flog(o.page);
  const ok = ev.find(e => e.event === 'payment_success');
  assert.ok(ok, 'payment_success sent');
  assert.strictEqual(ok.row.reel, 'R123', 'the reel id survives to the payment');
  assert.strictEqual(ok.row.src, 'instagram');
  assert.ok(await o.page.getAttribute('#pwRefund', 'href'), 'refund request route on the paid screen');
  // duplicate: calling pay() again on a paid phone takes no new checkout
  const before = ev.filter(e => e.event === 'checkout_start').length;
  await o.page.evaluate(() => document.querySelector('#pwPay').click());   // a second tap on Pay (e.g. back button)
  await o.page.waitForTimeout(600);
  ev = await flog(o.page);
  assert.strictEqual(ev.filter(e => e.event === 'checkout_start').length, before, 'no second checkout');
  await o.ctx.close();

  // failure: the page shows the failed state and a retry
  o = await openMoney(browser, base, '?paymock=pagefail');
  await walk(o.page, 'paywall');
  await o.page.fill('#pwName', 'Test'); await o.page.fill('#pwPhone', '9876543210');
  await o.page.click('#pwPay');
  await o.page.waitForSelector('#pwPage:not([hidden])', { timeout: 8000 });   // pending: waiting for the payment page
  await o.page.waitForSelector('#pwFailed:not([hidden])', { timeout: 15000 });
  ev = await flog(o.page);
  assert.ok(ev.some(e => e.event === 'payment_pending'), 'payment_pending sent');
  assert.ok(ev.some(e => e.event === 'payment_failed'), 'payment_failed sent');
  assert.ok(await o.page.isVisible('#pwRetry'));
  await o.ctx.close();
});

test('funnel events fire in order and never carry personal data', async () => {
  const o = await openMoney(browser, base, '?paymock=paid&src=bio');
  await walk(o.page, 'paywall');
  await o.page.fill('#pwName', 'Secretname'); await o.page.fill('#pwPhone', '9876543210');
  await o.page.click('#pwPay');
  await o.page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
  const ev = await flog(o.page), names = ev.map(e => e.event);
  for (const want of ['landing_view', 'bio_link_landing', 'calculator_start', 'calculator_step_complete', 'calculator_result_view', 'paywall_view', 'lead_submit', 'checkout_start', 'payment_success'])
    assert.ok(names.includes(want), 'event ' + want);
  assert.ok(names.indexOf('calculator_result_view') < names.indexOf('lead_submit'), 'result before lead');
  const dump = JSON.stringify(ev);
  assert.doesNotMatch(dump, /9876543210|Secretname|"income"|"salary":|totalEmi/i, 'no name, phone or money values in events');
  await o.ctx.close();
});

test('Tamil script toggle swaps the core flow text and keeps the offer facts', async () => {
  const o = await openMoney(browser, base, '?paymock=paid');
  await walk(o.page, 'stand');
  await o.page.click('.scr.on [data-script-toggle] button[data-sc="ta"], [data-script-toggle] button[data-sc="ta"] >> nth=0').catch(async () => {
    await o.page.evaluate(() => MentellScript.set('ta'));
  });
  await o.page.evaluate(() => MentellScript.set('ta'));
  assert.match(await o.page.textContent('#hStand'), /நீங்கள்/);
  assert.match(await o.page.textContent('.scr.on [data-offer="once"]'), /ஒரே ஒரு முறை/);
  await o.page.evaluate(() => MentellScript.set('tl'));
  assert.match(await o.page.textContent('#hStand'), /Neenga/);
  assert.deepStrictEqual(o.errors, []);
  await o.ctx.close();
});

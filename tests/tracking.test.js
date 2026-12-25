// 25 Dec 2026 brief P0-1: where each sale came from.
// Lands with ?utm_source=meta_ad, walks to Rs99, pays with ?paymock (localhost only: no Razorpay, no database, no real money),
// and checks the order is tagged meta_ad and every funnel event carries utm_source=meta_ad.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, serve, playwright, walk, openMoney } = require('./helpers');

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

const flog = page => page.evaluate(() => window.MENTELL_FUNNEL_LOG || []);
const tags = page => page.evaluate(() => window.MENTELL_ORDER_TAGS || []);

test('?utm_source=meta_ad: the test order is tagged meta_ad and every funnel step carries it', async () => {
  const o = await openMoney(browser, base, '?paymock=paid&utm_source=meta_ad&utm_medium=paid&utm_campaign=dec25_emi');
  await walk(o.page, 'paywall');
  await o.page.fill('#pwName', 'Secretname'); await o.page.fill('#pwPhone', '9876543210');
  await o.page.click('#pwPay');
  await o.page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });

  const t = await tags(o.page);
  assert.strictEqual(t.length, 1, 'one order, tagged once');
  assert.match(t[0].p_order, /^[0-9a-f-]{36}$/, 'tag is for the order id');
  assert.strictEqual(t[0].p.utm_source, 'meta_ad');
  assert.strictEqual(t[0].p.utm_medium, 'paid');
  assert.strictEqual(t[0].p.utm_campaign, 'dec25_emi');
  assert.strictEqual(t[0].p.landing_page, '/financial/');
  assert.doesNotMatch(JSON.stringify(t), /9876543210|Secretname/, 'no name or number on the tag');

  const ev = await flog(o.page), names = ev.map(e => e.event);
  for (const want of ['landing_view', 'calculator_start', 'calculator_complete', 'paywall_view', 'pay_click', 'payment_success']) {
    const e = ev.find(x => x.event === want);
    assert.ok(e, 'event ' + want);
    assert.strictEqual(e.row.utm_source, 'meta_ad', want + ' carries utm_source=meta_ad');
    assert.strictEqual(e.row.campaign, 'dec25_emi', want + ' carries the campaign');
    assert.strictEqual(e.row.land, '/financial/', want + ' carries the landing page');
  }
  assert.ok(names.indexOf('calculator_complete') < names.indexOf('paywall_view'), 'complete before paywall');
  assert.ok(names.indexOf('pay_click') < names.indexOf('payment_success'), 'pay_click before success');
  assert.strictEqual(names.filter(n => n === 'calculator_complete').length, 1, 'calculator_complete once');
  assert.deepStrictEqual(o.errors, []);
  await o.ctx.close();
});

test('payment_failed carries utm_source too; Checkout notes carry the source', async () => {
  const o = await openMoney(browser, base, '?paymock=pagefail&utm_source=youtube');
  await walk(o.page, 'paywall');
  await o.page.fill('#pwName', 'Test'); await o.page.fill('#pwPhone', '9876543210');
  await o.page.click('#pwPay');
  await o.page.waitForSelector('#pwFailed:not([hidden])', { timeout: 20000 });
  const f = (await flog(o.page)).find(e => e.event === 'payment_failed');
  assert.ok(f, 'payment_failed sent');
  assert.strictEqual(f.row.utm_source, 'youtube');
  assert.strictEqual((await tags(o.page))[0].p.utm_source, 'youtube');
  const notes = await o.page.evaluate(() => window.MentellRzpNotes('00000000-0000-4000-8000-000000000001'));
  assert.deepStrictEqual(notes, { mentell_order: '00000000-0000-4000-8000-000000000001', utm_source: 'youtube', first_src: 'youtube', landing_page: '/financial/' });
  await o.ctx.close();
});

test('a later visit without utm keeps the ad as the source; first touch kept beside it', async () => {
  const o = await openMoney(browser, base, '?utm_source=meta_ad');
  await o.page.goto(base + '/financial/?paymock=paid');
  await o.page.waitForTimeout(300);
  const t = await o.page.evaluate(() => MentellFunnel.orderTag());
  assert.strictEqual(t.utm_source, 'meta_ad');
  assert.strictEqual(t.first_src, 'meta_ad');
  await o.ctx.close();
});

test('order tag goes through the API route table and the SQL migration exists', () => {
  const routes = fs.readFileSync(path.join(ROOT, 'supabase/functions/api/routes.ts'), 'utf8');
  assert.match(routes, /'orders\/tag':\s*\{ kind: 'rpc', target: 'tag_order', args: \{ p_order: uuid, p: json\(1200\) \}/);
  const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/20261225_order_attribution.sql'), 'utf8');
  for (const want of ['function public.tag_order', 'function public.admin_sales_by_source', 'function public.mentell_src_bucket',
    "'meta_ad'", "'instagram'", "'facebook'", "'youtube'", "'whatsapp'", "'organic_unknown'", "'calculator_complete'", "'pay_click'"])
    assert.ok(sql.includes(want), 'migration has ' + want);
  const admin = fs.readFileSync(path.join(ROOT, 'admin/index.html'), 'utf8');
  assert.match(admin, /admin_sales_by_source/); assert.match(admin, /mentell-sales-by-source\.csv/);
});

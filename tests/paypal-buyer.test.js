// Buyers outside India (PayPal): after paying, their tracker account is made with their full number, and their
// personal link (?a=) always opens something. All server answers are local; nothing reaches the database.
const test = require('node:test');
const assert = require('node:assert');
const { serve, playwright } = require('./helpers');

const TOK = '11111111-1111-4111-8111-111111111111', ORDER = '22222222-2222-4222-8222-222222222222';
const UNTIL = new Date(Date.now() + 20 * 864e5).toISOString();
let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

async function open(lang, query, linkAnswer, seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Singapore', locale: 'en-SG' });
  const page = await ctx.newPage(); const calls = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)/, r => r.abort());
  await page.route(/supabase\.co/, r => {
    const url = r.request().url(); let body = null; try { body = JSON.parse(r.request().postData() || 'null'); } catch (e) {}
    calls.push({ url, body });
    let a = null;
    if (/my_access_link/.test(url)) a = TOK;
    else if (/order_status/.test(url)) a = { status: 'paid', access_until: UNTIL };
    else if (/functions\/v1\/account/.test(url)) a = body.action === 'link' ? linkAnswer : { ok: false, err: 'phone' };
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a) });
  });
  if (seed) await page.addInitScript(s => { for (const k in s) if (!localStorage.getItem(k)) localStorage.setItem(k, s[k]); }, seed);
  await page.goto(base + '/' + lang + '/' + query);
  await page.waitForTimeout(700);
  return { ctx, page, calls, errors };
}

for (const [phone, sent] of [['+6591234567', '+6591234567'], ['+447911123456', '+447911123456'], ['919876543210', '9876543210']]) {
  test('account after paying keeps the country code: ' + phone, async () => {
    const { ctx, page, calls } = await open('en', '#paywall', { ok: false, err: 'no_account' }, {
      mentell_money_v15: JSON.stringify({ v: 15, at: 12, salary: 50000, emis: [{ type: 'personal', emi: 5000, months: 24 }], paid: { o: ORDER, u: UNTIL, f: false } }),
      mentell_money_lead: JSON.stringify({ name: 'Test', phone }) });
    await page.evaluate(() => document.querySelector('#pwGo').click()); await page.waitForTimeout(500);
    const su = calls.find(c => c.body && c.body.action === 'signup');
    assert.ok(su, 'signup was sent'); assert.strictEqual(su.body.phone, sent);
    await ctx.close();
  });
}

for (const lang of ['en', 'financial', 'hi', 'ja', 'zh', 'es', 'fr', 'de', 'ar'])
  test('personal link with no saved numbers says the plan is paid: /' + lang + '/', async () => {
    const { ctx, page, errors } = await open(lang, '?a=' + TOK, { ok: true, active: true, phone: '+6591234567', name: 'Test', order: { id: ORDER, access_until: UNTIL } });
    assert.strictEqual(await page.evaluate(() => document.querySelector('#rsOk').hidden), false);
    assert.ok((await page.textContent('#rsOkTxt')).length > 20);
    assert.strictEqual(await page.evaluate(o => JSON.parse(localStorage.getItem('mentell_money_v15')).paid.o === o, ORDER), true, 'unlocked in this browser');
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });

for (const [name, tz, saved, want] of [
  ['paid from /es/', 'Europe/Madrid', '/es/', '/es/'], ['another browser abroad', 'Europe/London', null, '/en/'],
  ['India', 'Asia/Kolkata', null, '/financial/'], ['bad saved value', 'Asia/Kolkata', '//evil.example/', '/financial/']])
  test('back from PayPal lands on the right language: ' + name, async () => {
    const ctx = await browser.newContext({ timezoneId: tz }); const page = await ctx.newPage();
    await page.route(/^https:/, r => r.abort());
    if (saved) await page.addInitScript(p => localStorage.setItem('mentell_pay_page', p), saved);
    await page.goto(base + '/financial.html#paywall'); await page.waitForURL(u => !/financial\.html/.test(u.pathname));
    assert.strictEqual(new URL(page.url()).pathname, want);
    assert.strictEqual(new URL(page.url()).hash.startsWith('#'), true);
    await ctx.close();
  });

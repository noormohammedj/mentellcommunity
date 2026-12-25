// 22 Dec 2026: the path from first visit to paying, on all nine money pages.
// Result before any name or number, one short price screen, words in the page's own language,
// UPI steps for India and PayPal steps abroad, and nothing cut off on a 360 px phone.
const test = require('node:test');
const assert = require('node:assert');
const { serve, playwright, walk } = require('./helpers');
const ONLY = process.env.PAGES ? process.env.PAGES.split(',') : null;   // PAGES=en,ar runs only those pages

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

async function open(dir, abroad, state) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, timezoneId: abroad ? 'America/New_York' : 'Asia/Kolkata', locale: abroad ? 'en-US' : 'en-IN' });
  if (state) await ctx.addInitScript(s => { if (!localStorage.getItem('mentell_money_v15')) for (const k in s) localStorage.setItem(k, s[k]); }, state);
  const page = await ctx.newPage(), calls = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/supabase\.co/, r => { calls.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }); });
  await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)|razorpay\.com|paypal\.com/, r => r.abort());
  await page.goto(base + '/' + dir + '/?paymock=paid'); await page.waitForTimeout(400);
  return { ctx, page, calls, errors };
}
const PAGES = ['financial', 'en', 'hi', 'es', 'fr', 'de', 'ar', 'zh', 'ja'];
const ENGLISH = /\b(Pay|sooner|up to|About|Back|Next|Start|Expenses|Short|Number|Your|With)\b/;

test('buying words: every language has every line with the same facts', async () => {
  const { ctx, page } = await open('en');
  const bad = await page.evaluate(() => {
    const B = MentellBuy, out = [], vars = s => (s.match(/\{\w\}/g) || []).sort().join();
    for (const l in B.words) {
      if (B.words[l].length !== B.keys.length) out.push(l + ' has ' + B.words[l].length + ' of ' + B.keys.length);
      B.words[l].forEach((s, i) => { if (vars(s) !== vars(B.words.en[i])) out.push(l + ' ' + B.keys[i]); if (!s && B.keys[i] !== 'priv') out.push(l + ' empty ' + B.keys[i]); });
    }
    return out;
  });
  assert.deepStrictEqual(bad, []);
  await ctx.close();
});

for (const dir of PAGES.filter(d => !ONLY || ONLY.includes(d))) for (const abroad of [false, true]) {
  test(`/${dir}/ ${abroad ? 'abroad (PayPal)' : 'India (Razorpay)'}: free result, then one short price screen, then paid`, async () => {
    const { ctx, page, calls, errors } = await open(dir, abroad);
    const { seen, askedEarly } = await walk(page, 'paywall');
    assert.ok(seen.includes('stand'), 'free result is shown before the price');
    assert.ok(!seen.includes('lead_form') && !askedEarly, 'no name or number before the result');
    assert.ok(!calls.some(c => /log_lead/.test(c)), 'nothing personal sent before Pay');
    const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, pay: document.querySelector('#pwPay').getBoundingClientRect().top + scrollY,
      text: document.querySelector('.scr.on').innerText, btn: document.querySelector('#pwPay').textContent, steps: document.querySelector('#pwSteps').textContent, bar: document.querySelector('#next').textContent,
      ui: ['#back', '#pwPlan', '#pwPay', '#pwLocal', '#pwWhat', '#pwSteps'].map(s => document.querySelector(s).textContent).join(' ') }));
    assert.strictEqual(m.over, 0, 'fits a 360 px phone');
    // [v45] /financial/ puts Noor, the sample and the FAQ above the form (Noor's 25 Dec order); the sticky Pay bar is always on screen
    const screens = dir === 'financial' ? 3 : 2;
    assert.ok(m.pay < 740 * screens, 'Pay within ' + screens + ' screens, is at ' + Math.round(m.pay));
    const price = abroad ? '$2.99' : '₹99';
    assert.ok(m.btn.includes(price) && m.bar.includes(price), 'price on both pay buttons');
    assert.match(m.steps, abroad ? /PayPal/ : /UPI/);
    assert.doesNotMatch(m.text, /\{\w\}|undefined|NaN|\bexact\b|₹299/);
    if (!['en', 'financial'].includes(dir)) assert.doesNotMatch(m.ui, ENGLISH, 'no English left in the buying controls');
    await page.click('#next'); await page.waitForTimeout(100);
    assert.ok(await page.isHidden('#pwPaid'), 'no payment without a name');
    await page.fill('#pwName', 'Test'); await page.fill('#pwPhone', abroad ? '2025550123' : '9876543210');
    await page.click('#pwPay');
    await page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
    assert.strictEqual(calls.filter(c => /log_lead/.test(c) && /"event":"lead"/.test(c)).length, 1, 'one lead row');
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  });
}

// answers saved on the old screen order (before 22 Dec 2026) land on the same screen by name
const OLD = ['welcome', 'emis', 'salary', 'snap_emi', 'lead_form', 'expenses', 'stand', 'habits', 'habit_amounts', 'cut_choice', 'paywall', 'calm', 'dashboard'];
const saved = (at, extra) => ({ mentell_money_v15: JSON.stringify(Object.assign({ v: 15, sv: 17, emis: [{ type: 'credit', balance: 80000, emi: 4000, rate: 36 }], noEmi: false, salary: 40000, exp: {}, habits: {}, cuts: {}, at: OLD.indexOf(at), paid: null, pendingPay: null }, extra || {})) });
for (const dir of ['en', 'ja'].filter(d => !ONLY || ONLY.includes(d))) {
  test(`/${dir}/ answers saved on the old steps carry over: visitor and buyer`, async () => {
    let o = await open(dir, false, saved('lead_form'));
    const on = page => page.evaluate(() => document.querySelector('.scr.on').dataset.s);
    await o.page.click('#wStart'); await o.page.waitForTimeout(200);
    assert.strictEqual(await on(o.page), 'expenses', 'the old name step resumes on the next question');
    assert.strictEqual(await o.page.evaluate(() => JSON.parse(localStorage.getItem('mentell_money_v15')).salary), 40000);
    assert.deepStrictEqual(o.errors, []); await o.ctx.close();
    o = await open(dir, false, saved('dashboard', { paid: { o: '00000000-0000-4000-8000-000000000001', u: new Date(Date.now() + 9e8).toISOString(), f: false } }));
    await o.page.click('#wStart'); await o.page.waitForTimeout(300);
    assert.strictEqual(await on(o.page), 'dashboard', 'a buyer keeps the plan and is never asked to pay again');
    assert.deepStrictEqual(o.errors, []); await o.ctx.close();
  });
}

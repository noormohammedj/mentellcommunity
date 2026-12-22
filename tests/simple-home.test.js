// 22 Dec 2026: the simple home after paying (/today/home.js). A person must see where they are going (loan-free date)
// and both log buttons without scrolling, log in two taps, undo it, and never have an amount or category guessed for them.
const test = require('node:test');
const assert = require('node:assert');
const { serve, playwright } = require('./helpers');

let srv, base, browser;
test.before(async () => { ({ srv, base } = await serve()); browser = await playwright().chromium.launch(); });
test.after(async () => { await browser.close(); srv.close(); });

const LOANS = [{ type: 'credit', balance: 80000, emi: 6000, rate: 36 }, { type: 'personal', balance: 300000, emi: 9500, rate: 14 }];
async function tracker(path, { emis = LOANS, w = 360, h = 640, simple = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/supabase\.co/, r => r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }));
  await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)|checkout\.razorpay/, r => r.abort());
  await page.addInitScript(({ emis, simple }) => {
    if (!simple) { let c; Object.defineProperty(window, 'MENTELL_CONFIG', { get: () => c, set: v => { c = v; c.simpleHome = false; } }); }
    if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
    localStorage.setItem('mentell_money_v15', JSON.stringify({ v: 15, sv: 18, emis: emis.map((e, i) => ({ id: 'e' + i, name: '', ...e })), noEmi: false, salary: 40000, exp: { rent: 9000 },
      habits: { smoke: { on: true, a: 6, b: 20 } }, cuts: {}, otherName: '', at: 15, planSent: true, paid: { o: '00000000-0000-4000-8000-000000000001', u: new Date(Date.now() + 28 * 864e5).toISOString() }, sawStand: true, rg: 'IN', started: true }));
    localStorage.setItem('mentell_trk', JSON.stringify({ phone: '910000000000', token: 't', refresh: 'r', exp: Date.now() + 9e9, name: 'Test' }));
    localStorage.setItem('mentell_trk_data', JSON.stringify({ name: 'Test', logs: [] }));
  }, { emis, simple });
  await page.goto(base + path + '?paymock=paid'); await page.waitForTimeout(400);
  await page.evaluate(() => MENTELL_API.goTo('tracker')); await page.waitForTimeout(300);
  return { ctx, page, errors, logs: () => page.evaluate(() => MENTELL_API.myLogs().map(l => [l.kind, l.cat, l.amount])) };
}
const PAGES = ['/financial/', '/en/', '/hi/', '/es/', '/fr/', '/de/', '/ar/', '/zh/', '/ja/'];

for (const p of PAGES) test(`${p}: date and both buttons are on the first screen of a small phone, no overflow, no missing words`, async () => {
  const { ctx, page, errors } = await tracker(p);
  const nav = (await page.locator('.sk-nav').boundingBox()).y;
  for (const s of ['.sh-top b', '[data-sh=save]', '[data-sh=spend]']) { const b = await page.locator(s).boundingBox(); assert.ok(b && b.y > 0 && b.y + b.height <= nav, s + ' visible without scrolling'); }
  assert.match(await page.textContent('.sh-top b'), /20\d\d/);
  assert.strictEqual(await page.locator('.sk-nav button').count(), 4);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
  assert.doesNotMatch(await page.locator('.td').innerText(), /undefined|\{\w\}/);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test('log a save, a spend, undo, delete from History; a typed amount and the category are never guessed', async () => {
  const { ctx, page, logs, errors } = await tracker('/financial/');
  const add = async (kind, amt) => { await page.click(`[data-sh=${kind}]`); assert.strictEqual(await page.locator('#tdCats [aria-pressed=true]').count(), 0, 'nothing ticked beforehand'); assert.strictEqual(await page.inputValue('#tdAmt'), ''); await page.fill('#tdAmt', String(amt)); };
  await add('save', 500); await page.click('#tdCats button >> nth=0');
  assert.strictEqual(await page.inputValue('#tdAmt'), '500', 'a category tap keeps the typed amount');
  await page.click('.td-sheet [data-td=commit]');
  assert.deepStrictEqual(await logs(), [['save', 'Skipped Smoking', 500]]);
  assert.match(await page.textContent('.sh-toast small'), /20\d\d/, 'says how the date moved');
  assert.ok(await page.isHidden('.td-rw').catch(() => true), 'no pop-up to close');
  await add('spend', 250); await page.click('.td-sheet [data-td=commit]');
  assert.deepStrictEqual((await logs())[1], ['spend', 'Other spend', 250], 'no category = other, not rent');
  await page.click('[data-shundo]');
  await page.waitForFunction(() => MENTELL_API.myLogs().length === 1);
  await page.click('[data-sknav=hist]'); await page.click('.sh-del'); assert.strictEqual((await logs()).length, 1, 'first tap only asks'); await page.click('.sh-del');
  await page.waitForFunction(() => MENTELL_API.myLogs().length === 0);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test('a loan whose EMI only covers interest is counted and named, never hidden behind a date', async () => {
  const stuck = { type: 'credit', balance: 200000, emi: 3000, rate: 42 };
  let t = await tracker('/en/', { emis: [stuck, LOANS[1]] });
  assert.match(await t.page.textContent('.sh-next'), /2 loans left/);
  assert.match(await t.page.textContent('.td-pane[data-pane=today] .td-note'), /not in this date/);
  await t.ctx.close();
  t = await tracker('/en/', { emis: [stuck] });
  assert.strictEqual(await t.page.locator('.sh-top b').count(), 0, 'no date shown');
  await t.page.click('[data-sknav=loan]');
  assert.match(await t.page.textContent('.td-pane[data-pane=way]'), /no closing date/);
  await t.ctx.close();
});

test('simpleHome:false brings the older screen back', async () => {
  const { ctx, page, errors } = await tracker('/en/', { simple: false });
  assert.strictEqual(await page.locator('.sh-trip').count(), 0);
  assert.strictEqual(await page.locator('.sk-nav button').count(), 5);
  assert.ok(await page.isVisible('.td-scene'));
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

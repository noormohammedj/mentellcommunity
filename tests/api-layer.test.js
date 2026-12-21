// The API layer (supabase/functions/api): the page-side client must send every backend call to a route the API
// knows, and with apiUrl switched on, the money page must not call Supabase directly at all.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, serve, playwright, walk } = require('./helpers');

const CONFIG = fs.readFileSync(path.join(ROOT, 'mentell-config.js'), 'utf8');
const ROUTES_TS = fs.readFileSync(path.join(ROOT, 'supabase/functions/api/routes.ts'), 'utf8');
const API = 'https://api.test/functions/v1/api';

// server side: route name -> target, from routes.ts
const SERVER = {};
for (const m of ROUTES_TS.matchAll(/^\s*'([a-z/-]+)':\s*\{\s*kind:\s*'(\w+)',\s*target:\s*'([a-z_-]+)'/gm)) SERVER[m[1]] = { kind: m[2], target: m[3] };

function client(apiUrl) {
  const src = CONFIG.replace(/apiUrl: '[^']*'/, `apiUrl: '${apiUrl}'`);
  const window = { location: { pathname: '/', search: '', hostname: 'localhost' }, navigator: { userAgent: 'test', language: 'en' } };
  const sandbox = { window, document: { readyState: 'complete', addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, querySelectorAll() { return []; }, createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; }, head: { appendChild() {} }, body: null, cookie: '' },
    navigator: window.navigator, location: window.location, localStorage: { getItem() { return null; }, setItem() {} }, sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    URLSearchParams, Intl, Date, Math, JSON, console, setTimeout, fetch: () => Promise.resolve() };
  window.fetch = sandbox.fetch;
  try { vm.runInNewContext(src, sandbox); } catch (e) { /* the rest of the config may need a real browser; the API client is self-contained */ }
  return window.MentellAPI;
}

// every database function / edge function the pages call, found in the page sources
function calledByPages() {
  const files = ['financial', 'en', 'hi', 'de', 'es', 'fr', 'ja', 'zh', 'ar'].map(p => p + '/index.html')
    .concat(['index.html', 'mentell-funnel.js', 'companion/companion.js', 'jodi/jodi.js']);
  const names = new Set();
  for (const f of files) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of s.matchAll(/(?:rpcAnon|dbCall|db)\('([a-z_]+)'/g)) names.add('/rest/v1/rpc/' + m[1]);
    for (const m of s.matchAll(/rest\/v1\/rpc\/([a-z_]+)'/g)) names.add('/rest/v1/rpc/' + m[1]);
    for (const m of s.matchAll(/payApi\('([a-z-]+)'/g)) names.add('/functions/v1/' + m[1]);
  }
  names.add('/rest/v1/rpc/log_lead');
  names.add('/functions/v1/account');
  names.add('/auth/v1/token?grant_type=refresh_token');
  names.add('/auth/v1/logout');
  return [...names].filter(n => !/admin_|am_admin/.test(n));
}

test('with apiUrl empty, pages call Supabase exactly as before', () => {
  const A = client('');
  assert.strictEqual(A.on, false);
  assert.strictEqual(A.url('/rest/v1/rpc/restore_access'), 'https://hghrmxpvmfxviwnmnskm.supabase.co/rest/v1/rpc/restore_access');
});

test('every backend call the pages make has an API route, and it is the same function on the server', () => {
  const A = client(API);
  assert.strictEqual(A.on, true);
  const used = calledByPages();
  assert.ok(used.length > 25, 'found the pages\' calls (' + used.length + ')');
  for (const p of used) {
    const url = A.url(p);
    assert.ok(url.startsWith(API + '/v1/'), p + ' goes through the API (got ' + url + ')');
    const route = url.slice(API.length + 4);
    const s = SERVER[route];
    assert.ok(s, p + ' -> ' + route + ' exists in routes.ts');
    const fn = p.replace(/^\/rest\/v1\/rpc\/|^\/functions\/v1\//, '');
    if (s.kind !== 'auth') assert.strictEqual(s.target, fn, route + ' runs ' + fn);
  }
});

test('admin calls are not routed (the admin page keeps its own login and checks)', () => {
  const A = client(API);
  assert.ok(!A.url('/rest/v1/rpc/admin_followups').startsWith(API));
});

test('with the API switched on, the money page sends the lead and events only to the API', async () => {
  const { srv, base } = await serve();
  const browser = await playwright().chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' });
    const page = await ctx.newPage();
    const direct = [], viaApi = [];
    await page.route('**/mentell-config.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: CONFIG.replace(/apiUrl: '[^']*'/, `apiUrl: '${API}'`) }));
    await page.route(/supabase\.co/, r => { direct.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' }); });
    await page.route(/api\.test/, r => { viaApi.push(r.request().url()); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: 'null' }); });
    await page.route(/googletagmanager|google-analytics|script\.google|jsdelivr|cdnjs|fonts\.(googleapis|gstatic)|checkout\.razorpay/, r => r.abort());
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/financial/?paymock=paid');
    await page.waitForTimeout(400);
    await walk(page, 'paywall');
    await page.fill('#pwName', 'Test Kumar');
    await page.fill('#pwPhone', '9876543210');
    await page.click('#pwPay');
    await page.waitForSelector('#pwPaid:not([hidden])', { timeout: 15000 });
    await page.waitForTimeout(500);
    assert.ok(viaApi.some(u => u.endsWith('/v1/leads')), 'the lead went to the API: ' + viaApi.join(', '));
    assert.deepStrictEqual(direct, [], 'nothing went straight to Supabase');
    assert.deepStrictEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); srv.close(); }
});

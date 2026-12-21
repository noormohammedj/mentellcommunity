// Tests for the API layer. Run:  deno test --allow-env supabase/functions/api/
// The backend (database, edge functions, auth) is faked by replacing fetch, so nothing real is called.
import { assertEquals, assert } from 'jsr:@std/assert@1';

Deno.env.set('SUPABASE_URL', 'https://sb.test');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'SECRET');
Deno.env.set('SUPABASE_ANON_KEY', 'PUBLIC');
Deno.env.set('API_CRON_KEY', 'CRON');
// a throwaway RSA key standing in for the Google service account
const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pk = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('pkcs8', kp.privateKey))));
Deno.env.set('GOOGLE_PLAY_SERVICE_ACCOUNT', JSON.stringify({ client_email: 'sa@test.iam', private_key: `-----BEGIN PRIVATE KEY-----\n${pk}\n-----END PRIVATE KEY-----\n` }));
let PLAY: Record<string, unknown> = {};
const { handle } = await import('./handler.ts');
const { ROUTES } = await import('./routes.ts');

type Call = { url: string; headers: Headers; body: string };
let calls: Call[] = [];
const counts = new Map<string, number>();
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input);
  const headers = new Headers(init?.headers);
  const body = String(init?.body ?? '');
  calls.push({ url, headers, body });
  if (url.endsWith('/rest/v1/rpc/api_hit')) {
    const { p_keys } = JSON.parse(body);
    return Response.json(p_keys.map((k: string) => { const n = (counts.get(k) || 0) + 1; counts.set(k, n); return n; }));
  }
  if (url.endsWith('/rest/v1/rpc/buyer_count')) return Response.json(353);
  if (url.endsWith('/rest/v1/rpc/tracker_state')) {
    return headers.get('authorization') === 'Bearer ' + JWT ? Response.json({ ok: true, logs: [] }) : Response.json({ message: 'JWT' }, { status: 401 });
  }
  if (url.includes('/functions/v1/create-order')) return Response.json({ order_id: 'x' });
  if (url === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'GTOKEN', expires_in: 3600 });
  if (url.includes('androidpublisher') && url.endsWith(':consume')) return new Response('{}');
  if (url.includes('androidpublisher') && url.includes('/voidedpurchases')) return Response.json({ voidedPurchases: [{ purchaseToken: 'TOKEN-123456', orderId: 'GPA.1' }] });
  if (url.includes('androidpublisher')) return Response.json(PLAY);
  if (url.endsWith('/rpc/apply_play_purchase')) return Response.json({ ok: true, status: 'paid', access_until: '2027-01-21' });
  if (url.endsWith('/rpc/revoke_play_purchase')) return Response.json({ ok: true, changed: true });
  return Response.json({ ok: true });
}) as typeof fetch;

const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const JWT = `${b64({ alg: 'HS256' })}.${b64({ sub: 'user-1', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const BASE = 'https://sb.test/functions/v1/api/v1/';
function req(route: string, body: unknown, h: Record<string, string> = {}) {
  return handle(new Request(BASE + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin: 'https://mentell.co.in', 'x-forwarded-for': '1.2.3.4', ...h },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
}
const reset = () => { calls = []; counts.clear(); };

Deno.test('a public route runs the database function with the server key and passes its answer through', async () => {
  reset();
  const r = await req('stats/buyers', {});
  assertEquals(r.status, 200);
  assertEquals(await r.json(), 353);
  assertEquals(r.headers.get('access-control-allow-origin'), 'https://mentell.co.in');
  assertEquals(r.headers.get('cache-control'), 'public, max-age=60');
  const c = calls.find((c) => c.url.endsWith('/rpc/buyer_count'))!;
  assertEquals(c.headers.get('apikey'), 'SECRET');
});

Deno.test('unknown routes, other websites and GET are refused', async () => {
  reset();
  assertEquals((await req('rpc/restore_access', {})).status, 404);
  assertEquals((await req('stats/buyers', {}, { origin: 'https://evil.example' })).status, 403);
  const g = await handle(new Request(BASE + 'stats/buyers', { headers: { origin: 'https://mentell.co.in' } }));
  assertEquals(g.status, 405);
  assertEquals(calls.length, 0);
});

Deno.test('the Android app (no Origin header) is allowed', async () => {
  reset();
  const r = await req('stats/buyers', {}, { origin: '' });
  assertEquals(r.status, 200);
});

Deno.test('bad input is refused before anything reaches the backend', async () => {
  reset();
  for (const [route, body] of [
    ['access/restore', { p_phone: 'abc' }],
    ['access/restore', { p_phone: '9876543210', p_email: 'not-an-email' }],
    ['access/restore', { p_phone: '9876543210', p_extra: 1 }],
    ['orders/status', { p_order: "1' or 1=1" }],
    ['leads', { payload: 'x'.repeat(10) }],
    ['me/log', { p_id: 'a', p_day: '2026-13-45', p_kind: 'save', p_amount: 10 }],
  ] as const) {
    const r = await req(route, body);
    assertEquals(r.status, 400, route + ' ' + JSON.stringify(body));
    assert(String((await r.json()).message).startsWith('bad_input'));
  }
  assertEquals((await req('leads', '{not json')).status, 400);
  assertEquals(calls.length, 0);
});

Deno.test('restore: an empty email is fine (pages send "" when the person left it blank)', async () => {
  reset();
  assertEquals((await req('access/restore', { p_phone: '9876543210', p_email: '' })).status, 200);
});

Deno.test('restore is limited per IP: the 7th try in 10 minutes gets 429 with Retry-After', async () => {
  reset();
  for (let i = 0; i < 6; i++) assertEquals((await req('access/restore', { p_phone: '98765432' + (10 + i) })).status, 200);
  const r = await req('access/restore', { p_phone: '9876543299' });
  assertEquals(r.status, 429);
  assert(+r.headers.get('retry-after')! > 0);
  assertEquals((await r.json()).message, 'too_many_requests');
});

Deno.test('restore is limited per phone even from many IPs', async () => {
  reset();
  for (let i = 0; i < 5; i++) assertEquals((await req('access/restore', { p_phone: '9876543210' }, { 'x-forwarded-for': '10.0.0.' + i })).status, 200);
  assertEquals((await req('access/restore', { p_phone: '+91 98765 43210' }, { 'x-forwarded-for': '10.0.0.99' })).status, 429);
});

Deno.test('phone numbers and IPs are hashed before they are counted', async () => {
  reset();
  await req('access/restore', { p_phone: '9876543210' });
  const c = calls.find((c) => c.url.endsWith('/rpc/api_hit'))!;
  assert(!c.body.includes('9876543210') && !c.body.includes('1.2.3.4'));
});

Deno.test('"me" routes need a login and run with the person\'s own token', async () => {
  reset();
  assertEquals((await req('me/state', {})).status, 401);
  const r = await req('me/state', {}, { authorization: 'Bearer ' + JWT });
  assertEquals(r.status, 200);
  assertEquals((await r.json()).ok, true);
  const c = calls.find((c) => c.url.endsWith('/rpc/tracker_state'))!;
  assertEquals(c.headers.get('apikey'), 'PUBLIC');
});

Deno.test('edge-function routes are forwarded to the existing function', async () => {
  reset();
  const r = await req('orders/razorpay', { phone: '9876543210', name: 'Ravi' });
  assertEquals(r.status, 200);
  assert(calls.some((c) => c.url === 'https://sb.test/functions/v1/create-order'));
});

Deno.test('the database counter failing never blocks a buyer (fails open)', async () => {
  reset();
  const real = globalThis.fetch;
  globalThis.fetch = ((u: string, i?: RequestInit) =>
    String(u).endsWith('/api_hit') ? Promise.resolve(new Response('down', { status: 500 })) : real(u, i)) as typeof fetch;
  try { assertEquals((await req('stats/buyers', {})).status, 200); } finally { globalThis.fetch = real; }
});

Deno.test('every route has at least one limit', () => {
  for (const [k, r] of Object.entries(ROUTES)) assert(r.limits.length > 0, k);
});

Deno.test('CORS preflight answers without touching the backend', async () => {
  reset();
  const r = await handle(new Request(BASE + 'access/restore', { method: 'OPTIONS', headers: { origin: 'https://mentell.co.in' } }));
  assertEquals(r.status, 204);
  assert(r.headers.get('access-control-allow-headers')!.includes('authorization'));
  assertEquals(calls.length, 0);
});

const ORDER = '11111111-2222-4333-8444-555555555555';
const verify = () => req('play/verify', { order_id: ORDER, product_id: 'money_plan_30d', purchase_token: 'TOKEN-123456' }, { origin: '' });

Deno.test('Play: a real completed purchase for this order is granted, then consumed', async () => {
  reset();
  PLAY = { purchaseState: 0, orderId: 'GPA.1', obfuscatedExternalAccountId: ORDER, regionCode: 'IN' };
  const r = await verify();
  assertEquals(r.status, 200);
  assertEquals((await r.json()).status, 'paid');
  const g = calls.find((c) => c.url.endsWith('/rpc/apply_play_purchase'))!;
  assertEquals(JSON.parse(g.body).p_google_order, 'GPA.1');
  assertEquals(g.headers.get('apikey'), 'SECRET');
  assert(calls.some((c) => c.url.endsWith(':consume')));
  const t = calls.find((c) => c.url === 'https://oauth2.googleapis.com/token')!;
  assertEquals(String(t.body).split('assertion=')[1].split('.').length, 3, 'a signed JWT was sent to Google');
});

Deno.test('Play: pending, cancelled or another order\'s purchase grants nothing', async () => {
  for (const [p, want] of [
    [{ purchaseState: 2, orderId: 'GPA.2', obfuscatedExternalAccountId: ORDER }, 'pending'],
    [{ purchaseState: 1, orderId: 'GPA.2', obfuscatedExternalAccountId: ORDER }, 'not_paid'],
    [{ purchaseState: 0, orderId: 'GPA.2', obfuscatedExternalAccountId: '99999999-2222-4333-8444-555555555555' }, 'not_paid'],
  ] as const) {
    reset(); PLAY = p;
    const j = await (await verify()).json();
    assertEquals(j.status, want);
    assert(!calls.some((c) => c.url.endsWith('/rpc/apply_play_purchase')));
    assert(!calls.some((c) => c.url.endsWith(':consume')));
  }
});

Deno.test('Play: unknown product is refused without granting', async () => {
  reset(); PLAY = { purchaseState: 0, orderId: 'GPA.3', obfuscatedExternalAccountId: ORDER };
  const j = await (await req('play/verify', { order_id: ORDER, product_id: 'free_stuff', purchase_token: 'TOKEN-123456' }, { origin: '' })).json();
  assertEquals(j.ok, false);
  assert(!calls.some((c) => c.url.endsWith('/rpc/apply_play_purchase')));
});

Deno.test('Play refunds job: only with the cron key, and it revokes voided purchases', async () => {
  reset();
  assertEquals((await req('play/voided', {}, { origin: '' })).status, 403);
  const r = await req('play/voided', {}, { origin: '', 'x-cron-key': 'CRON' });
  assertEquals((await r.json()).revoked, 1);
});

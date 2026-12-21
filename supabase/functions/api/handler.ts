// Mentell API layer ("api" Edge Function): the request handler. [v1, 21 Dec 2026]
//
//   website / Android app  ->  https://<project>.supabase.co/functions/v1/api/v1/<route>  ->  database / payments / auth
//
// One front door for the whole product. It:
//   1. accepts only the routes in routes.ts (everything else is 404),
//   2. checks every input (type, length, format; unknown fields refused),
//   3. limits how often each IP, phone number, order and signed-in person may call (public.api_hit),
//   4. runs the call on the server, so the browser never needs to reach a database function itself,
//   5. answers with the same JSON the backend gave, so existing pages keep working unchanged.
//
// Deploy:  supabase functions deploy api --no-verify-jwt     (public routes have no login; "me" routes check the token below)
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY are provided by Supabase.
//          Optional: MENTELL_PUBLIC_KEY (the sb_publishable_ key, if the legacy anon key is turned off),
//                    MENTELL_SECRET_KEY (an sb_secret_ key, if the legacy service_role key is turned off),
//                    API_ALLOWED_ORIGINS (comma list; default mentell.co.in + www), API_SALT (hashes IPs before storing).

import { checkArgs, orderOf, phoneOf, ROUTES, type Route } from './routes.ts';
import { checkPurchase, consume, voided } from './play.ts';

const SB = Deno.env.get('SUPABASE_URL')!;
const SECRET = Deno.env.get('MENTELL_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PUBLIC = Deno.env.get('MENTELL_PUBLIC_KEY') || Deno.env.get('SUPABASE_ANON_KEY')!;
const SALT = Deno.env.get('API_SALT') || 'mentell-api';
const CRON_KEY = Deno.env.get('API_CRON_KEY') || '';   // the nightly play/voided job sends it as x-cron-key
const ORIGINS = (Deno.env.get('API_ALLOWED_ORIGINS') || 'https://mentell.co.in,https://www.mentell.co.in')
  .split(',').map((s) => s.trim()).filter(Boolean);
const MAX_BODY = 96 * 1024;
const VERSION = '1.0.0';

// ---------- small helpers ----------
function cors(origin: string | null): Record<string, string> {
  const ok = origin && (ORIGINS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info, x-mentell-client',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
function send(status: number, body: unknown, origin: string | null, extra: Record<string, string> = {}): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Mentell-Api': VERSION, ...cors(origin), ...extra },
  });
}
// The same error shape PostgREST uses ({message}), so the pages' existing error handling keeps working.
const fail = (status: number, code: string, origin: string | null, extra: Record<string, string> = {}) =>
  send(status, { error: code, message: code }, origin, extra);

function clientIp(req: Request): string {
  const f = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || '';
  return f.split(',')[0].trim() || 'unknown';
}
async function hash(s: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + '|' + s));
  return Array.from(new Uint8Array(b).slice(0, 12)).map((x) => x.toString(16).padStart(2, '0')).join('');
}
// The signed-in person's id from their Supabase token. The token is checked by the database itself on every "me" call
// (PostgREST rejects a bad signature), so here it is only read, to count that person's calls.
function userOf(bearer: string): string | null {
  try {
    const p = JSON.parse(atob(bearer.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!p.sub || (p.exp && p.exp * 1000 < Date.now() - 60_000)) return null;
    return String(p.sub);
  } catch { return null; }
}

// ---------- limits ----------
// One database round trip for all of a request's limits. Returns the seconds to wait, or 0.
async function overLimit(r: Route, keys: Record<string, string | null>, name: string): Promise<number> {
  const ks: string[] = [], ws: number[] = [], mx: number[] = [];
  for (const l of r.limits) {
    const who = keys[l.by];
    if (!who) continue;
    ks.push(`${name}|${l.by}:${who}|${l.per}`); ws.push(l.per); mx.push(l.max);
  }
  if (!ks.length) return 0;
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/api_hit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: `Bearer ${SECRET}` },
      body: JSON.stringify({ p_keys: ks, p_windows: ws }),
    });
    if (!res.ok) { console.error('api_hit', res.status, await res.text()); return 0; } // fail open: never block a real buyer on our bug
    const counts: number[] = await res.json();
    let wait = 0;
    counts.forEach((n, i) => {
      if (n > mx[i]) wait = Math.max(wait, ws[i] - (Math.floor(Date.now() / 1000) % ws[i]));
    });
    return wait;
  } catch (e) { console.error('api_hit', e); return 0; }
}

// ---------- backends ----------
async function pass(res: Response, origin: string | null, cache?: number): Promise<Response> {
  const txt = await res.text();
  const extra: Record<string, string> = {};
  if (cache && res.ok) extra['Cache-Control'] = `public, max-age=${cache}`;
  return new Response(res.status === 204 ? null : txt || null, {
    status: res.status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Mentell-Api': VERSION, ...cors(origin), ...extra },
  });
}

async function serverRpc(fn: string, args: unknown): Promise<unknown> {
  const res = await fetch(`${SB}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: `Bearer ${SECRET}` },
    body: JSON.stringify(args),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok) throw new Error(fn + '_' + res.status);
  return j;
}

// Google Play: never trust the app's word that it paid; ask Google, then grant, then consume.
async function runPlay(r: Route, body: Record<string, unknown>, origin: string | null): Promise<Response> {
  if (r.target === 'voided') {
    let changed = 0;
    for (const v of await voided(10)) {
      const x = await serverRpc('revoke_play_purchase', { p_token: v.purchaseToken }) as { changed?: boolean };
      if (x && x.changed) changed++;
    }
    return send(200, { ok: true, revoked: changed }, origin);
  }
  const order = String(body.order_id), product = String(body.product_id), token = String(body.purchase_token);
  const c = await checkPurchase(product, token, order);
  if (!c.ok) {
    console.warn(JSON.stringify({ at: 'play_refused', why: c.why }));
    return send(200, { ok: false, status: c.why === 'pending' ? 'pending' : 'not_paid', why: c.why }, origin);
  }
  const g = await serverRpc('apply_play_purchase', {
    p_order: order, p_token: token, p_google_order: c.orderId, p_product: product,
    p_price_micros: c.priceMicros, p_currency: c.currency, p_raw: c.raw,
  }) as { ok?: boolean };
  if (g && g.ok) await consume(product, token).catch((e) => console.error('play_consume', String(e)));   // retried on the next verify
  return send(200, g, origin);
}

async function run(r: Route, body: Record<string, unknown>, bearer: string, ip: string, origin: string | null): Promise<Response> {
  const json = JSON.stringify(body);
  if (r.kind === 'play') return runPlay(r, body, origin);
  if (r.kind === 'rpc') {
    return pass(await fetch(`${SB}/rest/v1/rpc/${r.target}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'X-Forwarded-For': ip },
      body: json,
    }), origin, r.cache);
  }
  if (r.kind === 'me') {
    return pass(await fetch(`${SB}/rest/v1/rpc/${r.target}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: PUBLIC, Authorization: `Bearer ${bearer}`, 'X-Forwarded-For': ip },
      body: json,
    }), origin);
  }
  if (r.kind === 'fn') {
    return pass(await fetch(`${SB}/functions/v1/${r.target}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: PUBLIC, 'X-Forwarded-For': ip },
      body: json,
    }), origin);
  }
  // auth
  if (r.target === 'refresh') {
    return pass(await fetch(`${SB}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: PUBLIC, 'X-Forwarded-For': ip }, body: json,
    }), origin);
  }
  if (!bearer) return send(204, null, origin);
  return pass(await fetch(`${SB}/auth/v1/logout`, {
    method: 'POST', headers: { apikey: PUBLIC, Authorization: `Bearer ${bearer}`, 'X-Forwarded-For': ip },
  }), origin);
}

// ---------- the server ----------
export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get('origin');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });

  // a browser on another website may not use this API (the Android app sends no Origin)
  if (origin && !ORIGINS.includes(origin) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return fail(403, 'origin_not_allowed', origin);
  }

  const path = new URL(req.url).pathname;
  const m = /\/v1\/(.+?)\/?$/.exec(path.replace(/^\/(functions\/v1\/)?api/, ''));
  const name = m ? m[1] : '';
  if (name === 'health') return send(200, { ok: true, version: VERSION }, origin);
  const r = ROUTES[name];
  if (!r) return fail(404, 'no_such_route', origin);
  if (req.method !== 'POST') return fail(405, 'use_post', origin, { Allow: 'POST' });

  const raw = await req.text();
  if (raw.length > MAX_BODY) return fail(413, 'too_big', origin);
  let body: Record<string, unknown> = {};
  if (raw.trim()) {
    try { body = JSON.parse(raw); } catch { return fail(400, 'bad_json', origin); }
  }
  const why = checkArgs(r, body);
  if (why) return fail(400, 'bad_input:' + why, origin);

  if (r.kind === 'play' && r.target === 'voided' && (!CRON_KEY || req.headers.get('x-cron-key') !== CRON_KEY)) {
    return fail(403, 'cron_only', origin);
  }

  const auth = req.headers.get('authorization') || '';
  const bearer = /^Bearer\s+(.+)$/i.exec(auth)?.[1] || '';
  const uid = r.kind === 'me' ? userOf(bearer) : null;
  if (r.kind === 'me' && !uid) return fail(401, 'login_needed', origin);

  const ip = clientIp(req);
  const ph = phoneOf(body), ord = orderOf(body);
  const wait = await overLimit(r, {
    ip: await hash('ip:' + ip),
    phone: ph ? await hash('ph:' + ph) : null,
    order: ord ? await hash('or:' + ord) : null,
    user: uid,
  }, name);
  if (wait) {
    console.warn(JSON.stringify({ at: 'limit', route: name, client: req.headers.get('x-mentell-client') || 'web' }));
    return fail(429, 'too_many_requests', origin, { 'Retry-After': String(wait) });
  }

  try {
    return await run(r, body, bearer, ip, origin);
  } catch (e) {
    console.error(JSON.stringify({ at: 'backend', route: name, err: String(e) }));
    return fail(502, 'backend_unreachable', origin);
  }
}



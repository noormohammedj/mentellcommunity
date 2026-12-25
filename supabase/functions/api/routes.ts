// Mentell API layer: the route table. [v1, 21 Dec 2026]
//
// Every call the website and the Android app make to the backend is listed here, by a public route name.
// A route says which backend call it runs, who may call it, what input it accepts and how often.
// Anything not in this table is refused, so the browser can no longer reach a database function by name.
//
// kinds:  rpc  = a database function (public.<fn>), run by the API with the server key
//         me   = a database function run as the signed-in person (their own token, auth.uid() inside)
//         fn   = one of the existing Supabase Edge Functions (account, create-order, verify-payment)
//         auth = Supabase Auth (refresh a session, log out)
//         play = Google Play Billing, checked with Google's server (play.ts)

export type Check = (v: unknown) => string | null; // null = fine, else the reason
export type Limit = { by: 'ip' | 'phone' | 'user' | 'order'; max: number; per: number }; // per = seconds
export type Route = {
  kind: 'rpc' | 'me' | 'fn' | 'auth' | 'play';
  target: string;              // function name, edge function name or auth action
  args?: Record<string, Check>; // allowed keys and their checks; keys not listed are refused
  anyArgs?: number;            // instead of args: accept any JSON object up to this many bytes
  limits: Limit[];
  cache?: number;              // seconds a browser may cache a public answer
};

// ---------- input checks ----------
const isStr = (v: unknown) => typeof v === 'string';
export const opt = (c: Check): Check => (v) => (v === undefined || v === null ? null : c(v));
export const text = (max: number, min = 0): Check => (v) =>
  !isStr(v) ? 'not_text' : (v as string).length > max ? 'too_long' : (v as string).trim().length < min ? 'empty' : null;
export const phone: Check = (v) => {
  if (!isStr(v)) return 'not_text';
  const d = (v as string).replace(/[\s\-()+]/g, '');
  return /^\d{8,15}$/.test(d) ? null : 'bad_phone';
};
export const email: Check = (v) =>
  !isStr(v) ? 'not_text' : (v as string) === '' ? null : (v as string).length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v as string) ? null : 'bad_email';
export const uuid: Check = (v) =>
  isStr(v) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v as string) ? null : 'bad_id';
export const token: Check = (v) => (isStr(v) && /^[A-Za-z0-9_\-.]{6,200}$/.test(v as string) ? null : 'bad_token');
export const day: Check = (v) => (isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v as string) && !isNaN(Date.parse(v as string)) ? null : 'bad_date');
export const int = (min: number, max: number): Check => (v) =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? null : 'bad_number';
export const bool: Check = (v) => (typeof v === 'boolean' ? null : 'bad_flag');
export const oneOf = (...xs: string[]): Check => (v) => (isStr(v) && xs.includes(v as string) ? null : 'bad_choice');
export const json = (maxBytes: number): Check => (v) =>
  v === null || typeof v !== 'object' ? 'not_object' : JSON.stringify(v).length > maxBytes ? 'too_big' : null;
export const days = (maxN: number): Check => (v) =>
  !Array.isArray(v) ? 'not_list' : v.length > maxN ? 'too_long' : v.every((x) => day(x) === null) ? null : 'bad_date';

// ---------- limits (fixed windows, counted in public.api_rate) ----------
const MIN = 60, HOUR = 3600, DAY = 86400;
const ip = (max: number, per: number): Limit => ({ by: 'ip', max, per });
const ph = (max: number, per: number): Limit => ({ by: 'phone', max, per });
const user = (max: number, per: number): Limit => ({ by: 'user', max, per });
const order = (max: number, per: number): Limit => ({ by: 'order', max, per });

// ---------- the table ----------
export const ROUTES: Record<string, Route> = {
  // public numbers shown on the pages
  'stats/buyers':         { kind: 'rpc', target: 'buyer_count', args: {}, limits: [ip(60, MIN)], cache: 60 },
  'stats/recent-buyers':  { kind: 'rpc', target: 'recent_buyers', args: {}, limits: [ip(60, MIN)], cache: 60 },
  'notify/live':          { kind: 'rpc', target: 'notify_live', args: {}, limits: [ip(60, MIN)], cache: 300 },

  // leads and analytics (the "fake leads" risk)
  'leads':  { kind: 'rpc', target: 'log_lead', args: { payload: json(8000) }, limits: [ip(8, MIN), ip(60, DAY)] },
  'events': { kind: 'rpc', target: 'log_funnel_event', args: { p: json(4000) }, limits: [ip(120, MIN), ip(3000, DAY)] },

  // buying the Rs99 plan
  'orders/razorpay': { kind: 'fn', target: 'create-order', args: { phone, name: text(80) },
                       limits: [ip(6, 10 * MIN), ph(4, 10 * MIN), ip(30, DAY)] },
  'orders/verify':   { kind: 'fn', target: 'verify-payment',
                       args: { order_id: uuid, razorpay_order_id: opt(text(64)), razorpay_payment_id: opt(text(64)), razorpay_signature: opt(text(256)) },
                       limits: [ip(60, 10 * MIN), order(40, 10 * MIN)] },
  'orders/page':     { kind: 'rpc', target: 'start_page_order', args: { p_phone: phone, p_name: opt(text(80)), p_product: opt(text(40)) },
                       limits: [ip(6, 10 * MIN), ph(4, 10 * MIN), ip(30, DAY)] },
  'orders/paypal':   { kind: 'rpc', target: 'start_paypal_order', args: { p_phone: phone, p_name: opt(text(80)) },
                       limits: [ip(6, 10 * MIN), ph(4, 10 * MIN)] },
  'orders/paypal/claim': { kind: 'rpc', target: 'claim_paypal', args: { p_order: uuid, p_txn: text(40, 6) },
                       limits: [ip(10, 10 * MIN), order(5, 10 * MIN)] },
  'orders/status':   { kind: 'rpc', target: 'order_status', args: { p_order: uuid }, limits: [ip(120, 10 * MIN), order(90, 10 * MIN)] },
  'orders/link':     { kind: 'rpc', target: 'my_access_link', args: { p_order: uuid }, limits: [ip(30, 10 * MIN)] },
  // [v44] where the buyer came from (utm / referrer host / landing path), saved on the order once (20261225_order_attribution.sql)
  'orders/tag':      { kind: 'rpc', target: 'tag_order', args: { p_order: uuid, p: json(1200) },
                       limits: [ip(20, 10 * MIN), order(3, 10 * MIN)] },

  // buying inside the Android app with Google Play Billing (play.ts)
  'play/start':  { kind: 'rpc', target: 'start_play_order', args: { p_phone: phone, p_name: opt(text(80)) },
                   limits: [ip(6, 10 * MIN), ph(4, 10 * MIN), ip(30, DAY)] },
  'play/verify': { kind: 'play', target: 'verify', args: { order_id: uuid, product_id: text(64, 1), purchase_token: text(600, 10) },
                   limits: [ip(30, 10 * MIN), order(20, 10 * MIN)] },
  'play/voided': { kind: 'play', target: 'voided', args: {}, limits: [ip(6, HOUR)] },   // nightly job only (needs the cron key)

  // getting a paid plan back (the "guessing" risk)
  'access/restore':      { kind: 'rpc', target: 'restore_access', args: { p_phone: phone, p_email: opt(email) },
                           limits: [ip(6, 10 * MIN), ph(5, HOUR), ip(30, DAY)] },
  'access/request-link': { kind: 'rpc', target: 'request_my_link', args: { p_phone: phone },
                           limits: [ip(3, 10 * MIN), ph(3, HOUR), ip(10, DAY)] },
  'access/gift':         { kind: 'rpc', target: 'redeem_gift', args: { p_id: token }, limits: [ip(10, 10 * MIN), ip(40, DAY)] },
  'access/resume':       { kind: 'rpc', target: 'resume_plan', args: { p_token: token }, limits: [ip(20, 10 * MIN)] },

  // tracker account: signup / login / recover / link (existing "account" Edge Function)
  'account': { kind: 'fn', target: 'account', anyArgs: 90000, limits: [ip(20, 10 * MIN), ph(10, 10 * MIN), ip(100, DAY)] },
  'auth/refresh': { kind: 'auth', target: 'refresh', args: { refresh_token: text(512, 8) }, limits: [ip(60, 10 * MIN)] },
  'auth/logout':  { kind: 'auth', target: 'logout', args: {}, limits: [ip(30, 10 * MIN)] },

  // the signed-in person's own tracker
  'me/state':  { kind: 'me', target: 'tracker_state', args: {}, limits: [user(120, MIN)] },
  'me/plan':   { kind: 'me', target: 'tracker_save_plan', args: { p_inputs: json(80000), p_summary: opt(json(10000)), p_flow: opt(int(0, 999)) },
                 limits: [user(30, MIN)] },
  'me/log':    { kind: 'me', target: 'tracker_log',
                 args: { p_id: text(64, 1), p_day: day, p_kind: text(20, 1), p_cat: opt(text(40)), p_amount: int(-100000000, 100000000), p_note: opt(text(500)) },
                 limits: [user(60, MIN), user(1500, DAY)] },
  'me/delete': { kind: 'me', target: 'tracker_delete', args: { p_id: text(64, 1) }, limits: [user(60, MIN)] },
  'me/launch': { kind: 'me', target: 'tracker_launch', args: { p_city: opt(text(60)), p_job: opt(text(60)), p_pay: opt(text(40)) },
                 limits: [user(10, MIN)] },

  // Jodi Kuruvi (buddy)
  'jodi/get':    { kind: 'me', target: 'jodi_get', args: {}, limits: [user(60, MIN)] },
  'jodi/invite': { kind: 'me', target: 'jodi_invite', args: {}, limits: [user(10, MIN)] },
  'jodi/accept': { kind: 'me', target: 'jodi_accept', args: { p_code: text(16, 4) }, limits: [user(10, 10 * MIN)] },
  'jodi/chirp':  { kind: 'me', target: 'jodi_chirp', args: { p_code: int(0, 999), p_n: opt(int(0, 99)) }, limits: [user(30, MIN)] },
  'jodi/push':   { kind: 'me', target: 'jodi_push',
                   args: { p_name: opt(text(40)), p_day: day, p_logged: bool, p_full: bool, p_streak: int(0, 100000), p_freedom: int(-1, 100000),
                           p_level: int(0, 1000), p_tz: opt(int(-900, 900)), p_lang: opt(text(8)), p_days: opt(days(400)) },
                   limits: [user(30, MIN)] },
  'jodi/leave':  { kind: 'me', target: 'jodi_leave', args: {}, limits: [user(10, MIN)] },
  'jodi/report': { kind: 'me', target: 'jodi_report', args: { p_reason: opt(text(300)) }, limits: [user(5, HOUR)] },
};

// Check a body against a route. Returns the reason it is refused, or null.
export function checkArgs(r: Route, body: Record<string, unknown>): string | null {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return 'body_not_object';
  if (r.anyArgs) return JSON.stringify(body).length > r.anyArgs ? 'too_big' : null;
  const allowed = r.args || {};
  for (const k of Object.keys(body)) if (!(k in allowed)) return 'unknown_field:' + k;
  for (const [k, c] of Object.entries(allowed)) {
    const why = c(body[k]);
    if (why) return k + ':' + why;
  }
  return null;
}

// The phone number a request is about (for per-phone limits), normalised to digits with 91 for Indian mobiles.
export function phoneOf(body: Record<string, unknown>): string | null {
  const v = body.p_phone ?? body.phone;
  if (typeof v !== 'string') return null;
  const d = v.replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(d) ? '91' + d : d || null;
}
export function orderOf(body: Record<string, unknown>): string | null {
  const v = body.p_order ?? body.order_id;
  return typeof v === 'string' ? v.toLowerCase() : null;
}

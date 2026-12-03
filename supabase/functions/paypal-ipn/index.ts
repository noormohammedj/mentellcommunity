// paypal-ipn: PayPal Instant Payment Notification -> Mentell. [v35, 2 Dec 2026]
// Deploy with "Verify JWT" OFF (PayPal can't send a Supabase token).
// PayPal setup (Noor, once): PayPal -> Account Settings -> Notifications -> Instant payment notifications ->
//   Notification URL = https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/paypal-ipn , "Receive IPN messages (Enabled)".
// Secret (Supabase -> Edge Functions -> Secrets): PAYPAL_RECEIVER_EMAIL = the PayPal account's email, so only payments
// TO Mentell count. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// No PayPal API key is needed: every message is sent back to PayPal, which answers VERIFIED only for real ones.

const VERIFY_URL = Deno.env.get('PAYPAL_IPN_VERIFY_URL') || 'https://ipnpb.paypal.com/cgi-bin/webscr';

async function rpc(fn: string, args: unknown) {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && j.message) || `rpc_${r.status}`);
  return j;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  const raw = await req.text();
  // 1. ask PayPal: did you send this? (exactly the same body back, with cmd=_notify-validate first)
  let verdict = '';
  try {
    const v = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mentell-IPN/1' },
      body: 'cmd=_notify-validate&' + raw,
    });
    verdict = (await v.text()).trim();
  } catch (_) {
    return new Response('retry', { status: 500 });        // PayPal retries later
  }
  if (verdict !== 'VERIFIED') { console.warn('ipn not verified', verdict.slice(0, 40)); return new Response('ok'); }

  const f: Record<string, string> = {};
  for (const [k, val] of new URLSearchParams(raw)) f[k] = val;
  // 2. only money sent TO Mentell's PayPal account
  const me = (Deno.env.get('PAYPAL_RECEIVER_EMAIL') || '').toLowerCase().trim();
  const to = (f.receiver_email || f.business || '').toLowerCase().trim();
  if (me && to && to !== me) { console.warn('ipn for another receiver'); return new Response('ok'); }
  if (!f.txn_id) return new Response('ok');               // e.g. a profile/subscription message: not ours

  // 3. record + match + grant (all in the database)
  try {
    const r = await rpc('apply_paypal_payment', { p: f });
    console.log('ipn', f.txn_id, f.payment_status, JSON.stringify(r).slice(0, 200));
  } catch (e) {
    console.error('ipn apply failed', String(e));
    return new Response('retry', { status: 500 });        // PayPal resends for up to 4 days
  }
  return new Response('ok');
});

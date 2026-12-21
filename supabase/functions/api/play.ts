// Google Play Billing check for the Android app. [v1, 22 Dec 2026]
//
// The app never decides that someone has paid. After Google's purchase sheet closes, the app sends the purchase
// token here; this asks Google's own server (Play Developer API) whether that token is a real, completed purchase
// of our product for this order, then grants the same 30 days as a Rs99 web payment, then "consumes" the purchase
// so the person can buy again when the 30 days end.
//
// Secret (Supabase -> Edge Functions -> Secrets): GOOGLE_PLAY_SERVICE_ACCOUNT = the JSON key of a Google Cloud
// service account that has "View financial data" + "Manage orders" in Play Console -> Users and permissions.
// Optional: PLAY_PACKAGE (default in.co.mentell.app), PLAY_PRODUCTS (default money_plan_30d).

const PACKAGE = Deno.env.get('PLAY_PACKAGE') || 'in.co.mentell.app';
export const PLAY_PRODUCTS = (Deno.env.get('PLAY_PRODUCTS') || 'money_plan_30d').split(',').map((s) => s.trim());
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PACKAGE;

let cached: { token: string; until: number } | null = null;

function b64url(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

// OAuth access token for the service account (signed JWT -> Google token endpoint), cached for ~50 minutes.
async function accessToken(fetcher: typeof fetch): Promise<string> {
  if (cached && cached.until > Date.now()) return cached.token;
  const raw = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT');
  if (!raw) throw new Error('play_not_configured');
  const sa = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const pem = String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claim)));
  const r = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }),
  });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error('play_auth_failed');
  cached = { token: j.access_token, until: Date.now() + 50 * 60_000 };
  return cached.token;
}

export type PlayCheck =
  | { ok: true; orderId: string; priceMicros: number | null; currency: string | null; raw: Record<string, unknown> }
  | { ok: false; why: string };

// Ask Google about one purchase. order = our order id, which the app put in obfuscatedAccountId when it started the purchase.
export async function checkPurchase(product: string, purchaseToken: string, order: string, fetcher: typeof fetch = fetch): Promise<PlayCheck> {
  if (!PLAY_PRODUCTS.includes(product)) return { ok: false, why: 'unknown_product' };
  const tok = await accessToken(fetcher);
  const r = await fetcher(`${API}/purchases/products/${encodeURIComponent(product)}/tokens/${encodeURIComponent(purchaseToken)}`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  if (r.status === 404 || r.status === 400) return { ok: false, why: 'not_a_purchase' };
  if (!r.ok) throw new Error('play_api_' + r.status);
  const p = await r.json();
  if (p.purchaseState !== 0) return { ok: false, why: p.purchaseState === 2 ? 'pending' : 'cancelled' };
  if (String(p.obfuscatedExternalAccountId || '').toLowerCase() !== order.toLowerCase()) {   // the app always sets it
    return { ok: false, why: 'other_order' };
  }
  if (!p.orderId) return { ok: false, why: 'no_order_id' };
  // Google returns the price only in some responses; the database checks the order's own price either way.
  const micros = p.priceAmountMicros != null ? Number(p.priceAmountMicros) : null;
  return { ok: true, orderId: String(p.orderId), priceMicros: micros, currency: p.priceCurrencyCode || p.regionCode || null, raw: p };
}

// After the 30 days are granted: consume, so the same product can be bought again next month.
// A consumed purchase also counts as acknowledged (Google refunds purchases that are never acknowledged in 3 days).
export async function consume(product: string, purchaseToken: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  const tok = await accessToken(fetcher);
  const r = await fetcher(`${API}/purchases/products/${encodeURIComponent(product)}/tokens/${encodeURIComponent(purchaseToken)}:consume`, {
    method: 'POST', headers: { Authorization: `Bearer ${tok}` },
  });
  return r.ok;
}

// Refunds and chargebacks: purchases Google voided in the last `days` days (run nightly by the API's play/voided route).
export async function voided(days: number, fetcher: typeof fetch = fetch): Promise<{ purchaseToken: string; orderId: string }[]> {
  const tok = await accessToken(fetcher);
  const start = Date.now() - days * 86400_000;
  const r = await fetcher(`${API}/purchases/voidedpurchases?startTime=${start}&maxResults=1000`, { headers: { Authorization: `Bearer ${tok}` } });
  if (!r.ok) throw new Error('play_api_' + r.status);
  const j = await r.json();
  return (j.voidedPurchases || []).map((v: { purchaseToken: string; orderId: string }) => ({ purchaseToken: v.purchaseToken, orderId: v.orderId }));
}

export function _resetForTests() { cached = null; }

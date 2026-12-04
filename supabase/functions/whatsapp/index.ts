// =====================================================================
// Mentell WhatsApp Edge Function (29 Nov 2026)
// Deploy:  supabase functions deploy whatsapp --no-verify-jwt
// (Webhooks from Meta and Razorpay carry no Supabase login; every route checks its
//  own signature or secret instead.)
//
// Routes (all under https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/whatsapp)
//   GET  /meta            Meta webhook verification (hub.challenge)
//   POST /meta            incoming WhatsApp messages, button taps, delivery statuses
//   POST /razorpay        Razorpay webhook: payment.failed -> queue a retry link,
//                         payment.captured -> mark buyer, cancel pending retries,
//                         send the welcome / check-in invite
//   POST /cron/retries    every 5 min (pg_cron): send due retry links
//   POST /cron/checkin    21:00 IST (pg_cron): daily check-in to buyers who said yes
//   POST /admin/backfill  one-time: import past Razorpay buyers (body {dry_run})
//   POST /admin/invite    one-time: ask past buyers if they want the check-in (body {dry_run, limit})
//   POST /admin/offer     one-time: ₹499/₹999 call offer to buyers (body {dry_run, limit})
//   POST /admin/test      send any template/text to ONE number (body {phone, template|text})
// /cron/* and /admin/* need header  x-cron-secret: <WA_CRON_SECRET>
//
// Secrets (Supabase > Edge Functions > Secrets):
//   WA_TOKEN             permanent System User token from Meta Business Settings
//   WA_PHONE_ID          Phone number ID from WhatsApp Manager > API Setup
//   WA_APP_SECRET        Meta app secret (App settings > Basic), checks Meta's signature
//   WA_VERIFY_TOKEN      any random word, typed again in Meta's webhook form
//   WA_CRON_SECRET       random string, same value as vault secret 'wa_cron_secret'
//   RZP_WA_WEBHOOK_SECRET secret typed in the NEW Razorpay webhook (not the old one)
//   RZP_KEY_ID / RZP_KEY_SECRET  only for /admin/backfill (live API keys)
//   WA_PAUSED            "1" = never send anything (safety switch)
//   WA_GRAPH             optional, default https://graph.facebook.com/v23.0
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// =====================================================================

import { createClient } from "jsr:@supabase/supabase-js@2";

const env = (k: string, d = "") => Deno.env.get(k) ?? d;
const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const GRAPH = env("WA_GRAPH", "https://graph.facebook.com/v23.0");
const SITE = "https://mentell.co.in";

// ₹ amount (paise) -> short product code used by mentell.co.in/pay/?p=<code>
// Only these get a retry link. Add 49900 / 99900 once the call pages exist.
const RETRY_PRODUCTS: Record<number, string> = { 9900: "99", 49900: "499", 99900: "999" };
const RETRY_DELAY_MIN = 10;        // wait: many UPI "failures" complete a minute later
const RETRY_COOLDOWN_H = 24;       // at most one retry message per number per day

type Lang = "ta" | "en" | "hi";

// ---------- copy (must match the approved templates in whatsapp/TEMPLATES.md) ----------
const T = {
  friend: { ta: "nanba", en: "friend", hi: "दोस्त" },
  // free-form replies (sent inside WhatsApp's 24 h window, no template needed)
  savedAsk: {
    ta: (s: number) => `Super! ${s} naal streak. Kuruvi cage-la oru bar kammi aachu.\nEvlo save panneenga? Number mattum anuppunga (eg: 200). Illana vidunga, idhuvae podhum.`,
    en: (s: number) => `Nice! ${s}-day streak. One bar off Kuruvi's cage.\nHow much did you save? Just send the number (eg: 200), or skip it, this is enough.`,
    hi: (s: number) => `बढ़िया! ${s} दिन की स्ट्रीक। कुरुवी के पिंजरे से एक सलाख कम।\nकितना बचाया? सिर्फ़ नंबर भेजिए (जैसे 200), या छोड़ दीजिए, इतना ही काफ़ी है।`,
  },
  savedAmt: {
    ta: (a: number, t: number) => `₹${a} note pannitten. Ivlo naal-la mottham ₹${t} save. Naalaiku 9 PM paakalaam.`,
    en: (a: number, t: number) => `Noted ₹${a}. Total saved so far: ₹${t}. See you tomorrow at 9 PM.`,
    hi: (a: number, t: number) => `₹${a} नोट कर लिया। अब तक कुल ₹${t} बचाए। कल रात 9 बजे मिलते हैं।`,
  },
  spent: {
    ta: (s: number) => `Paravaala, unmaiya sonnadhu dhaan mukkiyam. Streak ${s} naal continue aagudhu. Naalaiku oru chinna save try pannunga, ₹50 kooda podhum.`,
    en: (s: number) => `That's fine, being honest is the habit. Your ${s}-day streak continues. Try a small save tomorrow, even ₹50 counts.`,
    hi: (s: number) => `कोई बात नहीं, सच बताना ही असली आदत है। आपकी ${s} दिन की स्ट्रीक जारी है। कल थोड़ी बचत कीजिए, ₹50 भी चलेगा।`,
  },
  skip: {
    ta: () => `Seri, inniku skip. Naalaiku 9 PM-ku thirumba kekkuren.`,
    en: () => `Okay, skipped today. I'll ask again tomorrow at 9 PM.`,
    hi: () => `ठीक है, आज स्किप। कल रात 9 बजे फिर पूछेंगे।`,
  },
  checkinYes: {
    ta: () => `Done. Dhinamum 9 PM-ku oru message varum, oru tap podhum. Nirutha STOP anuppunga.`,
    en: () => `Done. You'll get one message at 9 PM every day, one tap is enough. Send STOP any time to end it.`,
    hi: () => `हो गया। रोज़ रात 9 बजे एक मैसेज आएगा, एक टैप काफ़ी है। बंद करने के लिए कभी भी STOP भेजिए।`,
  },
  checkinNo: {
    ta: () => `Seri, daily message anuppa maatten. Edhavadhu venumna inga message pannunga.`,
    en: () => `Okay, no daily messages. Write here any time you need help.`,
    hi: () => `ठीक है, रोज़ का मैसेज नहीं आएगा। मदद चाहिए तो यहाँ लिखिए।`,
  },
  stop: {
    ta: () => `Niruthitten. Inimel Mentell-la irundhu message varaadhu. Thirumba venumna START anuppunga.`,
    en: () => `Stopped. You won't get any more messages from Mentell. Send START to turn them back on.`,
    hi: () => `बंद कर दिया। Mentell से अब कोई मैसेज नहीं आएगा। फिर से चालू करने के लिए START भेजिए।`,
  },
  start: {
    ta: () => `Thirumba on panniten. Daily 9 PM check-in venumna "YES" anuppunga.`,
    en: () => `Turned back on. Send "YES" if you want the daily 9 PM check-in.`,
    hi: () => `फिर से चालू। रोज़ रात 9 बजे का चेक-इन चाहिए तो YES भेजिए।`,
  },
  offersOff: {
    ta: () => `Seri, offers anuppa maatten. Unga daily check-in maaradhu.`,
    en: () => `Okay, no more offers. Your daily check-in stays as it is.`,
    hi: () => `ठीक है, अब ऑफ़र नहीं भेजेंगे। आपका रोज़ का चेक-इन वैसे ही रहेगा।`,
  },
  callPay: {
    ta: (p: string, link: string) => `₹${p} call book panna indha link-la pay pannunga (GPay / PhonePe):\n${link}\nPay pannadhum Noor unga-kitta time fix pannuvaar.`,
    en: (p: string, link: string) => `To book the ₹${p} call, pay here (GPay / PhonePe):\n${link}\nOnce paid, Noor will message you to fix a time.`,
    hi: (p: string, link: string) => `₹${p} कॉल बुक करने के लिए यहाँ पे कीजिए (GPay / PhonePe):\n${link}\nपेमेंट होते ही Noor समय तय करने के लिए मैसेज करेंगे।`,
  },
  human: {
    ta: () => `Message kidaichadhu. Noor padichittu reply pannuvaar.`,
    en: () => `Got your message. Noor will read it and reply.`,
    hi: () => `आपका मैसेज मिल गया। Noor पढ़कर जवाब देंगे।`,
  },
  checkinBody: {   // same words as template mentell_checkin_*, used inside the 24 h window
    ta: (n: string, s: number) => `Vanakkam ${n}, inniku save panneengala? Streak: ${s} naal. Oru tap podhum.`,
    en: (n: string, s: number) => `Hi ${n}, did you save today? Streak: ${s} days. One tap is enough.`,
    hi: (n: string, s: number) => `नमस्ते ${n}, आज बचत की? स्ट्रीक: ${s} दिन। एक टैप काफ़ी है।`,
  },
  checkinBtns: {
    ta: ["Save panniten", "Extra selavu", "Inniku skip"],
    en: ["Saved today", "Spent extra", "Skip today"],
    hi: ["आज बचाया", "ज़्यादा खर्च", "आज स्किप"],
  },
};
const tplLang: Record<Lang, string> = { ta: "en", en: "en", hi: "hi" }; // Tanglish templates are filed under English

// ---------- helpers ----------
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });
const enc = new TextEncoder();
async function hmacHex(secret: string, body: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(body)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEq(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0;
}
export function normPhone(p: unknown): string {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.length === 10) d = "91" + d;
  if (d.length === 12 && d.startsWith("91")) return d;
  return d.length >= 11 && d.length <= 15 ? d : "";
}
export function istDay(d = new Date()): string {
  return new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
}
function prevDay(day: string) { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
const L = (c: { lang?: string } | null): Lang => (c?.lang === "en" || c?.lang === "hi" ? c.lang : "ta");
const first = (n?: string | null) => (n || "").trim().split(/\s+/)[0].slice(0, 20);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const paused = () => env("WA_PAUSED") === "1";

// ---------- WhatsApp sending ----------
async function waPost(payload: Record<string, unknown>) {
  const r = await fetch(`${GRAPH}/${env("WA_PHONE_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WA_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, id: j?.messages?.[0]?.id as string | undefined, error: r.ok ? undefined : JSON.stringify(j?.error ?? j).slice(0, 500) };
}
async function logOut(phone: string, kind: string, template: string | null, body: string, res: { ok: boolean; id?: string; error?: string }) {
  await db.from("wa_messages").insert({ phone, direction: "out", kind, template, body, wa_id: res.id, status: res.ok ? "sent" : "failed", error: res.error });
}
export async function sendTemplate(phone: string, name: string, lang: Lang, bodyVars: string[], urlVar?: string) {
  if (paused()) return { ok: false, error: "paused" };
  const components: unknown[] = [];
  if (bodyVars.length) components.push({ type: "body", parameters: bodyVars.map((t) => ({ type: "text", text: t })) });
  if (urlVar) components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: urlVar }] });
  const full = `${name}_${lang}`;
  const res = await waPost({ to: phone, type: "template", template: { name: full, language: { code: tplLang[lang] }, components } });
  await logOut(phone, "template", full, bodyVars.join(" | "), res);
  return res;
}
async function sendText(phone: string, text: string) {
  if (paused()) return { ok: false, error: "paused" };
  const res = await waPost({ to: phone, type: "text", text: { body: text, preview_url: true } });
  await logOut(phone, "text", null, text, res);
  return res;
}
async function sendButtons(phone: string, text: string, buttons: { id: string; title: string }[]) {
  if (paused()) return { ok: false, error: "paused" };
  const res = await waPost({
    to: phone, type: "interactive",
    interactive: { type: "button", body: { text }, action: { buttons: buttons.map((b) => ({ type: "reply", reply: { id: b.id, title: b.title.slice(0, 20) } })) } },
  });
  await logOut(phone, "interactive", null, text, res);
  return res;
}

// ---------- contacts ----------
async function getContact(phone: string) {
  const { data } = await db.from("wa_contacts").select("*").eq("phone", phone).maybeSingle();
  return data as Record<string, any> | null;
}
async function upsertContact(phone: string, patch: Record<string, unknown>) {
  await db.from("wa_contacts").upsert({ phone, ...patch, updated_at: new Date().toISOString() }, { onConflict: "phone" });
}
const inWindow = (c: Record<string, any> | null) => !!c?.last_inbound_at && Date.now() - new Date(c.last_inbound_at).getTime() < 23 * 3600e3;

// ---------- 1. Razorpay ----------
async function onRazorpay(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-razorpay-signature") || "";
  if (!safeEq(await hmacHex(env("RZP_WA_WEBHOOK_SECRET"), raw), sig)) return json({ error: "bad signature" }, 401);
  const ev = JSON.parse(raw);
  const p = ev?.payload?.payment?.entity;
  if (!p?.id) return json({ ok: true, ignored: ev?.event });
  const phone = normPhone(p.contact);
  const row: Record<string, unknown> = {
    payment_id: p.id, phone: phone || null, amount: p.amount, status: p.status, method: p.method,
    error_code: p.error_code, error_reason: p.error_reason, error_desc: p.error_description,
  };
  if (ev.event === "payment.failed") {
    const known = RETRY_PRODUCTS[p.amount] && p.currency === "INR";
    row.retry_state = !phone ? "skip_product" : known ? "pending" : "skip_product";
    row.retry_due_at = new Date(Date.now() + RETRY_DELAY_MIN * 60e3).toISOString();
    await db.from("wa_payments").upsert(row, { onConflict: "payment_id", ignoreDuplicates: true });
    if (phone) {
      const name = p.notes?.name || p.notes?.full_name || p.notes?.customer_name || null;
      const c = await getContact(phone);
      if (!c) await upsertContact(phone, { name });
    }
    return json({ ok: true, queued: row.retry_state });
  }
  if (ev.event === "payment.captured") {
    await db.from("wa_payments").upsert(row, { onConflict: "payment_id" });
    if (!phone) return json({ ok: true });
    // anything still waiting for this number is now pointless
    await db.from("wa_payments").update({ retry_state: "skip_paid" }).eq("phone", phone).eq("retry_state", "pending");
    const c = await getContact(phone);
    const name = p.notes?.name || p.notes?.full_name || p.notes?.customer_name || c?.name || null;
    await upsertContact(phone, {
      name, is_buyer: true, first_paid_at: c?.first_paid_at ?? new Date(p.created_at * 1000).toISOString(),
      paid_count: (c?.paid_count ?? 0) + 1,
    });
    // ₹99 buyer -> welcome + "daily check-in?" invite (once)
    if (p.amount === 9900 && !c?.checkin_asked_at && !c?.opted_out_at) {
      const res = await sendTemplate(phone, "mentell_checkin_invite", L(c), [first(name) || T.friend[L(c)]]);
      if (res.ok) await upsertContact(phone, { checkin_asked_at: new Date().toISOString() });
    }
    // ₹499 / ₹999 call buyer -> tell Noor
    if (p.amount === 49900 || p.amount === 99900) {
      await upsertContact(phone, { needs_reply: true });
      await db.from("wa_messages").insert({ phone, direction: "in", kind: "text", body: `PAID ₹${p.amount / 100} CALL. Fix a time.`, status: "received" });
    }
    return json({ ok: true });
  }
  return json({ ok: true, ignored: ev.event });
}

async function cronRetries() {
  const { data: due } = await db.from("wa_payments").select("*").eq("retry_state", "pending").lte("retry_due_at", new Date().toISOString()).limit(50);
  const out: Record<string, number> = {};
  const bump = (k: string) => (out[k] = (out[k] ?? 0) + 1);
  for (const f of due ?? []) {
    const set = async (s: string, extra: Record<string, unknown> = {}) => { await db.from("wa_payments").update({ retry_state: s, ...extra }).eq("payment_id", f.payment_id); bump(s); };
    // paid since? (via this webhook or a later capture on the same number)
    const { count: paidSince } = await db.from("wa_payments").select("payment_id", { count: "exact", head: true })
      .eq("phone", f.phone).eq("status", "captured").gte("created_at", f.created_at);
    if (paidSince) { await set("skip_paid"); continue; }
    const { count: recent } = await db.from("wa_payments").select("payment_id", { count: "exact", head: true })
      .eq("phone", f.phone).eq("retry_state", "sent").gte("retry_sent_at", new Date(Date.now() - RETRY_COOLDOWN_H * 3600e3).toISOString());
    if (recent) { await set("skip_recent"); continue; }
    const c = await getContact(f.phone);
    if (c?.opted_out_at) { await set("skip_optout"); continue; }
    const lang = L(c);
    const code = RETRY_PRODUCTS[f.amount];
    const urlVar = `p=${code}&ph=${f.phone.slice(2)}&utm_source=whatsapp&utm_medium=retry`;
    const res = await sendTemplate(f.phone, "mentell_pay_retry", lang, [first(c?.name) || T.friend[lang], String(f.amount / 100)], urlVar);
    if (res.ok) await set("sent", { retry_sent_at: new Date().toISOString() });
    else await set("error");
  }
  return json({ ok: true, ...out });
}

// ---------- 2. Daily check-in ----------
async function cronCheckin() {
  const today = istDay();
  const { data: people } = await db.from("wa_contacts").select("*").eq("checkin_on", true).is("opted_out_at", null).limit(5000);
  let sent = 0, free = 0, already = 0, failed = 0;
  for (const c of people ?? []) {
    if (c.last_checkin_day === today) { already++; continue; }
    const lang = L(c), name = first(c.name) || T.friend[lang];
    // streak shown = what it becomes if they check in today
    const s = c.last_checkin_day === prevDay(today) ? c.streak : 0;
    let res;
    if (inWindow(c)) {
      const b = T.checkinBtns[lang];
      res = await sendButtons(c.phone, T.checkinBody[lang](name, s), [{ id: "CK_SAVED", title: b[0] }, { id: "CK_SPENT", title: b[1] }, { id: "CK_SKIP", title: b[2] }]);
      if (res.ok) free++;
    } else {
      res = await sendTemplate(c.phone, "mentell_checkin", lang, [name, String(s)]);
    }
    res.ok ? sent++ : failed++;
    await sleep(120); // stay well under Meta's per-second limits
  }
  return json({ ok: true, today, sent, inside_free_window: free, already, failed });
}

async function recordCheckin(c: Record<string, any>, kind: "saved" | "spent" | "skip", amount: number | null, raw: string) {
  const today = istDay();
  let streak = c.streak ?? 0;
  if (kind !== "skip" && c.last_checkin_day !== today) streak = c.last_checkin_day === prevDay(today) ? streak + 1 : 1;
  const { data: prev } = await db.from("wa_checkins").select("*").eq("phone", c.phone).eq("day", today).maybeSingle();
  const addAmt = amount && kind === "saved" ? amount - (prev?.amount ?? 0) : 0;
  await db.from("wa_checkins").upsert({ phone: c.phone, day: today, kind, amount: kind === "saved" ? (amount ?? prev?.amount ?? null) : null, raw }, { onConflict: "phone,day" });
  const patch: Record<string, unknown> = { total_saved: (c.total_saved ?? 0) + Math.max(addAmt, 0) };
  if (kind !== "skip") Object.assign(patch, { streak, best_streak: Math.max(streak, c.best_streak ?? 0), last_checkin_day: today });
  await upsertContact(c.phone, patch);
  return { streak, total: patch.total_saved as number };
}

// ---------- incoming messages ----------
async function onMeta(req: Request) {
  const raw = await req.text();
  const sig = (req.headers.get("x-hub-signature-256") || "").replace(/^sha256=/, "");
  if (!safeEq(await hmacHex(env("WA_APP_SECRET"), raw), sig)) return json({ error: "bad signature" }, 401);
  const body = JSON.parse(raw);
  for (const entry of body.entry ?? []) for (const ch of entry.changes ?? []) {
    const v = ch.value ?? {};
    for (const st of v.statuses ?? []) {
      await db.from("wa_messages").update({ status: st.status, error: st.errors ? JSON.stringify(st.errors).slice(0, 500) : null }).eq("wa_id", st.id);
    }
    for (const m of v.messages ?? []) {
      try { await handleIncoming(m, v.contacts?.[0]?.profile?.name); } catch (e) { console.error("incoming", e); }
    }
  }
  return json({ ok: true });
}

export function parseAmount(t: string): number | null {
  const m = t.replace(/,/g, "").match(/(?:₹|rs\.?|inr)?\s*(\d{1,6})(?:\s*(?:rs|rupees|ruba|rupay))?/i);
  if (!m) return null; const n = +m[1]; return n > 0 && n < 1000000 ? n : null;
}

async function handleIncoming(m: any, profileName?: string) {
  const phone = normPhone(m.from);
  if (!phone) return;
  const text: string = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? "";
  const id: string = m.interactive?.button_reply?.id ?? m.button?.payload ?? "";
  await db.from("wa_messages").insert({ phone, direction: "in", kind: m.type, body: text || `[${m.type}]`, wa_id: m.id, status: "received", meta: id ? { id } : null });
  let c = await getContact(phone);
  if (!c) { await upsertContact(phone, { name: profileName ?? null }); c = await getContact(phone); }
  await upsertContact(phone, { last_inbound_at: new Date().toISOString(), name: c!.name ?? profileName ?? null });
  c = (await getContact(phone))!;
  // language: Devanagari text -> Hindi; Tamil script -> Tanglish replies (ta) stays the default
  if (/[\u0900-\u097F]/.test(text) && c.lang !== "hi") { await upsertContact(phone, { lang: "hi" }); c.lang = "hi"; }
  const lang = L(c);
  const t = text.trim().toLowerCase();
  // Template quick-reply buttons arrive with the button TEXT as payload unless we set one; match both.
  const is = (ids: string[], words: RegExp) => ids.includes(id) || words.test(t);

  if (/^(stop|unsubscribe|niruthu|बंद|बंद करो)$/.test(t)) {
    await upsertContact(phone, { opted_out_at: new Date().toISOString(), checkin_on: false });
    return sendText(phone, T.stop[lang]());
  }
  if (/^start$/.test(t)) { await upsertContact(phone, { opted_out_at: null }); return sendText(phone, T.start[lang]()); }
  if (c.opted_out_at) return; // never auto-reply to someone who said STOP
  if (is(["CK_YES"], /^(yes|yes, daily|aamaa|daily venum|haan|हाँ|हाँ, रोज़)/)) {
    await upsertContact(phone, { checkin_on: true }); return sendText(phone, T.checkinYes[lang]());
  }
  if (is(["CK_NO"], /^(no thanks|venaam|no|नहीं चाहिए|नहीं)$/)) {
    await upsertContact(phone, { checkin_on: false }); return sendText(phone, T.checkinNo[lang]());
  }
  if (is(["CK_SAVED"], /^(saved today|save panniten|आज बचाया)$/)) {
    const r = await recordCheckin(c, "saved", null, text); return sendText(phone, T.savedAsk[lang](r.streak));
  }
  if (is(["CK_SPENT"], /^(spent extra|extra selavu|ज़्यादा खर्च)$/)) {
    const r = await recordCheckin(c, "spent", null, text); return sendText(phone, T.spent[lang](r.streak));
  }
  if (is(["CK_SKIP"], /^(skip today|inniku skip|आज स्किप)$/)) {
    await recordCheckin(c, "skip", null, text); return sendText(phone, T.skip[lang]());
  }
  if (is(["OFFER_499"], /^₹?499/) || is(["OFFER_999"], /^₹?999/)) {
    const p = /999/.test(id + t) ? "999" : "499";
    return sendText(phone, T.callPay[lang](p, `${SITE}/pay/?p=${p}&ph=${phone.slice(2)}&utm_source=whatsapp&utm_medium=offer`));
  }
  if (is(["OFFER_OFF"], /^(no offers|offers venaam|ऑफ़र नहीं)$/)) {
    await upsertContact(phone, { offers_off_at: new Date().toISOString() }); return sendText(phone, T.offersOff[lang]());
  }
  // a bare amount right after a check-in = how much they saved today
  const amt = m.type === "text" ? parseAmount(t) : null;
  if (amt && /^\D{0,8}\d[\d,]*\D{0,10}$/.test(t) && c.last_checkin_day === istDay()) {
    const r = await recordCheckin(c, "saved", amt, text); return sendText(phone, T.savedAmt[lang](amt, r.total));
  }
  // anything else goes to Noor (admin page > WhatsApp inbox)
  const wasFlagged = c.needs_reply;
  await upsertContact(phone, { needs_reply: true });
  if (!wasFlagged) return sendText(phone, T.human[lang]());
}

// ---------- 3. one-time jobs ----------
async function backfill(dry: boolean) {
  // All captured ₹99 payments since 31 Oct 2026 (first Mentell sale) -> wa_contacts.is_buyer.
  // Refunded payments are skipped automatically (their status is "refunded").
  const auth = "Basic " + btoa(`${env("RZP_KEY_ID")}:${env("RZP_KEY_SECRET")}`);
  const buyers = new Map<string, { name: string | null; at: number; n: number }>();
  for (let skip = 0; skip < 5000; skip += 100) {
    const r = await fetch(`https://api.razorpay.com/v1/payments?count=100&skip=${skip}&from=1793404800`, { headers: { Authorization: auth } });
    if (!r.ok) return json({ error: "razorpay " + r.status, body: await r.text() }, 502);
    const j = await r.json();
    for (const p of j.items ?? []) {
      // only captured ₹99 Mentell plan payments (the same Razorpay account also sells DayZero products)
      if (p.status !== "captured" || p.amount !== 9900 || p.currency !== "INR") continue;
      const ph = normPhone(p.contact); if (!ph) continue;
      const b = buyers.get(ph) ?? { name: null, at: p.created_at, n: 0 };
      b.n++; b.at = Math.min(b.at, p.created_at); b.name = b.name || p.notes?.name || p.notes?.full_name || null;
      buyers.set(ph, b);
    }
    if ((j.items ?? []).length < 100) break;
  }
  if (!dry) for (const [phone, b] of buyers) {
    const c = await getContact(phone);
    await upsertContact(phone, { name: c?.name ?? b.name, is_buyer: true, first_paid_at: new Date(b.at * 1000).toISOString(), paid_count: Math.max(b.n, c?.paid_count ?? 0) });
  }
  return json({ ok: true, dry_run: dry, buyers: buyers.size });
}

async function blast(kind: "invite" | "offer", dry: boolean, limit: number) {
  let q = db.from("wa_contacts").select("*").eq("is_buyer", true).is("opted_out_at", null).order("first_paid_at");
  if (kind === "invite") q = q.is("checkin_asked_at", null);
  if (kind === "offer") q = q.is("offers_off_at", null);
  const { data } = await q.limit(1000);
  const tpl = kind === "invite" ? "mentell_checkin_invite" : "mentell_call_offer";
  let list = data ?? [];
  if (kind === "offer") { // never send the offer twice
    const { data: done } = await db.from("wa_messages").select("phone").like("template", "mentell_call_offer_%").eq("status", "sent");
    const s = new Set((done ?? []).map((d) => d.phone)); list = list.filter((c) => !s.has(c.phone));
  }
  list = list.slice(0, limit);
  if (dry) return json({ ok: true, dry_run: true, template: tpl, would_send: list.length, sample: list.slice(0, 5).map((c) => ({ phone: c.phone.slice(0, 4) + "******" + c.phone.slice(-2), name: first(c.name), lang: c.lang })) });
  let sent = 0, failed = 0;
  for (const c of list) {
    const lang = L(c);
    const res = await sendTemplate(c.phone, tpl, lang, [first(c.name) || T.friend[lang]]);
    if (res.ok) { sent++; if (kind === "invite") await upsertContact(c.phone, { checkin_asked_at: new Date().toISOString() }); } else failed++;
    await sleep(250);
  }
  return json({ ok: true, template: tpl, sent, failed });
}

// ---------- router ----------
Deno.serve(async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/whatsapp/, "") || "/";
  try {
    if (path === "/meta" && req.method === "GET") {
      const ok = url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === env("WA_VERIFY_TOKEN") && env("WA_VERIFY_TOKEN");
      return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("forbidden", { status: 403 });
    }
    if (path === "/meta" && req.method === "POST") return await onMeta(req);
    if (path === "/razorpay" && req.method === "POST") return await onRazorpay(req);

    if (path.startsWith("/cron/") || path.startsWith("/admin/")) {
      if (!safeEq(req.headers.get("x-cron-secret") || "", env("WA_CRON_SECRET"))) return json({ error: "forbidden" }, 403);
      const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
      const dry = b.dry_run !== false; // admin jobs are dry runs unless you send dry_run:false
      switch (path) {
        case "/cron/retries": return await cronRetries();
        case "/cron/checkin": return await cronCheckin();
        case "/admin/backfill": return await backfill(dry);
        case "/admin/invite": return await blast("invite", dry, Math.min(+b.limit || 200, 1000));
        case "/admin/offer": return await blast("offer", dry, Math.min(+b.limit || 200, 1000));
        case "/admin/test": {
          const ph = normPhone(b.phone); if (!ph) return json({ error: "phone" }, 400);
          const res = b.template ? await sendTemplate(ph, b.template, (b.lang ?? "ta") as Lang, b.vars ?? [], b.url_var) : await sendText(ph, String(b.text ?? "Mentell test"));
          return json(res);
        }
      }
    }
    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: String(e).slice(0, 300) }, 500);
  }
});

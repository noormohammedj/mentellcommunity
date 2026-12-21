# Mentell API layer and the Play Store app (Dec 2026)

```
website (mentell.co.in)  ─┐
                           ├─>  API layer  ──>  database (Supabase, Mumbai)
Android app (Play Store) ─┘   functions/v1/api     Razorpay / Google Play / login
```

Before this, the browser called ~30 database functions and three Edge Functions directly. Now every call has a
route name in `supabase/functions/api/routes.ts`, and the API layer:

- refuses any route that is not in that list, and any field a route does not expect;
- checks every input (phone, email, ids, dates, numbers, sizes);
- limits how often one IP, one phone number, one order or one signed-in person can call (for example "Already paid?"
  allows 6 tries per IP per 10 minutes and 5 per number per hour), counted in `public.api_rate` with hashed keys;
- answers with exactly what the backend answered, so pages and the app need no other change;
- never blocks a buyer because of its own fault: if the counter is down, calls go through (logged).

The Android app is native Java (not a web wrapper). It reaches the internet only through the same API layer.

## Go-live order (nothing below is live until these are done)

1. **Database**: run `supabase/migrations/20261222_api_layer.sql` (adds the counter) and
   `20261222_play_billing.sql` (adds Play orders; Razorpay and PayPal are unchanged). Both only add things.
2. **Deploy the API**: `supabase functions deploy api --no-verify-jwt`.
   Secrets (Supabase, Edge Functions, Secrets): `API_SALT` (any long random text), `API_CRON_KEY` (another one),
   `GOOGLE_PLAY_SERVICE_ACCOUNT` (step 5). `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_ANON_KEY` are
   provided by Supabase; if the legacy keys are switched off, add `MENTELL_SECRET_KEY` (sb_secret_...) and
   `MENTELL_PUBLIC_KEY` (sb_publishable_...).
   Check: `curl -X POST https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/api/v1/health` gives `{"ok":true}`
   and `.../v1/stats/buyers` gives the buyer count.
3. **Switch the website on**: in `mentell-config.js` set
   `apiUrl: 'https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/api'`. To switch back instantly, set it to `''`.
   Watch the `api` function logs for a day (429s, 400s).
4. **Lock the database** (after a few quiet days, and once the old app build without the API is gone):
   run `20261222_api_lockdown.sql`. From then on the public key can no longer call those functions directly,
   so the limits cannot be skipped. Its undo block is at the bottom of the file.
   Still open after this step: the three existing Edge Functions (account, create-order, verify-payment) can be
   called directly; a later change can make them accept calls only from the API (shared secret header).
5. **Google Play Billing** (Play Console, app in.co.mentell.app):
   - Monetize, Products, In-app products: create **`money_plan_30d`**, "Mentell plan, 30 days", price ₹99, active.
     (A one-time product; the server consumes each purchase, so it can be bought again after 30 days.)
   - Google Cloud: create a service account and a JSON key; in Play Console, Users and permissions, invite its email
     with "View financial data" and "Manage orders and subscriptions". Paste the whole JSON as the secret
     `GOOGLE_PLAY_SERVICE_ACCOUNT`.
   - Refunds: schedule the nightly refund check (SQL editor, needs pg_net):
     `select cron.schedule('mentell-play-voided', '45 21 * * *', $$select net.http_post('https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/api/v1/play/voided', '{}'::jsonb, '{}'::jsonb, '{"Content-Type":"application/json","x-cron-key":"<API_CRON_KEY>"}'::jsonb)$$);`
   - Add licence testers (Settings, License testing) so test purchases are free.
6. **Play Console policy forms** for version 1.2.0:
   - Data safety: now collects name, phone number, financial info (purchase history; user-entered saves/spends);
     encrypted in transit; users can request deletion (mentell.co.in/delete-account); not shared; not for ads.
   - Privacy policy URL stays https://mentell.co.in/privacy/app/ (updated in this change).
   - Financial features declaration: "personal finance tracker", no loans offered.
   - App access: Today and Progress need the ₹99 plan, so reviewers need a way in. Give a test WhatsApp number and
     email whose plan is open (a free gift order made in admin), with the steps: Plan, "Paid on mentell.co.in
     already?", type the number and email, Open my plan. Without this the review is usually rejected.
   - Account deletion: in-app Settings, "Delete my account" (WhatsApp request) and the web page
     https://mentell.co.in/delete-account/ (enter this URL in the Data safety form).
   - Content rating questionnaire; target audience 18+; Ads: no.
   - Release order: deploy the API (steps 1-2) BEFORE 1.2.0 reaches anyone, or the Plan screen cannot reach the server.

## Routes (summary)

| Route | Runs | Who |
|---|---|---|
| stats/buyers, stats/recent-buyers, notify/live | buyer_count, recent_buyers, notify_live | anyone |
| leads, events | log_lead, log_funnel_event | anyone |
| orders/razorpay, orders/verify | create-order, verify-payment (Edge Functions) | anyone |
| orders/page, orders/paypal, orders/paypal/claim, orders/status, orders/link | start_page_order, start_paypal_order, claim_paypal, order_status, my_access_link | anyone |
| play/start, play/verify, play/voided | start_play_order, Google check + apply_play_purchase, refunds | app / nightly job |
| access/restore, access/request-link, access/gift, access/resume | restore_access, request_my_link, redeem_gift, resume_plan | anyone |
| account, auth/refresh, auth/logout | account Edge Function, Supabase Auth | anyone |
| me/state, me/plan, me/log, me/delete, me/launch | tracker_* | signed-in person |
| jodi/get, invite, accept, chirp, push, leave, report | jodi_* | signed-in person |

The admin page is unchanged (it signs in as admin and calls admin_* directly).

## Tests

- `deno test --allow-env supabase/functions/api/` (17 tests: routes, input checks, limits, CORS, Play checks)
- `npm test` (site, including `tests/api-layer.test.js`: every call the pages make has a matching API route,
  and with the API on the money page sends nothing straight to Supabase)

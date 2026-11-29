# Mentell WhatsApp: setup steps

Route chosen 29 Nov 2026: a **new SIM just for Mentell**, connected straight to Meta's WhatsApp Cloud
API. No provider and no monthly fee; you only pay Meta per message. Noor's own number (9629843122)
stays on the WhatsApp Business app for personal chats.

Expected cost at today's size (153 buyers), before 18% GST:

| What | How many | Rate | Per month |
|---|---|---|---|
| Payment-retry links | ~25 failures | ₹0.115 | ~₹3 |
| Daily check-in (say 80 say yes) | ~2,400 | ₹0.115, often free* | ≤ ₹280 |
| Bot replies inside 24 h | first 1,000 | free | ₹0 |
| Call offer, once | 153 | ₹0.86 | ₹132 once |

\* if the buyer wrote to us in the last 23 hours, the check-in goes as a free in-chat message.

Steps marked **(Noor)** need your own login, phone or card. The rest Claude can do in your Chrome.

---

## 1. Number (Noor)
1. Buy a new prepaid SIM. A basic phone is enough: it only needs to receive one SMS or voice call.
2. **Do not install WhatsApp or WhatsApp Business on it.** A number on the app can't join the API.
3. Keep it recharged. Meta can send a code again later.

## 2. Meta app and number
1. developers.facebook.com > My Apps > **Create app** > use case "Connect with customers through
   WhatsApp" > business portfolio **mentell.community** (made 27 Nov for the Instagram link).
2. WhatsApp > **API Setup** > Add phone number:
   - Display name: **Mentell** (category: Education or Finance, website mentell.co.in).
   - Verify by SMS or voice call on the new SIM **(Noor reads out the code)**.
   - Set the 6-digit two-step PIN and save it somewhere safe.
3. Copy the **Phone number ID** (not the phone number) for step 4.
4. WhatsApp Manager > **Payment settings** > add a card, currency INR **(Noor)**.
   India accounts must bill in INR from 1 Jan 2027.
5. Business Settings > Users > **System users** > Add "mentell-bot" (Admin) > Assign assets:
   the app (Full control) and the WhatsApp account (Full control) > **Generate token**, never
   expires, permissions `whatsapp_business_messaging` and `whatsapp_business_management`.
   Copy the token once; Meta won't show it again.
6. App settings > Basic > copy the **App secret**.

Business verification (Business Settings > Security Centre) is not needed to start. Unverified
accounts can message 250 people a day, more than enough for 153 buyers. Verify later with GST,
Udyam or a PAN-linked document in the business name, to lift the limit.

## 3. Supabase (Noor signs in, Claude can do the rest)
1. Database > Extensions: turn on **pg_cron** and **pg_net**.
2. SQL Editor: run once, with a long random value:
   `select vault.create_secret('<RANDOM-SECRET>', 'wa_cron_secret');`
3. SQL Editor: run `supabase/migrations/20261129_whatsapp.sql`.
4. Edge Functions > Secrets, add:
   | Name | Value |
   |---|---|
   | WA_TOKEN | system-user token from 2.5 |
   | WA_PHONE_ID | phone number ID from 2.3 |
   | WA_APP_SECRET | app secret from 2.6 |
   | WA_VERIFY_TOKEN | any random word |
   | WA_CRON_SECRET | the same `<RANDOM-SECRET>` as 3.2 |
   | RZP_WA_WEBHOOK_SECRET | a new random word, typed again in step 5 |
   | RZP_KEY_ID, RZP_KEY_SECRET | Razorpay live API key (only for the one-time buyer import) |
5. Edge Functions > Deploy new function > name **whatsapp** > paste
   `supabase/functions/whatsapp/index.ts` > turn **off** "Verify JWT" > Deploy.
   (CLI: `supabase functions deploy whatsapp --no-verify-jwt --project-ref hghrmxpvmfxviwnmnskm`)

## 4. Meta webhook
App > WhatsApp > **Configuration** > Webhook:
- Callback URL: `https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/whatsapp/meta`
- Verify token: the `WA_VERIFY_TOKEN` word
- Webhook fields: subscribe to **messages**.

## 5. Razorpay webhook (a second one; leave the existing one alone)
Razorpay > Developers > Webhooks > **Add New Webhook**:
- URL: `https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/whatsapp/razorpay`
- Secret: the `RZP_WA_WEBHOOK_SECRET` word
- Events: **payment.failed**, **payment.captured**

The existing `razorpay-webhook` keeps unlocking plans exactly as before.

## 6. Templates
Submit the 12 templates in `whatsapp/TEMPLATES.md` (WhatsApp Manager > Message templates).
Approval usually takes minutes to a day. Nothing is sent before they're approved.

## 7. Test, then switch on
All commands need the header `x-cron-secret: <RANDOM-SECRET>`. Admin jobs are dry runs unless
the body says `"dry_run": false`.

```bash
F=https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/whatsapp
H='x-cron-secret: <RANDOM-SECRET>'

# 1. a template to Noor's own phone
curl -sX POST $F/admin/test -H "$H" -H 'Content-Type: application/json' \
  -d '{"phone":"9629843122","template":"mentell_checkin","lang":"ta","vars":["Noor","3"]}'

# 2. import the past ₹99 buyers from Razorpay (dry run shows the count)
curl -sX POST $F/admin/backfill -H "$H" -d '{}'
curl -sX POST $F/admin/backfill -H "$H" -d '{"dry_run":false}'

# 3. ask past buyers if they want the daily check-in (dry run first; copy approved by Noor)
curl -sX POST $F/admin/invite -H "$H" -d '{}'
curl -sX POST $F/admin/invite -H "$H" -d '{"dry_run":false,"limit":150}'

# 4. call offer: only after the ₹499 / ₹999 Payment Pages exist and Noor approves the copy
curl -sX POST $F/admin/offer -H "$H" -d '{}'
curl -sX POST $F/admin/offer -H "$H" -d '{"dry_run":false,"limit":150}'
```

To stop everything at once: set the secret `WA_PAUSED` to `1`. To stop only the 9 PM message:
`select cron.unschedule('wa-daily-checkin');`

## 8. Payment-retry check
Make a ₹99 payment from a test number and let the UPI request expire. About 10 minutes later the
number should get `mentell_pay_retry`. Tapping it opens `mentell.co.in/pay/?p=99&ph=…`, which opens
the Razorpay page with the phone filled in. Pay, then check the plan unlocks on /financial/ with
"Already paid? Plan open pannunga".

## Rules we follow
- Only people who gave their number to Mentell for their own payment or plan get messages.
- The ₹99 screen already says the plan link and daily reminders come on WhatsApp (the `pwConsent`
  line, shown while `notify_live` is on).
- The daily check-in goes only to people who tapped "Daily venum".
- Every message type can be stopped with STOP. Offers can be stopped separately.
- The call offer is sent once per buyer, never again.

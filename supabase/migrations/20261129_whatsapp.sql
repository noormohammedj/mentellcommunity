-- =====================================================================
-- Mentell WhatsApp (29 Nov 2026)
-- Run once in Supabase > SQL Editor. Safe to run again (IF NOT EXISTS everywhere).
-- Adds only new wa_* tables, so nothing that runs today (razorpay-webhook, account,
-- tracker, admin follow-ups) is touched.
--
-- What it powers (Edge Function supabase/functions/whatsapp):
--   1. Payment retry: a failed / timed-out Razorpay payment gets a WhatsApp pay link
--      10 minutes later, unless the same number paid in the meantime.
--   2. Daily check-in: 9 PM IST "inniku save panneengala?" with 3 buttons, for buyers
--      who said yes. Replies build a streak.
--   3. Call offer: a one-time ₹499 / ₹999 call offer to existing buyers (manual trigger,
--      dry run first).
-- All tables are locked (RLS on, no policies): only the Edge Function (service role)
-- and the admin RPCs at the bottom can read them.
-- =====================================================================

create table if not exists public.wa_contacts (
  phone              text primary key,              -- 91XXXXXXXXXX, digits only
  name               text,
  lang               text not null default 'ta',     -- ta (Tanglish) | en | hi
  is_buyer           boolean not null default false,
  first_paid_at      timestamptz,
  paid_count         int not null default 0,
  opted_out_at       timestamptz,                    -- STOP: nothing at all is sent
  offers_off_at      timestamptz,                    -- "No offers": no marketing, check-ins still ok
  checkin_on         boolean not null default false, -- said yes to the daily check-in
  checkin_asked_at   timestamptz,
  last_inbound_at    timestamptz,                    -- opens WhatsApp's 24 h free-reply window
  streak             int not null default 0,
  best_streak        int not null default 0,
  last_checkin_day   date,
  total_saved        int not null default 0,
  needs_reply        boolean not null default false, -- they wrote something the bot can't answer
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.wa_payments (
  payment_id     text primary key,                   -- Razorpay pay_xxx
  phone          text,
  amount         int,                                -- paise
  status         text,                               -- captured | failed | authorized
  method         text,
  error_code     text,
  error_reason   text,
  error_desc     text,
  retry_state    text,  -- pending | sent | skip_paid | skip_recent | skip_optout | skip_product | error
  retry_due_at   timestamptz,
  retry_sent_at  timestamptz,
  created_at     timestamptz not null default now()
);
create index if not exists wa_payments_phone_idx on public.wa_payments (phone, created_at desc);
create index if not exists wa_payments_due_idx on public.wa_payments (retry_state, retry_due_at);

create table if not exists public.wa_checkins (
  phone      text not null references public.wa_contacts(phone) on delete cascade,
  day        date not null,                          -- IST date
  kind       text not null,                          -- saved | spent | skip
  amount     int,
  raw        text,
  created_at timestamptz not null default now(),
  primary key (phone, day)
);

create table if not exists public.wa_messages (
  id         bigserial primary key,
  phone      text not null,
  direction  text not null,                          -- out | in
  kind       text not null,                          -- template | text | button | status
  template   text,
  body       text,
  wa_id      text,                                   -- Meta message id
  status     text,                                   -- sent | delivered | read | failed | received
  error      text,
  meta       jsonb,
  created_at timestamptz not null default now()
);
create index if not exists wa_messages_phone_idx on public.wa_messages (phone, created_at desc);
create index if not exists wa_messages_tpl_idx on public.wa_messages (template, phone);
create index if not exists wa_messages_waid_idx on public.wa_messages (wa_id);

alter table public.wa_contacts enable row level security;
alter table public.wa_payments enable row level security;
alter table public.wa_checkins enable row level security;
alter table public.wa_messages enable row level security;

-- ---------------------------------------------------------------------
-- Admin RPCs for mentell.co.in/admin/ (same admin login as Follow-ups).
-- Uses the existing public.am_admin() check.
-- ---------------------------------------------------------------------
create or replace function public.admin_wa_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.am_admin() then raise exception 'not admin'; end if;
  return jsonb_build_object(
    'buyers',        (select count(*) from wa_contacts where is_buyer),
    'checkin_on',    (select count(*) from wa_contacts where checkin_on and opted_out_at is null),
    'opted_out',     (select count(*) from wa_contacts where opted_out_at is not null),
    'checkins_today',(select count(*) from wa_checkins where day = (now() at time zone 'Asia/Kolkata')::date),
    'retries_7d',    (select count(*) from wa_payments where retry_state = 'sent' and retry_sent_at > now() - interval '7 days'),
    'recovered_7d',  (select count(distinct f.phone) from wa_payments f
                        join wa_payments c on c.phone = f.phone and c.status = 'captured' and c.created_at > f.retry_sent_at
                       where f.retry_state = 'sent' and f.retry_sent_at > now() - interval '7 days'),
    'needs_reply',   (select count(*) from wa_contacts where needs_reply),
    'failed_7d',     (select count(*) from wa_messages where direction = 'out' and status = 'failed' and created_at > now() - interval '7 days')
  );
end $$;

create or replace function public.admin_wa_inbox()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.am_admin() then raise exception 'not admin'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'at' desc) from (
      select jsonb_build_object('phone', c.phone, 'name', c.name, 'at', m.created_at, 'text', m.body,
                                'streak', c.streak, 'buyer', c.is_buyer) as x
        from wa_contacts c
        join lateral (select body, created_at from wa_messages
                       where phone = c.phone and direction = 'in' order by created_at desc limit 1) m on true
       where c.needs_reply
       limit 100) s), '[]'::jsonb);
end $$;

create or replace function public.admin_wa_done(p_phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.am_admin() then raise exception 'not admin'; end if;
  update wa_contacts set needs_reply = false, updated_at = now() where phone = p_phone;
end $$;

revoke all on function public.admin_wa_stats() from public, anon;
revoke all on function public.admin_wa_inbox() from public, anon;
revoke all on function public.admin_wa_done(text) from public, anon;
grant execute on function public.admin_wa_stats() to authenticated;
grant execute on function public.admin_wa_inbox() to authenticated;
grant execute on function public.admin_wa_done(text) to authenticated;

-- ---------------------------------------------------------------------
-- Timers (pg_cron + pg_net). Turn both extensions on first:
--   Database > Extensions > pg_cron (on), pg_net (on).
-- The shared secret lives in Vault, never in this file. Before running the block
-- below, run ONCE (with your own random value, same as WA_CRON_SECRET in the
-- function's secrets):
--   select vault.create_secret('PASTE-THE-SAME-RANDOM-SECRET', 'wa_cron_secret');
-- ---------------------------------------------------------------------
-- Every 5 minutes: send due payment-retry links.
select cron.schedule('wa-payment-retries', '*/5 * * * *', $cron$
  select net.http_post(
    url     := 'https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/whatsapp/cron/retries',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
               (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secret')),
    body    := '{}'::jsonb);
$cron$);

-- 21:00 IST (15:30 UTC) every day: daily check-in.
select cron.schedule('wa-daily-checkin', '30 15 * * *', $cron$
  select net.http_post(
    url     := 'https://hghrmxpvmfxviwnmnskm.supabase.co/functions/v1/whatsapp/cron/checkin',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
               (select decrypted_secret from vault.decrypted_secrets where name = 'wa_cron_secret')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000);
$cron$);

-- To pause:  select cron.unschedule('wa-daily-checkin');   (or set WA_PAUSED=1 in the function secrets)

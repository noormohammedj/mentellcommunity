-- =====================================================================
-- [v40, 21 Dec 2026] Funnel events (no personal data) + admin funnel report + "30 free days" winners.
-- Run once in Supabase -> SQL Editor. Safe to re-run. Nothing existing is changed or deleted.
--
-- 1. public.funnel_events: one row per page event sent by /mentell-funnel.js
--    (landing_view ... payment_success). Columns hold ONLY: event name, page, language, a random
--    device id, a random session id, the source (utm / reel id / referrer host), a step number,
--    the order id on payment_success, and the price. Never a name, phone, salary or EMI.
-- 2. public.log_funnel_event(p jsonb): the only way in (anon). Unknown events are ignored.
-- 3. public.admin_funnel_daily(p_days int): per day and per source, for /admin/ (admins only).
-- 4. public.admin_reward_winners(): tracker members who saved + logged >= Rs2,000 in a calendar
--    month (this month or last), for the "next 30 days free" gift link. Admins only.
--    ASSUMES public.logs(profile_id, day date, kind text 'save'/'spend', amount numeric) and
--    public.profiles(id, name, phone). Check those column names before relying on the list.
-- =====================================================================

create table if not exists public.funnel_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  event text not null,
  page text, lang text,
  device text, session text,
  src text, medium text, campaign text, reel text, first_src text, first_reel text,
  step int, order_ref text, value int, currency text
);
create index if not exists funnel_events_day_idx on public.funnel_events (day, event);
create index if not exists funnel_events_device_idx on public.funnel_events (device, day);
alter table public.funnel_events enable row level security;
revoke all on public.funnel_events from anon, authenticated;

create or replace function public.log_funnel_event(p jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare
  ev text := left(coalesce(p ->> 'event', ''), 40);
  dev text := left(coalesce(p ->> 'device', ''), 40);
  d date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if ev not in ('landing_view','calculator_start','calculator_step_complete','calculator_result_view','lead_submit',
                'paywall_view','checkout_start','payment_success','payment_failed','payment_pending','refund_request',
                'whatsapp_click','bio_link_landing','script_toggle') then return; end if;
  -- flood guard: one device can't write more than 400 events a day
  if dev <> '' and (select count(*) from public.funnel_events f where f.device = dev and f.day = d) >= 400 then return; end if;
  insert into public.funnel_events (event, page, lang, device, session, src, medium, campaign, reel, first_src, first_reel, step, order_ref, value, currency)
  values (ev, left(p ->> 'page', 40), left(p ->> 'lang', 8), nullif(dev, ''), left(p ->> 'session', 40),
          left(p ->> 'src', 60), left(p ->> 'medium', 60), left(p ->> 'campaign', 60), left(p ->> 'reel', 60),
          left(p ->> 'first_src', 60), left(p ->> 'first_reel', 60),
          case when (p ->> 'step') ~ '^\d{1,3}$' then (p ->> 'step')::int end,
          left(p ->> 'order_ref', 40),
          case when (p ->> 'value') ~ '^\d{1,6}$' then (p ->> 'value')::int end,
          left(p ->> 'currency', 3));
end $$;
revoke all on function public.log_funnel_event(jsonb) from public;
grant execute on function public.log_funnel_event(jsonb) to anon, authenticated;

-- Per day x source: unique devices at each step. 'paid_db' = captured Rs99 payments in public.payments that day
-- (server truth, all sources together), so the page events can be checked against real money.
create or replace function public.admin_funnel_daily(p_days int default 14)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare since date := (now() at time zone 'Asia/Kolkata')::date - greatest(1, least(coalesce(p_days, 14), 120)) + 1;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'rows', coalesce((select jsonb_agg(r order by r.day desc, r.visitors desc) from (
      select f.day, coalesce(nullif(f.src, ''), 'direct') as src, coalesce(nullif(f.reel, ''), '') as reel,
        count(distinct f.device) filter (where f.event = 'landing_view') as visitors,
        count(distinct f.device) filter (where f.event = 'calculator_start') as starts,
        count(distinct f.device) filter (where f.event = 'calculator_result_view') as results,
        count(distinct f.device) filter (where f.event = 'lead_submit') as leads,
        count(distinct f.device) filter (where f.event = 'paywall_view') as paywall,
        count(distinct f.device) filter (where f.event = 'checkout_start') as checkouts,
        count(distinct coalesce(f.order_ref, f.device)) filter (where f.event = 'payment_success') as payments,
        count(distinct f.device) filter (where f.event = 'payment_failed') as failed,
        count(distinct f.device) filter (where f.event = 'refund_request') as refunds,
        count(distinct f.device) filter (where f.event = 'whatsapp_click') as wa_clicks
      from public.funnel_events f where f.day >= since
      group by 1, 2, 3) r), '[]'::jsonb),
    'paid_db', coalesce((select jsonb_object_agg(x.d, x.n) from (
      select (p.captured_at at time zone 'Asia/Kolkata')::date as d, count(*) as n
      from public.payments p where p.status = 'captured' and p.captured_at >= since group by 1) x), '{}'::jsonb));
end $$;
revoke all on function public.admin_funnel_daily(int) from public, anon;
grant execute on function public.admin_funnel_daily(int) to authenticated;

create or replace function public.admin_reward_winners()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(w order by w.month desc, w.saved desc) from (
    select pr.id as profile_id, pr.name, pr.phone, to_char(date_trunc('month', l.day), 'YYYY-MM') as month, sum(l.amount)::int as saved
    from public.logs l join public.profiles pr on pr.id = l.profile_id
    where l.kind = 'save' and l.day >= date_trunc('month', now() at time zone 'Asia/Kolkata') - interval '1 month'
    group by 1, 2, 3, 4 having sum(l.amount) >= 2000) w), '[]'::jsonb);
end $$;
revoke all on function public.admin_reward_winners() from public, anon;
grant execute on function public.admin_reward_winners() to authenticated;

-- =====================================================================
-- [v44, 25 Dec 2026] Where each Rs99 sale came from (utm_source / medium / campaign, referrer, landing page).
-- Run once in Supabase -> SQL Editor. Safe to re-run. Nothing is deleted; no payment setting is touched.
--
-- Why: the Razorpay Payment Page (how Indian buyers pay) cannot carry our own notes, so the page could not
-- say which ad or post a buyer came from. Now, right after the pending order is made, the page calls
-- public.tag_order(order id, source) and the source is saved ON THE ORDER. The admin page then joins
-- captured payments -> orders and counts sales per source bucket:
--   meta_ad | instagram | facebook | youtube | whatsapp | organic_unknown
--
-- What is stored: only the source words from the link (utm_*), the referring site's host name
-- (e.g. l.instagram.com) and the landing path (e.g. /financial/). Never a name, phone or amount.
--
-- 1. orders: new columns utm_source, utm_medium, utm_campaign, utm_content, first_src, referrer,
--    landing_page, tagged_at.
-- 2. public.mentell_src_bucket(src, medium): the bucket rule (one place, used by the report).
-- 3. public.tag_order(p_order uuid, p jsonb): the page's only way in. Tags an order once, only in its
--    first 2 hours. Returns {ok:true} or {ok:false}.
-- 4. funnel_events: new columns ref, land, and log_funnel_event accepts calculator_complete and pay_click.
-- 5. public.admin_sales_by_source(p_days int): admins only, for /admin/ "Sales by source" + CSV.
-- 6. public.admin_funnel_daily: adds completes (calculator_complete) and pay_clicks (pay_click).
--
-- Check after running:  select public.mentell_src_bucket('meta_ad', null);   -- meta_ad
--                       select public.mentell_src_bucket('ig', 'paid');      -- meta_ad
--                       select public.mentell_src_bucket('instagram', '');   -- instagram
-- Undo: drop function public.tag_order(uuid, jsonb); drop function public.admin_sales_by_source(int);
--       (the new columns can stay; they are empty until tagged)
-- =====================================================================

alter table public.orders add column if not exists utm_source text;
alter table public.orders add column if not exists utm_medium text;
alter table public.orders add column if not exists utm_campaign text;
alter table public.orders add column if not exists utm_content text;
alter table public.orders add column if not exists first_src text;
alter table public.orders add column if not exists referrer text;
alter table public.orders add column if not exists landing_page text;
alter table public.orders add column if not exists tagged_at timestamptz;

create or replace function public.mentell_src_bucket(p_src text, p_medium text default null)
returns text language sql immutable set search_path to '' as $$
  select case
    when s in ('meta_ad', 'meta_ads', 'meta', 'fb_ad', 'fb_ads', 'ig_ad', 'ig_ads', 'facebook_ad', 'facebook_ads',
               'instagram_ad', 'instagram_ads', 'an', 'msg')
      or (s ~ '^(facebook|fb|m\.facebook|instagram|ig)' and m ~ '^(paid|cpc|cpm|ads?$|paid_?social|paidsocial|sponsored)')
      then 'meta_ad'
    when s ~ '^(instagram|ig$|l\.instagram)' then 'instagram'
    when s ~ '^(facebook|fb$|m\.facebook|l\.facebook)' then 'facebook'
    when s ~ '^(youtube|yt$|youtu\.be)' then 'youtube'
    when s ~ '^(whatsapp|wa$|wa\.me)' then 'whatsapp'
    else 'organic_unknown'
  end
  from (select lower(trim(coalesce(p_src, ''))) as s, lower(trim(coalesce(p_medium, ''))) as m) x
$$;
grant execute on function public.mentell_src_bucket(text, text) to anon, authenticated;

-- The page calls this once, right after start_page_order / create-order / start_paypal_order.
create or replace function public.tag_order(p_order uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  n int;
  cl text := '[^A-Za-z0-9_\-.:/ ]';   -- the same characters /mentell-funnel.js keeps
begin
  if p_order is null or p is null or jsonb_typeof(p) <> 'object' then return jsonb_build_object('ok', false); end if;
  update public.orders o set
    utm_source   = nullif(left(regexp_replace(coalesce(p ->> 'utm_source', ''), cl, '', 'g'), 60), ''),
    utm_medium   = nullif(left(regexp_replace(coalesce(p ->> 'utm_medium', ''), cl, '', 'g'), 60), ''),
    utm_campaign = nullif(left(regexp_replace(coalesce(p ->> 'utm_campaign', ''), cl, '', 'g'), 60), ''),
    utm_content  = nullif(left(regexp_replace(coalesce(p ->> 'utm_content', ''), cl, '', 'g'), 60), ''),
    first_src    = nullif(left(regexp_replace(coalesce(p ->> 'first_src', ''), cl, '', 'g'), 60), ''),
    referrer     = nullif(left(regexp_replace(coalesce(p ->> 'referrer', ''), cl, '', 'g'), 100), ''),
    landing_page = nullif(left(regexp_replace(coalesce(p ->> 'landing_page', ''), cl, '', 'g'), 100), ''),
    tagged_at    = now()
  where o.id = p_order and o.tagged_at is null and o.created_at > now() - interval '2 hours';
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n = 1);
end $$;
revoke all on function public.tag_order(uuid, jsonb) from public;
grant execute on function public.tag_order(uuid, jsonb) to anon, authenticated, service_role;

-- Funnel events: two more steps (calculator_complete, pay_click) and the referrer host + landing path.
alter table public.funnel_events add column if not exists ref text;
alter table public.funnel_events add column if not exists land text;

create or replace function public.log_funnel_event(p jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare
  ev text := left(coalesce(p ->> 'event', ''), 40);
  dev text := left(coalesce(p ->> 'device', ''), 40);
  d date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if ev not in ('landing_view','calculator_start','calculator_step_complete','calculator_complete','calculator_result_view','lead_submit',
                'paywall_view','pay_click','checkout_start','payment_success','payment_failed','payment_pending','refund_request',
                'whatsapp_click','bio_link_landing','script_toggle') then return; end if;
  if dev <> '' and (select count(*) from public.funnel_events f where f.device = dev and f.day = d) >= 400 then return; end if;
  insert into public.funnel_events (event, page, lang, device, session, src, medium, campaign, reel, first_src, first_reel, step, order_ref, value, currency, ref, land)
  values (ev, left(p ->> 'page', 40), left(p ->> 'lang', 8), nullif(dev, ''), left(p ->> 'session', 40),
          left(coalesce(p ->> 'utm_source', p ->> 'src'), 60), left(p ->> 'medium', 60), left(p ->> 'campaign', 60), left(p ->> 'reel', 60),
          left(p ->> 'first_src', 60), left(p ->> 'first_reel', 60),
          case when (p ->> 'step') ~ '^\d{1,3}$' then (p ->> 'step')::int end,
          left(p ->> 'order_ref', 40),
          case when (p ->> 'value') ~ '^\d{1,6}$' then (p ->> 'value')::int end,
          left(p ->> 'currency', 3), left(p ->> 'ref', 100), left(p ->> 'land', 100));
end $$;
revoke all on function public.log_funnel_event(jsonb) from public;
grant execute on function public.log_funnel_event(jsonb) to anon, authenticated, service_role;

-- The funnel report gains the two new steps (completes, pay_clicks). Same as 20261221_funnel.sql otherwise.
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
        count(distinct f.device) filter (where f.event = 'calculator_complete') as completes,
        count(distinct f.device) filter (where f.event = 'lead_submit') as leads,
        count(distinct f.device) filter (where f.event = 'paywall_view') as paywall,
        count(distinct f.device) filter (where f.event = 'pay_click') as pay_clicks,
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

-- Sales by source: every captured payment in the window, matched to its order (by order id, else the same
-- person's latest order in the day before the payment), then counted per bucket. No names or phones.
create or replace function public.admin_sales_by_source(p_days int default 14)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare since timestamptz := ((now() at time zone 'Asia/Kolkata')::date - greatest(1, least(coalesce(p_days, 14), 120)) + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return (with sales as (
    select p.id as payment_id, (p.captured_at at time zone 'Asia/Kolkata') as paid_at_ist, p.amount_paise, p.currency,
           p.refunded_at is not null as refunded, o.id as order_id, o.channel,
           o.utm_source, o.utm_medium, o.utm_campaign, o.utm_content, o.first_src, o.referrer, o.landing_page,
           public.mentell_src_bucket(coalesce(o.utm_source, o.first_src), o.utm_medium) as bucket
    from public.payments p
    left join lateral (
      select o.* from public.orders o
      where o.id::text = p.order_id::text
         or (p.order_id is null and p.profile_id is not null and o.profile_id = p.profile_id
             and o.created_at between p.captured_at - interval '1 day' and p.captured_at + interval '10 minutes')
      order by (o.id::text = p.order_id::text) desc, (o.tagged_at is not null) desc, o.created_at desc
      limit 1) o on true
    where p.status = 'captured' and p.captured_at >= since)
  select jsonb_build_object(
    'since', since,
    'buckets', coalesce((select jsonb_agg(b order by b.sales desc) from (
        select s.bucket, count(*) as sales, count(*) filter (where s.refunded) as refunded,
               sum(s.amount_paise) filter (where s.currency = 'INR') / 100 as inr
        from sales s group by 1) b), '[]'::jsonb),
    'orders_by_bucket', coalesce((select jsonb_object_agg(x.bucket, x.n) from (
        select public.mentell_src_bucket(coalesce(o.utm_source, o.first_src), o.utm_medium) as bucket, count(*) as n
        from public.orders o where o.created_at >= since and o.tagged_at is not null group by 1) x), '{}'::jsonb),
    'untagged_orders', (select count(*) from public.orders o where o.created_at >= since and o.tagged_at is null),
    'rows', coalesce((select jsonb_agg(to_jsonb(s) - 'amount_paise' || jsonb_build_object('amount', round(s.amount_paise / 100.0, 2)) order by s.paid_at_ist desc) from sales s), '[]'::jsonb)));
end $$;
revoke all on function public.admin_sales_by_source(int) from public, anon;
grant execute on function public.admin_sales_by_source(int) to authenticated;

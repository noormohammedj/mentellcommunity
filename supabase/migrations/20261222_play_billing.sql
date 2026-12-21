-- 22 Dec 2026: Google Play Billing for the Android app (Noor's choice: Play Billing inside the app, Razorpay on the web as is).
-- Additive: one new private table and three new functions. The Razorpay and PayPal functions are NOT changed.
--
-- How an app buyer gets the plan
--   1. App -> API play/start -> start_play_order(phone, name): a pending order, product money_plan_99, channel 'play'.
--   2. App opens Google's purchase sheet for Play product money_plan_30d, with obfuscatedAccountId = that order id.
--   3. App -> API play/verify (order id + purchase token). The API asks Google's server if the purchase is real and
--      completed and belongs to that order, then calls apply_play_purchase (server key only), which grants the same
--      30 days as a Rs99 web payment (grant_for_payment). The API then consumes the purchase so it can be bought again.
--   4. Refunds: the API's play/voided route (nightly) calls revoke_play_purchase for purchases Google voided.
-- Payments are stored like PayPal ones (public.payments, id 'gp_<Google order id>', source 'manual', method 'google_play'),
-- so restore_access (by number), order_status, the buyer counter and the admin views keep working.
--
-- Nothing here is callable from a browser: only the server key (the API) may run these.

alter table public.orders drop constraint if exists orders_channel_check;
alter table public.orders add constraint orders_channel_check
  check (channel = any (array['checkout'::text, 'payment_page'::text, 'paypal'::text, 'play'::text]));

create table if not exists private.play_purchases (
  purchase_token  text primary key,
  google_order_id text not null unique,
  order_id        uuid not null,
  product_id      text not null,
  price_micros    bigint,
  currency        text,
  status          text not null default 'granted',   -- granted | voided
  at              timestamptz not null default now(),
  raw             jsonb not null
);

-- 1. pending Play order (same number checks and open-order limits as the web, via prepare_order)
create or replace function public.start_play_order(p_phone text, p_name text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare o jsonb; prod public.products;
begin
  o := public.prepare_order(p_phone, p_name, 'money_plan_99');
  select * into prod from public.products where code = 'money_plan_99';
  update public.orders set channel = 'play', offer_id = null where id = (o ->> 'order_id')::uuid;
  return jsonb_build_object('order_id', o ->> 'order_id', 'amount_paise', prod.price_paise, 'currency', prod.currency,
                            'period_days', prod.period_days, 'product_id', 'money_plan_30d');
end $$;

-- 2. a purchase Google confirmed (the API checked it with Google first)
create or replace function public.apply_play_purchase(p_order uuid, p_token text, p_google_order text, p_product text,
                                                      p_price_micros bigint, p_currency text, p_raw jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare o public.orders; pp private.play_purchases; pid text := 'gp_' || p_google_order;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null then return jsonb_build_object('ok', false, 'why', 'not_found'); end if;
  if o.channel <> 'play' then return jsonb_build_object('ok', false, 'why', 'wrong_order'); end if;

  select * into pp from private.play_purchases where purchase_token = p_token or google_order_id = p_google_order for update;
  if pp.purchase_token is not null then
    if pp.order_id <> o.id then return jsonb_build_object('ok', false, 'why', 'used'); end if;
    return jsonb_build_object('ok', true) || public.order_status(o.id);              -- the app asked twice: same answer
  end if;
  if exists (select 1 from private.play_purchases where order_id = o.id) then
    return jsonb_build_object('ok', false, 'why', 'order_already_paid');
  end if;

  insert into private.play_purchases (purchase_token, google_order_id, order_id, product_id, price_micros, currency, raw)
  values (p_token, p_google_order, o.id, p_product, p_price_micros, p_currency, coalesce(p_raw, '{}'::jsonb));
  update public.orders set razorpay_order_id = coalesce(razorpay_order_id, pid) where id = o.id;   -- generic gateway id
  insert into public.payments (id, source, profile_id, order_id, product_code, amount_paise, currency, status, method, captured_at, raw)
  values (pid, 'manual', o.profile_id, o.id, o.product_code,
          coalesce((p_price_micros / 10000)::int, o.amount_paise), coalesce(p_currency, 'INR'), 'captured', 'google_play', now(),
          coalesce(p_raw, '{}'::jsonb) || jsonb_build_object('purchase_token', p_token))
  on conflict (id) do nothing;
  perform public.grant_for_payment(pid);
  return jsonb_build_object('ok', true) || public.order_status(o.id);
end $$;

-- 3. Google refunded / charged back a purchase: same as a Razorpay refund (payment marked refunded)
create or replace function public.revoke_play_purchase(p_token text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare pp private.play_purchases;
begin
  select * into pp from private.play_purchases where purchase_token = p_token for update;
  if pp.purchase_token is null or pp.status = 'voided' then return jsonb_build_object('ok', true, 'changed', false); end if;
  update private.play_purchases set status = 'voided' where purchase_token = p_token;
  update public.payments set status = 'refunded', refunded_at = now() where id = 'gp_' || pp.google_order_id;
  perform public.revoke_for_payment('gp_' || pp.google_order_id);
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

revoke all on function public.start_play_order(text, text) from public, anon, authenticated;
revoke all on function public.apply_play_purchase(uuid, text, text, text, bigint, text, jsonb) from public, anon, authenticated;
revoke all on function public.revoke_play_purchase(text) from public, anon, authenticated;
grant execute on function public.start_play_order(text, text) to service_role;
grant execute on function public.apply_play_purchase(uuid, text, text, text, bigint, text, jsonb) to service_role;
grant execute on function public.revoke_play_purchase(text) to service_role;

-- [v35, 2 Dec 2026] Going global: buyers outside India pay US$2.99 on PayPal (pay link set in mentell-config.js paypalLink).
-- Additive: new private table + new functions. Existing Razorpay functions are NOT changed.
-- The only change to existing data: product money_plan_usd now costs 299 (US$2.99, was 200 and never sold).
--
-- How a PayPal buyer gets the plan
--   1. Page: start_paypal_order(phone, name) -> a pending order (product money_plan_usd, channel 'paypal').
--   2. Buyer pays on PayPal. PayPal sends an IPN to the paypal-ipn Edge Function, which asks PayPal to confirm it
--      (no secret needed) and calls apply_paypal_payment (server key only).
--   3. apply_paypal_payment matches the payment to an order: the WhatsApp number typed on PayPal ->
--      the buyer's email (if we have it) -> the only PayPal order started in the 30 minutes before. Then it grants
--      the same 30 days as Rs99 (grant_for_payment). The page sees 'paid' through order_status, as today.
--   4. Missed? claim_paypal(order, transaction id): the Transaction ID from the buyer's PayPal receipt opens it.
--   5. Last resort: Noor taps "Mark paid" in admin (admin_paypal_pending / admin_paypal_mark).
-- Payments are stored like Razorpay ones (public.payments, id 'pp_<txn>', source 'manual', method 'paypal'), so
-- restore_access (number + PayPal email), refunds (revoke) and the admin views keep working.

update public.products set price_paise = 299, updated_at = now() where code = 'money_plan_usd';

-- orders.channel only allowed 'checkout' and 'payment_page': PayPal orders need their own channel
alter table public.orders drop constraint if exists orders_channel_check;
alter table public.orders add constraint orders_channel_check check (channel = any (array['checkout'::text, 'payment_page'::text, 'paypal'::text]));

create table if not exists private.paypal_ipn (
  txn_id        text primary key,
  received_at   timestamptz not null default now(),
  status        text,                -- PayPal payment_status: Completed, Refunded, Reversed, Pending…
  amount_cents  int,
  currency      text,
  payer_email   text,
  phone_hint    text,                -- a phone number found in the buyer's PayPal fields (normalised)
  order_id      uuid,                -- set once matched
  raw           jsonb not null
);
create index if not exists paypal_ipn_unmatched on private.paypal_ipn (received_at) where order_id is null;
create table if not exists private.paypal_claims (at timestamptz not null default now(), order_id uuid);

-- 1. page -> pending PayPal order (same rules as Razorpay page orders: valid number, 10 open orders / 10 min)
create or replace function public.start_paypal_order(p_phone text, p_name text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare o jsonb; prod public.products;
begin
  -- the page sends foreign numbers as digits with the country code but no '+' (e.g. 819012345678); norm_phone needs the '+'
  o := public.prepare_order(case when btrim(coalesce(p_phone, '')) ~ '^[1-9][0-9]{10,14}$' and btrim(p_phone) !~ '^91[6-9][0-9]{9}$' then '+' || btrim(p_phone) else p_phone end,
                            p_name, 'money_plan_usd');
  select * into prod from public.products where code = 'money_plan_usd';
  update public.orders set channel = 'paypal', amount_paise = prod.price_paise, offer_id = null where id = (o ->> 'order_id')::uuid;
  return jsonb_build_object('order_id', o ->> 'order_id', 'amount_paise', prod.price_paise, 'currency', prod.currency, 'period_days', prod.period_days);
end $$;
revoke all on function public.start_paypal_order(text, text) from public;
grant execute on function public.start_paypal_order(text, text) to anon, authenticated;

-- grant one PayPal payment to one order (internal)
create or replace function private.paypal_grant(p_txn text, p_order uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare i private.paypal_ipn; o public.orders; pid text := 'pp_' || p_txn;
begin
  select * into i from private.paypal_ipn where txn_id = p_txn for update;
  select * into o from public.orders where id = p_order for update;
  if i.txn_id is null or o.id is null then return jsonb_build_object('ok', false, 'why', 'not_found'); end if;
  if i.order_id is not null and i.order_id <> o.id then return jsonb_build_object('ok', false, 'why', 'used'); end if;
  if o.product_code <> 'money_plan_usd' or o.channel <> 'paypal' then return jsonb_build_object('ok', false, 'why', 'wrong_order'); end if;
  if i.status <> 'Completed' then return jsonb_build_object('ok', false, 'why', 'not_completed'); end if;
  if i.currency <> 'USD' or i.amount_cents < o.amount_paise then return jsonb_build_object('ok', false, 'why', 'amount'); end if;
  update private.paypal_ipn set order_id = o.id where txn_id = p_txn;
  update public.orders set razorpay_order_id = coalesce(razorpay_order_id, pid) where id = o.id;   -- marks it matched (column is the generic gateway id)
  insert into public.payments (id, source, profile_id, order_id, product_code, amount_paise, currency, status, method, contact_phone, captured_at, raw)
  values (pid, 'manual', o.profile_id, o.id, o.product_code, i.amount_cents, 'USD', 'captured', 'paypal', i.phone_hint, now(),
          i.raw || jsonb_build_object('email', i.payer_email))
  on conflict (id) do nothing;
  perform public.grant_for_payment(pid);
  return jsonb_build_object('ok', true) || public.order_status(o.id);
end $$;

-- 2/3. PayPal IPN, already confirmed by PayPal (Edge Function, server key only)
create or replace function public.apply_paypal_payment(p jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare txn text := btrim(coalesce(p ->> 'txn_id', '')); st text := coalesce(p ->> 'payment_status', '');
  cents int := round(coalesce(nullif(p ->> 'mc_gross', ''), '0')::numeric * 100)::int; cur text := upper(coalesce(p ->> 'mc_currency', ''));
  em text := lower(btrim(coalesce(p ->> 'payer_email', ''))); ph text; k text; v text; oid uuid; n int; parent text := btrim(coalesce(p ->> 'parent_txn_id', ''));
  paid_t timestamptz := now();
begin
  if txn !~ '^[A-Z0-9]{12,20}$' then raise exception 'bad_txn' using errcode = '22023'; end if;
  -- refund / chargeback of an earlier payment: take the access back
  if st in ('Refunded', 'Reversed', 'Canceled_Reversal') and parent ~ '^[A-Z0-9]{12,20}$' then
    if st <> 'Canceled_Reversal' then
      update private.paypal_ipn set status = st where txn_id = parent;
      update public.payments set status = 'refunded', refunded_at = now() where id = 'pp_' || parent;
      perform public.revoke_for_payment('pp_' || parent);
    end if;
    insert into private.paypal_ipn (txn_id, status, amount_cents, currency, payer_email, raw) values (txn, st, cents, cur, em, p) on conflict (txn_id) do nothing;
    return jsonb_build_object('ok', true, 'refund', parent);
  end if;
  -- a phone number anywhere in the buyer's own fields (the "WhatsApp number" box on the pay link, notes, options)
  for k, v in select key, value from jsonb_each_text(p) loop
    if ph is null and k ~* '(memo|note|custom|option_selection|phone|whatsapp)' then
      ph := coalesce(private.norm_phone(v), private.norm_phone('+' || regexp_replace(v, '\D', '', 'g')));
    end if;
  end loop;
  insert into private.paypal_ipn (txn_id, status, amount_cents, currency, payer_email, phone_hint, raw)
  values (txn, st, cents, cur, em, ph, p)
  on conflict (txn_id) do update set status = excluded.status, raw = excluded.raw, phone_hint = coalesce(private.paypal_ipn.phone_hint, excluded.phone_hint);
  if st <> 'Completed' then return jsonb_build_object('ok', true, 'matched', false, 'status', st); end if;
  if exists (select 1 from private.paypal_ipn where txn_id = txn and order_id is not null) then return jsonb_build_object('ok', true, 'matched', true, 'again', true); end if;
  -- a) their WhatsApp number
  if ph is not null then
    select x.id into oid from public.orders x join public.profiles pr on pr.id = x.profile_id
     where pr.phone = ph and x.channel = 'paypal' and x.status = 'created' and x.created_at > paid_t - interval '48 hours'
     order by x.created_at desc limit 1;
  end if;
  -- b) their email, if they gave us the same one before (Razorpay restore, account)
  if oid is null and em <> '' then
    select x.id into oid from public.orders x join public.profiles pr on pr.id = x.profile_id
     where lower(pr.email) = em and x.channel = 'paypal' and x.status = 'created' and x.created_at > paid_t - interval '48 hours'
     order by x.created_at desc limit 1;
  end if;
  -- c) nobody else is paying: the only PayPal order started in the 30 minutes before
  if oid is null then
    select count(*), min(x.id::text)::uuid into n, oid from public.orders x
     where x.channel = 'paypal' and x.status = 'created' and x.created_at > paid_t - interval '30 minutes' and x.created_at <= paid_t + interval '2 minutes';
    if n <> 1 then oid := null; end if;
  end if;
  if oid is null then return jsonb_build_object('ok', true, 'matched', false); end if;
  return private.paypal_grant(txn, oid) || jsonb_build_object('matched', true);
end $$;
revoke all on function public.apply_paypal_payment(jsonb) from public, anon, authenticated;

-- 4. the buyer pastes the Transaction ID from their PayPal receipt (works only for a real, unused, completed $2.99 payment)
create or replace function public.claim_paypal(p_order uuid, p_txn text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare t text := upper(regexp_replace(coalesce(p_txn, ''), '[^A-Za-z0-9]', '', 'g')); r jsonb;
begin
  if (select count(*) from private.paypal_claims where order_id = p_order and at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many_tries' using errcode = '22023'; end if;
  insert into private.paypal_claims (order_id) values (p_order);
  delete from private.paypal_claims where at < now() - interval '1 day';
  if exists (select 1 from public.orders where id = p_order and status = 'paid') then return public.order_status(p_order); end if;
  if not exists (select 1 from private.paypal_ipn where txn_id = t) then return jsonb_build_object('status', 'created', 'why', 'not_seen_yet'); end if;
  r := private.paypal_grant(t, p_order);
  if (r ->> 'ok')::boolean then return r; end if;
  return jsonb_build_object('status', 'created', 'why', r ->> 'why');
end $$;
revoke all on function public.claim_paypal(uuid, text) from public;
grant execute on function public.claim_paypal(uuid, text) to anon, authenticated;

-- 5. admin: PayPal orders waiting + PayPal payments nobody claimed, and a manual "mark paid"
create or replace function public.admin_paypal_pending()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'orders', coalesce((select jsonb_agg(jsonb_build_object('order_id', x.id, 'name', pr.name, 'phone', pr.phone, 'created_at', x.created_at) order by x.created_at desc)
       from public.orders x join public.profiles pr on pr.id = x.profile_id
       where x.channel = 'paypal' and x.status = 'created' and x.created_at > now() - interval '7 days'), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('txn', i.txn_id, 'email', i.payer_email, 'phone', i.phone_hint, 'amount_cents', i.amount_cents,
         'currency', i.currency, 'status', i.status, 'name', concat_ws(' ', i.raw ->> 'first_name', i.raw ->> 'last_name'), 'at', i.received_at) order by i.received_at desc)
       from private.paypal_ipn i where i.order_id is null and i.received_at > now() - interval '14 days'), '[]'::jsonb));
end $$;
revoke all on function public.admin_paypal_pending() from public, anon;
grant execute on function public.admin_paypal_pending() to authenticated;

-- p_txn: the PayPal Transaction ID Noor sees in PayPal (it must have reached us), or null to grant without one
-- (when PayPal's notice never came: Noor checked the payment in PayPal himself).
create or replace function public.admin_paypal_mark(p_order uuid, p_txn text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare t text := upper(regexp_replace(coalesce(p_txn, ''), '[^A-Za-z0-9]', '', 'g')); o public.orders; pid text;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if t <> '' then return private.paypal_grant(t, p_order); end if;
  select * into o from public.orders where id = p_order and channel = 'paypal' for update;
  if o.id is null then return jsonb_build_object('ok', false, 'why', 'not_found'); end if;
  if o.status = 'paid' then return jsonb_build_object('ok', true) || public.order_status(o.id); end if;
  pid := 'pp_manual_' || replace(o.id::text, '-', '');
  update public.orders set razorpay_order_id = coalesce(razorpay_order_id, pid) where id = o.id;
  insert into public.payments (id, source, profile_id, order_id, product_code, amount_paise, currency, status, method, captured_at, raw)
  values (pid, 'manual', o.profile_id, o.id, o.product_code, o.amount_paise, 'USD', 'captured', 'paypal', now(), jsonb_build_object('by', 'admin'))
  on conflict (id) do nothing;
  perform public.grant_for_payment(pid);
  return jsonb_build_object('ok', true) || public.order_status(o.id);
end $$;
revoke all on function public.admin_paypal_mark(uuid, text) from public, anon;
grant execute on function public.admin_paypal_mark(uuid, text) to authenticated;

-- RUN on production 22 Dec 2026 (Noor approved).
-- [v43, 22 Dec 2026] A buyer paid 51 minutes after tapping Pay and was not matched: the time match looks back 30 minutes.
-- New last step (d): match by name when exactly one waiting buyer of the last 48 hours has the payer's name.
-- Everything else is the same as 20261222_paypal_match.sql. Replaces one function; no data changes.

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
  -- c) nobody else is paying: only ONE BUYER started a PayPal order in the 30 minutes before (their newest order;
  --    tapping Pay twice used to make two orders and block the match)
  if oid is null then
    select count(distinct x.profile_id), (array_agg(x.id order by x.created_at desc))[1] into n, oid from public.orders x
     where x.channel = 'paypal' and x.status = 'created' and x.created_at > paid_t - interval '30 minutes' and x.created_at <= paid_t + interval '2 minutes';
    if n <> 1 then oid := null; end if;
  end if;
  -- d) paid later than 30 minutes after starting: exactly one waiting buyer of the last 48 hours whose first name is the
  --    first or last name on the PayPal account (3+ letters, capitals ignored)
  if oid is null then
    select count(distinct x.profile_id), (array_agg(x.id order by x.created_at desc))[1] into n, oid
      from public.orders x join public.profiles pr on pr.id = x.profile_id
     where x.channel = 'paypal' and x.status = 'created' and x.created_at > paid_t - interval '48 hours' and x.created_at <= paid_t + interval '2 minutes'
       and length(split_part(btrim(pr.name), ' ', 1)) >= 3
       and lower(split_part(btrim(pr.name), ' ', 1)) in (lower(split_part(btrim(coalesce(p ->> 'first_name', '')), ' ', 1)), lower(btrim(coalesce(p ->> 'last_name', ''))));
    if n <> 1 then oid := null; end if;
  end if;
  if oid is null then return jsonb_build_object('ok', true, 'matched', false); end if;
  return private.paypal_grant(txn, oid) || jsonb_build_object('matched', true);
end $$;
revoke all on function public.apply_paypal_payment(jsonb) from public, anon, authenticated;

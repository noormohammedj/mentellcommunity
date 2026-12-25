-- [v46, 25 Dec 2026] The website buyer total = PEOPLE who bought the Rs99 plan, not payment rows.
-- Before: count(*) of captured money_plan_99 payments, so a renewal or a duplicate payment counted twice and a
-- refunded payment still counted. Now: distinct buyers (by profile, else by the phone on the payment), refunds left out.
-- The site shows this number once per visit and never ticks it up on screen (companion/companion.js, index.html).
-- Run once in Supabase -> SQL Editor. Safe to re-run. Changes no data.
-- Check:  select public.buyer_count();   -- compare with Razorpay: unique customers with a captured, not refunded Rs99 payment

create or replace function public.buyer_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(distinct coalesce(profile_id::text, nullif(contact_phone, ''), id::text))::int
  from public.payments
  where product_code = 'money_plan_99'
    and status = 'captured'
    and refunded_at is null;
$$;

revoke all on function public.buyer_count() from public;
grant execute on function public.buyer_count() to anon, authenticated, service_role;

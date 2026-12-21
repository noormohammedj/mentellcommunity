-- 21 Dec 2026: live "people who bought the Rs99 plan" counter for the website (homepage chip + flip counter).
-- Noor: the site should always show the latest total, updating whenever a sale happens.
-- Returns ONE number, nothing personal. Safe to call from the browser with the public (anon) key.
-- Counts captured Rs99 money-plan payments (the same rows the admin and recent_buyers use).
-- Run once in Supabase -> SQL editor, then check:  select public.buyer_count();   (should be about 353 on 21 Dec 2026)

create or replace function public.buyer_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.payments
  where product_code = 'money_plan_99'
    and status = 'captured';
$$;

revoke all on function public.buyer_count() from public;
grant execute on function public.buyer_count() to anon, authenticated;

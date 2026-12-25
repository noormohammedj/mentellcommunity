-- STEP 2 of the API layer. DO NOT RUN until the website has used the API (mentell-config.js apiUrl set) for a few
-- days with no errors in the API logs, AND the Android app that uses the API is the only one in the Play Store.
--
-- What it does: the public (not-logged-in) key can no longer call these database functions directly.
-- Only the API (server key) can, so every rate limit and input check in supabase/functions/api/routes.ts
-- can no longer be skipped by calling the database straight from a script.
--
-- Signed-in tracker / Jodi functions stay callable with the person's own login (they only touch that person's own data);
-- the API still limits them. Admin functions are untouched (they check am_admin()).
--
-- Undo (if something breaks): run the GRANT block at the bottom.

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (array[
      'buyer_count', 'recent_buyers', 'notify_live', 'log_lead', 'log_funnel_event',
      'start_page_order', 'start_paypal_order', 'claim_paypal', 'order_status', 'my_access_link',
      'restore_access', 'request_my_link', 'redeem_gift', 'resume_plan', 'tag_order'])
  loop
    execute format('revoke execute on function %s from anon, authenticated, public', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Check: should list no rows for anon
-- select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--  where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')
--    and p.proname in ('restore_access','log_lead','start_page_order','request_my_link','redeem_gift','my_access_link');

-- UNDO:
-- do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--   where n.nspname='public' and p.proname = any (array['buyer_count','recent_buyers','notify_live','log_lead','log_funnel_event',
--   'start_page_order','start_paypal_order','claim_paypal','order_status','my_access_link','restore_access','request_my_link',
--   'redeem_gift','resume_plan']) loop execute format('grant execute on function %s to anon, authenticated', f); end loop; end $$;

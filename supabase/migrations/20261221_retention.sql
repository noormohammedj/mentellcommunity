-- 21 Dec 2026: automatic 30-day clean-up (Noor's decision, 21 Dec 2026).
-- Deletes the personal data of
--   (a) people who reached the Rs99 screen but never paid, and
--   (b) buyers whose access ended 30+ days ago and who did not renew,
-- once they have also been inactive for 30 days. Admins are never touched.
-- KEPT: payments, orders, entitlements (refunds, tax, accounting) with the name/number removed from payments.
--
-- HOW TO USE (Supabase -> SQL editor):
--   1. Run this whole file. It only creates functions; nothing is deleted.
--   2. select public.run_retention('preview');  -> how many people / rows WOULD go. Nothing changes.
--   3. select public.run_retention('test');     -> does the full delete inside a transaction and then
--                                                  ROLLS IT BACK, so any database rule that would block it shows
--                                                  up now. Nothing changes.
--   4. If 2 and 3 look right, run 20261221_retention_schedule.sql: every night at 3:00 AM IST it runs 'apply'.
-- Only the database owner can call these (not the website, not the app).

create or replace function public.retention_tables()
returns text[] language sql immutable as $$
  -- plain tables that hold one person's data by profile_id (views are skipped automatically)
  select array['logs','loan_payments','loans','money_plans','transactions','user_stats','crm_board','crm_notes',
               'offers','message_outbox','lead_events'];
$$;

create or replace function public.run_retention(p_mode text default 'preview')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  out jsonb := '{}'::jsonb;
  t text; n int; m int;
  cutoff timestamptz := now() - interval '30 days';
begin
  if p_mode not in ('preview', 'test', 'apply') then raise exception 'mode must be preview, test or apply'; end if;

  -- who goes: inactive 30 days, no access in the last 30 days, no captured payment in the last 60 days, not an admin
  perform set_config('client_min_messages', 'warning', true);
  drop table if exists _ret;
  create temp table _ret on commit drop as
    select p.id as profile_id, p.auth_user_id,
           (exists (select 1 from payments x where x.profile_id = p.id)
            or exists (select 1 from orders o where o.profile_id = p.id)
            or exists (select 1 from entitlements e where e.profile_id = p.id)) as keep_row,
           exists (select 1 from payments x where x.profile_id = p.id and x.status = 'captured') as bought
    from profiles p
    where coalesce(p.created_at, p.first_seen_at, now()) < cutoff
      and coalesce(p.last_active_at, p.updated_at, p.created_at, now()) < cutoff
      and (p.auth_user_id is null or not exists (select 1 from admins a where a.auth_user_id = p.auth_user_id))
      and coalesce(p.phone, '') not like 'deleted-%'   -- not already emptied
      and not exists (select 1 from entitlements e where e.profile_id = p.id and (
            (e.revoked_at is null and (e.ends_at is null or e.ends_at > cutoff))
            or (e.revoked_at is not null and e.revoked_at > cutoff)))
      and not exists (select 1 from payments x where x.profile_id = p.id and x.status = 'captured'
                      and coalesce(x.captured_at, x.created_at) > now() - interval '60 days')
      -- [fix 21 Dec] a payment or gift matched only by phone number (not linked to the profile) also protects
      and not exists (select 1 from payments x where x.status = 'captured'
                      and coalesce(x.captured_at, x.created_at) > now() - interval '60 days'
                      and length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) >= 10
                      and right(regexp_replace(coalesce(x.contact_phone, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10))
      and not exists (select 1 from gifts g where g.revoked_at is null and (g.ends_at is null or g.ends_at > cutoff)
                      and length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) >= 10
                      and right(regexp_replace(coalesce(g.contact, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10));

  select count(*) filter (where not bought), count(*) filter (where bought) into n, m from _ret;
  out := out || jsonb_build_object('people_never_paid', n, 'buyers_not_renewed', m);
  -- safety check: of those, how many EVER paid (linked or by phone)? Today this must be 0: the first buyers' access only ended 30 Nov.
  select count(*) into n from _ret r join profiles p on p.id = r.profile_id
   where exists (select 1 from payments x where x.status = 'captured' and (x.profile_id = p.id
            or (length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) >= 10
                and right(regexp_replace(coalesce(x.contact_phone, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 10))));
  out := out || jsonb_build_object('of_them_ever_paid', n, 'inactive_since_before', cutoff);

  -- lead rows with no profile, older than 30 days, from a number with no captured payment in the last 60 days
  select count(*) into n from lead_events l
   where l.profile_id is null and l.occurred_at < cutoff
     and not exists (select 1 from payments x where x.status = 'captured'
                     and coalesce(x.captured_at, x.created_at) > now() - interval '60 days'
                     and right(regexp_replace(coalesce(x.contact_phone, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g'), 10)
                     and length(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g')) >= 10);
  out := out || jsonb_build_object('loose_lead_rows', n);

  if p_mode = 'preview' then return out || jsonb_build_object('mode', 'preview', 'changed', false); end if;

  begin
    -- 1. rows that belong to these people
    foreach t in array retention_tables() loop
      if exists (select 1 from pg_class c join pg_namespace s on s.oid = c.relnamespace
                 where s.nspname = 'public' and c.relname = t and c.relkind = 'r')
         and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t and column_name = 'profile_id') then
        execute format('delete from public.%I where profile_id in (select profile_id from _ret)', t);
        get diagnostics n = row_count;
        out := out || jsonb_build_object('deleted_' || t, n);
      end if;
    end loop;

    -- 2. lead rows with no profile (see the count above)
    delete from lead_events l
     where l.profile_id is null and l.occurred_at < cutoff
       and not exists (select 1 from payments x where x.status = 'captured'
                       and coalesce(x.captured_at, x.created_at) > now() - interval '60 days'
                       and right(regexp_replace(coalesce(x.contact_phone, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g'), 10)
                       and length(regexp_replace(coalesce(l.phone, ''), '\D', '', 'g')) >= 10);
    get diagnostics n = row_count; out := out || jsonb_build_object('deleted_loose_lead_rows', n);

    -- 3. Jodi: their own status/days go; an open pair is ended (the partner just sees it end)
    delete from jodi_status where user_id::text in (select profile_id::text from _ret union select auth_user_id::text from _ret where auth_user_id is not null);
    delete from jodi_days where user_id::text in (select profile_id::text from _ret union select auth_user_id::text from _ret where auth_user_id is not null);
    update jodi_pairs set ended_at = now()
     where ended_at is null
       and (a::text in (select profile_id::text from _ret union select auth_user_id::text from _ret where auth_user_id is not null)
         or b::text in (select profile_id::text from _ret union select auth_user_id::text from _ret where auth_user_id is not null));

    -- 4. payment records stay for accounting, without the phone number or the gateway's copy of contact details
    update payments set contact_phone = null,
           raw = case when raw is null then null else jsonb_build_object('redacted', true, 'id', raw::jsonb -> 'id', 'amount', raw::jsonb -> 'amount',
                       'currency', raw::jsonb -> 'currency', 'status', raw::jsonb -> 'status', 'method', raw::jsonb -> 'method') end
     where profile_id in (select profile_id from _ret);
    get diagnostics n = row_count; out := out || jsonb_build_object('payments_anonymised', n);

    -- 5. the profile: deleted when nothing financial points at it, otherwise emptied
    -- only columns that may be empty are emptied (prod: phone is NOT NULL, so it gets a unique placeholder)
    select string_agg(format('%I = null', column_name), ', ') into t
      from information_schema.columns
     where table_schema = 'public' and table_name = 'profiles' and is_nullable = 'YES'
       and column_name in ('name', 'email', 'city', 'job', 'would_pay', 'access_token', 'auth_user_id', 'salary_day', 'legacy_lead_id');
    execute 'update public.profiles set phone = ''deleted-'' || id::text' || coalesce(', ' || t, '')
         || ' where id in (select profile_id from _ret where keep_row)';
    get diagnostics n = row_count; out := out || jsonb_build_object('profiles_emptied', n);
    delete from profiles where id in (select profile_id from _ret where not keep_row);
    get diagnostics n = row_count; out := out || jsonb_build_object('profiles_deleted', n);

    -- 6. their login (tracker accounts)
    delete from auth.users where id in (select auth_user_id from _ret where auth_user_id is not null);
    get diagnostics n = row_count; out := out || jsonb_build_object('logins_deleted', n);

    if p_mode = 'test' then raise exception using errcode = 'P0001', message = 'mentell_retention_test_rollback'; end if;
  exception when others then
    if sqlerrm = 'mentell_retention_test_rollback' then
      return out || jsonb_build_object('mode', 'test', 'changed', false, 'result', 'would work; everything rolled back');
    end if;
    return out || jsonb_build_object('mode', p_mode, 'changed', false, 'error', sqlerrm);   -- everything above is rolled back
  end;

  return out || jsonb_build_object('mode', 'apply', 'changed', true, 'at', now());
end;
$$;

revoke all on function public.run_retention(text) from public, anon, authenticated;
revoke all on function public.retention_tables() from public, anon, authenticated;

-- Mentell — Supabase Row-Level-Security (RLS) audit
-- ---------------------------------------------------------------------------
-- WHY THIS MATTERS
-- The site ships the Supabase *publishable* (anon) key in mentell-config.js.
-- That is normal and safe BY ITSELF — but it means anyone who views the page
-- can read that key and call the REST API directly, e.g.:
--   curl https://<proj>.supabase.co/rest/v1/leads?select=* -H "apikey: <anon key>"
-- The ONLY thing that stops that request from dumping your whole table is RLS.
-- So: every table in `public` that holds real data MUST have RLS enabled AND
-- have policies that are NOT open to the anon/public role for SELECT.
--
-- HOW TO RUN
-- Supabase dashboard -> SQL Editor -> New query -> paste this file -> Run.
-- Read-only: it changes nothing. It just reports the current state.
-- ---------------------------------------------------------------------------

-- 1) Every table in public: is RLS on, and how many policies does it have?
--    FLAG any row where rls_enabled = false, or policies = 0 while rls is on
--    (RLS on + 0 policies = nobody can read it; RLS off = EVERYONE can).
select
  t.tablename                                   as table_name,
  c.relrowsecurity                              as rls_enabled,
  c.relforcerowsecurity                         as rls_forced,
  count(p.polname)                              as policies,
  case
    when c.relrowsecurity = false then '🔴 RLS OFF — readable by anyone with the anon key'
    when count(p.polname) = 0     then '🟠 RLS on but NO policies — locked to all clients'
    else '🟢 RLS on with policies — check policy roles below'
  end                                           as verdict
from pg_tables t
join pg_class c      on c.relname = t.tablename
join pg_namespace n  on n.oid = c.relnamespace and n.nspname = t.schemaname
left join pg_policy p on p.polrelid = c.oid
where t.schemaname = 'public'
group by t.tablename, c.relrowsecurity, c.relforcerowsecurity
order by rls_enabled asc, policies asc, table_name;

-- 2) Every policy, with the roles it applies to and the command it covers.
--    FLAG any SELECT/ALL policy whose roles include `anon` or `public`
--    unless you INTEND that table to be world-readable (e.g. public content).
select
  c.relname                                     as table_name,
  p.polname                                     as policy_name,
  case p.polcmd
    when 'r' then 'SELECT'
    when 'a' then 'INSERT'
    when 'w' then 'UPDATE'
    when 'd' then 'DELETE'
    when '*' then 'ALL'
  end                                           as command,
  coalesce(
    (select string_agg(rolname, ', ')
       from pg_roles where oid = any (p.polroles)),
    'PUBLIC (all roles)'
  )                                             as applies_to_roles,
  pg_get_expr(p.polqual, p.polrelid)            as using_expression,
  pg_get_expr(p.polwithcheck, p.polrelid)       as with_check_expression
from pg_policy p
join pg_class c     on c.oid = p.polrelid
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
order by table_name, command, policy_name;

-- 3) What the anon role is actually GRANTed at the table level (defence in depth).
--    Even with RLS, a stray GRANT can matter. anon should generally only have
--    what your policies rely on.
select
  table_name,
  grantee,
  string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated', 'public')
group by table_name, grantee
order by table_name, grantee;

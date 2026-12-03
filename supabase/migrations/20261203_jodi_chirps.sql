-- Jodi Kuruvi MVP (3 Dec 2026): chirps, shared flight streak, weekly nest quest, block and report, admin review.
--
-- Run AFTER 20261201_jodi.sql. Additive only: new columns, four new tables (RLS on, no policies, so no direct
-- reads or writes) and SECURITY DEFINER functions for signed-in users. Safe to run more than once.
--
-- Rules this file keeps:
--  * Chirps are preset phrase CODES, never typed text. The phone shows each code in its own language, so
--    nothing typed (numbers, links, scams) can travel between two people.
--  * A jodi still sees only: first name, today's tick, streaks, freedom %, level, the logged DAYS (no amounts)
--    and the chirps. Never amounts, loans, categories or phone numbers.
--  * No money is pooled, held or paid out between users.
--  * Days are each person's own local day (time zone sent by the phone), so it works in every country.

alter table public.jodi_status add column if not exists tz_min    int  not null default 330;  -- minutes east of UTC (IST = 330)
alter table public.jodi_status add column if not exists lang      text;
alter table public.jodi_status add column if not exists frozen_at timestamptz;                -- 2+ reports: Jodi paused until review
alter table public.jodi_status add column if not exists banned    boolean not null default false;

-- days each person logged (true/false only, never amounts), for the shared flight streak and the nest quest
create table if not exists public.jodi_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  primary key (user_id, day)
);

create table if not exists public.jodi_chirps (
  id      bigint generated always as identity primary key,
  pair_id bigint not null references public.jodi_pairs(id) on delete cascade,
  sender  uuid   not null references auth.users(id) on delete cascade,
  code    smallint not null,
  n       smallint,
  sent_at timestamptz not null default now()
);
create index if not exists jodi_chirps_pair   on public.jodi_chirps (pair_id, id desc);
create index if not exists jodi_chirps_sender on public.jodi_chirps (sender, sent_at desc);

create table if not exists public.jodi_blocks (     -- "by" never gets paired with "who" again
  by_user  uuid not null references auth.users(id) on delete cascade,
  who      uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (by_user, who)
);

create table if not exists public.jodi_reports (
  id          bigint generated always as identity primary key,
  pair_id     bigint references public.jodi_pairs(id) on delete set null,
  reporter    uuid not null references auth.users(id) on delete cascade,
  reported    uuid not null references auth.users(id) on delete cascade,
  reason      text not null check (reason in ('money', 'rude', 'spam', 'other')),
  status      text not null default 'open' check (status in ('open', 'ok', 'banned')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists jodi_reports_open on public.jodi_reports (created_at) where status = 'open';

alter table public.jodi_days    enable row level security;
alter table public.jodi_chirps  enable row level security;
alter table public.jodi_blocks  enable row level security;
alter table public.jodi_reports enable row level security;
revoke all on public.jodi_days, public.jodi_chirps, public.jodi_blocks, public.jodi_reports from anon, authenticated;

-- ---------- helpers ----------

-- a person's own local today (default IST when we have not heard from them yet)
create or replace function public.jodi_local_today(p_user uuid) returns date
language sql stable security definer set search_path = public as $$
  select ((now() at time zone 'UTC') + make_interval(mins => coalesce(
           (select tz_min from public.jodi_status where user_id = p_user), 330)))::date
$$;
revoke all on function public.jodi_local_today(uuid) from public, anon, authenticated;

-- the chirps the app knows. Codes are fixed forever: the words live in /jodi/words.js, one set per language.
-- 1-9 cheer, 10-19 nudge, 20-29 win, 30-39 tough day, 40-49 reply. Only 21 ("N days in a row") carries a number.
create or replace function public.jodi_code_ok(p_code int, p_n int) returns boolean
language sql immutable as $$
  select p_code = any (array[1,2,3,4,5,6, 10,11,12, 20,21,22,23,24,25,26, 30,31,32,33, 40,41,42,43,44,45])
     and ((p_code = 21 and p_n between 2 and 999) or (p_code <> 21 and p_n is null))
$$;

create or replace function public.jodi_blocked(p_x uuid, p_y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.jodi_blocks where (by_user = p_x and who = p_y) or (by_user = p_y and who = p_x))
$$;
revoke all on function public.jodi_blocked(uuid, uuid) from public, anon, authenticated;

create or replace function public.jodi_paused(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select banned or frozen_at is not null from public.jodi_status where user_id = p_user), false)
$$;
revoke all on function public.jodi_paused(uuid) from public, anon, authenticated;

-- ---------- invite / accept: now refuse paused people and blocked pairs ----------

create or replace function public.jodi_invite() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; c text;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if public.jodi_paused(me) then return jsonb_build_object('ok', false, 'err', 'paused'); end if;
  p := public.jodi_mine();
  if p.id is not null and p.b is not null then return jsonb_build_object('ok', false, 'err', 'paired'); end if;
  if p.id is not null then return jsonb_build_object('ok', true, 'code', p.code); end if;
  loop
    c := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    exit when not exists (select 1 from public.jodi_pairs where code = c);
  end loop;
  insert into public.jodi_pairs (code, a) values (c, me);
  return jsonb_build_object('ok', true, 'code', c);
end $$;

create or replace function public.jodi_accept(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; mine public.jodi_pairs; nm text;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  select * into p from public.jodi_pairs where code = trim(coalesce(p_code, '')) for update;
  if p.id is null or p.ended_at is not null then return jsonb_build_object('ok', false, 'err', 'code'); end if;
  if p.a = me then return jsonb_build_object('ok', false, 'err', 'self'); end if;
  if p.b = me then
    select name into nm from public.jodi_status where user_id = p.a;
    return jsonb_build_object('ok', true, 'name', nm, 'again', true);
  end if;
  if p.b is not null then return jsonb_build_object('ok', false, 'err', 'taken'); end if;
  if public.jodi_paused(me) then return jsonb_build_object('ok', false, 'err', 'paused'); end if;
  if public.jodi_paused(p.a) or public.jodi_blocked(me, p.a) then return jsonb_build_object('ok', false, 'err', 'code'); end if;
  mine := public.jodi_mine();
  if mine.id is not null and mine.b is not null then return jsonb_build_object('ok', false, 'err', 'paired'); end if;
  if mine.id is not null then update public.jodi_pairs set ended_at = now() where id = mine.id; end if;
  update public.jodi_pairs set b = me, paired_at = now() where id = p.id;
  select name into nm from public.jodi_status where user_id = p.a;
  return jsonb_build_object('ok', true, 'name', nm);
end $$;

-- ---------- push: my tick + the last 7 days I logged (dates only), in my own time zone ----------

create or replace function public.jodi_push(p_name text, p_day date, p_logged boolean, p_full boolean,
                                            p_streak int, p_freedom int, p_level int,
                                            p_tz int, p_lang text, p_days date[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); tz int := greatest(-720, least(coalesce(p_tz, 330), 840)); t date;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  t := ((now() at time zone 'UTC') + make_interval(mins => tz))::date;
  if p_day is null or abs(p_day - t) > 1 then return jsonb_build_object('ok', false, 'err', 'date'); end if;
  insert into public.jodi_status as s (user_id, name, day, logged, full_day, streak, freedom, level, tz_min, lang, updated_at)
  values (me, left(nullif(trim(p_name), ''), 24), p_day, coalesce(p_logged, false), coalesce(p_full, false),
          greatest(0, least(coalesce(p_streak, 0), 3650)), greatest(0, least(coalesce(p_freedom, 0), 100)),
          greatest(1, least(coalesce(p_level, 1), 5)), tz, left(p_lang, 5), now())
  on conflict (user_id) do update set
    name = coalesce(excluded.name, s.name), day = excluded.day, logged = excluded.logged, full_day = excluded.full_day,
    streak = excluded.streak, freedom = excluded.freedom, level = excluded.level, tz_min = excluded.tz_min,
    lang = coalesce(excluded.lang, s.lang), updated_at = now();
  -- the last 8 days are replaced by what the phone says (so an undo or a late "log yesterday" is kept right)
  delete from public.jodi_days where user_id = me and day between t - 7 and t;
  insert into public.jodi_days (user_id, day)
  select distinct me, d from unnest(coalesce(p_days, '{}'::date[])) d where d between t - 7 and t
  on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- get: partner, flight streak, nest quest, chirps ----------

create or replace function public.jodi_get() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid(); p public.jodi_pairs; other uuid; o public.jodi_status; s public.jodi_status;
  tme date; tot date; t date; d date; start date; run int := 0; rest_wk date := null; rest_now boolean := false;
  wk date; qa int; qb int; twigs int; chirps jsonb; nudged boolean;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if public.jodi_paused(me) then return jsonb_build_object('ok', true, 'state', 'paused'); end if;
  p := public.jodi_mine();
  if p.id is null then return jsonb_build_object('ok', true, 'state', 'none'); end if;
  if p.b is null then return jsonb_build_object('ok', true, 'state', 'invite', 'code', p.code); end if;
  other := case when p.a = me then p.b else p.a end;
  select * into o from public.jodi_status where user_id = other;
  select * into s from public.jodi_status where user_id = me;
  tme := public.jodi_local_today(me); tot := public.jodi_local_today(other);
  t := least(tme, tot);                                -- the day both of us have reached
  start := (p.paired_at at time zone 'UTC')::date - 1; -- flight counts from the pairing day

  -- flight streak: days we BOTH logged, walking back. Today only counts once both logged (it is not over yet).
  -- One missed shared day per week (Mon-Sun) is a free rest wing; a second miss that week ends the flight.
  d := t;
  if not (exists (select 1 from public.jodi_days where user_id = me and day = d) and
          exists (select 1 from public.jodi_days where user_id = other and day = d)) then d := d - 1; end if;
  while d >= start and run < 3650 loop
    if exists (select 1 from public.jodi_days where user_id = me and day = d) and
       exists (select 1 from public.jodi_days where user_id = other and day = d) then
      run := run + 1;
    elsif rest_wk is distinct from date_trunc('week', d)::date and d > start then
      rest_wk := date_trunc('week', d)::date;          -- the rest wing for that week is used
      if rest_wk = date_trunc('week', t)::date then rest_now := true; end if;
    else
      exit;
    end if;
    d := d - 1;
  end loop;
  if run = 0 then rest_now := false; end if;

  -- nest quest: this week (Mon-Sun), each of us logs 5 days. Twigs = past weeks where we both did.
  wk := date_trunc('week', t)::date;
  select count(*) into qa from public.jodi_days where user_id = me    and day between wk and wk + 6;
  select count(*) into qb from public.jodi_days where user_id = other and day between wk and wk + 6;
  twigs := coalesce((select count(*) from (
    select w from (select date_trunc('week', day)::date w, user_id from public.jodi_days
                    where user_id in (me, other) and day >= (p.paired_at at time zone 'UTC')::date - 1 and day < wk
                    group by 1, 2 having count(*) >= 5) y group by w having count(*) = 2) z), 0);

  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'n', c.n, 'me', c.sender = me, 'at', c.sent_at) order by c.id), '[]'::jsonb)
    into chirps from (select * from public.jodi_chirps where pair_id = p.id order by id desc limit 30) c;
  nudged := exists (select 1 from public.jodi_chirps where pair_id = p.id and sender = me and code between 10 and 19
                     and sent_at > now() - interval '20 hours');

  return jsonb_build_object('ok', true, 'state', 'paired', 'since', p.paired_at,
    'partner', jsonb_build_object(
      'name', o.name,
      'logged', coalesce(o.day = tot and o.logged, false),
      'full', coalesce(o.day = tot and o.full_day, false),
      'streak', case when o.day >= tot - 1 then o.streak else 0 end,
      'freedom', coalesce(o.freedom, 0), 'level', coalesce(o.level, 1), 'seen', o.updated_at),
    'flight', run, 'rest_used', rest_now,
    'quest', jsonb_build_object('me', qa, 'mate', qb, 'goal', 5, 'twigs', twigs),
    'chirps', chirps, 'nudged', nudged,
    'cheered_me', coalesce(s.cheered_on = tme, false),
    'i_cheered', coalesce(o.cheered_on = tot, false));
end $$;

-- ---------- send a chirp ----------

create or replace function public.jodi_chirp(p_code int, p_n int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; id bigint;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if not public.jodi_code_ok(p_code, p_n) then return jsonb_build_object('ok', false, 'err', 'bad'); end if;
  if public.jodi_paused(me) then return jsonb_build_object('ok', false, 'err', 'paused'); end if;
  p := public.jodi_mine();
  if p.id is null or p.b is null then return jsonb_build_object('ok', false, 'err', 'none'); end if;
  if (select count(*) from public.jodi_chirps where sender = me and sent_at > now() - interval '24 hours') >= 20 then
    return jsonb_build_object('ok', false, 'err', 'limit');
  end if;
  if p_code between 10 and 19 and exists (select 1 from public.jodi_chirps where pair_id = p.id and sender = me
       and code between 10 and 19 and sent_at > now() - interval '20 hours') then
    return jsonb_build_object('ok', false, 'err', 'nudged');
  end if;
  insert into public.jodi_chirps (pair_id, sender, code, n) values (p.id, me, p_code, p_n) returning jodi_chirps.id into id;
  return jsonb_build_object('ok', true, 'id', id);
end $$;

-- ---------- block (and optionally report) ----------
-- p_reason null = just block. 'money' | 'rude' | 'spam' | 'other' = block + report for review.
-- Two different people reporting the same person (still open) pauses that person's Jodi until Noor reviews.

create or replace function public.jodi_report(p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; other uuid; n int;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if p_reason is not null and p_reason not in ('money', 'rude', 'spam', 'other') then return jsonb_build_object('ok', false, 'err', 'bad'); end if;
  p := public.jodi_mine();
  if p.id is null or p.b is null then return jsonb_build_object('ok', false, 'err', 'none'); end if;
  other := case when p.a = me then p.b else p.a end;
  update public.jodi_pairs set ended_at = now() where id = p.id;
  insert into public.jodi_blocks (by_user, who) values (me, other) on conflict do nothing;
  if p_reason is not null then
    insert into public.jodi_reports (pair_id, reporter, reported, reason) values (p.id, me, other, p_reason);
    select count(distinct reporter) into n from public.jodi_reports where reported = other and status = 'open';
    if n >= 2 then
      insert into public.jodi_status (user_id, frozen_at) values (other, now())
      on conflict (user_id) do update set frozen_at = coalesce(public.jodi_status.frozen_at, now());
      update public.jodi_pairs set ended_at = now() where ended_at is null and (a = other or b = other);
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- admin: reports to review ----------

create or replace function public.admin_jodi_reports() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by x.created_at) from (
    select r.id, r.reason, r.created_at, r.reported,
           (select name from public.jodi_status where user_id = r.reporter) reporter_name,
           (select name from public.jodi_status where user_id = r.reported) reported_name,
           (select count(*) from public.jodi_reports r2 where r2.reported = r.reported) reports_total,
           (select frozen_at is not null from public.jodi_status where user_id = r.reported) paused,
           (select coalesce(jsonb_agg(jsonb_build_object('code', c.code, 'n', c.n, 'from_reported', c.sender = r.reported, 'at', c.sent_at) order by c.id), '[]')
              from (select * from public.jodi_chirps c0 where c0.pair_id = r.pair_id order by c0.id desc limit 20) c) chirps
      from public.jodi_reports r where r.status = 'open') x), '[]'::jsonb);
end $$;

-- p_action 'ok' = no problem (un-pause if nothing else is open) | 'ban' = no more Jodi for that person
create or replace function public.admin_jodi_review(p_id bigint, p_action text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare who uuid;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_action not in ('ok', 'ban') then return jsonb_build_object('ok', false, 'why', 'action'); end if;
  select reported into who from public.jodi_reports where id = p_id;
  if who is null then return jsonb_build_object('ok', false, 'why', 'not found'); end if;
  if p_action = 'ban' then
    update public.jodi_reports set status = 'banned', reviewed_at = now() where reported = who and status = 'open';
    insert into public.jodi_status (user_id, frozen_at, banned) values (who, now(), true)
    on conflict (user_id) do update set banned = true, frozen_at = coalesce(public.jodi_status.frozen_at, now());
    update public.jodi_pairs set ended_at = now() where ended_at is null and (a = who or b = who);
  else
    update public.jodi_reports set status = 'ok', reviewed_at = now() where id = p_id;
    if not exists (select 1 from public.jodi_reports where reported = who and status = 'open') then
      update public.jodi_status set frozen_at = null where user_id = who and not banned;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.jodi_push(text, date, boolean, boolean, int, int, int, int, text, date[]),
                       public.jodi_chirp(int, int), public.jodi_report(text),
                       public.admin_jodi_reports(), public.admin_jodi_review(bigint, text) from public, anon;
grant execute on function public.jodi_push(text, date, boolean, boolean, int, int, int, int, text, date[]),
                          public.jodi_chirp(int, int), public.jodi_report(text),
                          public.admin_jodi_reports(), public.admin_jodi_review(bigint, text) to authenticated;
-- jodi_invite, jodi_accept and jodi_get keep the grants from 20261201_jodi.sql (create or replace keeps them).

-- keep chirps small: anything older than 90 days goes (run by hand, or schedule with pg_cron:
--   select cron.schedule('jodi-chirps-90d', '17 3 * * *', $$delete from public.jodi_chirps where sent_at < now() - interval '90 days'$$);

-- Jodi: a savings buddy for the Rs99 tracker (1 Dec 2026).
--
-- Two signed-in tracker members pair up through an invite link (mentell.co.in/financial/?jodi=CODE).
-- Each sees only the other's first name, whether they logged today, streak, freedom % and flight level.
-- Never amounts, loans, categories or phone numbers. No money is pooled, held or paid out.
--
-- Additive only: two new tables (RLS on, no policies, so no direct reads or writes) and seven
-- SECURITY DEFINER functions callable by signed-in users. Existing tables and functions are untouched.
-- Safe to run more than once.

create table if not exists public.jodi_pairs (
  id         bigint generated always as identity primary key,
  code       text not null unique,
  a          uuid not null references auth.users(id) on delete cascade,   -- who invited
  b          uuid references auth.users(id) on delete cascade,            -- who joined (null while the invite is open)
  created_at timestamptz not null default now(),
  paired_at  timestamptz,
  ended_at   timestamptz,
  constraint jodi_not_self check (b is null or a <> b)
);
create index if not exists jodi_pairs_a on public.jodi_pairs (a) where ended_at is null;
create index if not exists jodi_pairs_b on public.jodi_pairs (b) where ended_at is null;

create table if not exists public.jodi_status (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  name        text,
  day         date,                       -- the IST day the numbers below are for
  logged      boolean not null default false,
  full_day    boolean not null default false,
  streak      int not null default 0,
  freedom     int not null default 0,     -- 0..100
  level       int not null default 1,     -- 1..5
  cheered_on  date,                       -- IST day the jodi last cheered this person
  updated_at  timestamptz not null default now()
);

alter table public.jodi_pairs  enable row level security;
alter table public.jodi_status enable row level security;
revoke all on public.jodi_pairs, public.jodi_status from anon, authenticated;

create or replace function public.jodi_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- the caller's live pair (open invite or paired), if any
create or replace function public.jodi_mine() returns public.jodi_pairs
language sql stable security definer set search_path = public as $$
  select * from public.jodi_pairs
   where ended_at is null and (a = auth.uid() or b = auth.uid())
   order by (b is not null) desc, id desc limit 1
$$;
revoke all on function public.jodi_mine() from public, anon;

create or replace function public.jodi_invite() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; c text;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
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
  mine := public.jodi_mine();
  if mine.id is not null and mine.b is not null then return jsonb_build_object('ok', false, 'err', 'paired'); end if;
  if mine.id is not null then update public.jodi_pairs set ended_at = now() where id = mine.id; end if;   -- drop my own open invite
  update public.jodi_pairs set b = me, paired_at = now() where id = p.id;
  select name into nm from public.jodi_status where user_id = p.a;
  return jsonb_build_object('ok', true, 'name', nm);
end $$;

create or replace function public.jodi_push(p_name text, p_day date, p_logged boolean, p_full boolean,
                                            p_streak int, p_freedom int, p_level int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if p_day is null or abs(p_day - public.jodi_today()) > 1 then return jsonb_build_object('ok', false, 'err', 'date'); end if;
  insert into public.jodi_status as s (user_id, name, day, logged, full_day, streak, freedom, level, updated_at)
  values (me, left(nullif(trim(p_name), ''), 24), p_day, coalesce(p_logged, false), coalesce(p_full, false),
          greatest(0, least(coalesce(p_streak, 0), 3650)), greatest(0, least(coalesce(p_freedom, 0), 100)),
          greatest(1, least(coalesce(p_level, 1), 5)), now())
  on conflict (user_id) do update set
    name = coalesce(excluded.name, s.name), day = excluded.day, logged = excluded.logged, full_day = excluded.full_day,
    streak = excluded.streak, freedom = excluded.freedom, level = excluded.level, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.jodi_get() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; other uuid; o public.jodi_status; s public.jodi_status; t date := public.jodi_today();
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  p := public.jodi_mine();
  if p.id is null then return jsonb_build_object('ok', true, 'state', 'none'); end if;
  if p.b is null then return jsonb_build_object('ok', true, 'state', 'invite', 'code', p.code); end if;
  other := case when p.a = me then p.b else p.a end;
  select * into o from public.jodi_status where user_id = other;
  select * into s from public.jodi_status where user_id = me;
  return jsonb_build_object('ok', true, 'state', 'paired', 'since', p.paired_at,
    'partner', jsonb_build_object(
      'name', o.name,
      'logged', coalesce(o.day = t and o.logged, false),
      'full', coalesce(o.day = t and o.full_day, false),
      'streak', case when o.day >= t - 1 then o.streak else 0 end,
      'freedom', coalesce(o.freedom, 0), 'level', coalesce(o.level, 1), 'seen', o.updated_at),
    'cheered_me', coalesce(s.cheered_on = t, false),
    'i_cheered', coalesce(o.cheered_on = t, false));
end $$;

create or replace function public.jodi_cheer() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p public.jodi_pairs; other uuid;
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  p := public.jodi_mine();
  if p.id is null or p.b is null then return jsonb_build_object('ok', false, 'err', 'none'); end if;
  other := case when p.a = me then p.b else p.a end;
  insert into public.jodi_status as s (user_id, cheered_on) values (other, public.jodi_today())
  on conflict (user_id) do update set cheered_on = public.jodi_today();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.jodi_leave() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  update public.jodi_pairs set ended_at = now() where ended_at is null and (a = me or b = me);
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.jodi_invite(), public.jodi_accept(text), public.jodi_push(text, date, boolean, boolean, int, int, int),
                       public.jodi_get(), public.jodi_cheer(), public.jodi_leave() from public, anon;
grant execute on function public.jodi_invite(), public.jodi_accept(text), public.jodi_push(text, date, boolean, boolean, int, int, int),
                          public.jodi_get(), public.jodi_cheer(), public.jodi_leave() to authenticated;

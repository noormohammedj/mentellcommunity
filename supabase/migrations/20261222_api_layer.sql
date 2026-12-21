-- 22 Dec 2026: the API layer's call counter (supabase/functions/api). Safe to run any time: it only ADDS a table,
-- one function and an hourly tidy-up. Nothing the website uses today changes.
--
-- api_hit(keys, windows) counts one call against each key in its current fixed window (e.g. "this IP, this 10 minutes")
-- and returns the new counts. The API compares them with the route's limits and answers 429 when one is over.
-- Keys hold hashes (IPs and phones are hashed with a salt in the API), never a raw number or address.

create table if not exists public.api_rate (
  k   text primary key,
  win timestamptz not null,
  n   int not null default 0
);
alter table public.api_rate enable row level security;     -- no policies: only the server key can touch it
revoke all on public.api_rate from anon, authenticated;

create or replace function public.api_hit(p_keys text[], p_windows int[])
returns int[] language plpgsql security definer set search_path = public as $$
declare
  res int[] := '{}';
  i int; w timestamptz; c int;
begin
  if p_keys is null or coalesce(array_length(p_keys, 1), 0) = 0 then return res; end if;
  if array_length(p_keys, 1) <> array_length(p_windows, 1) or array_length(p_keys, 1) > 10 then
    raise exception 'api_hit: bad arguments';
  end if;
  for i in 1 .. array_length(p_keys, 1) loop
    w := to_timestamp(floor(extract(epoch from now()) / greatest(p_windows[i], 1)) * greatest(p_windows[i], 1));
    insert into public.api_rate as r (k, win, n) values (left(p_keys[i], 200), w, 1)
    on conflict (k) do update
      set n = case when r.win = excluded.win then r.n + 1 else 1 end,
          win = excluded.win
    returning r.n into c;
    res := res || c;
  end loop;
  return res;
end $$;

revoke all on function public.api_hit(text[], int[]) from public, anon, authenticated;
grant execute on function public.api_hit(text[], int[]) to service_role;

-- tidy up old windows every hour (the longest window is one day)
create extension if not exists pg_cron;
select cron.schedule('mentell-api-rate-tidy', '17 * * * *', $$delete from public.api_rate where win < now() - interval '2 days'$$);

# Supabase RLS audit

This folder has one job: make sure nobody can scrape Mentell's data (leads,
buyers, tracker entries) using the public key that ships in the website.

## The one thing to understand

`mentell-config.js` contains the Supabase **publishable (anon) key**. That is
public on purpose — every visitor's browser needs it. But it also means anyone
(or any AI told to "copy this app") can read that key off the page and call the
database REST API directly. The **only** wall between that request and your
whole table is **Row-Level Security (RLS)**.

- RLS **off** on a table → anyone with the anon key can read every row.
- RLS **on** with a policy open to `anon`/`public` for SELECT → same thing.
- RLS **on** with policies scoped to `auth.uid()` → a user sees only their own
  rows, and an anon scraper sees nothing. **This is the goal.**

## How to run the audit

1. Open the [Supabase dashboard](https://supabase.com/dashboard) → your project.
2. **SQL Editor** → **New query**.
3. Paste all of [`rls-audit.sql`](./rls-audit.sql) and click **Run**.
4. It's read-only — it changes nothing, just reports.

## How to read the result

**Query 1** lists every table in `public`:

- 🔴 **RLS OFF** → fix immediately. Anyone can read this table.
- 🟠 **RLS on, no policies** → table is locked to all clients; fine if nothing
  should read it from the browser, otherwise add a policy.
- 🟢 **RLS on with policies** → good; check Query 2 to confirm the policies are
  scoped to the signed-in user, not open to `anon`.

**Query 2** shows each policy and the roles it applies to. For any table holding
personal data, a `SELECT`/`ALL` policy whose `applies_to_roles` includes `anon`
or `public` is a leak unless that table is meant to be world-readable.

## Fixing a table (template)

The Jodi tables in `../migrations/` are already good examples. For a user-owned
table (one row per signed-in user, with a `user_id` column), the pattern is:

```sql
-- Turn RLS on.
alter table public.<table> enable row level security;

-- A user can see and change only their own rows. Anon gets nothing.
create policy "<table>_own_select" on public.<table>
  for select using (auth.uid() = user_id);
create policy "<table>_own_write" on public.<table>
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

For **leads** (written by anonymous visitors, read only by you): allow the
insert the site needs, but **no anon SELECT** — reads happen through the admin,
using the service-role key, or a SECURITY DEFINER function you control.

```sql
alter table public.<leads_table> enable row level security;

-- Visitors may add a lead...
create policy "leads_insert" on public.<leads_table>
  for insert to anon with check (true);

-- ...but nobody using the public key may read them back.
-- (No SELECT policy for anon = anon reads return zero rows.)
```

> Test every change in the Supabase dashboard before and after, and confirm the
> live site + the admin still work. RLS mistakes can silently break reads.

## Live probe result (4 Dec 2026)

A read-only, count-only probe was run against the live REST API using the
**public** key (exactly what an attacker/AI would have). Findings:

- `leads`, `accounts`, `buyers`, `money`, `tracker`, `tokens`, `sessions`,
  `refunds`, `paypal` and similar names → **404**: not exposed to the public
  REST schema at all. Good — they can't be read or enumerated with the key.
- `orders`, `profiles`, `payments`, `logs` → reachable, but return **0 rows**
  to the public key. RLS is filtering every row. Safe today, **but** these sit
  in the exposed `public` schema, so RLS is the only thing protecting them —
  keep it on, and consider revoking anon grants since the site reads via RPC.
- The OpenAPI schema listing requires the **secret** key — nobody can
  enumerate your tables with the public one.
- All real reads/writes go through RPC functions (`log_lead`, `order_status`).

**Bottom line: no data leak via the public key.** This SQL audit still gives the
per-policy view (which policies, which roles) when run with dashboard access —
worth doing once to confirm no `anon` SELECT policy exists on the reachable
tables.

## Known state (from the repo, 4 Dec 2026)

The Jodi tables (`jodi_pairs`, `jodi_status`, `jodi_days`, `jodi_chirps`,
`jodi_blocks`, `jodi_reports`) already have RLS enabled with `auth.uid()`-scoped
policies in `../migrations/`. The **core tables** (leads, accounts, the money
tracker) were created directly on the production database and are not in this
repo, so their RLS state can't be confirmed from code — that's exactly what this
audit is for. Run it and close any 🔴 / 🟠 rows.

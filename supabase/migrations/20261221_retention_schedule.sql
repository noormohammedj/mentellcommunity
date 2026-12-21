-- 21 Dec 2026: run the 30-day clean-up (20261221_retention.sql) every night at 3:00 AM IST (21:30 UTC).
-- Run this ONLY after  select public.run_retention('preview');  and  select public.run_retention('test');
-- look right. To stop it later:  select cron.unschedule('mentell-retention');
-- To see past runs:  select * from cron.job_run_details order by start_time desc limit 10;

create extension if not exists pg_cron;

select cron.schedule('mentell-retention', '30 21 * * *', $$select public.run_retention('apply')$$);

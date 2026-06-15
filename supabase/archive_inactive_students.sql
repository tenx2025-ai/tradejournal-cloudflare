-- Weekly auto-archive of inactive students.
--
-- Rule: a student is archived if they had NO activity during a full
-- Sunday→Sunday week. "Activity" = a login (auth.users.last_sign_in_at)
-- OR a logged trade (trades.opened_at). Only role = 'student' is ever
-- touched; admins/mentors are never archived. Already-archived rows are
-- skipped. (The roster already filters archived students and lets a mentor
-- un-archive them.)
--
-- The job is meant to run every Sunday. On a Sunday run it looks at the week
-- that just ended [previous Sunday, this Sunday): any student whose most
-- recent activity is older than that window's start gets archived.
--
-- Run this whole file once in the Supabase SQL editor. See the bottom for the
-- pg_cron schedule (and how to run it manually / test it).

create or replace function public.archive_inactive_students()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sunday timestamptz;   -- midnight of the most recent Sunday (today if Sunday)
  v_cutoff timestamptz;   -- start of the Sunday→Sunday week being judged
  v_count  integer;
begin
  v_sunday := date_trunc('day', now()) - make_interval(days => extract(dow from now())::int);
  v_cutoff := v_sunday - interval '7 days';

  with last_trade as (
    select student_id, max(opened_at) as t
    from public.trades
    group by student_id
  ),
  inactive as (
    select p.id
    from public.profiles p
    join auth.users u on u.id = p.id
    left join last_trade lt on lt.student_id = p.id
    where p.role = 'student'
      and coalesce(p.archived, false) = false
      -- newest of: last login, last trade, account creation. Using created_at
      -- as a floor means a brand-new student isn't archived before their first
      -- full inactive week.
      and greatest(
            coalesce(u.last_sign_in_at, '-infinity'::timestamptz),
            coalesce(lt.t,              '-infinity'::timestamptz),
            coalesce(u.created_at,      '-infinity'::timestamptz)
          ) < v_cutoff
  )
  update public.profiles p
     set archived = true
    from inactive i
   where p.id = i.id;

  get diagnostics v_count = row_count;
  return v_count;   -- number of students archived this run
end;
$$;

-- Restrict who can call it: only the cron job / service role, not end users.
revoke all on function public.archive_inactive_students() from anon, authenticated;

-- ── Schedule it weekly with pg_cron ──────────────────────────────────────────
-- 1) Enable the extension once (Supabase: Database → Extensions → enable
--    "pg_cron", or run this):
--    create extension if not exists pg_cron;
--
-- 2) Schedule for every Sunday at 01:00. NOTE: pg_cron fires in the database
--    timezone (UTC on Supabase). Adjust the hour if you want a specific local
--    time — e.g. for a Sunday morning in IST (UTC+5:30) use '30 19 * * 6'
--    (that's Saturday 19:30 UTC = Sunday 01:00 IST).
--
--    select cron.schedule(
--      'archive-inactive-students',
--      '0 1 * * 0',
--      $$ select public.archive_inactive_students(); $$
--    );
--
-- To change the schedule, unschedule then re-add:
--    select cron.unschedule('archive-inactive-students');
--
-- ── Run / test manually ──────────────────────────────────────────────────────
--    select public.archive_inactive_students();   -- returns # archived
-- Inspect cron runs:
--    select * from cron.job;
--    select * from cron.job_run_details order by start_time desc limit 10;

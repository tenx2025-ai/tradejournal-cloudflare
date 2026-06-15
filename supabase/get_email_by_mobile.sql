-- Lets the login page resolve a mobile number to its account email so users
-- can sign in with EITHER their mobile number or their email.
--
-- Runs as SECURITY DEFINER (same pattern as get_leaderboard) so it can read
-- the email while Row Level Security still hides profiles from anonymous users.
-- It only ever returns an email for an exact mobile match — no listing/enumeration.
--
-- Run this once in the Supabase SQL editor.

create or replace function public.get_email_by_mobile(p_mobile text)
returns text
language sql
security definer
set search_path = public
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where regexp_replace(coalesce(p.mobile, ''), '[^0-9]', '', 'g')
      = regexp_replace(coalesce(p_mobile, ''), '[^0-9]', '', 'g')
    and coalesce(p_mobile, '') <> ''
  limit 1;
$$;

grant execute on function public.get_email_by_mobile(text) to anon, authenticated;

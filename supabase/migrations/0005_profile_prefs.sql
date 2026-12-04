-- Account area: notification preferences saved on the profile.
alter table public.profiles
  add column if not exists notification_prefs jsonb not null default '{"publish_results":true,"weekly_summary":false,"team_activity":true}'::jsonb;

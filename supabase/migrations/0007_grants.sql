-- New Supabase projects do not automatically let the browser (role "authenticated") read
-- tables created by SQL migrations. Row Level Security still decides WHICH rows are visible;
-- these grants only allow the API to touch the tables at all. Safe to run more than once.
grant usage on schema public to anon, authenticated, service_role;

grant select on public.profiles, public.workspaces, public.workspace_members, public.audit_logs to authenticated;
grant update (display_name, notification_prefs) on public.profiles to authenticated;
grant update (name) on public.workspaces to authenticated;
grant select, delete on public.videos to authenticated;
grant select, insert, update, delete on public.platform_content to authenticated;
grant select on public.social_accounts, public.publishing_jobs, public.publishing_history to authenticated;

-- Edge Functions use the service role.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

grant execute on function public.is_member(uuid), public.has_role(uuid, public.workspace_role[]),
  public.video_workspace(uuid), public.path_workspace(text) to authenticated, service_role;

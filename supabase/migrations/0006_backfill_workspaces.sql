-- Repairs accounts created BEFORE the signup trigger existed (they have no profile/workspace,
-- so the app signs in but cannot open). Safe to run more than once.
insert into public.profiles (id, display_name)
select u.id, coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

do $$
declare r record; ws uuid;
begin
  for r in
    select x.id, x.email, x.raw_user_meta_data
    from auth.users x
    where not exists (select 1 from public.workspace_members m where m.user_id = x.id)
  loop
    insert into public.workspaces (name, created_by)
    values (coalesce(nullif(r.raw_user_meta_data->>'display_name', ''), split_part(r.email, '@', 1)) || '’s workspace', r.id)
    returning id into ws;
    insert into public.workspace_members (workspace_id, user_id, role) values (ws, r.id, 'owner');
  end loop;
end $$;

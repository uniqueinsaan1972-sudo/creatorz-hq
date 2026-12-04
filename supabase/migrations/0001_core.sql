-- Phase 2 foundation: profiles, workspaces, members, role helpers, audit log.
create extension if not exists pgcrypto;

create type public.workspace_role as enum ('owner','admin','editor','social_manager','viewer');
create type public.platform_key as enum ('youtube','instagram','tiktok','facebook');

create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.workspace_role not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members(user_id);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  actor uuid,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_ws_idx on public.audit_logs(workspace_id, created_at desc);

create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger workspaces_updated before update on public.workspaces for each row execute function public.set_updated_at();

-- Role helpers. SECURITY DEFINER so policies can read membership without recursion.
create function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.workspace_members where workspace_id = ws and user_id = auth.uid())
$$;
create function public.has_role(ws uuid, roles public.workspace_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.workspace_members where workspace_id = ws and user_id = auth.uid() and role = any(roles))
$$;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.audit_logs enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "members read workspace" on public.workspaces for select to authenticated using (public.is_member(id));
create policy "admins update workspace" on public.workspaces for update to authenticated
  using (public.has_role(id, array['owner','admin']::public.workspace_role[]))
  with check (public.has_role(id, array['owner','admin']::public.workspace_role[]));
create policy "members read members" on public.workspace_members for select to authenticated using (public.is_member(workspace_id));
create policy "admins read audit" on public.audit_logs for select to authenticated
  using (public.has_role(workspace_id, array['owner','admin']::public.workspace_role[]));
-- No client write policies on workspace_members / audit_logs: changes go through server functions (Phase 8).

-- New user -> profile + personal workspace + owner membership.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare ws uuid; nm text;
begin
  nm := coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1));
  insert into public.profiles(id, display_name) values (new.id, nm);
  insert into public.workspaces(name, created_by) values (nm || '’s workspace', new.id) returning id into ws;
  insert into public.workspace_members(workspace_id, user_id, role) values (ws, new.id, 'owner');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

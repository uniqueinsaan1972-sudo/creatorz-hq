-- Redesign pass: richer profiles, analytics storage, AI rate-limit log, avatars. Safe to re-run.

-- Profiles: username, bio, avatar
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists avatar_path text;
do $$ begin
  alter table public.profiles add constraint profiles_username_chk check (username is null or username ~ '^[a-z0-9_]{3,30}$');
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.profiles add constraint profiles_bio_chk check (char_length(bio) <= 160);
exception when duplicate_object then null; end $$;
create unique index if not exists profiles_username_uq on public.profiles (username) where username is not null;
grant update (display_name, notification_prefs, username, bio, avatar_path) on public.profiles to authenticated;

-- Analytics (filled by the sync-analytics function, never by the browser)
create table if not exists public.analytics_snapshots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  platform public.platform_key not null,
  captured_on date not null,
  subscribers bigint,
  views bigint,
  videos bigint,
  created_at timestamptz not null default now(),
  unique (workspace_id, platform, captured_on)
);
create index if not exists analytics_snapshots_ws_idx on public.analytics_snapshots (workspace_id, captured_on desc);

create table if not exists public.video_stats (
  job_id uuid primary key references public.publishing_jobs(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  platform public.platform_key not null,
  views bigint not null default 0,
  likes bigint not null default 0,
  comments bigint not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists video_stats_ws_idx on public.video_stats (workspace_id);

-- Per-user AI request log used for rate limiting
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_idx on public.ai_usage (user_id, created_at desc);

alter table public.analytics_snapshots enable row level security;
alter table public.video_stats enable row level security;
alter table public.ai_usage enable row level security;
drop policy if exists "members read snapshots" on public.analytics_snapshots;
create policy "members read snapshots" on public.analytics_snapshots for select to authenticated using (public.is_member(workspace_id));
drop policy if exists "members read video stats" on public.video_stats;
create policy "members read video stats" on public.video_stats for select to authenticated using (public.is_member(workspace_id));
grant select on public.analytics_snapshots, public.video_stats to authenticated;
revoke all on public.ai_usage from anon, authenticated;
grant all on public.analytics_snapshots, public.video_stats, public.ai_usage to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Avatars: public read, each user writes only inside their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "own avatar insert" on storage.objects;
create policy "own avatar insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own avatar update" on storage.objects;
create policy "own avatar update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own avatar delete" on storage.objects;
create policy "own avatar delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

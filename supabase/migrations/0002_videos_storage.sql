-- Phase 3: videos, per-platform content, private storage buckets.
create type public.video_status as enum ('draft','processing','scheduled','published','failed');

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '' check (char_length(description) <= 5000),
  hashtags text not null default '' check (char_length(hashtags) <= 500),
  keywords text not null default '' check (char_length(keywords) <= 500),
  status public.video_status not null default 'draft',
  file_path text,
  file_name text,
  file_size bigint,
  file_mime text,
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Files must live under the video's own workspace folder (blocks cross-tenant paths).
  constraint file_path_in_workspace check (file_path is null or file_path like workspace_id::text || '/%'),
  constraint cover_path_in_workspace check (cover_path is null or cover_path like workspace_id::text || '/%')
);
create index videos_ws_created_idx on public.videos(workspace_id, created_at desc);
create trigger videos_updated before update on public.videos for each row execute function public.set_updated_at();

create table public.platform_content (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  platform public.platform_key not null,
  title text check (char_length(title) <= 100),
  description text check (char_length(description) <= 5000),
  tags text check (char_length(tags) <= 500),
  caption text check (char_length(caption) <= 2200),
  hashtags text check (char_length(hashtags) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (video_id, platform)
);
create trigger platform_content_updated before update on public.platform_content for each row execute function public.set_updated_at();

create function public.video_workspace(v uuid) returns uuid
language sql stable security definer set search_path = public as $$ select workspace_id from public.videos where id = v $$;

alter table public.videos enable row level security;
alter table public.platform_content enable row level security;

-- Clients may never set status or workspace_id after creation: only these columns are writable.
revoke insert, update on public.videos from anon, authenticated;
grant insert (workspace_id, created_by, title, description, hashtags, keywords) on public.videos to authenticated;
grant update (title, description, hashtags, keywords, file_path, file_name, file_size, file_mime, cover_path) on public.videos to authenticated;

create policy "members read videos" on public.videos for select to authenticated using (public.is_member(workspace_id));
create policy "creators insert videos" on public.videos for insert to authenticated
  with check (created_by = auth.uid() and public.has_role(workspace_id, array['owner','admin','editor','social_manager']::public.workspace_role[]));
create policy "creators update videos" on public.videos for update to authenticated
  using (public.has_role(workspace_id, array['owner','admin','editor','social_manager']::public.workspace_role[]))
  with check (public.has_role(workspace_id, array['owner','admin','editor','social_manager']::public.workspace_role[]));
create policy "editors delete videos" on public.videos for delete to authenticated
  using (public.has_role(workspace_id, array['owner','admin','editor']::public.workspace_role[]));

create policy "members read content" on public.platform_content for select to authenticated using (public.is_member(public.video_workspace(video_id)));
create policy "creators write content" on public.platform_content for all to authenticated
  using (public.has_role(public.video_workspace(video_id), array['owner','admin','editor','social_manager']::public.workspace_role[]))
  with check (public.has_role(public.video_workspace(video_id), array['owner','admin','editor','social_manager']::public.workspace_role[]));

-- Storage. Object paths are "<workspace_id>/<video_id>/<file>".
create function public.path_workspace(p text) returns uuid language plpgsql immutable as $$
begin return split_part(p, '/', 1)::uuid; exception when others then return null; end $$;

-- 50 MB matches the Supabase free-plan upload cap. Raise both this limit and the project's
-- global storage limit (Dashboard > Storage > Settings) on a paid plan.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('videos', 'videos', false, 52428800, array['video/mp4','video/quicktime','video/webm']),
  ('covers', 'covers', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types, public = false;

create policy "members read media" on storage.objects for select to authenticated
  using (bucket_id in ('videos','covers') and public.is_member(public.path_workspace(name)));
create policy "creators upload media" on storage.objects for insert to authenticated
  with check (bucket_id in ('videos','covers') and public.has_role(public.path_workspace(name), array['owner','admin','editor','social_manager']::public.workspace_role[]));
create policy "editors delete media" on storage.objects for delete to authenticated
  using (bucket_id in ('videos','covers') and public.has_role(public.path_workspace(name), array['owner','admin','editor']::public.workspace_role[]));

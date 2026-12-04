-- Phase 5: publishing jobs, history, and the atomic job claim used by the worker.
create type public.job_status as enum ('queued','processing','published','failed','cancelled');

create table public.publishing_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  platform public.platform_key not null,
  account_id uuid references public.social_accounts(id) on delete set null,
  scheduled_for timestamptz not null,
  status public.job_status not null default 'queued',
  attempts int not null default 0,
  last_error text,
  external_id text,
  external_url text,
  created_by uuid references auth.users(id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index publishing_jobs_active_uq on public.publishing_jobs(video_id, platform) where status in ('queued','processing');
create index publishing_jobs_due_idx on public.publishing_jobs(scheduled_for) where status = 'queued';
create index publishing_jobs_ws_idx on public.publishing_jobs(workspace_id, scheduled_for desc);
create trigger publishing_jobs_updated before update on public.publishing_jobs for each row execute function public.set_updated_at();

create table public.publishing_history (
  id bigint generated always as identity primary key,
  job_id uuid references public.publishing_jobs(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  video_id uuid,
  platform public.platform_key not null,
  event text not null,
  message text,
  created_at timestamptz not null default now()
);
create index publishing_history_ws_idx on public.publishing_history(workspace_id, created_at desc);

alter table public.publishing_jobs enable row level security;
alter table public.publishing_history enable row level security;
revoke insert, update, delete on public.publishing_jobs from anon, authenticated;
revoke insert, update, delete on public.publishing_history from anon, authenticated;
create policy "members read jobs" on public.publishing_jobs for select to authenticated using (public.is_member(workspace_id));
create policy "members read history" on public.publishing_history for select to authenticated using (public.is_member(workspace_id));
-- All writes happen in Edge Functions (service role) after a server-side role check.

-- Atomically claim due jobs (SKIP LOCKED makes concurrent workers safe).
-- Also re-claims jobs stuck in 'processing' for over 15 minutes (a crashed worker).
create function public.claim_due_jobs(batch int default 2) returns setof public.publishing_jobs
language sql security definer set search_path = public as $$
  update public.publishing_jobs j
     set status = 'processing', started_at = now(), attempts = j.attempts + 1
   where j.id in (
     select id from public.publishing_jobs
      where (status = 'queued' and scheduled_for <= now())
         or (status = 'processing' and started_at < now() - interval '15 minutes')
      order by scheduled_for
      for update skip locked
      limit batch)
  returning j.*;
$$;
revoke execute on function public.claim_due_jobs(int) from public, anon, authenticated;
grant execute on function public.claim_due_jobs(int) to service_role;

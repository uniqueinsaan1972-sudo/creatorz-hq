-- Publer integration: a workspace pastes its own Publer API key, and posts to
-- YouTube / Instagram / TikTok / Facebook go through Publer's already-approved apps.
-- Safe to re-run.
create table if not exists public.publer_connections (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  api_key_enc text not null,              -- AES-GCM encrypted by the Edge Function (TOKEN_ENC_KEY)
  publer_workspace_id text not null,
  publer_workspace_name text,
  connected_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.publer_connections enable row level security;
revoke all on public.publer_connections from anon, authenticated;
-- No policies: only the service role (Edge Functions) can read the key.

-- Which route an account uses: direct OAuth (YouTube) or via Publer.
alter table public.social_accounts add column if not exists via text not null default 'direct';
grant select on public.social_accounts to authenticated;
grant all on public.publer_connections to service_role;

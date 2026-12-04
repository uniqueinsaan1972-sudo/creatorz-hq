-- Phase 4: connected accounts. Tokens live in a table clients can never read.
create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  platform public.platform_key not null,
  external_id text not null,
  display_name text not null,
  avatar_url text,
  connected_by uuid references auth.users(id) on delete set null,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, platform) -- one account per platform per workspace (v1)
);
create trigger social_accounts_updated before update on public.social_accounts for each row execute function public.set_updated_at();

create table public.social_tokens (
  account_id uuid primary key references public.social_accounts(id) on delete cascade,
  access_token_enc text not null,   -- AES-GCM encrypted by the Edge Function (TOKEN_ENC_KEY)
  refresh_token_enc text,
  expires_at timestamptz,
  scopes text,
  updated_at timestamptz not null default now()
);

create table public.oauth_states (
  state text primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform public.platform_key not null,
  expires_at timestamptz not null
);

alter table public.social_accounts enable row level security;
alter table public.social_tokens enable row level security;
alter table public.oauth_states enable row level security;
revoke all on public.social_tokens from anon, authenticated;
revoke all on public.oauth_states from anon, authenticated;
revoke insert, update on public.social_accounts from anon, authenticated;

create policy "members read accounts" on public.social_accounts for select to authenticated using (public.is_member(workspace_id));
-- social_tokens and oauth_states have no policies: only the service role (Edge Functions) can touch them.
-- Disconnecting goes through the disconnect-account function so the provider token is revoked too.

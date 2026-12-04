-- First provider-backed RED PLANET TV live broadcast integration (Mux).
-- Stream keys are intentionally never stored in Postgres; admin receives each key once.
-- All records are server-managed. Public playback is derived only for active streams.

create table if not exists public.rp_tv_live_streams (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null unique references public.tv_channels(id) on delete cascade,
  provider text not null default 'mux' check (provider in ('mux')),
  provider_stream_id text not null unique check (char_length(provider_stream_id) between 6 and 255),
  playback_id text not null check (char_length(playback_id) between 6 and 255),
  playback_policy text not null default 'public' check (playback_policy in ('public','signed')),
  ingest_url text not null default 'rtmps://global-live.mux.com:443/app',
  playback_url text not null,
  status text not null default 'idle'
    check (status in ('idle','connected','recording','active','disconnected','disabled','warning','errored')),
  test_mode boolean not null default true,
  active_asset_id text,
  last_event_type text,
  last_event_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rp_tv_live_streams_status_idx
  on public.rp_tv_live_streams(status, updated_at desc);
create index if not exists rp_tv_live_streams_channel_idx
  on public.rp_tv_live_streams(channel_id);

alter table public.rp_tv_live_streams enable row level security;
revoke all on public.rp_tv_live_streams from anon, authenticated;
grant all on public.rp_tv_live_streams to service_role;

create table if not exists public.rp_tv_live_stream_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'mux' check (provider in ('mux')),
  provider_event_id text not null unique check (char_length(provider_event_id) between 6 and 255),
  provider_stream_id text not null,
  event_type text not null,
  provider_created_at timestamptz,
  received_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

create index if not exists rp_tv_live_stream_events_stream_idx
  on public.rp_tv_live_stream_events(provider_stream_id, received_at desc);

alter table public.rp_tv_live_stream_events enable row level security;
revoke all on public.rp_tv_live_stream_events from anon, authenticated;
grant all on public.rp_tv_live_stream_events to service_role;

comment on table public.rp_tv_live_streams is
  'Mux live stream provider metadata. Stream keys are never persisted; they are returned once to an authenticated administrator.';
comment on table public.rp_tv_live_stream_events is
  'Verified Mux webhook event ledger, keyed by provider event ID for idempotent processing.';

-- RED PLANET AI workspace foundations.
-- This migration creates additive, user-scoped data stores. It does not activate
-- payment checkout, external OAuth plugins, or background model training.

create table if not exists public.rp_product_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_key text not null check (product_key in ('ai_chat','ai_music')),
  plan_code text not null check (char_length(plan_code) between 2 and 80),
  provider text not null check (provider in ('flutterwave','paypal','stripe','mpesa','manual')),
  provider_subscription_id text,
  provider_customer_id text,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint not null check (amount_minor > 0),
  status text not null default 'pending'
    check (status in ('pending','active','past_due','cancelled','expired','refunded')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end is null or current_period_start is null or current_period_end > current_period_start)
);

create unique index if not exists rp_product_subscriptions_provider_id_uq
  on public.rp_product_subscriptions(provider, provider_subscription_id)
  where provider_subscription_id is not null;
create index if not exists rp_product_subscriptions_user_product_idx
  on public.rp_product_subscriptions(user_id, product_key, status, current_period_end desc);

alter table public.rp_product_subscriptions enable row level security;
drop policy if exists rp_product_subscriptions_owner_read on public.rp_product_subscriptions;
create policy rp_product_subscriptions_owner_read on public.rp_product_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.rp_product_subscriptions from public, anon, authenticated;
grant select on public.rp_product_subscriptions to authenticated;
grant all on public.rp_product_subscriptions to service_role;

create table if not exists public.rp_ai_user_memory (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  memory_key text not null check (char_length(memory_key) between 2 and 100),
  memory_category text not null
    check (memory_category in ('preference','project_context','learning_goal','working_style','general_fact')),
  label text not null check (char_length(label) between 2 and 120),
  content text not null check (char_length(content) between 3 and 2000),
  consent_confirmed boolean not null default false check (consent_confirmed = true),
  consent_recorded_at timestamptz not null default now(),
  use_in_ai_context boolean not null default false,
  source_conversation_id uuid,
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_user_id, memory_key)
);
create index if not exists rp_ai_user_memory_owner_status_idx
  on public.rp_ai_user_memory(owner_user_id, status, updated_at desc);

alter table public.rp_ai_user_memory enable row level security;
drop policy if exists rp_ai_user_memory_owner_select on public.rp_ai_user_memory;
create policy rp_ai_user_memory_owner_select on public.rp_ai_user_memory
  for select to authenticated using (owner_user_id = (select auth.uid()));
drop policy if exists rp_ai_user_memory_owner_insert on public.rp_ai_user_memory;
create policy rp_ai_user_memory_owner_insert on public.rp_ai_user_memory
  for insert to authenticated with check (
    owner_user_id = (select auth.uid()) and consent_confirmed = true
  );
drop policy if exists rp_ai_user_memory_owner_update on public.rp_ai_user_memory;
create policy rp_ai_user_memory_owner_update on public.rp_ai_user_memory
  for update to authenticated using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()) and consent_confirmed = true);
drop policy if exists rp_ai_user_memory_owner_delete on public.rp_ai_user_memory;
create policy rp_ai_user_memory_owner_delete on public.rp_ai_user_memory
  for delete to authenticated using (owner_user_id = (select auth.uid()));
grant select, insert, update, delete on public.rp_ai_user_memory to authenticated;
grant all on public.rp_ai_user_memory to service_role;

create table if not exists public.rp_ai_conversation_pins (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null,
  label text check (label is null or char_length(label) <= 120),
  created_at timestamptz not null default now(),
  unique(owner_user_id, conversation_id)
);
create index if not exists rp_ai_conversation_pins_owner_idx
  on public.rp_ai_conversation_pins(owner_user_id, created_at desc);

alter table public.rp_ai_conversation_pins enable row level security;
drop policy if exists rp_ai_conversation_pins_owner_all on public.rp_ai_conversation_pins;
create policy rp_ai_conversation_pins_owner_all on public.rp_ai_conversation_pins
  for all to authenticated using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));
grant select, insert, update, delete on public.rp_ai_conversation_pins to authenticated;
grant all on public.rp_ai_conversation_pins to service_role;

create table if not exists public.rp_ai_library_items (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  source_attachment_id uuid,
  item_type text not null check (item_type in ('document','image','audio','video','dataset','other')),
  original_filename text not null check (char_length(original_filename) between 1 and 180),
  mime_type text not null check (char_length(mime_type) between 3 and 160),
  object_path text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 10485760),
  title text,
  tags text[] not null default '{}',
  rights_confirmed boolean not null default false check (rights_confirmed = true),
  rights_basis text not null check (char_length(rights_basis) between 10 and 500),
  processing_status text not null default 'stored'
    check (processing_status in ('stored','queued','processing','ready','failed','unsupported')),
  extracted_text text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_user_id, object_path)
);
create index if not exists rp_ai_library_items_owner_idx
  on public.rp_ai_library_items(owner_user_id, created_at desc);

alter table public.rp_ai_library_items enable row level security;
drop policy if exists rp_ai_library_items_owner_all on public.rp_ai_library_items;
create policy rp_ai_library_items_owner_all on public.rp_ai_library_items
  for all to authenticated using (owner_user_id = (select auth.uid()))
  with check (
    owner_user_id = (select auth.uid())
    and object_path like (owner_user_id::text || '/%')
    and rights_confirmed = true
  );
grant select, insert, update, delete on public.rp_ai_library_items to authenticated;
grant all on public.rp_ai_library_items to service_role;

create table if not exists public.rp_ai_artifacts (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid,
  artifact_type text not null check (artifact_type in ('chart','table','note','document','code','dataset')),
  title text not null check (char_length(title) between 2 and 180),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (pg_column_size(payload) <= 100000)
);
create index if not exists rp_ai_artifacts_owner_type_idx
  on public.rp_ai_artifacts(owner_user_id, artifact_type, updated_at desc);

alter table public.rp_ai_artifacts enable row level security;
drop policy if exists rp_ai_artifacts_owner_all on public.rp_ai_artifacts;
create policy rp_ai_artifacts_owner_all on public.rp_ai_artifacts
  for all to authenticated using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));
grant select, insert, update, delete on public.rp_ai_artifacts to authenticated;
grant all on public.rp_ai_artifacts to service_role;

create table if not exists public.rp_ai_plugins (
  plugin_key text primary key check (plugin_key ~ '^[a-z0-9_]{2,80}$'),
  display_name text not null check (char_length(display_name) between 2 and 120),
  category text not null check (char_length(category) between 2 and 80),
  description text not null check (char_length(description) between 10 and 500),
  connection_type text not null check (connection_type in ('builtin','oauth','api_key')),
  risk_tier text not null check (risk_tier in ('R0','R1','R2','R3')),
  permission_scopes text[] not null default '{}',
  enabled boolean not null default false,
  availability text not null default 'planned'
    check (availability in ('available','needs_credentials','needs_oauth','planned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rp_ai_plugins enable row level security;
drop policy if exists rp_ai_plugins_authenticated_read on public.rp_ai_plugins;
create policy rp_ai_plugins_authenticated_read on public.rp_ai_plugins
  for select to authenticated using (true);
drop policy if exists rp_ai_plugins_admin_manage on public.rp_ai_plugins;
create policy rp_ai_plugins_admin_manage on public.rp_ai_plugins
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner']))
  with check (public.has_redplanet_role(array['administrator','platform_owner']));
grant select on public.rp_ai_plugins to authenticated;
grant all on public.rp_ai_plugins to service_role;

create table if not exists public.rp_ai_plugin_connections (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  plugin_key text not null references public.rp_ai_plugins(plugin_key) on delete cascade,
  connection_status text not null default 'not_connected'
    check (connection_status in ('not_connected','pending_consent','connected','expired','revoked','error')),
  credential_ref text,
  granted_scopes text[] not null default '{}',
  consent_recorded_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_user_id, plugin_key)
);
create index if not exists rp_ai_plugin_connections_owner_idx
  on public.rp_ai_plugin_connections(owner_user_id, connection_status);

alter table public.rp_ai_plugin_connections enable row level security;
drop policy if exists rp_ai_plugin_connections_owner_read on public.rp_ai_plugin_connections;
create policy rp_ai_plugin_connections_owner_read on public.rp_ai_plugin_connections
  for select to authenticated using (owner_user_id = (select auth.uid()));
revoke all on public.rp_ai_plugin_connections from public, anon, authenticated;
grant select on public.rp_ai_plugin_connections to authenticated;
grant all on public.rp_ai_plugin_connections to service_role;

insert into public.rp_ai_plugins
  (plugin_key, display_name, category, description, connection_type, risk_tier, permission_scopes, enabled, availability)
values
  ('knowledge_library','Knowledge Library','Knowledge','Retrieve user-owned library items and approved Red Planet references.','builtin','R0',array['knowledge:read'],true,'available'),
  ('conversation_pins','Pinned conversations','Workspace','Pin and organise the conversations a member chooses to keep close.','builtin','R0',array['conversations:read','pins:write'],true,'available'),
  ('chart_builder','Chart and data builder','Creation','Create and save structured tables and charts from data supplied by the member.','builtin','R1',array['artifacts:write'],true,'available'),
  ('file_analysis','Document analysis','Files','Analyse supported documents and data files after a member uploads them to private storage.','builtin','R1',array['files:read'],true,'available'),
  ('image_analysis','Image understanding','Vision','Understand supported image inputs using a configured multimodal model.','builtin','R1',array['files:read'],false,'needs_credentials'),
  ('web_search','Web search','Research','Search public web sources and return source-linked research when an approved model provider supports it.','api_key','R1',array['web:search'],false,'needs_credentials'),
  ('google_drive','Google Drive','Productivity','Connect a member-authorized Google Drive account.','oauth','R1',array['drive:read'],false,'needs_oauth'),
  ('gmail','Gmail','Productivity','Connect a member-authorized Gmail account with the minimum requested scopes.','oauth','R2',array['gmail:read'],false,'needs_oauth'),
  ('slack','Slack','Productivity','Connect a member-authorized Slack workspace.','oauth','R2',array['slack:read'],false,'needs_oauth'),
  ('github','GitHub','Development','Connect a member-authorized GitHub account and selected repositories.','oauth','R1',array['github:repo:read'],false,'needs_oauth'),
  ('notion','Notion','Productivity','Connect a member-authorized Notion workspace.','oauth','R1',array['notion:read'],false,'needs_oauth')
on conflict (plugin_key) do update set
  display_name=excluded.display_name,
  category=excluded.category,
  description=excluded.description,
  connection_type=excluded.connection_type,
  risk_tier=excluded.risk_tier,
  permission_scopes=excluded.permission_scopes,
  updated_at=now();

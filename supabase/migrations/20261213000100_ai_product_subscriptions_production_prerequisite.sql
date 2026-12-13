-- RED PLANET AI Chat entitlement schema prerequisite.
--
-- This migration intentionally extracts only rp_product_subscriptions from
-- 20261209000100_ai_workspace_entitlements_and_memory.sql. The broader
-- AI workspace migration also creates memory, library, artifact and plugin
-- tables, which are outside this Production prerequisite.
--
-- This is additive and fail-closed: a new table has no active subscription
-- rows, so no member gains paid AI access merely because the schema exists.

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
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.rp_product_subscriptions from public, anon, authenticated;
grant select on public.rp_product_subscriptions to authenticated;
grant all on public.rp_product_subscriptions to service_role;

-- RED PLANET AI Teacher private learner interaction history.
--
-- Extracted as a standalone Production prerequisite from the Development-tested
-- migration 20261209001700_ai_teacher_learning_history.sql.
-- This table is additive and starts empty. It does not deploy or enable the
-- newer AI Teacher Edge Function.

create table if not exists public.rp_ai_teacher_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question text not null check (char_length(trim(question)) between 2 and 4000),
  answer text not null check (char_length(answer) between 1 and 20000),
  sources jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  response_mode text not null check (response_mode in ('openai', 'offline_reference')),
  created_at timestamptz not null default now()
);

create index if not exists rp_ai_teacher_interactions_user_created_idx
  on public.rp_ai_teacher_interactions (user_id, created_at desc);

alter table public.rp_ai_teacher_interactions enable row level security;
revoke all on public.rp_ai_teacher_interactions from anon, authenticated;
grant select, delete on public.rp_ai_teacher_interactions to authenticated;
grant select, insert on public.rp_ai_teacher_interactions to service_role;

drop policy if exists rp_ai_teacher_interactions_owner_read on public.rp_ai_teacher_interactions;
create policy rp_ai_teacher_interactions_owner_read
  on public.rp_ai_teacher_interactions
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists rp_ai_teacher_interactions_owner_delete on public.rp_ai_teacher_interactions;
create policy rp_ai_teacher_interactions_owner_delete
  on public.rp_ai_teacher_interactions
  for delete to authenticated
  using (user_id = (select auth.uid()));

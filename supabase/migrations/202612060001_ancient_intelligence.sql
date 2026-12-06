-- RED PLANET // ANCIENT INTELLIGENCE
-- Apply after the existing core schema in the intended Supabase project.
-- Personal records are private to their owner. No public read policy is created.
create table if not exists public.rp_ai_operator_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 interests text not null default '',
 ambition text not null default '',
 strengths text not null default '',
 learning_style text not null default 'combined' check(learning_style in ('combined','practical','stepwise','deep','challenge')),
 mastery_goals text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.rp_ai_operator_knowledge (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 140),
 category text not null check(category in ('discovery','strength','strategy','technical','creative','question','project')),
 body text not null check(char_length(body) between 1 and 5000),
 created_at timestamptz not null default now()
);
create table if not exists public.rp_ai_missions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 mission_code text not null,
 title text not null,
 status text not null default 'not_started' check(status in ('not_started','in_progress','blocked','completed')),
 updated_at timestamptz not null default now(),
 unique(user_id,mission_code)
);
create table if not exists public.rp_ai_reflections (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 mission_code text,
 body text not null check(char_length(body) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index if not exists rp_ai_operator_knowledge_owner_idx on public.rp_ai_operator_knowledge(user_id,created_at desc);
create index if not exists rp_ai_reflections_owner_idx on public.rp_ai_reflections(user_id,created_at desc);
alter table public.rp_ai_operator_profiles enable row level security;
alter table public.rp_ai_operator_knowledge enable row level security;
alter table public.rp_ai_missions enable row level security;
alter table public.rp_ai_reflections enable row level security;
drop policy if exists rp_ai_profile_owner on public.rp_ai_operator_profiles;
create policy rp_ai_profile_owner on public.rp_ai_operator_profiles for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists rp_ai_operator_knowledge_owner on public.rp_ai_operator_knowledge;
create policy rp_ai_operator_knowledge_owner on public.rp_ai_operator_knowledge for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists rp_ai_missions_owner on public.rp_ai_missions;
create policy rp_ai_missions_owner on public.rp_ai_missions for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists rp_ai_reflections_owner on public.rp_ai_reflections;
create policy rp_ai_reflections_owner on public.rp_ai_reflections for all to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
revoke all on public.rp_ai_operator_profiles,public.rp_ai_operator_knowledge,public.rp_ai_missions,public.rp_ai_reflections from anon,authenticated;
grant select,insert,update on public.rp_ai_operator_profiles to authenticated;
grant select,insert,update,delete on public.rp_ai_operator_knowledge to authenticated;
grant select,insert,update on public.rp_ai_missions to authenticated;
grant select,insert on public.rp_ai_reflections to authenticated;
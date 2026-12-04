-- RED PLANET Studio MVP
-- Safe first release: named fictional personas, general-audience rooms and private sessions.
-- Conversations remain disabled until a server-side model + moderation provider is configured.

create table if not exists public.studio_personas (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 48),
  presentation text not null check (presentation in ('woman','man')),
  tagline text not null default '' check (char_length(tagline) <= 120),
  description text not null default '' check (char_length(description) <= 1200),
  personality_traits text[] not null default '{}',
  interests text[] not null default '{}',
  avatar_path text,
  visibility text not null default 'private' check (visibility in ('private','public')),
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected','archived')),
  age_rating text not null default 'general' check (age_rating in ('general','mature')),
  is_official boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint studio_personas_official_owner_check check (not is_official or owner_user_id is null)
);

create index if not exists studio_personas_owner_created_idx
  on public.studio_personas(owner_user_id, created_at desc);
create index if not exists studio_personas_public_gallery_idx
  on public.studio_personas(status, visibility, age_rating, is_official desc, created_at desc);
create unique index if not exists studio_personas_official_name_uidx
  on public.studio_personas (lower(name)) where is_official = true;

create table if not exists public.studio_rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,64}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 600),
  room_type text not null default 'social' check (room_type in ('social','music','creative','watch')),
  cover_asset_path text,
  access_level text not null default 'free' check (access_level in ('free','member','paid')),
  age_rating text not null default 'general' check (age_rating = 'general'),
  status text not null default 'active' check (status in ('active','disabled')),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_rooms_active_order_idx on public.studio_rooms(status, sort_order);

create table if not exists public.studio_ai_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  persona_id uuid not null references public.studio_personas(id) on delete restrict,
  room_id uuid references public.studio_rooms(id) on delete set null,
  session_status text not null default 'active' check (session_status in ('active','closed','archived')),
  memory_enabled boolean not null default false,
  consented_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_ai_sessions_owner_idx
  on public.studio_ai_sessions(owner_user_id, updated_at desc);

create table if not exists public.studio_ai_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.studio_ai_sessions(id) on delete cascade,
  author_user_id uuid references auth.users(id) on delete set null,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 6000),
  provider text,
  model text,
  input_tokens integer,
  output_tokens integer,
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists studio_ai_messages_session_idx
  on public.studio_ai_messages(session_id, created_at);

create table if not exists public.studio_usage_ledger (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.studio_ai_sessions(id) on delete set null,
  provider text not null,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost_usd numeric(12,6) not null default 0 check (estimated_cost_usd >= 0),
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists studio_usage_owner_created_idx
  on public.studio_usage_ledger(owner_user_id, created_at desc);

alter table public.studio_personas enable row level security;
alter table public.studio_rooms enable row level security;
alter table public.studio_ai_sessions enable row level security;
alter table public.studio_ai_messages enable row level security;
alter table public.studio_usage_ledger enable row level security;

drop policy if exists studio_personas_public_read on public.studio_personas;
create policy studio_personas_public_read on public.studio_personas
  for select to anon, authenticated
  using (visibility = 'public' and status = 'approved' and age_rating = 'general');

drop policy if exists studio_personas_owner_read on public.studio_personas;
create policy studio_personas_owner_read on public.studio_personas
  for select to authenticated using (owner_user_id = (select auth.uid()));

drop policy if exists studio_personas_owner_create on public.studio_personas;
create policy studio_personas_owner_create on public.studio_personas
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and is_official = false and status = 'draft' and visibility = 'private');

drop policy if exists studio_personas_owner_update on public.studio_personas;
create policy studio_personas_owner_update on public.studio_personas
  for update to authenticated
  using (owner_user_id = (select auth.uid()) and is_official = false and status in ('draft','rejected'))
  with check (owner_user_id = (select auth.uid()) and is_official = false and status in ('draft','rejected'));

drop policy if exists studio_personas_owner_delete on public.studio_personas;
create policy studio_personas_owner_delete on public.studio_personas
  for delete to authenticated
  using (owner_user_id = (select auth.uid()) and is_official = false and status in ('draft','rejected'));

drop policy if exists studio_rooms_public_read on public.studio_rooms;
create policy studio_rooms_public_read on public.studio_rooms
  for select to anon, authenticated using (status = 'active' and age_rating = 'general');

drop policy if exists studio_sessions_owner_all on public.studio_ai_sessions;
create policy studio_sessions_owner_all on public.studio_ai_sessions
  for all to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (
    owner_user_id = (select auth.uid())
    and exists (
      select 1 from public.studio_personas p
      where p.id = persona_id
        and p.age_rating = 'general'
        and (p.owner_user_id = (select auth.uid()) or (p.visibility = 'public' and p.status = 'approved'))
    )
  );

drop policy if exists studio_messages_owner_read on public.studio_ai_messages;
create policy studio_messages_owner_read on public.studio_ai_messages
  for select to authenticated using (
    exists (
      select 1 from public.studio_ai_sessions s
      where s.id = session_id and s.owner_user_id = (select auth.uid())
    )
  );

drop policy if exists studio_messages_owner_user_insert on public.studio_ai_messages;
create policy studio_messages_owner_user_insert on public.studio_ai_messages
  for insert to authenticated with check (
    role = 'user'
    and author_user_id = (select auth.uid())
    and exists (
      select 1 from public.studio_ai_sessions s
      where s.id = session_id and s.owner_user_id = (select auth.uid())
    )
  );

drop policy if exists studio_usage_owner_read on public.studio_usage_ledger;
create policy studio_usage_owner_read on public.studio_usage_ledger
  for select to authenticated using (owner_user_id = (select auth.uid()));

grant select on public.studio_personas to anon;
grant select, insert, update, delete on public.studio_personas to authenticated;
grant select on public.studio_rooms to anon, authenticated;
grant select, insert, update on public.studio_ai_sessions to authenticated;
grant select, insert on public.studio_ai_messages to authenticated;
grant select on public.studio_usage_ledger to authenticated;

insert into public.studio_rooms (slug, name, description, room_type, sort_order)
values
  ('the-lounge', 'The Lounge', 'A relaxed space to talk, discover people and connect.', 'social', 10),
  ('the-pool', 'The Pool', 'A bright social room for music, conversation and community.', 'social', 20),
  ('the-bedroom-studio', 'The Bedroom Studio', 'A private creative room for writing, recording ideas and roleplay-safe storytelling.', 'creative', 30),
  ('the-club', 'The Club', 'Music sessions, listening parties and live community events.', 'music', 40),
  ('the-space-deck', 'The Space Deck', 'An exclusive viewing room for premieres and scheduled experiences.', 'watch', 50)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  room_type = excluded.room_type,
  sort_order = excluded.sort_order,
  updated_at = now();

-- Official sample personas are intentionally not seeded with scraped likenesses.
-- Editorially approved avatars can be attached after Red Planet supplies or creates licensed artwork.
insert into public.studio_personas
  (owner_user_id, name, presentation, tagline, description, personality_traits, interests,
   visibility, status, age_rating, is_official)
values
  (null, 'Luna', 'woman', 'Playful energy, thoughtful conversations', 'A fictional host who brings warmth and curiosity to every room.', array['playful','curious','warm'], array['music','culture','conversation'], 'public','approved','general',true),
  (null, 'Nova', 'woman', 'Bold ideas and new perspectives', 'A fictional creative companion interested in music, design and culture.', array['bold','creative','confident'], array['design','music','culture'], 'public','approved','general',true),
  (null, 'Zara', 'woman', 'Focused, direct and ambitious', 'A fictional strategist who enjoys ideas, learning and building projects.', array['focused','direct','ambitious'], array['technology','research','business'], 'public','approved','general',true),
  (null, 'Kai', 'man', 'Calm, loyal and encouraging', 'A fictional studio host who helps people turn ideas into practical next steps.', array['calm','supportive','thoughtful'], array['technology','music','learning'], 'public','approved','general',true),
  (null, 'Venus', 'woman', 'Positive, expressive and kind', 'A fictional community host who enjoys art, travel and shared discovery.', array['positive','expressive','kind'], array['art','travel','community'], 'public','approved','general',true),
  (null, 'Jay', 'man', 'Independent, witty and curious', 'A fictional music and culture companion with an independent spirit.', array['independent','witty','curious'], array['music','fashion','culture'], 'public','approved','general',true),
  (null, 'Maya', 'woman', 'Quiet confidence and mystery', 'A fictional storyteller who enjoys imagination, film and thoughtful discussion.', array['reserved','imaginative','observant'], array['film','storytelling','art'], 'public','approved','general',true)
on conflict do nothing;

-- Red Planet AI knowledge library (retrieval-augmented generation).
-- Admin-curated source material is retrieved at answer time; this does not fine-tune model weights.
-- Maintain the search vector with a trigger: array_to_string(text[], text) is STABLE,
-- so it cannot be used inside a PostgreSQL generated column or expression index.

create table if not exists public.rp_ai_knowledge (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 180),
  body text not null check (char_length(body) between 30 and 30000),
  category text not null default 'General',
  tags text[] not null default '{}',
  source_type text not null default 'manual' check (source_type in ('manual','approved_source')),
  source_name text,
  source_url text,
  rights_basis text not null,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  search_vector tsvector not null default ''::tsvector,
  created_by uuid references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.rp_ai_knowledge_refresh_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector := pg_catalog.to_tsvector(
    'english'::pg_catalog.regconfig,
    coalesce(new.title, '') || ' ' ||
    coalesce(new.category, '') || ' ' ||
    pg_catalog.array_to_string(coalesce(new.tags, array[]::text[]), ' ') || ' ' ||
    coalesce(new.body, '')
  );
  return new;
end;
$$;

drop trigger if exists rp_ai_knowledge_search_vector_update on public.rp_ai_knowledge;
create trigger rp_ai_knowledge_search_vector_update
  before insert or update of title, category, tags, body
  on public.rp_ai_knowledge
  for each row execute function public.rp_ai_knowledge_refresh_search_vector();

update public.rp_ai_knowledge
set search_vector = pg_catalog.to_tsvector(
  'english'::pg_catalog.regconfig,
  coalesce(title, '') || ' ' ||
  coalesce(category, '') || ' ' ||
  pg_catalog.array_to_string(coalesce(tags, array[]::text[]), ' ') || ' ' ||
  coalesce(body, '')
);

create index if not exists rp_ai_knowledge_search_idx
  on public.rp_ai_knowledge using gin(search_vector);
create index if not exists rp_ai_knowledge_status_idx
  on public.rp_ai_knowledge(status, updated_at desc);

alter table public.rp_ai_knowledge enable row level security;

drop policy if exists rp_ai_knowledge_public_read on public.rp_ai_knowledge;
create policy rp_ai_knowledge_public_read on public.rp_ai_knowledge
  for select to anon, authenticated
  using (status = 'published');

drop policy if exists rp_ai_knowledge_admin_read on public.rp_ai_knowledge;
create policy rp_ai_knowledge_admin_read on public.rp_ai_knowledge
  for select to authenticated
  using (public.has_redplanet_role(array['administrator','editor']));

revoke all on public.rp_ai_knowledge from anon, authenticated;
grant select on public.rp_ai_knowledge to anon, authenticated;
grant all on public.rp_ai_knowledge to service_role;

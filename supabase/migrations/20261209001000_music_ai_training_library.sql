-- Music AI reference and candidate-training library.
-- Uploading assets does not train a provider model. Provider synchronization remains explicit and disabled until configured.
create table if not exists public.rp_music_ai_training_assets (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  music_account_id uuid not null references public.rp_music_accounts(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 180),
  asset_type text not null check (asset_type in ('beat','stem','reference_audio','lyrics','style_guide','prompt_notes')),
  object_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 180),
  mime_type text not null check (mime_type in (
    'audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/flac','audio/ogg',
    'text/plain','application/pdf'
  )),
  file_size_bytes bigint not null check (file_size_bytes between 1 and 104857600),
  description text check (description is null or char_length(description) <= 3000),
  usage_scope text not null default 'private_reference'
    check (usage_scope in ('private_reference','team_training_candidate')),
  rights_confirmed boolean not null default false,
  training_consent boolean not null default false,
  status text not null default 'private_reference'
    check (status in ('private_reference','pending_review','approved_for_shared_library','needs_changes','rejected','archived')),
  provider_sync_status text not null default 'not_connected'
    check (provider_sync_status in ('not_connected','not_submitted','queued','processing','ready','failed')),
  provider_asset_id text,
  error_code text,
  review_notes text check (review_notes is null or char_length(review_notes) <= 3000),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (usage_scope='private_reference' and status='private_reference')
    or
    (usage_scope='team_training_candidate' and rights_confirmed=true and training_consent=true
      and status in ('pending_review','approved_for_shared_library','needs_changes','rejected','archived'))
  )
);

create index if not exists rp_music_ai_training_owner_idx
  on public.rp_music_ai_training_assets(owner_user_id,created_at desc);
create index if not exists rp_music_ai_training_scope_idx
  on public.rp_music_ai_training_assets(usage_scope,status,created_at desc);

alter table public.rp_music_ai_training_assets enable row level security;
drop policy if exists rp_music_ai_training_owner_read on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_owner_read on public.rp_music_ai_training_assets
for select to authenticated
using (owner_user_id=(select auth.uid())
  or public.has_redplanet_role(array['administrator','platform_owner','editor'])
  or (usage_scope='team_training_candidate' and status='approved_for_shared_library'
    and training_consent=true and rights_confirmed=true));
drop policy if exists rp_music_ai_training_owner_insert on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_owner_insert on public.rp_music_ai_training_assets
for insert to authenticated
with check (
  owner_user_id=(select auth.uid())
  and exists(select 1 from public.rp_music_accounts a
    where a.id=music_account_id and a.user_id=(select auth.uid()) and a.account_status='active')
  and rights_confirmed=true
  and (
    (usage_scope='private_reference' and training_consent=false and status='private_reference')
    or
    (usage_scope='team_training_candidate' and training_consent=true and status='pending_review')
  )
);
drop policy if exists rp_music_ai_training_owner_update on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_owner_update on public.rp_music_ai_training_assets
for update to authenticated
using (owner_user_id=(select auth.uid()) and status in ('private_reference','needs_changes'))
with check (
  owner_user_id=(select auth.uid())
  and status in ('private_reference','needs_changes','pending_review')
  and rights_confirmed=true
  and ((usage_scope='private_reference' and training_consent=false and status='private_reference')
    or (usage_scope='team_training_candidate' and training_consent=true and status in ('pending_review','needs_changes')))
);
drop policy if exists rp_music_ai_training_staff_update on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_staff_update on public.rp_music_ai_training_assets
for update to authenticated
using (public.has_redplanet_role(array['administrator','platform_owner','editor']))
with check (public.has_redplanet_role(array['administrator','platform_owner','editor']));

create or replace function public.guard_rp_music_ai_training_asset_updates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'')='service_role' then return new; end if;
  if public.has_redplanet_role(array['administrator','platform_owner','editor']) then return new; end if;
  if new.owner_user_id is distinct from old.owner_user_id
     or new.music_account_id is distinct from old.music_account_id
     or new.object_path is distinct from old.object_path
     or new.file_name is distinct from old.file_name
     or new.mime_type is distinct from old.mime_type
     or new.file_size_bytes is distinct from old.file_size_bytes
     or new.provider_sync_status is distinct from old.provider_sync_status
     or new.provider_asset_id is distinct from old.provider_asset_id
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.review_notes is distinct from old.review_notes then
    raise exception 'AI Music asset ownership, provider and review fields are staff-controlled';
  end if;
  if old.status not in ('private_reference','needs_changes')
     or new.status not in ('private_reference','pending_review','needs_changes') then
    raise exception 'AI Music reference assets cannot approve themselves';
  end if;
  if new.usage_scope='team_training_candidate'
     and (new.rights_confirmed is not true or new.training_consent is not true) then
    raise exception 'Team training candidates require rights confirmation and explicit training consent';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_rp_music_ai_training_asset_updates on public.rp_music_ai_training_assets;
create trigger guard_rp_music_ai_training_asset_updates
before update on public.rp_music_ai_training_assets
for each row execute function public.guard_rp_music_ai_training_asset_updates();
revoke all on function public.guard_rp_music_ai_training_asset_updates() from public,anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rp-music-ai-training-private','rp-music-ai-training-private',false,104857600,
  array['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/x-m4a','audio/flac','audio/ogg','text/plain','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists rp_music_ai_training_upload on storage.objects;
create policy rp_music_ai_training_upload on storage.objects for insert to authenticated
with check (
  bucket_id='rp-music-ai-training-private'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.rp_music_accounts a where a.user_id=(select auth.uid()) and a.account_status='active')
);
drop policy if exists rp_music_ai_training_read on storage.objects;
create policy rp_music_ai_training_read on storage.objects for select to authenticated
using (
  bucket_id='rp-music-ai-training-private'
  and ((storage.foldername(name))[1]=(select auth.uid())::text
    or public.has_redplanet_role(array['administrator','platform_owner','editor']))
);
drop policy if exists rp_music_ai_training_delete on storage.objects;
create policy rp_music_ai_training_delete on storage.objects for delete to authenticated
using (bucket_id='rp-music-ai-training-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

revoke all on public.rp_music_ai_training_assets from anon,authenticated;
grant select,insert,update,delete on public.rp_music_ai_training_assets to authenticated;
grant all on public.rp_music_ai_training_assets to service_role;

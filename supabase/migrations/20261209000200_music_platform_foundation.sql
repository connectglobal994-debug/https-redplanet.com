-- Red Planet Music Platform foundation.
-- Additive: keeps the existing artist-submission, publishing and public catalogue tables intact.
-- The Music ID is a dedicated music workspace/profile bound to the user's verified RED PLANET identity.
-- It is not a second password store or a second Supabase Auth account.

create table if not exists public.rp_music_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  artist_profile_id uuid unique references public.artist_profiles(id) on delete set null,
  artist_name text not null check (char_length(btrim(artist_name)) between 2 and 120),
  handle text not null unique check (handle ~ '^[a-z0-9][a-z0-9._-]{1,39}$'),
  biography text check (biography is null or char_length(biography) <= 3000),
  avatar_path text,
  website_url text,
  country_code char(2),
  account_status text not null default 'active'
    check (account_status in ('active','restricted','suspended')),
  public_profile boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rp_music_projects (
  id uuid primary key default gen_random_uuid(),
  music_account_id uuid not null references public.rp_music_accounts(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 180),
  project_type text not null check (project_type in ('single','ep','album')),
  status text not null default 'draft'
    check (status in ('draft','submitted','in_review','needs_changes','approved','scheduled','published','rejected','withdrawn')),
  description text check (description is null or char_length(description) <= 4000),
  genre text check (genre is null or char_length(genre) <= 100),
  release_date date,
  cover_object_path text,
  label_name text check (label_name is null or char_length(label_name) <= 160),
  upc text check (upc is null or upc ~ '^[0-9]{12,13}$'),
  copyright_line text check (copyright_line is null or char_length(copyright_line) <= 240),
  rights_confirmed boolean not null default false,
  samples_disclosure text check (samples_disclosure is null or char_length(samples_disclosure) <= 2000),
  ai_assistance_disclosed boolean not null default false,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewer_notes text check (reviewer_notes is null or char_length(reviewer_notes) <= 3000),
  published_release_id uuid references public.releases(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (music_account_id, id)
);

create table if not exists public.rp_music_project_tracks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.rp_music_projects(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  track_number integer not null check (track_number > 0 and track_number <= 100),
  audio_object_path text not null,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 7200),
  explicit_content boolean not null default false,
  isrc text check (isrc is null or isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'),
  contributor_credits jsonb not null default '[]'::jsonb
    check (jsonb_typeof(contributor_credits) = 'array'),
  lyrics_text text check (lyrics_text is null or char_length(lyrics_text) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, track_number)
);

create table if not exists public.rp_music_project_videos (
  id uuid primary key default gen_random_uuid(),
  music_account_id uuid not null references public.rp_music_accounts(id) on delete cascade,
  project_id uuid references public.rp_music_projects(id) on delete set null,
  title text not null check (char_length(btrim(title)) between 2 and 180),
  description text check (description is null or char_length(description) <= 5000),
  video_object_path text not null,
  thumbnail_object_path text,
  duration_seconds integer check (duration_seconds is null or duration_seconds between 1 and 14400),
  visibility text not null default 'private' check (visibility in ('private','unlisted','public')),
  status text not null default 'draft'
    check (status in ('draft','submitted','in_review','needs_changes','approved','published','rejected','withdrawn')),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  reviewer_notes text check (reviewer_notes is null or char_length(reviewer_notes) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Library references use text IDs so the library can also save legacy and imported catalogue items.
create table if not exists public.rp_music_library_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  track_ref text not null check (char_length(track_ref) between 1 and 100),
  source text not null default 'red_planet' check (source in ('red_planet','spotify','apple_music','youtube')),
  added_at timestamptz not null default now(),
  primary key (user_id, track_ref, source)
);

create table if not exists public.rp_music_playlists (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (description is null or char_length(description) <= 1000),
  visibility text not null default 'private' check (visibility in ('private','unlisted','public')),
  cover_object_path text,
  collaborative boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rp_music_playlist_items (
  playlist_id uuid not null references public.rp_music_playlists(id) on delete cascade,
  track_ref text not null check (char_length(track_ref) between 1 and 100),
  position integer not null check (position >= 0),
  added_by uuid references auth.users(id),
  added_at timestamptz not null default now(),
  primary key (playlist_id, track_ref),
  unique (playlist_id, position)
);

create table if not exists public.rp_music_track_likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  track_ref text not null check (char_length(track_ref) between 1 and 100),
  created_at timestamptz not null default now(),
  primary key (user_id, track_ref)
);

create table if not exists public.rp_music_track_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  track_ref text not null check (char_length(track_ref) between 1 and 100),
  rating smallint not null check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, track_ref)
);

-- These are first-party listening analytics, not DSP royalty statements or proof of a paid stream.
create table if not exists public.rp_music_play_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  track_ref text not null check (char_length(track_ref) between 1 and 100),
  playback_session_id uuid not null,
  listened_seconds integer not null default 0 check (listened_seconds between 0 and 14400),
  qualified_play boolean not null default false,
  created_at timestamptz not null default now(),
  unique (playback_session_id, track_ref)
);

create table if not exists public.rp_music_artist_follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  music_account_id uuid not null references public.rp_music_accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, music_account_id)
);

-- Pricing is deliberately disabled until Red Planet approves real prices and payment terms.
create table if not exists public.rp_music_submission_products (
  product_key text primary key check (product_key ~ '^[a-z0-9][a-z0-9_-]{2,80}$'),
  name text not null check (char_length(name) between 3 and 120),
  description text not null check (char_length(description) between 10 and 1000),
  currency char(3) not null default 'KES',
  price_minor bigint check (price_minor is null or price_minor > 0),
  active boolean not null default false,
  approval_note text not null default 'Draft product. Activate only after management approves price, taxes, refund and delivery terms.',
  updated_at timestamptz not null default now()
);

insert into public.rp_music_submission_products(product_key,name,description,currency,price_minor,active)
values
 ('single_submission','Single release submission','Editorial review and release preparation for one single track.','KES',null,false),
 ('ep_submission','EP submission','Editorial review and release preparation for a multi-track EP.','KES',null,false),
 ('album_submission','Album submission','Editorial review and release preparation for a multi-track album.','KES',null,false),
 ('music_video_submission','Music video submission','Editorial review and metadata preparation for one music video.','KES',null,false),
 ('distribution_delivery','External DSP delivery','Metadata and rights preflight for delivery through an approved distribution partner.','KES',null,false)
on conflict(product_key) do nothing;

create table if not exists public.rp_music_checkout_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  project_id uuid references public.rp_music_projects(id) on delete set null,
  product_key text not null references public.rp_music_submission_products(product_key),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null,
  provider text check (provider in ('flutterwave','paypal')),
  provider_order_id text,
  status text not null default 'created'
    check (status in ('created','pending','completed','failed','cancelled','refunded','reversed')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, provider_order_id)
);

create table if not exists public.rp_music_distribution_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.rp_music_projects(id) on delete cascade,
  destination text not null check (destination in ('spotify','apple_music','youtube_music','other_dsp')),
  status text not null default 'preflight'
    check (status in ('preflight','metadata_incomplete','awaiting_partner','queued','delivered','accepted','rejected','withdrawn')),
  delivery_partner text,
  external_release_id text,
  metadata_package jsonb not null default '{}'::jsonb,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id,destination)
);

create index if not exists rp_music_projects_account_idx on public.rp_music_projects(music_account_id,created_at desc);
create index if not exists rp_music_projects_status_idx on public.rp_music_projects(status,created_at asc);
create index if not exists rp_music_project_tracks_order_idx on public.rp_music_project_tracks(project_id,track_number);
create index if not exists rp_music_videos_account_idx on public.rp_music_project_videos(music_account_id,created_at desc);
create index if not exists rp_music_playlist_owner_idx on public.rp_music_playlists(owner_user_id,updated_at desc);
create index if not exists rp_music_playlist_items_track_idx on public.rp_music_playlist_items(track_ref);
create index if not exists rp_music_plays_track_idx on public.rp_music_play_events(track_ref,created_at desc);
create index if not exists rp_music_distribution_status_idx on public.rp_music_distribution_jobs(status,created_at asc);

alter table public.rp_music_accounts enable row level security;
alter table public.rp_music_projects enable row level security;
alter table public.rp_music_project_tracks enable row level security;
alter table public.rp_music_project_videos enable row level security;
alter table public.rp_music_library_items enable row level security;
alter table public.rp_music_playlists enable row level security;
alter table public.rp_music_playlist_items enable row level security;
alter table public.rp_music_track_likes enable row level security;
alter table public.rp_music_track_ratings enable row level security;
alter table public.rp_music_play_events enable row level security;
alter table public.rp_music_artist_follows enable row level security;
alter table public.rp_music_submission_products enable row level security;
alter table public.rp_music_checkout_orders enable row level security;
alter table public.rp_music_distribution_jobs enable row level security;

drop policy if exists rp_music_account_read on public.rp_music_accounts;
create policy rp_music_account_read on public.rp_music_accounts for select to anon,authenticated
using ((public_profile and account_status='active') or user_id=(select auth.uid())
  or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));
drop policy if exists rp_music_account_insert on public.rp_music_accounts;
create policy rp_music_account_insert on public.rp_music_accounts for insert to authenticated
with check (user_id=(select auth.uid()));
drop policy if exists rp_music_account_update on public.rp_music_accounts;
create policy rp_music_account_update on public.rp_music_accounts for update to authenticated
using (user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner']))
with check (user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner']));

drop policy if exists rp_music_projects_read on public.rp_music_projects;
create policy rp_music_projects_read on public.rp_music_projects for select to authenticated
using (exists(select 1 from public.rp_music_accounts a where a.id=music_account_id and a.user_id=(select auth.uid()))
  or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));
drop policy if exists rp_music_projects_public_read on public.rp_music_projects;
create policy rp_music_projects_public_read on public.rp_music_projects for select to anon,authenticated
using (status='published');
drop policy if exists rp_music_projects_insert on public.rp_music_projects;
create policy rp_music_projects_insert on public.rp_music_projects for insert to authenticated
with check (status='draft' and exists(select 1 from public.rp_music_accounts a where a.id=music_account_id and a.user_id=(select auth.uid()) and a.account_status='active'));
drop policy if exists rp_music_projects_owner_update on public.rp_music_projects;
create policy rp_music_projects_owner_update on public.rp_music_projects for update to authenticated
using (status in ('draft','needs_changes') and exists(select 1 from public.rp_music_accounts a where a.id=music_account_id and a.user_id=(select auth.uid())))
with check (status in ('draft','needs_changes','submitted') and exists(select 1 from public.rp_music_accounts a where a.id=music_account_id and a.user_id=(select auth.uid())));
drop policy if exists rp_music_projects_staff_update on public.rp_music_projects;
create policy rp_music_projects_staff_update on public.rp_music_projects for update to authenticated
using (public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']))
with check (public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));

drop policy if exists rp_music_project_tracks_read on public.rp_music_project_tracks;
create policy rp_music_project_tracks_read on public.rp_music_project_tracks for select to authenticated
using (exists(select 1 from public.rp_music_projects p join public.rp_music_accounts a on a.id=p.music_account_id
  where p.id=project_id and (a.user_id=(select auth.uid()) or p.status='published'))
  or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));
drop policy if exists rp_music_project_tracks_public_read on public.rp_music_project_tracks;
create policy rp_music_project_tracks_public_read on public.rp_music_project_tracks for select to anon
using (exists(select 1 from public.rp_music_projects p where p.id=project_id and p.status='published'));
drop policy if exists rp_music_project_tracks_owner_manage on public.rp_music_project_tracks;
create policy rp_music_project_tracks_owner_manage on public.rp_music_project_tracks for all to authenticated
using (exists(select 1 from public.rp_music_projects p join public.rp_music_accounts a on a.id=p.music_account_id
  where p.id=project_id and a.user_id=(select auth.uid()) and p.status in ('draft','needs_changes')))
with check (exists(select 1 from public.rp_music_projects p join public.rp_music_accounts a on a.id=p.music_account_id
  where p.id=project_id and a.user_id=(select auth.uid()) and p.status in ('draft','needs_changes')));

drop policy if exists rp_music_videos_owner_manage on public.rp_music_project_videos;
create policy rp_music_videos_owner_manage on public.rp_music_project_videos for all to authenticated
using (exists(select 1 from public.rp_music_accounts a where a.id=music_account_id and a.user_id=(select auth.uid())))
with check (exists(select 1 from public.rp_music_accounts a where a.id=music_account_id and a.user_id=(select auth.uid())));
drop policy if exists rp_music_videos_public_read on public.rp_music_project_videos;
create policy rp_music_videos_public_read on public.rp_music_project_videos for select to anon,authenticated
using (status='published' and visibility in ('public','unlisted'));

drop policy if exists rp_music_library_owner_manage on public.rp_music_library_items;
create policy rp_music_library_owner_manage on public.rp_music_library_items for all to authenticated
using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

drop policy if exists rp_music_playlists_read on public.rp_music_playlists;
create policy rp_music_playlists_read on public.rp_music_playlists for select to anon,authenticated
using (visibility in ('public','unlisted') or owner_user_id=(select auth.uid()));
drop policy if exists rp_music_playlists_owner_manage on public.rp_music_playlists;
create policy rp_music_playlists_owner_manage on public.rp_music_playlists for all to authenticated
using (owner_user_id=(select auth.uid())) with check (owner_user_id=(select auth.uid()));

drop policy if exists rp_music_playlist_items_read on public.rp_music_playlist_items;
create policy rp_music_playlist_items_read on public.rp_music_playlist_items for select to anon,authenticated
using (exists(select 1 from public.rp_music_playlists p where p.id=playlist_id
  and (p.visibility in ('public','unlisted') or p.owner_user_id=(select auth.uid()))));
drop policy if exists rp_music_playlist_items_owner_manage on public.rp_music_playlist_items;
create policy rp_music_playlist_items_owner_manage on public.rp_music_playlist_items for all to authenticated
using (exists(select 1 from public.rp_music_playlists p where p.id=playlist_id and p.owner_user_id=(select auth.uid())))
with check (exists(select 1 from public.rp_music_playlists p where p.id=playlist_id and p.owner_user_id=(select auth.uid())));

drop policy if exists rp_music_likes_owner_manage on public.rp_music_track_likes;
create policy rp_music_likes_owner_manage on public.rp_music_track_likes for all to authenticated
using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists rp_music_ratings_owner_manage on public.rp_music_track_ratings;
create policy rp_music_ratings_owner_manage on public.rp_music_track_ratings for all to authenticated
using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists rp_music_plays_owner_read on public.rp_music_play_events;
create policy rp_music_plays_owner_read on public.rp_music_play_events for select to authenticated
using (user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner','finance_operator']));
drop policy if exists rp_music_plays_owner_insert on public.rp_music_play_events;
create policy rp_music_plays_owner_insert on public.rp_music_play_events for insert to authenticated
with check (user_id=(select auth.uid()));
drop policy if exists rp_music_artist_follows_owner_manage on public.rp_music_artist_follows;
create policy rp_music_artist_follows_owner_manage on public.rp_music_artist_follows for all to authenticated
using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

drop policy if exists rp_music_products_public_read on public.rp_music_submission_products;
create policy rp_music_products_public_read on public.rp_music_submission_products for select to anon,authenticated using(active=true);
drop policy if exists rp_music_products_staff_manage on public.rp_music_submission_products;
create policy rp_music_products_staff_manage on public.rp_music_submission_products for all to authenticated
using (public.has_redplanet_role(array['administrator','platform_owner','finance_operator']))
with check (public.has_redplanet_role(array['administrator','platform_owner','finance_operator']));

drop policy if exists rp_music_checkout_owner_read on public.rp_music_checkout_orders;
create policy rp_music_checkout_owner_read on public.rp_music_checkout_orders for select to authenticated
using (user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner','finance_operator']));
drop policy if exists rp_music_distribution_owner_read on public.rp_music_distribution_jobs;
create policy rp_music_distribution_owner_read on public.rp_music_distribution_jobs for select to authenticated
using (exists(select 1 from public.rp_music_projects p join public.rp_music_accounts a on a.id=p.music_account_id
  where p.id=project_id and a.user_id=(select auth.uid()))
  or public.has_redplanet_role(array['administrator','platform_owner','editor','finance_operator']));
drop policy if exists rp_music_distribution_owner_create on public.rp_music_distribution_jobs;
create policy rp_music_distribution_owner_create on public.rp_music_distribution_jobs for insert to authenticated
with check (status='preflight' and exists(select 1 from public.rp_music_projects p join public.rp_music_accounts a on a.id=p.music_account_id
  where p.id=project_id and a.user_id=(select auth.uid()) and p.status in ('approved','scheduled','published')));

-- Project state changes are constrained even if a user sends a hand-crafted REST request.
create or replace function public.guard_rp_music_project_updates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'') = 'service_role' then return new; end if;
  if public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']) then return new; end if;
  if old.status not in ('draft','needs_changes')
     or new.status not in (old.status,'submitted') then
    raise exception 'Artists may only edit drafts or submit a completed project for review';
  end if;
  if new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewer_notes is distinct from old.reviewer_notes
     or new.published_release_id is distinct from old.published_release_id then
    raise exception 'Review and publication fields are staff-controlled';
  end if;
  if new.music_account_id is distinct from old.music_account_id then
    raise exception 'A music project cannot be transferred to another account';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_rp_music_project_updates on public.rp_music_projects;
create trigger guard_rp_music_project_updates before update on public.rp_music_projects
for each row execute function public.guard_rp_music_project_updates();

-- Idempotent music-only profile registration; no second password store is created.
create or replace function public.rp_music_register_account(p_artist_name text,p_handle text,p_biography text default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile_id uuid;
  v_account_id uuid;
begin
  if v_user_id is null then raise exception 'Sign in is required'; end if;
  if char_length(btrim(coalesce(p_artist_name,''))) not between 2 and 120 then raise exception 'Artist name must be 2 to 120 characters'; end if;
  if coalesce(p_handle,'') !~ '^[a-z0-9][a-z0-9._-]{1,39}$' then raise exception 'Choose a valid music handle'; end if;
  if p_biography is not null and char_length(p_biography)>3000 then raise exception 'Biography is too long'; end if;

  select id into v_profile_id from public.artist_profiles where owner_user_id=v_user_id limit 1;
  if v_profile_id is null then
    insert into public.artist_profiles(owner_user_id,artist_name,biography)
    values(v_user_id,btrim(p_artist_name),nullif(btrim(p_biography),''))
    returning id into v_profile_id;
  else
    update public.artist_profiles set artist_name=btrim(p_artist_name),
      biography=coalesce(nullif(btrim(p_biography),''),biography),updated_at=now()
    where id=v_profile_id;
  end if;

  insert into public.rp_music_accounts(user_id,artist_profile_id,artist_name,handle,biography)
  values(v_user_id,v_profile_id,btrim(p_artist_name),lower(p_handle),nullif(btrim(p_biography),''))
  on conflict(user_id) do update set artist_profile_id=excluded.artist_profile_id,
    artist_name=excluded.artist_name,handle=excluded.handle,biography=excluded.biography,updated_at=now()
  returning id into v_account_id;
  return v_account_id;
end;
$$;
revoke all on function public.rp_music_register_account(text,text,text) from public,anon;
grant execute on function public.rp_music_register_account(text,text,text) to authenticated;
revoke all on function public.guard_rp_music_project_updates() from public,anon,authenticated;

-- Keep track masters private while being reviewed. A separate video bucket avoids widening audio upload rules.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rp-music-video-private','rp-music-video-private',false,262144000,
  array['video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists rp_music_video_object_upload on storage.objects;
create policy rp_music_video_object_upload on storage.objects for insert to authenticated
with check (bucket_id='rp-music-video-private'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.rp_music_accounts a where a.user_id=(select auth.uid()) and a.account_status='active'));
drop policy if exists rp_music_video_object_read on storage.objects;
create policy rp_music_video_object_read on storage.objects for select to authenticated
using (bucket_id='rp-music-video-private'
  and ((storage.foldername(name))[1]=(select auth.uid())::text
    or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator'])));
drop policy if exists rp_music_video_object_delete on storage.objects;
create policy rp_music_video_object_delete on storage.objects for delete to authenticated
using (bucket_id='rp-music-video-private'
  and (storage.foldername(name))[1]=(select auth.uid())::text);

revoke all on public.rp_music_accounts,public.rp_music_projects,public.rp_music_project_tracks,
  public.rp_music_project_videos,public.rp_music_library_items,public.rp_music_playlists,
  public.rp_music_playlist_items,public.rp_music_track_likes,public.rp_music_track_ratings,
  public.rp_music_play_events,public.rp_music_artist_follows,public.rp_music_submission_products,
  public.rp_music_checkout_orders,public.rp_music_distribution_jobs from anon,authenticated;
grant select,insert,update on public.rp_music_accounts to authenticated;
grant select,insert,update on public.rp_music_projects to authenticated;
grant select,insert,update,delete on public.rp_music_project_tracks to authenticated;
grant select,insert,update,delete on public.rp_music_project_videos to authenticated;
grant select,insert,delete on public.rp_music_library_items to authenticated;
grant select,insert,update,delete on public.rp_music_playlists to authenticated;
grant select,insert,update,delete on public.rp_music_playlist_items to authenticated;
grant select,insert,delete on public.rp_music_track_likes to authenticated;
grant select,insert,update,delete on public.rp_music_track_ratings to authenticated;
grant select,insert on public.rp_music_play_events to authenticated;
grant select,insert,delete on public.rp_music_artist_follows to authenticated;
grant select on public.rp_music_submission_products to anon,authenticated;
grant select on public.rp_music_checkout_orders,public.rp_music_distribution_jobs to authenticated;
grant all on public.rp_music_accounts,public.rp_music_projects,public.rp_music_project_tracks,
  public.rp_music_project_videos,public.rp_music_library_items,public.rp_music_playlists,
  public.rp_music_playlist_items,public.rp_music_track_likes,public.rp_music_track_ratings,
  public.rp_music_play_events,public.rp_music_artist_follows,public.rp_music_submission_products,
  public.rp_music_checkout_orders,public.rp_music_distribution_jobs to service_role;

create or replace view public.rp_music_public_accounts as
select id,artist_name,handle,biography,avatar_path,website_url,country_code,created_at
from public.rp_music_accounts
where account_status='active' and public_profile=true;
grant select on public.rp_music_public_accounts to anon,authenticated;


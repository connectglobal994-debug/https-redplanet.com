-- Snapshot public artist display fields onto a published video.
-- This avoids granting anonymous table-level access to private Music ID profiles.
alter table public.rp_music_project_videos
  add column if not exists artist_display_name text,
  add column if not exists artist_handle text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname='rp_music_project_videos_artist_display_name_check'
      and conrelid='public.rp_music_project_videos'::regclass
  ) then
    alter table public.rp_music_project_videos
      add constraint rp_music_project_videos_artist_display_name_check
      check (artist_display_name is null or char_length(artist_display_name) between 2 and 120);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname='rp_music_project_videos_artist_handle_check'
      and conrelid='public.rp_music_project_videos'::regclass
  ) then
    alter table public.rp_music_project_videos
      add constraint rp_music_project_videos_artist_handle_check
      check (artist_handle is null or artist_handle ~ '^[a-z0-9][a-z0-9._-]{1,39}$');
  end if;
end;
$$;

revoke select (id,artist_name,handle) on public.rp_music_accounts from anon;
grant select (
  id,title,description,duration_seconds,status,visibility,mime_type,
  delivery_object_path,published_at,artist_display_name,artist_handle
) on public.rp_music_project_videos to anon,authenticated;


-- Public Music video delivery.
-- Upload and review masters remain in rp-music-video-private.
-- Only editor/admin publishing copies a reviewed master into this public bucket.

alter table public.rp_music_project_videos
  add column if not exists delivery_object_path text,
  add column if not exists mime_type text,
  add column if not exists published_at timestamptz,
  add column if not exists published_by uuid references auth.users(id),
  add column if not exists youtube_video_id text,
  add column if not exists youtube_upload_status text not null default 'not_connected';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname='rp_music_project_videos_mime_type_check'
      and conrelid='public.rp_music_project_videos'::regclass
  ) then
    alter table public.rp_music_project_videos
      add constraint rp_music_project_videos_mime_type_check
      check (mime_type is null or mime_type in ('video/mp4','video/webm','video/quicktime'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname='rp_music_project_videos_youtube_status_check'
      and conrelid='public.rp_music_project_videos'::regclass
  ) then
    alter table public.rp_music_project_videos
      add constraint rp_music_project_videos_youtube_status_check
      check (youtube_upload_status in ('not_connected','ready','queued','uploading','processing','published','failed'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname='rp_music_project_videos_delivery_path_check'
      and conrelid='public.rp_music_project_videos'::regclass
  ) then
    alter table public.rp_music_project_videos
      add constraint rp_music_project_videos_delivery_path_check
      check (delivery_object_path is null or (
        char_length(delivery_object_path) <= 1024
        and delivery_object_path !~ '(^/|//|(^|/)\\.\\.?(/|$))'
      ));
  end if;
end;
$$;

create unique index if not exists rp_music_project_videos_delivery_path_unique
  on public.rp_music_project_videos(delivery_object_path)
  where delivery_object_path is not null;
create index if not exists rp_music_project_videos_published_idx
  on public.rp_music_project_videos(published_at desc)
  where status='published';

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
  'rp-music-video-public',
  'rp-music-video-public',
  true,
  262144000,
  array['video/mp4','video/webm','video/quicktime']
)
on conflict(id) do update
set name=excluded.name,public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists rp_music_video_public_staff_insert on storage.objects;
create policy rp_music_video_public_staff_insert on storage.objects
for insert to authenticated
with check (
  bucket_id='rp-music-video-public'
  and public.has_redplanet_role(array['administrator','platform_owner','editor'])
);
drop policy if exists rp_music_video_public_staff_update on storage.objects;
create policy rp_music_video_public_staff_update on storage.objects
for update to authenticated
using (
  bucket_id='rp-music-video-public'
  and public.has_redplanet_role(array['administrator','platform_owner','editor'])
)
with check (
  bucket_id='rp-music-video-public'
  and public.has_redplanet_role(array['administrator','platform_owner','editor'])
);
drop policy if exists rp_music_video_public_staff_delete on storage.objects;
create policy rp_music_video_public_staff_delete on storage.objects
for delete to authenticated
using (
  bucket_id='rp-music-video-public'
  and public.has_redplanet_role(array['administrator','platform_owner','editor'])
);

-- Public metadata only. Never expose the original private object path, reviewer notes,
-- reviewer identity, private account owner IDs or any draft submission fields.
grant select (
  id,title,description,duration_seconds,status,visibility,mime_type,music_account_id,project_id,
  delivery_object_path,published_at,youtube_video_id,youtube_upload_status
) on public.rp_music_project_videos to anon,authenticated;

-- Artist identity fields are public only when the existing Music ID RLS policy
-- confirms public_profile=true and account_status='active'.
grant select (id,artist_name,handle) on public.rp_music_accounts to anon,authenticated;


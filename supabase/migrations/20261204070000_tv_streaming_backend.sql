-- Red Planet TV media delivery.
-- TV broadcasts use a private bucket. Public playback is served only through
-- short-lived signed URLs for media attached to a published TV program.
alter table public.tv_channels
  add column if not exists stream_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'tv_channels_stream_url_https_check'
      and conrelid = 'public.tv_channels'::regclass
  ) then
    alter table public.tv_channels
      add constraint tv_channels_stream_url_https_check
      check (
        stream_url is null
        or (
          char_length(stream_url) <= 2048
          and stream_url ~ '^https://[^[:space:]]+$'
        )
      );
  end if;
end;
$$;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'rp-tv-media',
  'rp-tv-media',
  false,
  52428800,
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists rp_tv_staff_object_read on storage.objects;
create policy rp_tv_staff_object_read
on storage.objects
for select
to authenticated
using (
  bucket_id = 'rp-tv-media'
  and public.has_redplanet_role(array['administrator', 'platform_owner', 'tv_producer'])
);

drop policy if exists rp_tv_staff_object_upload on storage.objects;
create policy rp_tv_staff_object_upload
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'rp-tv-media'
  and public.has_redplanet_role(array['administrator', 'platform_owner', 'tv_producer'])
);

drop policy if exists rp_tv_staff_object_update on storage.objects;
create policy rp_tv_staff_object_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'rp-tv-media'
  and public.has_redplanet_role(array['administrator', 'platform_owner', 'tv_producer'])
)
with check (
  bucket_id = 'rp-tv-media'
  and public.has_redplanet_role(array['administrator', 'platform_owner', 'tv_producer'])
);

drop policy if exists rp_tv_staff_object_delete on storage.objects;
create policy rp_tv_staff_object_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'rp-tv-media'
  and public.has_redplanet_role(array['administrator', 'platform_owner', 'tv_producer'])
);

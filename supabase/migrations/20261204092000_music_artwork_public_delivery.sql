-- Add a separate public-delivery path for approved cover artwork.
-- The delivery bucket remains private; published files are shared only through RLS-authorized signed URLs.
alter table public.tracks
  add column if not exists artwork_delivery_path text;

drop policy if exists "published_music_delivery_read" on storage.objects;
create policy "published_music_delivery_read"
on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'rp-music-public'
  and exists (
    select 1
    from public.tracks t
    join public.releases r on r.id = t.release_id
    where r.published = true
      and (
        t.audio_delivery_path = storage.objects.name
        or t.artwork_delivery_path = storage.objects.name
      )
  )
);

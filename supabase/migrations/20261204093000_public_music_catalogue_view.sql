-- Public music catalogue view. Exposes only metadata and delivery paths for published releases.
-- Private submissions, artist owner IDs, draft data and private master paths are never returned.
create or replace view public.rp_public_music_catalogue
with (security_barrier = true)
as
select
  t.id as track_id,
  t.release_id,
  t.title as track_title,
  t.track_number,
  t.audio_delivery_path,
  t.artwork_delivery_path,
  t.duration_seconds,
  t.explicit_content,
  r.slug as release_slug,
  r.title as release_title,
  r.release_type,
  r.release_date,
  r.published_at,
  ap.artist_name,
  ms.genre,
  ms.description
from public.tracks t
join public.releases r on r.id = t.release_id
join public.artist_profiles ap on ap.id = r.artist_profile_id
left join public.music_submissions ms on ms.id = r.submission_id
where r.published = true
  and t.audio_delivery_path is not null;

revoke all on public.rp_public_music_catalogue from public;
grant select on public.rp_public_music_catalogue to anon, authenticated;

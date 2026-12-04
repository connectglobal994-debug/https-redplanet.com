-- Public music catalogue view. Exposes only metadata and delivery paths for published releases.
-- Private submissions, artist owner IDs, draft data and private master paths are never returned.
create or replace view public.rp_public_music_catalogue
with (security_barrier = true, security_invoker = true)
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


drop policy if exists artist_profile_public_published_read on public.artist_profiles;
create policy artist_profile_public_published_read
  on public.artist_profiles
  for select
  to anon
  using (
    exists (
      select 1
      from public.releases r
      where r.artist_profile_id = artist_profiles.id
        and r.published = true
    )
  );

drop policy if exists music_submission_public_published_read on public.music_submissions;
create policy music_submission_public_published_read
  on public.music_submissions
  for select
  to anon
  using (
    exists (
      select 1
      from public.releases r
      where r.submission_id = music_submissions.id
        and r.published = true
    )
  );

-- Column-level grants only: anon can read the fields exposed by the public view,
-- not artist ownership, private submission status, master-object paths, or review metadata.
revoke all on table public.artist_profiles from anon;
revoke all on table public.music_submissions from anon;
grant select (id, artist_name) on table public.artist_profiles to anon;
grant select (id, genre, description) on table public.music_submissions to anon;

grant select on public.rp_public_music_catalogue to anon, authenticated;


-- Make the public catalogue view obey caller RLS and expose only the columns it needs.
-- The published-release relationship is the sole public-read boundary for the joined metadata.

alter view public.rp_public_music_catalogue
  set (security_invoker = true);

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

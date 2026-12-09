-- Enrich the existing public streaming catalogue with Music ID release metadata
-- without replacing or bypassing the existing publication gate.
create or replace view public.rp_public_music_catalogue
with (security_invoker = true)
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
  coalesce(mp.genre, ms.genre) as genre,
  coalesce(mp.description, ms.description) as description
from public.tracks t
join public.releases r on r.id = t.release_id
join public.artist_profiles ap on ap.id = r.artist_profile_id
left join public.music_submissions ms on ms.id = r.submission_id
left join public.rp_music_projects mp on mp.id = r.music_project_id
where r.published = true
  and t.audio_delivery_path is not null;

grant select on public.rp_public_music_catalogue to anon, authenticated;

-- Public/unlisted playlists and videos remain protected by their existing RLS policies.
grant select on public.rp_music_playlists, public.rp_music_playlist_items,
  public.rp_music_project_videos to anon, authenticated;


-- Public music views expose only explicitly public metadata.
-- Use owner-rights views with explicit predicates; do not grant anonymous table reads
-- on Music ID or release-project tables that contain private owner/review fields.
alter view public.rp_public_music_catalogue
  set (security_barrier = true, security_invoker = false);
alter view public.rp_music_public_accounts
  set (security_barrier = true, security_invoker = false);

revoke select (id, artist_name, handle, biography, avatar_path, website_url, country_code, created_at)
  on public.rp_music_accounts from anon;
revoke select (id, genre, description)
  on public.rp_music_projects from anon;

grant select on public.rp_public_music_catalogue to anon, authenticated;
grant select on public.rp_music_public_accounts to anon, authenticated;


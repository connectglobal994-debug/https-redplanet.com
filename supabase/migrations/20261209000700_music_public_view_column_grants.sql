-- Anonymous catalogue access is limited to published metadata columns.
-- The view remains security-invoker and both joined tables retain their RLS filters.
alter view public.rp_public_music_catalogue
  set (security_barrier = true, security_invoker = true);

grant select (id, artist_name, handle, biography, avatar_path, website_url, country_code, created_at)
  on public.rp_music_accounts to anon;
grant select (id, genre, description)
  on public.rp_music_projects to anon;
grant select on public.rp_music_public_accounts to anon, authenticated;


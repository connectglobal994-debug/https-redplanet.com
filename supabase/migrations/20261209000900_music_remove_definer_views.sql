-- Restore caller-RLS enforcement for the public music catalogue.
alter view public.rp_public_music_catalogue
  set (security_barrier = true, security_invoker = true);

-- This unused view was intentionally removed rather than weakening RLS on the
-- underlying Music ID table. Public artist metadata can be read directly through
-- the narrowly granted columns and the active/public RLS policy.
drop view if exists public.rp_music_public_accounts;

grant select (id, artist_name, handle, biography, avatar_path, website_url, country_code, created_at)
  on public.rp_music_accounts to anon;
grant select (id, genre, description)
  on public.rp_music_projects to anon;
grant select on public.rp_public_music_catalogue to anon, authenticated;


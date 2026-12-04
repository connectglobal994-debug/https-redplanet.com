-- Allow signed-in staff clients to execute release-publishing statements.
-- RLS policies on releases/tracks continue to restrict INSERT/UPDATE/DELETE
-- to authorized administrators and editors only.
grant insert, update, delete on public.releases to authenticated;
grant insert, update, delete on public.tracks to authenticated;

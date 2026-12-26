
-- TV writes must pass server-side producer validation, not direct REST grants.
REVOKE INSERT, UPDATE, DELETE ON public.tv_channels, public.tv_programs FROM anon, authenticated;
GRANT SELECT ON public.tv_channels, public.tv_programs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.tv_channels, public.tv_programs, public.media_assets TO service_role;
-- Keep existing non-TV media workflows. Clients cannot directly create/update TV assets.
DROP POLICY IF EXISTS tv_media_server_insert ON public.media_assets;
CREATE POLICY tv_media_server_insert ON public.media_assets AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (department <> 'tv');
DROP POLICY IF EXISTS tv_media_server_update ON public.media_assets;
CREATE POLICY tv_media_server_update ON public.media_assets AS RESTRICTIVE FOR UPDATE TO authenticated USING (department <> 'tv') WITH CHECK (department <> 'tv');
CREATE UNIQUE INDEX IF NOT EXISTS tv_media_object_unique ON public.media_assets (object_path) WHERE department='tv';

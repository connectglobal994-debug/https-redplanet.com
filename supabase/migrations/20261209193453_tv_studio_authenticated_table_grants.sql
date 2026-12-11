-- TV Studio uses the authenticated user's access token for channel/program
-- creation, publication and media moderation. Keep authorization in the
-- existing role-scoped RLS policies; grant only the operations those routes use.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.tv_channels, public.tv_programs, public.media_assets FROM anon;
REVOKE INSERT, DELETE ON TABLE public.tv_channels, public.tv_programs FROM authenticated;
REVOKE INSERT, DELETE ON TABLE public.media_assets FROM authenticated;

GRANT INSERT, UPDATE ON TABLE public.tv_channels, public.tv_programs TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.media_assets TO authenticated;

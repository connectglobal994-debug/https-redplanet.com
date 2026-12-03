-- Minimum server-side privileges for the RED PLANET studio moderation API.
-- service_role is used only by server-side code and bypasses RLS; do not expose
-- its key to clients. No INSERT or DELETE privileges are granted here.
GRANT SELECT ON TABLE public.user_roles TO service_role;
GRANT SELECT, UPDATE ON TABLE public.studios TO service_role;
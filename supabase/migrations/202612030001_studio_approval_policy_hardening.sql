-- RED PLANET studio approval workflow hardening.
-- Owners may create and edit only their own pending studios.
-- Platform administrators may update studios for moderation/approval.
-- This migration intentionally does not grant table privileges; access grants
-- must remain aligned with the application's server-side access architecture.

ALTER POLICY studio_owner_create
ON public.studios
TO authenticated
WITH CHECK (
  owner_user_id = (SELECT auth.uid())
  AND status = 'pending'
);

ALTER POLICY studio_owner_update_pending
ON public.studios
TO authenticated
USING (
  owner_user_id = (SELECT auth.uid())
  AND status = 'pending'
)
WITH CHECK (
  owner_user_id = (SELECT auth.uid())
  AND status = 'pending'
);

DROP POLICY IF EXISTS studio_admin_manage ON public.studios;

CREATE POLICY studio_admin_manage
ON public.studios
FOR UPDATE
TO authenticated
USING (
  public.has_redplanet_role(ARRAY['administrator'::text, 'platform_owner'::text])
)
WITH CHECK (
  public.has_redplanet_role(ARRAY['administrator'::text, 'platform_owner'::text])
);

COMMENT ON POLICY studio_owner_create ON public.studios IS
  'Studio owners may create only studios they own with pending status.';

COMMENT ON POLICY studio_owner_update_pending ON public.studios IS
  'Studio owners may update only their own pending studios and cannot change their status or ownership.';

COMMENT ON POLICY studio_admin_manage ON public.studios IS
  'Only platform administrators and platform owners may update studios for review and approval.';

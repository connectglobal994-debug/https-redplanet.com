-- The main migration includes owner, staff and approved shared SELECT in one RLS policy.
-- This file retains the owner-delete restriction and avoids duplicate permissive SELECT rules.
drop policy if exists rp_music_ai_training_shared_read on public.rp_music_ai_training_assets;
drop policy if exists rp_music_ai_training_owner_delete on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_owner_delete on public.rp_music_ai_training_assets
for delete to authenticated
using (owner_user_id=(select auth.uid()) and status in ('private_reference','needs_changes','rejected','archived'));

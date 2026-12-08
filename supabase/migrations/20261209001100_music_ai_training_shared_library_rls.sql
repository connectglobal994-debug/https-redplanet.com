-- Let signed-in members read only staff-approved, rights-cleared shared Music AI references.
drop policy if exists rp_music_ai_training_shared_read on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_shared_read on public.rp_music_ai_training_assets
for select to authenticated
using (usage_scope='team_training_candidate' and status='approved_for_shared_library' and training_consent=true and rights_confirmed=true);

drop policy if exists rp_music_ai_training_owner_delete on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_owner_delete on public.rp_music_ai_training_assets
for delete to authenticated
using (owner_user_id=(select auth.uid()) and status in ('private_reference','needs_changes','rejected','archived'));

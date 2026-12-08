-- Consolidate authenticated Music ID SELECT and AI reference UPDATE policies.
-- Keep anonymous Music ID reads separate from signed-in owner/staff/public reads.
drop policy if exists rp_music_account_read_public on public.rp_music_accounts;
drop policy if exists rp_music_account_read_owner_staff on public.rp_music_accounts;
create policy rp_music_account_read_public on public.rp_music_accounts
for select to anon
using (public_profile=true and account_status='active');
create policy rp_music_account_read_authenticated on public.rp_music_accounts
for select to authenticated
using (
  (public_profile=true and account_status='active')
  or user_id=(select auth.uid())
  or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator'])
);

-- One authenticated UPDATE policy handles artists and reviewers.
drop policy if exists rp_music_ai_training_owner_update on public.rp_music_ai_training_assets;
drop policy if exists rp_music_ai_training_staff_update on public.rp_music_ai_training_assets;
create policy rp_music_ai_training_update on public.rp_music_ai_training_assets
for update to authenticated
using (
  (owner_user_id=(select auth.uid()) and status in ('private_reference','needs_changes'))
  or public.has_redplanet_role(array['administrator','platform_owner','editor'])
)
with check (
  public.has_redplanet_role(array['administrator','platform_owner','editor'])
  or (
    owner_user_id=(select auth.uid())
    and status in ('private_reference','needs_changes','pending_review')
    and rights_confirmed=true
    and (
      (usage_scope='private_reference' and training_consent=false and status='private_reference')
      or
      (usage_scope='team_training_candidate' and training_consent=true and status in ('pending_review','needs_changes'))
    )
  )
);

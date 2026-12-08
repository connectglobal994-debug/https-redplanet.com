-- Music Platform security hardening.
-- Music account creation must use the authenticated RPC so the artist profile and Music ID stay linked.
drop policy if exists rp_music_account_insert on public.rp_music_accounts;
drop policy if exists rp_music_account_read on public.rp_music_accounts;
create policy rp_music_account_read_public on public.rp_music_accounts for select to anon,authenticated
using (public_profile and account_status='active');
create policy rp_music_account_read_owner_staff on public.rp_music_accounts for select to authenticated
using (user_id=(select auth.uid())
  or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));
revoke insert on public.rp_music_accounts from anon,authenticated;
grant select,update on public.rp_music_accounts to authenticated;

create or replace function public.guard_rp_music_account_updates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'') = 'service_role' then return new; end if;
  if new.user_id is distinct from old.user_id
     or new.artist_profile_id is distinct from old.artist_profile_id then
    raise exception 'Music account ownership links are immutable';
  end if;
  if not exists (
    select 1 from public.artist_profiles ap
    where ap.id = new.artist_profile_id
      and ap.owner_user_id = new.user_id
  ) then
    raise exception 'Music ID must remain linked to its verified artist profile';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_rp_music_account_updates on public.rp_music_accounts;
create trigger guard_rp_music_account_updates before update on public.rp_music_accounts
for each row execute function public.guard_rp_music_account_updates();
revoke all on function public.guard_rp_music_account_updates() from public,anon,authenticated;

-- Artists may create or submit videos but cannot publish a video directly.
drop policy if exists rp_music_videos_owner_manage on public.rp_music_project_videos;
drop policy if exists rp_music_videos_owner_read on public.rp_music_project_videos;
create policy rp_music_videos_owner_read on public.rp_music_project_videos for select to authenticated
using (
  exists(select 1 from public.rp_music_accounts a
    where a.id=music_account_id and a.user_id=(select auth.uid()))
  or public.has_redplanet_role(array['administrator','platform_owner','editor','moderator'])
);
drop policy if exists rp_music_videos_owner_insert on public.rp_music_project_videos;
create policy rp_music_videos_owner_insert on public.rp_music_project_videos for insert to authenticated
with check (
  status in ('draft','submitted')
  and exists(select 1 from public.rp_music_accounts a
    where a.id=music_account_id and a.user_id=(select auth.uid()) and a.account_status='active')
);
drop policy if exists rp_music_videos_owner_update on public.rp_music_project_videos;
create policy rp_music_videos_owner_update on public.rp_music_project_videos for update to authenticated
using (
  status in ('draft','needs_changes')
  and exists(select 1 from public.rp_music_accounts a
    where a.id=music_account_id and a.user_id=(select auth.uid()))
)
with check (
  status in ('draft','needs_changes','submitted')
  and exists(select 1 from public.rp_music_accounts a
    where a.id=music_account_id and a.user_id=(select auth.uid()))
);
drop policy if exists rp_music_videos_owner_delete on public.rp_music_project_videos;
create policy rp_music_videos_owner_delete on public.rp_music_project_videos for delete to authenticated
using (
  status in ('draft','needs_changes','rejected','withdrawn')
  and exists(select 1 from public.rp_music_accounts a
    where a.id=music_account_id and a.user_id=(select auth.uid()))
);

-- Avoid the view owner's privileges bypassing the source table's row-level policy.
create or replace view public.rp_music_public_accounts
with (security_invoker = true)
as
select id,artist_name,handle,biography,avatar_path,website_url,country_code,created_at
from public.rp_music_accounts
where account_status='active' and public_profile=true;
grant select on public.rp_music_public_accounts to anon,authenticated;


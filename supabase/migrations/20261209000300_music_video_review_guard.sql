-- Tighten the new Music video queue: only reviewers may approve or publish submitted videos.
drop policy if exists rp_music_videos_staff_read on public.rp_music_project_videos;
create policy rp_music_videos_staff_read on public.rp_music_project_videos for select to authenticated
using (public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));
drop policy if exists rp_music_videos_staff_update on public.rp_music_project_videos;
create policy rp_music_videos_staff_update on public.rp_music_project_videos for update to authenticated
using (public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']))
with check (public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']));

create or replace function public.guard_rp_music_video_updates()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'') = 'service_role' then return new; end if;
  if public.has_redplanet_role(array['administrator','platform_owner','editor','moderator']) then return new; end if;
  if old.status not in ('draft','needs_changes')
     or new.status not in (old.status,'submitted') then
    raise exception 'Artists may only edit a video draft or submit it for review';
  end if;
  if new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by
     or new.reviewer_notes is distinct from old.reviewer_notes then
    raise exception 'Review fields are staff-controlled';
  end if;
  if new.music_account_id is distinct from old.music_account_id
     or new.video_object_path is distinct from old.video_object_path then
    raise exception 'The video owner and uploaded media path cannot be changed';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_rp_music_video_updates on public.rp_music_project_videos;
create trigger guard_rp_music_video_updates before update on public.rp_music_project_videos
for each row execute function public.guard_rp_music_video_updates();
revoke all on function public.guard_rp_music_video_updates() from public,anon,authenticated;


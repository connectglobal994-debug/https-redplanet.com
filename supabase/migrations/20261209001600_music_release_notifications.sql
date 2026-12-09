-- Member-facing event notifications for artist release status transitions.
-- Only the release owner can read/update their own notifications. The trigger is the sole writer.

create table if not exists public.rp_music_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.rp_music_projects(id) on delete set null,
  event_key text not null check (event_key in ('submitted','in_review','needs_changes','approved','rejected','published')),
  title text not null check (char_length(title) between 3 and 160),
  message text not null check (char_length(message) between 3 and 1200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists rp_music_notifications_user_created_idx
  on public.rp_music_notifications(user_id, created_at desc);

alter table public.rp_music_notifications enable row level security;
revoke all on public.rp_music_notifications from anon, authenticated;
grant select on public.rp_music_notifications to authenticated;
grant update (read_at) on public.rp_music_notifications to authenticated;

drop policy if exists rp_music_notifications_owner_read on public.rp_music_notifications;
create policy rp_music_notifications_owner_read
  on public.rp_music_notifications for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists rp_music_notifications_owner_mark_read on public.rp_music_notifications;
create policy rp_music_notifications_owner_mark_read
  on public.rp_music_notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.rp_music_notify_release_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner_user_id uuid;
  v_title text;
  v_message text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status not in ('submitted','in_review','needs_changes','approved','rejected','published') then
    return new;
  end if;

  select a.user_id into v_owner_user_id
    from public.rp_music_accounts a
   where a.id = new.music_account_id;

  if v_owner_user_id is null then
    return new;
  end if;

  v_title := case new.status
    when 'submitted' then 'Release submitted'
    when 'in_review' then 'Release under review'
    when 'needs_changes' then 'Changes requested'
    when 'approved' then 'Release approved'
    when 'rejected' then 'Release decision'
    when 'published' then 'Your music is live'
    else 'Release update'
  end;

  v_message := case new.status
    when 'submitted' then 'Your release "' || new.title || '" has entered the Red Planet Music review queue.'
    when 'in_review' then 'The review team has started checking "' || new.title || '".'
    when 'needs_changes' then 'The review team requested changes to "' || new.title || '". Open Music Studio to read the reviewer notes.'
    when 'approved' then 'Your release "' || new.title || '" has been approved. It is not public until the publishing step is completed.'
    when 'rejected' then 'A review decision has been recorded for "' || new.title || '". Open Music Studio to read the reviewer notes.'
    when 'published' then 'Your release "' || new.title || '" has been published to the Red Planet Music catalogue.'
    else 'Your release status has changed.'
  end;

  insert into public.rp_music_notifications(user_id, project_id, event_key, title, message)
  values (v_owner_user_id, new.id, new.status, v_title, v_message);

  return new;
end;
$$;

drop trigger if exists rp_music_release_status_notification on public.rp_music_projects;
create trigger rp_music_release_status_notification
  after update of status on public.rp_music_projects
  for each row execute function public.rp_music_notify_release_status();

revoke all on function public.rp_music_notify_release_status() from public, anon, authenticated;

-- Reviewer workflow for Red Planet job applications.
-- The API authenticates the reviewer with Supabase Auth; this function performs
-- the status change and immutable audit insert in one database transaction.

create table if not exists public.rp_job_application_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.rp_job_applications(id) on delete restrict,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  previous_status text not null,
  new_status text not null check (new_status in ('viewed','shortlisted','interview','offered','rejected')),
  review_note text,
  created_at timestamptz not null default now()
);

create index if not exists rp_job_application_reviews_application_idx
  on public.rp_job_application_reviews(application_id, created_at desc);

alter table public.rp_job_application_reviews enable row level security;
revoke all on public.rp_job_application_reviews from anon, authenticated;
grant all on public.rp_job_application_reviews to service_role;

create or replace function public.rp_review_job_application(
  p_application_id uuid,
  p_actor_user_id uuid,
  p_new_status text,
  p_review_note text default null
)
returns public.rp_job_applications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_application public.rp_job_applications;
  v_previous_status text;
  v_allowed boolean;
begin
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = p_actor_user_id
      and ur.role in ('administrator','platform_owner','jobs_reviewer')
  ) into v_allowed;

  if not v_allowed then
    raise exception 'Reviewer permission required' using errcode = '42501';
  end if;

  if p_new_status not in ('viewed','shortlisted','interview','offered','rejected') then
    raise exception 'Unsupported review status' using errcode = '22023';
  end if;

  select * into v_application
  from public.rp_job_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;

  if v_application.status not in ('submitted','viewed','shortlisted','interview') then
    raise exception 'This application is no longer reviewable' using errcode = '55000';
  end if;

  if v_application.status = 'offered' and p_new_status <> 'offered' then
    raise exception 'An offer cannot be overwritten by this workflow' using errcode = '55000';
  end if;

  v_previous_status := v_application.status;

  update public.rp_job_applications
  set status = p_new_status, updated_at = now()
  where id = p_application_id
  returning * into v_application;

  insert into public.rp_job_application_reviews
    (application_id, actor_user_id, previous_status, new_status, review_note)
  values
    (p_application_id, p_actor_user_id,
     v_previous_status, p_new_status,
     nullif(left(coalesce(p_review_note,''),2000),''));

  return v_application;
end;
$$;

revoke all on function public.rp_review_job_application(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.rp_review_job_application(uuid,uuid,text,text) to service_role;

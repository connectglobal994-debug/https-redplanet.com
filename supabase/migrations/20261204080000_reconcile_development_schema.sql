-- Reconcile development-only backend changes into a fresh production database.
-- Derived from the verified development schema. No development data is copied.
-- Private CRM, review and quota tables have no direct anon/authenticated grants.

-- 1. Align the application role catalogue used by RLS policies.
alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check check (
  role in (
    'member','artist','producer','label','collaborator','editor','moderator',
    'finance_operator','administrator','platform_owner','department_manager',
    'studio_owner','studio_manager','tv_producer','jobs_reviewer','support_agent',
    'marketing_manager','research_manager','social_manager'
  )
);

-- 2. Private investor / strategic partnership enquiry CRM.
create table if not exists public.investor_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  enquiry_type text not null default 'investor'
    check (enquiry_type in ('investor','collaborator','press','strategic')),
  investment_tier text not null default '',
  message text not null check (char_length(btrim(message)) between 1 and 3000),
  consent_at timestamptz not null,
  status text not null default 'new'
    check (status in ('new','reviewing','qualified','awaiting_response','converted','closed','unqualified')),
  assigned_to uuid references auth.users(id) on delete set null,
  staff_notes text,
  source text not null default 'website',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists investor_enquiries_status_created_idx
  on public.investor_enquiries(status, created_at desc);
create index if not exists investor_enquiries_assigned_idx
  on public.investor_enquiries(assigned_to, created_at desc);
alter table public.investor_enquiries enable row level security;
revoke all on public.investor_enquiries from anon, authenticated;

-- 3. Academy courses, modules, lessons, cohorts, enrolments and lesson progress.
create table if not exists public.rp_academy_courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (char_length(code) between 2 and 60),
  title text not null check (char_length(title) between 3 and 180),
  description text not null default '',
  level text not null default 'foundation'
    check (level in ('foundation','intermediate','advanced')),
  status text not null default 'draft'
    check (status in ('draft','published','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.rp_academy_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.rp_academy_courses(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 180),
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique(course_id, sort_order)
);
create table if not exists public.rp_academy_lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.rp_academy_modules(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 180),
  lesson_type text not null default 'reading',
  content text not null default '',
  resource_url text,
  sort_order integer not null default 0,
  estimated_minutes integer not null default 10,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  unique(module_id, sort_order)
);
create table if not exists public.rp_academy_cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  course_id uuid references public.rp_academy_courses(id) on delete set null,
  capacity integer not null default 12 check (capacity between 1 and 500),
  status text not null default 'planned'
    check (status in ('planned','open','active','completed','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table if not exists public.rp_academy_enrollments (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.rp_academy_cohorts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'enrolled'
    check (status in ('enrolled','active','completed','withdrawn')),
  enrolled_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(cohort_id, user_id)
);
create table if not exists public.rp_academy_lesson_progress (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.rp_academy_lessons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'not_started',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique(lesson_id, user_id)
);
create index if not exists rp_academy_courses_status_idx
  on public.rp_academy_courses(status);
create index if not exists rp_academy_modules_course_order_idx
  on public.rp_academy_modules(course_id, sort_order);
create index if not exists rp_academy_lessons_module_order_idx
  on public.rp_academy_lessons(module_id, sort_order);
create index if not exists rp_academy_cohorts_status_idx
  on public.rp_academy_cohorts(status, starts_at);
create index if not exists rp_academy_enrollments_user_idx
  on public.rp_academy_enrollments(user_id, status);
create index if not exists rp_academy_lesson_progress_user_idx
  on public.rp_academy_lesson_progress(user_id, updated_at desc);

alter table public.rp_academy_courses enable row level security;
alter table public.rp_academy_modules enable row level security;
alter table public.rp_academy_lessons enable row level security;
alter table public.rp_academy_cohorts enable row level security;
alter table public.rp_academy_enrollments enable row level security;
alter table public.rp_academy_lesson_progress enable row level security;

drop policy if exists rp_academy_courses_admin on public.rp_academy_courses;
create policy rp_academy_courses_admin on public.rp_academy_courses
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
drop policy if exists rp_academy_courses_read on public.rp_academy_courses;
create policy rp_academy_courses_read on public.rp_academy_courses
  for select to authenticated
  using (status='published' or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));

drop policy if exists rp_academy_modules_admin on public.rp_academy_modules;
create policy rp_academy_modules_admin on public.rp_academy_modules
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
drop policy if exists rp_academy_modules_read on public.rp_academy_modules;
create policy rp_academy_modules_read on public.rp_academy_modules
  for select to authenticated
  using (exists (
    select 1 from public.rp_academy_courses c
    where c.id=rp_academy_modules.course_id
      and (c.status='published' or public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
  ));

drop policy if exists rp_academy_lessons_admin on public.rp_academy_lessons;
create policy rp_academy_lessons_admin on public.rp_academy_lessons
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
drop policy if exists rp_academy_lessons_read on public.rp_academy_lessons;
create policy rp_academy_lessons_read on public.rp_academy_lessons
  for select to authenticated
  using (
    (published=true and exists (
      select 1
      from public.rp_academy_modules m
      join public.rp_academy_courses c on c.id=m.course_id
      where m.id=rp_academy_lessons.module_id and c.status='published'
    ))
    or public.has_redplanet_role(array['administrator','platform_owner','department_manager'])
  );

drop policy if exists rp_academy_cohorts_admin on public.rp_academy_cohorts;
create policy rp_academy_cohorts_admin on public.rp_academy_cohorts
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
drop policy if exists rp_academy_cohorts_member_read on public.rp_academy_cohorts;
create policy rp_academy_cohorts_member_read on public.rp_academy_cohorts
  for select to authenticated
  using (
    status='open'
    or exists (
      select 1 from public.rp_academy_enrollments e
      where e.cohort_id=rp_academy_cohorts.id and e.user_id=(select auth.uid())
    )
  );

drop policy if exists rp_academy_enrollments_admin on public.rp_academy_enrollments;
create policy rp_academy_enrollments_admin on public.rp_academy_enrollments
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
drop policy if exists rp_academy_enrollments_member_read on public.rp_academy_enrollments;
create policy rp_academy_enrollments_member_read on public.rp_academy_enrollments
  for select to authenticated
  using (user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));

drop policy if exists rp_academy_progress_member_read on public.rp_academy_lesson_progress;
create policy rp_academy_progress_member_read on public.rp_academy_lesson_progress
  for select to authenticated
  using (user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
drop policy if exists rp_academy_progress_member_insert on public.rp_academy_lesson_progress;
create policy rp_academy_progress_member_insert on public.rp_academy_lesson_progress
  for insert to authenticated
  with check (user_id=(select auth.uid()));
drop policy if exists rp_academy_progress_member_update on public.rp_academy_lesson_progress;
create policy rp_academy_progress_member_update on public.rp_academy_lesson_progress
  for update to authenticated
  using (user_id=(select auth.uid()))
  with check (user_id=(select auth.uid()));

grant select, insert, update, delete on public.rp_academy_courses to authenticated;
grant select, insert, update, delete on public.rp_academy_modules to authenticated;
grant select, insert, update, delete on public.rp_academy_lessons to authenticated;
grant select, insert, update, delete on public.rp_academy_cohorts to authenticated;
grant select on public.rp_academy_enrollments to authenticated;
grant select, insert, update on public.rp_academy_lesson_progress to authenticated;

-- Enrol only the signed-in user, unless an authorized manager or server role acts.
create or replace function public.rp_academy_enroll(p_cohort_id uuid, p_user_id uuid)
returns public.rp_academy_enrollments
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_cohort public.rp_academy_cohorts;
  v_count integer;
  v_result public.rp_academy_enrollments;
begin
  if coalesce(auth.role(),'') <> 'service_role'
     and p_user_id is distinct from (select auth.uid())
     and not public.has_redplanet_role(array['administrator','platform_owner','department_manager']) then
    raise exception 'Cannot enroll another user' using errcode='42501';
  end if;
  select * into v_cohort
  from public.rp_academy_cohorts
  where id=p_cohort_id
  for update;
  if not found or v_cohort.status <> 'open' then
    raise exception 'Cohort is not open' using errcode='55000';
  end if;
  select count(*) into v_count
  from public.rp_academy_enrollments
  where cohort_id=p_cohort_id and status <> 'withdrawn';
  if v_count >= v_cohort.capacity then
    raise exception 'Cohort is full' using errcode='23514';
  end if;
  insert into public.rp_academy_enrollments(cohort_id,user_id)
  values(p_cohort_id,p_user_id)
  on conflict(cohort_id,user_id) do update set status='enrolled'
  returning * into v_result;
  return v_result;
end;
$function$;
revoke all on function public.rp_academy_enroll(uuid,uuid) from public, anon;
grant execute on function public.rp_academy_enroll(uuid,uuid) to authenticated, service_role;

-- 4. AI Studio / AI Teacher request quota ledger and service-only RPC.
create table if not exists public.rp_ai_usage_buckets (
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket_scope text not null check (bucket_scope in ('minute','day')),
  bucket_start timestamptz not null,
  request_count integer not null default 0,
  chars_total bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key(user_id,bucket_scope,bucket_start)
);
alter table public.rp_ai_usage_buckets enable row level security;
revoke all on public.rp_ai_usage_buckets from public, anon, authenticated;

create or replace function public.rp_ai_consume_quota(p_user_id uuid, p_request_chars integer)
returns table(allowed boolean, minute_count integer, day_count integer)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_minute integer;
  v_day integer;
  v_now timestamptz := date_trunc('minute',now());
  v_day_start timestamptz := date_trunc('day',now());
begin
  if coalesce(auth.role(),'') <> 'service_role' or p_user_id is null then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_request_chars < 0 or p_request_chars > 100000 then
    raise exception 'Invalid usage amount' using errcode='22023';
  end if;
  insert into public.rp_ai_usage_buckets(user_id,bucket_scope,bucket_start,request_count,chars_total)
  values(p_user_id,'minute',v_now,1,p_request_chars)
  on conflict(user_id,bucket_scope,bucket_start) do update
    set request_count=public.rp_ai_usage_buckets.request_count+1,
        chars_total=public.rp_ai_usage_buckets.chars_total+excluded.chars_total,
        updated_at=now()
    where public.rp_ai_usage_buckets.request_count < 12
  returning request_count into v_minute;
  if v_minute is null then
    raise exception 'AI minute quota exceeded' using errcode='P0001';
  end if;
  insert into public.rp_ai_usage_buckets(user_id,bucket_scope,bucket_start,request_count,chars_total)
  values(p_user_id,'day',v_day_start,1,p_request_chars)
  on conflict(user_id,bucket_scope,bucket_start) do update
    set request_count=public.rp_ai_usage_buckets.request_count+1,
        chars_total=public.rp_ai_usage_buckets.chars_total+excluded.chars_total,
        updated_at=now()
    where public.rp_ai_usage_buckets.request_count < 150
  returning request_count into v_day;
  if v_day is null then
    raise exception 'AI daily quota exceeded' using errcode='P0001';
  end if;
  return query select true,v_minute,v_day;
end;
$function$;
revoke all on function public.rp_ai_consume_quota(uuid,integer) from public, anon, authenticated;
grant execute on function public.rp_ai_consume_quota(uuid,integer) to service_role;

-- 5. Job application reviewer audit ledger and server-only transition RPC.
alter table public.rp_jobs
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null;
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
  on public.rp_job_application_reviews(application_id,created_at desc);
alter table public.rp_job_application_reviews enable row level security;
revoke all on public.rp_job_application_reviews from public, anon, authenticated;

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
as $function$
declare
  v_application public.rp_job_applications;
  v_previous_status text;
  v_allowed boolean;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  select exists(
    select 1 from public.user_roles ur
    where ur.user_id=p_actor_user_id
      and ur.role in ('administrator','platform_owner','jobs_reviewer')
  ) into v_allowed;
  if not v_allowed then
    raise exception 'Reviewer permission required' using errcode='42501';
  end if;
  if p_new_status not in ('viewed','shortlisted','interview','offered','rejected') then
    raise exception 'Unsupported review status' using errcode='22023';
  end if;
  select * into v_application
  from public.rp_job_applications
  where id=p_application_id
  for update;
  if not found then
    raise exception 'Application not found' using errcode='P0002';
  end if;
  if v_application.status not in ('submitted','viewed','shortlisted','interview') then
    raise exception 'This application is no longer reviewable' using errcode='55000';
  end if;
  if v_application.status='offered' and p_new_status <> 'offered' then
    raise exception 'An offer cannot be overwritten by this workflow' using errcode='55000';
  end if;
  v_previous_status := v_application.status;
  update public.rp_job_applications
    set status=p_new_status,updated_at=now()
    where id=p_application_id
    returning * into v_application;
  insert into public.rp_job_application_reviews(
    application_id,actor_user_id,previous_status,new_status,review_note
  ) values (
    p_application_id,p_actor_user_id,v_previous_status,p_new_status,
    nullif(left(coalesce(p_review_note,''),2000),'')
  );
  return v_application;
end;
$function$;
revoke all on function public.rp_review_job_application(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.rp_review_job_application(uuid,uuid,text,text) to service_role;

-- 6. Restrict SECURITY DEFINER helpers to the current signed-in user.
create or replace function public.can_access_research_project(target_project_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$
  select target_user_id=(select auth.uid()) and exists (
    select 1 from public.research_projects p
    where p.id=target_project_id and (
      p.owner_user_id=(select auth.uid())
      or exists(select 1 from public.research_project_members m
        where m.project_id=p.id and m.user_id=(select auth.uid()))
    )
  );
$function$;
create or replace function public.can_edit_research_project(target_project_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$
  select target_user_id=(select auth.uid()) and exists (
    select 1 from public.research_projects p
    where p.id=target_project_id and (
      p.owner_user_id=(select auth.uid())
      or exists(select 1 from public.research_project_members m
        where m.project_id=p.id and m.user_id=(select auth.uid()) and m.member_role='editor')
    )
  );
$function$;
create or replace function public.can_access_studio(target_studio_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$
  select target_user_id=(select auth.uid()) and exists (
    select 1 from public.studios s
    where s.id=target_studio_id and (
      s.owner_user_id=(select auth.uid())
      or exists(select 1 from public.studio_members sm
        where sm.studio_id=s.id and sm.user_id=(select auth.uid()))
    )
  );
$function$;
create or replace function public.can_manage_studio(target_studio_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $function$
  select target_user_id=(select auth.uid()) and exists (
    select 1 from public.studios s
    where s.id=target_studio_id and (
      s.owner_user_id=(select auth.uid())
      or exists(select 1 from public.studio_members sm
        where sm.studio_id=s.id and sm.user_id=(select auth.uid())
          and sm.studio_role in ('owner','manager'))
    )
  );
$function$;
revoke all on function public.can_access_research_project(uuid,uuid) from public, anon;
revoke all on function public.can_edit_research_project(uuid,uuid) from public, anon;
revoke all on function public.can_access_studio(uuid,uuid) from public, anon;
revoke all on function public.can_manage_studio(uuid,uuid) from public, anon;
grant execute on function public.can_access_research_project(uuid,uuid) to authenticated, service_role;
grant execute on function public.can_edit_research_project(uuid,uuid) to authenticated, service_role;
grant execute on function public.can_access_studio(uuid,uuid) to authenticated, service_role;
grant execute on function public.can_manage_studio(uuid,uuid) to authenticated, service_role;

-- 7. Published TV catalogue is public; management remains producer/admin only.
drop policy if exists published_tv_read on public.tv_channels;
create policy published_tv_read on public.tv_channels
  for select to anon, authenticated using (status='published');
drop policy if exists tv_staff_manage_channels on public.tv_channels;
create policy tv_staff_manage_channels on public.tv_channels
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','tv_producer']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','tv_producer']));
drop policy if exists published_programs_read on public.tv_programs;
create policy published_programs_read on public.tv_programs
  for select to anon, authenticated using (status='published');
drop policy if exists tv_staff_manage_programs on public.tv_programs;
create policy tv_staff_manage_programs on public.tv_programs
  for all to authenticated
  using (public.has_redplanet_role(array['administrator','platform_owner','tv_producer']))
  with check (public.has_redplanet_role(array['administrator','platform_owner','tv_producer']));
grant select on public.tv_channels, public.tv_programs to anon, authenticated;
grant select on public.news_articles, public.social_platform_catalog to anon, authenticated;

-- 8. Server-side service-role access for the API layer. No service key is exposed
-- to browsers; RLS remains enabled on user-facing and private tables.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

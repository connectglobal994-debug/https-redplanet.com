-- Red Planet Academy learning foundation.
-- The cohort size is configurable; the initial 12-seat intake is a cohort setting,
-- not a platform-wide limit.

create table if not exists public.rp_academy_courses (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check (char_length(code) between 2 and 60),
 title text not null check (char_length(title) between 3 and 180),
 description text not null default '',
 level text not null default 'foundation' check(level in ('foundation','intermediate','advanced')),
 status text not null default 'draft' check(status in ('draft','published','archived')),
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
 unique(course_id,sort_order)
);

create table if not exists public.rp_academy_lessons (
 id uuid primary key default gen_random_uuid(),
 module_id uuid not null references public.rp_academy_modules(id) on delete cascade,
 title text not null check (char_length(title) between 2 and 180),
 lesson_type text not null default 'reading' check(lesson_type in ('reading','video','exercise','resource','live_session')),
 content text not null default '',
 resource_url text,
 sort_order integer not null default 0,
 estimated_minutes integer not null default 10 check(estimated_minutes between 1 and 600),
 published boolean not null default false,
 created_at timestamptz not null default now(),
 unique(module_id,sort_order)
);

create table if not exists public.rp_academy_cohorts (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(name) between 2 and 120),
 course_id uuid references public.rp_academy_courses(id) on delete set null,
 capacity integer not null default 12 check(capacity between 1 and 500),
 status text not null default 'planned' check(status in ('planned','open','active','completed','cancelled')),
 starts_at timestamptz,
 ends_at timestamptz,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 check(ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists public.rp_academy_enrollments (
 id uuid primary key default gen_random_uuid(),
 cohort_id uuid not null references public.rp_academy_cohorts(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'enrolled' check(status in ('enrolled','active','completed','withdrawn')),
 enrolled_at timestamptz not null default now(),
 completed_at timestamptz,
 unique(cohort_id,user_id)
);

create table if not exists public.rp_academy_lesson_progress (
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.rp_academy_lessons(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'not_started' check(status in ('not_started','in_progress','completed')),
 completed_at timestamptz,
 updated_at timestamptz not null default now(),
 unique(lesson_id,user_id)
);

create index if not exists rp_academy_modules_course_idx on public.rp_academy_modules(course_id,sort_order);
create index if not exists rp_academy_lessons_module_idx on public.rp_academy_lessons(module_id,sort_order);
create index if not exists rp_academy_enrollments_user_idx on public.rp_academy_enrollments(user_id,status);
create index if not exists rp_academy_progress_user_idx on public.rp_academy_lesson_progress(user_id,status);

alter table public.rp_academy_courses enable row level security;
alter table public.rp_academy_modules enable row level security;
alter table public.rp_academy_lessons enable row level security;
alter table public.rp_academy_cohorts enable row level security;
alter table public.rp_academy_enrollments enable row level security;
alter table public.rp_academy_lesson_progress enable row level security;

create policy rp_academy_courses_read on public.rp_academy_courses
 for select to authenticated using(status='published' or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
create policy rp_academy_courses_admin on public.rp_academy_courses
 for all to authenticated using(public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
 with check(public.has_redplanet_role(array['administrator','platform_owner','department_manager']));

create policy rp_academy_modules_read on public.rp_academy_modules
 for select to authenticated using(exists(select 1 from public.rp_academy_courses c where c.id=course_id and (c.status='published' or public.has_redplanet_role(array['administrator','platform_owner','department_manager']))));
create policy rp_academy_modules_admin on public.rp_academy_modules
 for all to authenticated using(public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
 with check(public.has_redplanet_role(array['administrator','platform_owner','department_manager']));

create policy rp_academy_lessons_read on public.rp_academy_lessons
 for select to authenticated using(published=true or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
create policy rp_academy_lessons_admin on public.rp_academy_lessons
 for all to authenticated using(public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
 with check(public.has_redplanet_role(array['administrator','platform_owner','department_manager']));

create policy rp_academy_cohorts_admin on public.rp_academy_cohorts
 for all to authenticated using(public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
 with check(public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
create policy rp_academy_cohorts_member_read on public.rp_academy_cohorts
 for select to authenticated using(exists(select 1 from public.rp_academy_enrollments e where e.cohort_id=id and e.user_id=(select auth.uid())));

create policy rp_academy_enrollments_member_read on public.rp_academy_enrollments
 for select to authenticated using(user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
create policy rp_academy_enrollments_admin on public.rp_academy_enrollments
 for all to authenticated using(public.has_redplanet_role(array['administrator','platform_owner','department_manager']))
 with check(public.has_redplanet_role(array['administrator','platform_owner','department_manager']));

create policy rp_academy_progress_member_read on public.rp_academy_lesson_progress
 for select to authenticated using(user_id=(select auth.uid()) or public.has_redplanet_role(array['administrator','platform_owner','department_manager']));
create policy rp_academy_progress_member_insert on public.rp_academy_lesson_progress
 for insert to authenticated with check(user_id=(select auth.uid()));
create policy rp_academy_progress_member_update on public.rp_academy_lesson_progress
 for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

revoke all on public.rp_academy_courses,public.rp_academy_modules,public.rp_academy_lessons,
 public.rp_academy_cohorts,public.rp_academy_enrollments,public.rp_academy_lesson_progress from anon,authenticated;
grant select,insert,update,delete on public.rp_academy_courses,public.rp_academy_modules,public.rp_academy_lessons to authenticated;
grant select,insert,update,delete on public.rp_academy_cohorts,public.rp_academy_enrollments to authenticated;
grant select,insert,update on public.rp_academy_lesson_progress to authenticated;
grant all on public.rp_academy_courses,public.rp_academy_modules,public.rp_academy_lessons,
 public.rp_academy_cohorts,public.rp_academy_enrollments,public.rp_academy_lesson_progress to service_role;

create or replace function public.rp_academy_enroll(p_cohort_id uuid,p_user_id uuid)
returns public.rp_academy_enrollments
language plpgsql security definer set search_path=''
as $$
declare v_cohort public.rp_academy_cohorts; v_count integer; v_result public.rp_academy_enrollments;
begin
 if p_user_id <> auth.uid() and not public.has_redplanet_role(array['administrator','platform_owner','department_manager']) then
   raise exception 'Cannot enroll another user' using errcode='42501';
 end if;
 select * into v_cohort from public.rp_academy_cohorts where id=p_cohort_id for update;
 if not found or v_cohort.status <> 'open' then raise exception 'Cohort is not open' using errcode='55000'; end if;
 select count(*) into v_count from public.rp_academy_enrollments where cohort_id=p_cohort_id and status <> 'withdrawn';
 if v_count >= v_cohort.capacity then raise exception 'Cohort is full' using errcode='23514'; end if;
 insert into public.rp_academy_enrollments(cohort_id,user_id)
 values(p_cohort_id,p_user_id)
 on conflict(cohort_id,user_id) do update set status='enrolled'
 returning * into v_result;
 return v_result;
end;
$$;
revoke all on function public.rp_academy_enroll(uuid,uuid) from public,anon;
grant execute on function public.rp_academy_enroll(uuid,uuid) to authenticated;

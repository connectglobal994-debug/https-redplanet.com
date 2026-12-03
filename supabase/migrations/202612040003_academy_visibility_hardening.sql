-- Tighten Academy visibility: a published lesson is readable only when its parent course is published.
drop policy if exists rp_academy_lessons_read on public.rp_academy_lessons;
create policy rp_academy_lessons_read on public.rp_academy_lessons
 for select to authenticated using (
   exists (
     select 1 from public.rp_academy_modules m
     join public.rp_academy_courses c on c.id=m.course_id
     where m.id=module_id and c.status='published' and published=true
   )
   or public.has_redplanet_role(array['administrator','platform_owner','department_manager'])
 );

-- Enrolled learners may see the cohort's basic details; open cohorts are discoverable for enrollment.
drop policy if exists rp_academy_cohorts_member_read on public.rp_academy_cohorts;
create policy rp_academy_cohorts_member_read on public.rp_academy_cohorts
 for select to authenticated using (
   status='open'
   or exists(select 1 from public.rp_academy_enrollments e where e.cohort_id=id and e.user_id=(select auth.uid()))
 );

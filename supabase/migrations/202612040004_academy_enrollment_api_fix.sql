-- Service-role API calls are authenticated at the application layer and pass the verified user id.
-- Direct authenticated calls remain restricted to self-enrollment unless the caller is an Academy manager.
create or replace function public.rp_academy_enroll(p_cohort_id uuid,p_user_id uuid)
returns public.rp_academy_enrollments
language plpgsql security definer set search_path=''
as $$
declare
 v_cohort public.rp_academy_cohorts;
 v_count integer;
 v_result public.rp_academy_enrollments;
begin
 if coalesce(auth.role(),'') <> 'service_role'
    and p_user_id <> auth.uid()
    and not public.has_redplanet_role(array['administrator','platform_owner','department_manager']) then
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
revoke all on function public.rp_academy_enroll(uuid,uuid) from public,anon,authenticated;
grant execute on function public.rp_academy_enroll(uuid,uuid) to service_role,authenticated;

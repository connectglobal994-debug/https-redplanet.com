-- Restrict SECURITY DEFINER access helpers to the signed-in caller.
-- RLS policies already pass auth.uid(); this prevents direct RPC probes about other users.
-- Applied to the Red Planet development Supabase project as version 20261204055302.

create or replace function public.can_access_research_project(target_project_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select target_user_id = (select auth.uid()) and exists(
   select 1 from public.research_projects p
   where p.id=target_project_id and (
     p.owner_user_id=(select auth.uid())
     or exists(select 1 from public.research_project_members m where m.project_id=p.id and m.user_id=(select auth.uid()))
   )
 );
$$;

create or replace function public.can_edit_research_project(target_project_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select target_user_id = (select auth.uid()) and exists(
   select 1 from public.research_projects p
   where p.id=target_project_id and (
     p.owner_user_id=(select auth.uid())
     or exists(select 1 from public.research_project_members m
       where m.project_id=p.id and m.user_id=(select auth.uid()) and m.member_role='editor')
   )
 );
$$;

create or replace function public.can_access_studio(target_studio_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select target_user_id = (select auth.uid()) and exists(
   select 1 from public.studios s
   where s.id=target_studio_id and (
     s.owner_user_id=(select auth.uid())
     or exists(select 1 from public.studio_members sm
       where sm.studio_id=s.id and sm.user_id=(select auth.uid()))
   )
 );
$$;

create or replace function public.can_manage_studio(target_studio_id uuid, target_user_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select target_user_id = (select auth.uid()) and exists(
   select 1 from public.studios s
   where s.id=target_studio_id and (
     s.owner_user_id=(select auth.uid())
     or exists(select 1 from public.studio_members sm
       where sm.studio_id=s.id and sm.user_id=(select auth.uid())
         and sm.studio_role in ('owner','manager'))
   )
 );
$$;

revoke all on function public.can_access_research_project(uuid,uuid) from public,anon;
revoke all on function public.can_edit_research_project(uuid,uuid) from public,anon;
revoke all on function public.can_access_studio(uuid,uuid) from public,anon;
revoke all on function public.can_manage_studio(uuid,uuid) from public,anon;
grant execute on function public.can_access_research_project(uuid,uuid) to authenticated,service_role;
grant execute on function public.can_edit_research_project(uuid,uuid) to authenticated,service_role;
grant execute on function public.can_access_studio(uuid,uuid) to authenticated,service_role;
grant execute on function public.can_manage_studio(uuid,uuid) to authenticated,service_role;

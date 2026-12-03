-- Align the role catalog with roles already required by reviewer and Academy workflows.
-- The original core schema's CHECK constraint omitted these later application roles.
alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check
check (role in (
 'member','artist','producer','label','collaborator','editor','moderator',
 'finance_operator','administrator','platform_owner','department_manager',
 'jobs_reviewer'
));

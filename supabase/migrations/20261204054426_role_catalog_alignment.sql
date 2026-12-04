-- Preserve the complete operational role catalog and add the job reviewer role.
-- The previous narrow role check would have removed TV, studio, support, marketing,
-- research and social roles already introduced by the unified platform migration.
alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles add constraint user_roles_role_check check (role in (
 'member','artist','producer','label','collaborator','editor','moderator',
 'finance_operator','administrator','platform_owner','department_manager',
 'studio_owner','studio_manager','tv_producer','jobs_reviewer','support_agent',
 'marketing_manager','research_manager','social_manager'
));

-- Read-only inventory before 20261204153723. No names, tokens or emails.
with teams as (select id from public.libraries where kind='team'),
team_people as (select m.* from public.library_members m join teams t on t.id=m.library_id),
team_projects as (select p.* from public.projects p join teams t on t.id=p.library_id),
team_lists as (select s.* from public.setlists s join teams t on t.id=s.library_id)
select 'legacy team role' as grant_type,count(*) from team_people where role='setlist_manager'
union all select 'pending legacy invitation',count(*) from public.team_invites i join teams t on t.id=i.library_id
 where i.role='setlist_manager' and i.revoked_at is null and i.accepted_at is null
union all select 'legacy setlist assignment',count(*) from public.setlist_editor_assignments a join teams t on t.id=a.library_id
union all select 'non-admin project creator',count(*) from team_projects p join team_people m on m.library_id=p.library_id and m.user_id=p.created_by
 where m.role in ('editor','setlist_manager')
union all select 'non-admin setlist creator',count(*) from team_lists s join team_people m on m.library_id=s.library_id and m.user_id=s.created_by
 where m.role in ('editor','setlist_manager')
union all select 'explicit project manager',count(*) from public.user_project_memberships pm join team_projects p on p.id=pm.project_id where pm.role='manager'
union all select 'explicit setlist manager',count(*) from public.user_setlist_memberships sm join team_lists s on s.id=sm.setlist_id where sm.role='manager'
union all select 'overlap with project manager',count(*) from public.user_setlist_memberships sm join team_lists s on s.id=sm.setlist_id
 join public.user_project_memberships pm on pm.project_id=s.project_id and pm.user_id=sm.user_id where sm.role='manager' and pm.role='manager'
union all select 'project manager covered by administrator',count(*) from public.user_project_memberships pm join team_projects p on p.id=pm.project_id
 join team_people m on m.library_id=p.library_id and m.user_id=pm.user_id where pm.role='manager' and m.role in ('owner','admin')
union all select 'setlist manager covered by administrator',count(*) from public.user_setlist_memberships sm join team_lists s on s.id=sm.setlist_id
 join team_people m on m.library_id=s.library_id and m.user_id=sm.user_id where sm.role='manager' and m.role in ('owner','admin');

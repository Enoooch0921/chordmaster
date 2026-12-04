-- Starts on 26.12.5. The historical fixture includes responsibilities that only
-- existed via creators/assignments and an old shared manager with a viewer grant.
begin;
create function pg_temp.role_user(n integer) returns uuid language sql immutable as $$
 select ('26126700-1000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.assert_upgrade(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Role upgrade: %',reason; end if; end $$;
insert into auth.users(id,email) select pg_temp.role_user(n),'migration'||n||'@example.invalid' from generate_series(1,5)n;
insert into public.libraries(id,name,kind,owner_user_id) values('upgrade-team','Upgrade','team',pg_temp.role_user(1));
insert into public.library_members(library_id,user_id,role) values
 ('upgrade-team',pg_temp.role_user(1),'owner'),('upgrade-team',pg_temp.role_user(2),'editor'),
 ('upgrade-team',pg_temp.role_user(3),'setlist_manager'),('upgrade-team',pg_temp.role_user(4),'viewer'),
 ('upgrade-team',pg_temp.role_user(5),'admin') on conflict do nothing;
insert into public.projects(id,library_id,name,created_by,updated_by) values
 ('upgrade-project','upgrade-team','Project','26126700-1000-4000-8000-000000000002','26126700-1000-4000-8000-000000000002');
insert into public.setlists(id,library_id,name,display_mode,project_id,created_by,updated_by)
values('upgrade-list','upgrade-team','List','chord-fixed-key','upgrade-project',pg_temp.role_user(1),pg_temp.role_user(1)),
 ('upgrade-standalone','upgrade-team','Standalone','chord-fixed-key',null,pg_temp.role_user(3),pg_temp.role_user(3));
insert into public.setlist_editor_assignments(setlist_id,library_id,user_id,assigned_by) values
 ('upgrade-list','upgrade-team',pg_temp.role_user(3),pg_temp.role_user(1));
insert into public.user_setlist_memberships(setlist_id,user_id,role) values
 ('upgrade-list',pg_temp.role_user(2),'manager'),('upgrade-list',pg_temp.role_user(5),'manager'),
 ('upgrade-standalone',pg_temp.role_user(4),'viewer');
insert into public.team_invites(library_id,email,role,token,invited_by) values
 ('upgrade-team','later@example.invalid','setlist_manager','upgrade-only-fixture',pg_temp.role_user(1));
\ir ../migrations/20261204153723_independent_team_management_roles.sql
select pg_temp.assert_upgrade(exists(select 1 from public.user_project_memberships where project_id='upgrade-project'
 and user_id=pg_temp.role_user(2) and role='manager' and manager_only),'project creator scope preserved');
select pg_temp.assert_upgrade(exists(select 1 from public.user_setlist_memberships where setlist_id='upgrade-list' and user_id=pg_temp.role_user(2)
 and role='viewer' and not manager_only),'subordinate old manager normalized with underlying legacy read retained');
select pg_temp.assert_upgrade((select count(*)=2 from public.user_setlist_memberships where role='manager' and manager_only and user_id=pg_temp.role_user(3))
 and exists(select 1 from public.library_members where library_id='upgrade-team' and user_id=pg_temp.role_user(3) and role='viewer'),
 'legacy team role, creator and assignment convert to explicit independent rights');
select pg_temp.assert_upgrade(exists(select 1 from public.user_setlist_memberships where setlist_id='upgrade-list' and user_id=pg_temp.role_user(5) and role='viewer')
 and not exists(select 1 from public.setlist_editor_assignments) and exists(select 1 from public.team_invites where token='upgrade-only-fixture' and role='viewer'),
 'administrator overlap and pending invitation normalized');
select pg_temp.assert_upgrade((select count(*)=8 from chordmaster_private.team_scope_migration_journal) and
 not has_table_privilege('authenticated','chordmaster_private.team_scope_migration_journal','SELECT') and
 not has_table_privilege('anon','chordmaster_private.team_scope_migration_journal','SELECT'),
 'journal retains only affected grants and exposes no profile data');
set local chordmaster.reverting_role_migration='20261204153723';
\ir ../maintenance/restore_independent_team_role_grants.sql
select pg_temp.assert_upgrade(not exists(select 1 from public.user_project_memberships where project_id='upgrade-project')
 and (select count(*)=3 from public.user_setlist_memberships where setlist_id in ('upgrade-list','upgrade-standalone'))
 and (select count(*)=2 from public.user_setlist_memberships where setlist_id='upgrade-list' and role='manager'),
 'rollback restores original project and setlist memberships including administrator overlap');
select pg_temp.assert_upgrade(exists(select 1 from public.library_members where library_id='upgrade-team' and user_id=pg_temp.role_user(3) and role='setlist_manager')
 and exists(select 1 from public.setlist_editor_assignments where setlist_id='upgrade-list' and user_id=pg_temp.role_user(3))
 and exists(select 1 from public.team_invites where token='upgrade-only-fixture' and role='setlist_manager'),
 'rollback restores legacy assignments, team roles and pending invites');
rollback;

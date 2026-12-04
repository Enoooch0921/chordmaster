begin;
create function pg_temp.account(n integer) returns uuid language sql immutable as $$
 select ('26126000-2000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.sign_in(n integer) returns void language sql as $$
 select set_config('request.jwt.claim.sub',pg_temp.account(n)::text,true)
$$;
create function pg_temp.check_role(ok boolean,reason text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Team-role regression: %',reason; end if; end $$;
create function pg_temp.denied(cmd text) returns void language plpgsql as $$
begin
 begin execute cmd; exception when insufficient_privilege or invalid_parameter_value then return; end;
 raise exception 'Unexpected authorization: %',cmd;
end $$;
insert into auth.users(id,email) select pg_temp.account(n),'role'||n||'@example.invalid' from generate_series(1,10) n;
insert into public.profiles(id,email,display_name)
select pg_temp.account(n),'role'||n||'@example.invalid','Person '||n from generate_series(1,10) n on conflict(id) do update set display_name=excluded.display_name;
insert into public.libraries(id,name,kind,owner_user_id) values('role-lib','Team','team',pg_temp.account(1)),('role-other','Other','team',pg_temp.account(9));
insert into public.library_members(library_id,user_id,role)
select 'role-lib',pg_temp.account(n),case n when 1 then 'owner' when 2 then 'admin' when 3 then 'editor' else 'viewer' end
from generate_series(1,6) n on conflict do nothing;
insert into public.library_members(library_id,user_id,role) values('role-other',pg_temp.account(9),'owner') on conflict do nothing;
insert into public.projects(id,library_id,name,created_by,updated_by)
values('role-P','role-lib','P',pg_temp.account(3),pg_temp.account(3)),('role-Q','role-lib','Q',pg_temp.account(1),pg_temp.account(1)),
 ('role-R','role-other','R',pg_temp.account(9),pg_temp.account(9));
insert into public.setlists(id,library_id,name,display_mode,project_id,created_by,updated_by)
values('role-A','role-lib','A','chord-fixed-key','role-P',pg_temp.account(3),pg_temp.account(3)),
 ('role-B','role-lib','B','chord-fixed-key','role-P',pg_temp.account(1),pg_temp.account(1)),
 ('role-C','role-lib','C','chord-fixed-key','role-Q',pg_temp.account(1),pg_temp.account(1)),
 ('role-D','role-lib','Standalone','chord-fixed-key',null,pg_temp.account(1),pg_temp.account(1)),
 ('role-E','role-other','E','chord-fixed-key','role-R',pg_temp.account(9),pg_temp.account(9));
insert into public.user_setlist_memberships(setlist_id,user_id,role) values
 ('role-A',pg_temp.account(7),'viewer'),('role-B',pg_temp.account(8),'viewer'),('role-C',pg_temp.account(10),'viewer');
insert into public.share_links(resource_type,resource_id,token,created_by)
values('setlist','role-D','read-invite',pg_temp.account(1));
set local role authenticated;
select pg_temp.sign_in(3);
select pg_temp.check_role(public.can_edit_library_content('role-lib') and not public.can_create_setlist('role-lib')
 and not public.can_write_project('role-P') and not public.can_write_setlist('role-A'), 'catalogue manager is independent even as record creator');
select pg_temp.denied($q$select public.reorder_workspace_setlist('role-A','[]','[]')$q$);
select pg_temp.check_role(public.get_my_team_management_scope('role-lib')='{"projects":[],"setlists":[]}' and
 public.get_my_team_management_scope('role-other') is null,'own scope does not leak other libraries');
select pg_temp.sign_in(2);
select public.appoint_setlist_manager('role-A',pg_temp.account(3)),public.appoint_setlist_manager('role-C',pg_temp.account(3));
select public.appoint_setlist_manager('role-A',pg_temp.account(7));
select public.appoint_setlist_manager('role-D',pg_temp.account(4));
select public.appoint_project_manager('role-P',pg_temp.account(3));
select public.appoint_project_manager('role-P',pg_temp.account(7));
select pg_temp.denied($q$select public.appoint_setlist_manager('role-A',pg_temp.account(3))$q$);
select pg_temp.denied($q$select public.appoint_project_manager('role-P',pg_temp.account(2))$q$);
select pg_temp.denied($q$select public.appoint_setlist_manager('role-A',pg_temp.account(9))$q$);
select pg_temp.denied($q$select public.appoint_setlist_manager('role-E',pg_temp.account(3))$q$);
select pg_temp.denied($q$select public.update_team_member_role('role-lib',pg_temp.account(5),'setlist_manager')$q$);
select pg_temp.check_role(public.get_team_management('role-lib')->'members' @> jsonb_build_array(jsonb_build_object(
 'userId',pg_temp.account(3),'role','editor','scope','{"projects":[{"id":"role-P"}],"setlists":[{"id":"role-A","access":"project"},{"id":"role-B","access":"project"},{"id":"role-C","access":"assigned"}]}'::jsonb)),
 'admin sees overlapping independent catalogue, project and separate direct setlist grant');
select pg_temp.sign_in(3);
select pg_temp.check_role(not exists(select 1 from public.user_setlist_memberships where setlist_id='role-A' and user_id=auth.uid())
 and public.get_shared_manager_scope('setlist','role-A')='project' and public.get_shared_manager_scope('setlist','role-C')='setlist',
 'project promotion physically removes purely appointed child rights, preserves a different project');
select pg_temp.check_role(public.get_my_team_management_scope('role-lib') @> '{"projects":[{"id":"role-P"}],"setlists":[{"id":"role-C","access":"assigned"}]}',
 'self scope matches administrative scope');
select public.appoint_setlist_manager('role-A',pg_temp.account(5));
select public.appoint_setlist_manager('role-A',pg_temp.account(6));
select pg_temp.check_role(public.get_share_member_roster('setlist','role-A') @> jsonb_build_object('canAppointSetlistManagers',true,'participants',
 jsonb_build_array(jsonb_build_object('userId',pg_temp.account(5),'email','','role','manager'),jsonb_build_object('userId',pg_temp.account(6),'email','','role','manager'))),
 'two direct managers identifiable for revocation, without contact details');
select pg_temp.denied($q$select public.appoint_setlist_manager('role-C',pg_temp.account(5))$q$);
select pg_temp.denied($q$select public.revoke_scoped_manager('project','role-P',pg_temp.account(7))$q$);
select pg_temp.sign_in(7);
select pg_temp.check_role(exists(select 1 from public.user_setlist_memberships where user_id=auth.uid() and setlist_id='role-A' and role='viewer'),
 'prior independently shared read survives project promotion');
select pg_temp.check_role(not (public.list_setlist_manager_candidates('role-B') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.account(4))))
 and public.list_setlist_manager_candidates('role-B') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.account(8)))
 and not (public.list_setlist_manager_candidates('role-B') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.account(10)))),
 'external project manager may select their project participants only');
select pg_temp.denied($q$select public.appoint_setlist_manager('role-B',pg_temp.account(4))$q$);
select pg_temp.sign_in(5);
select pg_temp.check_role(public.get_share_member_roster('setlist','role-A') @> '{"canAppointSetlistManagers":false,"canManageMembers":false}'
 and not public.can_edit_library_content('role-lib') and not public.can_write_setlist('role-A'),'setlist-only manager sees own roster, cannot edit source or raw data');
select pg_temp.denied($q$select public.list_setlist_manager_candidates('role-A')$q$);
select pg_temp.denied($q$select public.get_share_member_roster('project','role-P')$q$);
select pg_temp.sign_in(4);
select public.join_shared_setlist('read-invite');
select pg_temp.sign_in(2);
select public.revoke_scoped_manager('setlist','role-D',pg_temp.account(4));
select public.update_team_member_role('role-lib',pg_temp.account(3),'viewer');
select public.revoke_scoped_manager('project','role-P',pg_temp.account(3));
select pg_temp.sign_in(3);
select pg_temp.check_role(public.get_shared_manager_scope('setlist','role-A') is null and public.get_shared_manager_scope('setlist','role-B') is null
 and public.get_shared_manager_scope('setlist','role-C')='setlist' and not public.can_edit_library_content('role-lib'),'project revoke removes only inherited access; no resurrection');
select pg_temp.sign_in(4);
select pg_temp.check_role(exists(select 1 from public.user_setlist_memberships where user_id=auth.uid() and setlist_id='role-D' and role='viewer'),
 'independent viewer link accepted after appointment survives release');
select pg_temp.sign_in(1);
select public.update_team_member_role('role-lib',pg_temp.account(3),'admin');
select pg_temp.sign_in(3);
select pg_temp.check_role(public.get_admin_resource_library('setlist','role-B')='role-lib'
 and not exists(select 1 from public.user_setlist_memberships where user_id=auth.uid() and role='manager')
 and public.can_write_setlist('role-A') and public.can_edit_library_content('role-lib'),
 'team administrator supersedes lower assignments for that team');
select pg_temp.sign_in(1);
select public.update_team_member_role('role-lib',pg_temp.account(3),'viewer');
select pg_temp.sign_in(3);
select pg_temp.check_role(public.get_shared_manager_scope('setlist','role-C') is null,'administrator demotion does not resurrect old appointments');
-- Normal new-account setup writes the personal library and then its own owner
-- membership under RLS, exactly as the browser does.
select pg_temp.sign_in(4);
insert into public.libraries(id,name,kind,owner_user_id) values('role-personal','Personal','personal',auth.uid());
insert into public.library_members(library_id,user_id,role) values('role-personal',auth.uid(),'owner');
select pg_temp.check_role(public.can_create_setlist('role-personal') and public.can_edit_library_content('role-personal'),
 'self-owned raw member bootstrap authorizes personal workspace');
insert into public.projects(id,library_id,name,created_by,updated_by) values('role-personal-P','role-personal','My Project',auth.uid(),auth.uid());
insert into public.setlists(id,library_id,name,display_mode,project_id,created_by,updated_by)
 values('role-personal-S','role-personal','My Sunday','chord-fixed-key','role-personal-P',auth.uid(),auth.uid());
insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
 values('role-personal-song','role-personal','My Song','{"id":"role-personal-song","title":"My Song","sections":[]}',auth.uid(),auth.uid());
insert into public.setlist_songs(id,setlist_id,song_id,order_index) values
 ('role-entry-1','role-personal-S','role-personal-song',0),('role-entry-2','role-personal-S','role-personal-song',1);
select public.reorder_workspace_setlist('role-personal-S','["role-entry-1","role-entry-2"]','["role-entry-2","role-entry-1"]');
select pg_temp.check_role((select order_index=0 from public.setlist_songs where id='role-entry-2'),'owner can reorder own songs');
reset role;
insert into public.user_project_memberships(user_id,project_id) values(pg_temp.account(10),'role-personal-P');
insert into public.user_setlist_memberships(user_id,setlist_id) values(pg_temp.account(10),'role-personal-S');
set local role authenticated;
select public.set_project_member_role('role-personal-P',pg_temp.account(10),'manager');
select public.set_setlist_member_role('role-personal-S',pg_temp.account(10),'manager');
select pg_temp.check_role(public.get_share_member_roster('setlist','role-personal-S') @> '{"participants":[{"role":"manager","sources":[{"kind":"project","role":"manager"},{"kind":"setlist","role":"manager"}]}]}',
 'personal owner can set both existing direct sharing roles');
select set_config('role_fixture.trashed',public.trash_workspace_resource('role-personal','setlist','role-personal-S','{"name":"My Sunday"}')::text,true);
select public.restore_workspace_resource(current_setting('role_fixture.trashed')::uuid);
select pg_temp.check_role((select count(*)=2 and min(order_index) filter(where id='role-entry-2')=0 from public.setlist_songs where setlist_id='role-personal-S')
 and public.get_share_member_roster('setlist','role-personal-S') @> '{"participants":[{"sources":[{"kind":"setlist","role":"manager"}]}]}',
 'owner restores entries, order and personal setlist manager');
select set_config('role_fixture.trashed',public.trash_workspace_resource('role-personal','project','role-personal-P','{"name":"My Project","archived":false}')::text,true);
select public.restore_workspace_resource(current_setting('role_fixture.trashed')::uuid);
select pg_temp.check_role((select project_id='role-personal-P' from public.setlists where id='role-personal-S') and
 public.get_share_member_roster('project','role-personal-P') @> '{"participants":[{"sources":[{"kind":"project","role":"manager"}]}]}',
 'owner restores project, grouping and personal project manager');
rollback;

begin;
create function pg_temp.who(n int) returns uuid language sql immutable as $$
 select ('26080000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.login(n int) returns void language sql as $$
 select set_config('request.jwt.claim.sub',pg_temp.who(n)::text,true)
$$;
create function pg_temp.check(ok boolean,description text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Tester directory: %',description; end if; end $$;
create function pg_temp.denied(cmd text,code text default '42501') returns void language plpgsql as $$
begin
 begin execute cmd; exception when others then if sqlstate=code then return; end if; raise; end;
 raise exception 'Unexpected success: %',cmd;
end $$;
insert into auth.users(id,email) select pg_temp.who(n),'observer'||n||'@example.invalid' from generate_series(1,10) n;
insert into public.profiles(id,email,display_name) select pg_temp.who(n),'observer'||n||'@example.invalid',
 case when n=5 then 'private-address@example.invalid' else 'Person '||n end from generate_series(1,10)n on conflict(id) do update set display_name=excluded.display_name;
insert into public.libraries(id,name,kind,owner_user_id) values
 ('obs-live','Official','team',pg_temp.who(1)),('obs-sandbox','Sandbox','team',pg_temp.who(2)),('other-sandbox','Sandbox 2','team',pg_temp.who(10)),
 ('obs-foreign','Foreign Team','team',pg_temp.who(6));
insert into public.library_members(library_id,user_id,role) values
 ('obs-live',pg_temp.who(1),'owner'),('obs-live',pg_temp.who(2),'viewer'),('obs-live',pg_temp.who(3),'admin'),
 ('obs-live',pg_temp.who(4),'editor'),('obs-live',pg_temp.who(5),'viewer'),('obs-live',pg_temp.who(10),'viewer'),
 ('obs-sandbox',pg_temp.who(2),'owner'),('other-sandbox',pg_temp.who(10),'owner'),('obs-foreign',pg_temp.who(6),'owner');
insert into public.projects(id,library_id,name,created_by,updated_by) values
 ('obs-project','obs-live','Event',pg_temp.who(1),pg_temp.who(1)),('obs-foreign-project','obs-foreign','Foreign Event',pg_temp.who(6),pg_temp.who(6));
insert into public.setlists(id,library_id,project_id,name,display_mode,created_by,updated_by) values
 ('obs-set','obs-live','obs-project','Service','chord-fixed-key',pg_temp.who(1),pg_temp.who(1));
insert into public.user_project_memberships(user_id,project_id,role) values
 (pg_temp.who(7),'obs-project','manager'),(pg_temp.who(5),'obs-project','viewer');
insert into public.user_setlist_memberships(user_id,setlist_id,role) values(pg_temp.who(7),'obs-set','viewer'),(pg_temp.who(8),'obs-set','manager');
insert into public.team_invites(library_id,email,role,token,invited_by) values
 ('obs-live','observer9@example.invalid','viewer','owner-invite-secret',pg_temp.who(1)),
 ('obs-live','observer7@example.invalid','viewer','known-invite-secret',pg_temp.who(1)),('obs-foreign','elsewhere@example.invalid','editor','foreign-invite-secret',pg_temp.who(6));
insert into public.share_links(resource_type,resource_id,token,created_by) values('setlist','obs-set','private-share-secret',pg_temp.who(1));
-- This tester already knows one ordinary team member through an independent personal share.
insert into public.libraries(id,name,kind,owner_user_id) values('obs-personal','Personal','personal',pg_temp.who(2));
insert into public.library_members(library_id,user_id,role) values('obs-personal',pg_temp.who(2),'owner');
insert into public.setlists(id,library_id,name,display_mode,created_by,updated_by) values('personal-contact','obs-personal','Personal list','chord-fixed-key',pg_temp.who(2),pg_temp.who(2));
insert into public.user_setlist_memberships(user_id,setlist_id,role) values(pg_temp.who(4),'personal-contact','viewer');
select chordmaster_private.designate_team_tester('obs-live',pg_temp.who(2),'obs-sandbox');
select chordmaster_private.designate_team_tester('obs-live',pg_temp.who(10),'other-sandbox');
set local role authenticated;
select pg_temp.login(1);
select set_config('fixture.designated',(select r->>'grantedAt' from jsonb_array_elements(public.list_team_testing_access('obs-live')) r where r->>'userId'=pg_temp.who(2)::text),true);
select pg_temp.check(public.list_team_testing_access('obs-live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.who(2),'canViewManagementDirectory',false)),'existing designations have no default management consent');
select pg_temp.denied($q$select public.get_team_tester_dashboard('obs-live')$q$);
select pg_temp.login(2);
do $$ declare d jsonb:=public.get_team_tester_dashboard('obs-live');
begin
 perform pg_temp.check(d @> '{"access":"basic","projects":[],"setlists":[],"invites":[]}' and jsonb_array_length(d->'members')=4,
   'basic participants match the ordinary RLS-readable directory; both designated testers are excluded');
 perform pg_temp.check(d->'members' @> '[{"role":"owner"},{"role":"admin"},{"role":"editor"},{"role":"viewer"}]'
   and d->'members' @> '[{"role":"editor","name":"Person 4"},{"role":"admin","name":""},{"role":"owner","name":""},{"role":"viewer","name":""}]'
   and d::text not like '%26080000-%' and d::text not like '%example.invalid%' and d::text not like '%obs-project%',
   'unapproved viewer learns no private names, addresses, raw account IDs or management scope');
end $$;
select pg_temp.denied($q$select public.get_team_tester_dashboard('obs-foreign')$q$);
select pg_temp.denied($q$select public.get_team_management('obs-live')$q$,'P0001');
select pg_temp.denied($q$select public.list_team_testing_access('obs-live')$q$);
select pg_temp.denied($q$select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,current_setting('fixture.designated')::timestamptz)$q$);
select pg_temp.login(3);
select pg_temp.denied($q$select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,current_setting('fixture.designated')::timestamptz)$q$);
select pg_temp.login(5);
select pg_temp.denied($q$select public.get_team_tester_dashboard('obs-live')$q$);
select pg_temp.login(1);
select pg_temp.denied($q$select public.set_team_tester_directory_access('obs-live',pg_temp.who(5),true,now())$q$,'40001');
select pg_temp.denied($q$select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,now()-interval '1 day')$q$,'40001');
select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,current_setting('fixture.designated')::timestamptz);
select pg_temp.check(public.list_team_testing_access('obs-live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.who(2),'canViewManagementDirectory',true)), 'owner can see the explicit positive grant');
select pg_temp.login(2);
do $$ declare d jsonb:=public.get_team_tester_dashboard('obs-live'); list jsonb:=d#>'{setlists,0,members}';
begin
 perform pg_temp.check(d @> '{"access":"management","projects":[{"id":"obs-project","members":[{"name":"Person 7","role":"manager","source":"project"}]}],"invites":[{"name":"Person 7","role":"viewer","status":"pending"},{"name":"","role":"viewer","status":"pending"}]}','approved management roster contains explicit outside participants and pending state');
 perform pg_temp.check(jsonb_array_length(list)=3 and list @> '[{"name":"Person 7","role":"manager","source":"project"},{"name":"Person 8","role":"manager","source":"setlist"},{"name":"","role":"viewer","source":"project"}]',
   'inherited and direct roles are deduplicated at their effective scope');
 perform pg_temp.check(d->'members' @> '[{"role":"owner","name":"Person 1"},{"role":"admin","name":"Person 3"},{"role":"editor","name":"Person 4"}]'
   and d::text not like '%Person 2"%' and d::text not like '%Person 10"%' and d::text not like '%Person 9"%' and d::text not like '%Foreign%' and d::text not like '%example.invalid%'
   and d::text not like '%secret%' and d::text not like '%26080000-%' and d::text not like '%revokedBy%',
   'all visible projections exclude hidden testers, archive/audit data, credentials, account IDs and foreign team details');
end $$;
select pg_temp.check(not public.can_edit_library_content('obs-live') and not public.can_write_setlist('obs-set') and not public.can_manage_library_members('obs-live'),'formal team authority remains viewer');
select pg_temp.denied($q$select public.appoint_project_manager('obs-project',pg_temp.who(5))$q$);
select pg_temp.denied($q$select public.get_share_member_roster('project','obs-project')$q$);
select pg_temp.denied($q$select public.rename_team_library('obs-live','Official','Not allowed')$q$);
select pg_temp.login(10);
select pg_temp.check(public.get_team_tester_dashboard('obs-live')->>'access'='basic','a second tester needs separate consent');
select pg_temp.login(1);
select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),false,current_setting('fixture.designated')::timestamptz);
select pg_temp.login(2);
select pg_temp.check(public.get_team_tester_dashboard('obs-live')->>'access'='basic','removing consent immediately returns only the original directory');
select pg_temp.login(1);
select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,current_setting('fixture.designated')::timestamptz);
select public.transfer_team_ownership('obs-live',pg_temp.who(1),pg_temp.who(3));
select pg_temp.login(2);
select pg_temp.check(public.get_team_tester_dashboard('obs-live')->>'access'='basic','transfer invalidates the old owner approval');
select pg_temp.login(3);
select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,current_setting('fixture.designated')::timestamptz);
select pg_temp.check(public.get_team_deletion_preview('obs-live')->'blockers'='[]'::jsonb,'ephemeral view consent does not prevent owner team deletion');
select set_config('fixture.directory_receipt',public.delete_team_library('obs-live',pg_temp.who(3),'Official',public.get_team_deletion_preview('obs-live')->>'revision')::text,true);
reset role;
select set_config('request.jwt.claim.sub','',true);
select chordmaster_private.restore_deleted_team(current_setting('fixture.directory_receipt')::uuid);
set local role authenticated;
select pg_temp.login(2);
select pg_temp.check(public.get_team_tester_dashboard('obs-live')->>'access'='basic','restoring a team requires fresh directory consent');
select pg_temp.login(3);
select public.set_team_tester_directory_access('obs-live',pg_temp.who(2),true,current_setting('fixture.designated')::timestamptz);
select public.revoke_team_tester('obs-live',pg_temp.who(2));
select pg_temp.login(2);
select pg_temp.denied($q$select public.get_team_tester_dashboard('obs-live')$q$);
reset role;
select pg_temp.check(not exists(select 1 from chordmaster_private.tester_directory_grants where library_id='obs-live' and user_id=pg_temp.who(2)),
 'removing designation physically removes the directory grant');
select pg_temp.check(not has_table_privilege('authenticated','chordmaster_private.tester_directory_grants','SELECT')
 and not has_table_privilege('authenticated','chordmaster_private.tester_directory_grants','UPDATE')
 and not has_function_privilege('anon','public.get_team_tester_dashboard(text)','EXECUTE')
 and not has_function_privilege('anon','public.set_team_tester_directory_access(text,uuid,boolean,timestamptz)','EXECUTE'),
 'the database exposes neither consent records nor anonymous directory and mutation RPCs');
rollback;

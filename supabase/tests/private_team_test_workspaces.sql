begin;
create function pg_temp.uid(n int) returns uuid language sql immutable as $$
  select ('26120700-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
$$;
create function pg_temp.ok(value boolean,label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'Tester assertion failed: %', label; end if; end $$;
create function pg_temp.reject(command text, expected_code text default '42501') returns void language plpgsql as $$
begin
  begin execute command; exception when others then if sqlstate=expected_code then return; else raise; end if; end;
  raise exception 'Tester assertion failed: unexpectedly allowed %',command;
end $$;
insert into auth.users(id,email) select pg_temp.uid(n),'testing'||n||'@example.invalid' from generate_series(1,5) n;
insert into public.libraries(id,name,kind,owner_user_id) values
  ('live','Official','team',pg_temp.uid(1)), ('sandbox','Dedicated','team',pg_temp.uid(2)), ('elsewhere','Other team','team',pg_temp.uid(3));
insert into public.library_members(library_id,user_id,role) values
  ('live',pg_temp.uid(1),'owner'),('live',pg_temp.uid(2),'viewer'),('live',pg_temp.uid(3),'admin'),('live',pg_temp.uid(4),'viewer'),
  ('sandbox',pg_temp.uid(2),'owner'),('elsewhere',pg_temp.uid(3),'owner') on conflict do nothing;
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
  ('official-song','live','Score','{"title":"Score","sections":[]}',pg_temp.uid(2),pg_temp.uid(2));
insert into public.projects(id,library_id,name,created_by,updated_by) values
  ('sunday','live','Sunday',pg_temp.uid(1),pg_temp.uid(2)),('outside','elsewhere','Outside',pg_temp.uid(3),pg_temp.uid(3));
insert into public.setlists(id,library_id,name,project_id,display_mode,created_by,updated_by) values
  ('list','live','Service','sunday','chord-fixed-key',pg_temp.uid(2),pg_temp.uid(2));
insert into public.user_project_memberships(project_id,user_id,role) values
  ('sunday',pg_temp.uid(2),'manager'),('outside',pg_temp.uid(2),'manager');
insert into public.user_setlist_memberships(setlist_id,user_id,role) values ('list',pg_temp.uid(2),'viewer');
insert into public.setlists(id,library_id,name,project_id,display_mode,created_by,updated_by) values
  ('old-list','live','Archived before designation','sunday','chord-fixed-key',pg_temp.uid(1),pg_temp.uid(1));
insert into public.user_setlist_memberships(setlist_id,user_id,role) values ('old-list',pg_temp.uid(2),'viewer'),('old-list',pg_temp.uid(4),'viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(1)::text,true);
select set_config('qa.tester_trash_id',public.trash_workspace_resource('live','setlist','old-list','{"name":"Archived before designation","archived":false,"project_id":"sunday"}')::text,true);
reset role;
insert into public.share_links(resource_type,resource_id,created_by,token) values ('project','sunday',pg_temp.uid(1),'project-test'),('setlist','list',pg_temp.uid(1),'list-test');
insert into public.team_invites(library_id,email,role,token,invited_by) values('live','testing2@example.invalid','viewer','prior-invite',pg_temp.uid(1));
select pg_temp.reject($cmd$select chordmaster_private.designate_team_tester('live',pg_temp.uid(2),'elsewhere')$cmd$);
select chordmaster_private.designate_team_tester('live',pg_temp.uid(2),'sandbox');
select chordmaster_private.designate_team_tester('live',pg_temp.uid(2),'sandbox');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select pg_temp.ok(public.get_my_team_test_workspace('live')='sandbox' and public.get_my_team_test_workspace('elsewhere') is null,'self-only routing to genuine sandbox');
select pg_temp.ok((select count(*)=1 from public.songs where id='official-song'),'official score readable under viewer policy');
select pg_temp.ok(not public.can_edit_library_content('live') and not public.can_write_project('sunday') and not public.can_write_setlist('list')
  and public.get_shared_manager_scope('project','sunday') is null and public.get_shared_manager_scope('setlist','list') is null,'official writes and stale scopes cannot confer authority');
select pg_temp.ok(public.get_shared_manager_scope('project','outside')='project','unrelated explicit scope preserved');
select pg_temp.ok((select role='viewer' from public.library_members where library_id='live' and user_id=auth.uid()),'own genuine role visible');
select pg_temp.reject($cmd$select chordmaster_private.designate_team_tester('live',pg_temp.uid(2),'sandbox')$cmd$);
select pg_temp.reject($cmd$select * from chordmaster_private.team_test_workspaces$cmd$);
select pg_temp.reject($cmd$select public.list_team_testing_access('live')$cmd$);
select pg_temp.reject($cmd$select public.revoke_team_tester('live',pg_temp.uid(2))$cmd$);
select pg_temp.reject($cmd$select public.join_shared_project('project-test')$cmd$);
select pg_temp.reject($cmd$select public.join_shared_setlist('list-test')$cmd$);
select pg_temp.reject($cmd$select public.change_scoped_setlist('add','list','sunday','{"entries":[{"id":"no","songId":"official-song"}]}','{"order":[]}')$cmd$);
select set_config('realtime.topic','song-editors:live',true);
select pg_temp.reject($cmd$insert into realtime.messages(extension) values('presence')$cmd$);
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
  ('test-song','sandbox','Rehearsal','{"title":"Rehearsal","sections":[]}',pg_temp.uid(2),pg_temp.uid(2));
select pg_temp.reject($cmd$insert into public.share_links(resource_type,resource_id,token,created_by) values ('song','test-song','no-share',auth.uid())$cmd$);
select pg_temp.reject($cmd$select public.create_team_invite('sandbox','testing5@example.invalid','viewer')$cmd$);
select set_config('request.jwt.claim.sub',pg_temp.uid(3)::text,true);
select pg_temp.ok(public.get_my_team_test_workspace('live') is null,'other administrator cannot ask for the private sandbox');
select pg_temp.ok(not exists(select 1 from public.team_invites where token='prior-invite'),'hidden invite history omitted from normal admin API reads');
select pg_temp.ok(not exists(select 1 from public.library_members where library_id='live' and user_id=pg_temp.uid(2)),'ordinary management raw directory omits tester');
select pg_temp.ok(not (public.get_team_management('live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2))))
  and public.get_team_management('live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(4))),'admin team directory, other users intact');
select pg_temp.ok(not (public.list_project_manager_candidates('sunday') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2))))
  and not (public.list_setlist_manager_candidates('list') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2)))),'candidate lists omit tester');
select pg_temp.ok((public.get_share_member_roster('project','sunday')->>'participantCount')::int=2
  and (public.get_share_member_roster('setlist','list')->>'participantCount')::int=2,'ordinary rosters count only visible owners and admins');
select pg_temp.reject($cmd$select public.list_team_testing_access('live')$cmd$);
select pg_temp.ok(public.get_share_contacts() @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2)))
  and not(public.get_team_share_contacts('live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2))))
  and public.get_team_share_contacts('elsewhere') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2))), 'team filter excludes hidden contact while independent legitimate contact survives');
do $$ begin
  begin perform public.create_team_invite('live','testing2@example.invalid','editor');
    raise exception 'Existing address unexpectedly invited';
  exception when invalid_parameter_value then
    if sqlerrm <> 'This invitation could not be sent. Check the email address.' then raise; end if;
  end;
end $$;
select pg_temp.reject($cmd$select public.remove_team_member('live',pg_temp.uid(2))$cmd$);
select pg_temp.reject($cmd$select public.share_to_contacts('setlist','list',array[pg_temp.uid(2)])$cmd$);
select pg_temp.reject($cmd$select public.appoint_project_manager('sunday',pg_temp.uid(2))$cmd$);
select pg_temp.reject($cmd$select public.appoint_setlist_manager('list',pg_temp.uid(2))$cmd$);
select set_config('request.jwt.claim.sub',pg_temp.uid(1)::text,true);
select pg_temp.ok(public.list_team_testing_access('live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2),'email','testing2@example.invalid','canRead',true)),
  'owner audit retains real identity and effective access');
select pg_temp.ok(not(public.get_team_management('live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2)))),'routine owner directory omits tester too');
select public.restore_workspace_resource(current_setting('qa.tester_trash_id')::uuid);
select pg_temp.ok(public.get_setlist_share_status('old-list')->>'participantCount'='1','older backup restored without superseded tester grant');
select pg_temp.ok(exists(select 1 from public.team_invites where token='prior-invite' and revoked_at is not null),'owner retains accurate historical invitation');
select pg_temp.ok((select created_by=pg_temp.uid(2) and updated_by=pg_temp.uid(2) from public.songs where id='official-song'),'historical contribution unaffected');
select pg_temp.reject($cmd$select public.update_team_member_role('live',pg_temp.uid(2),'admin')$cmd$);
reset role;
select pg_temp.reject($cmd$delete from public.libraries where id='sandbox'$cmd$);
select pg_temp.reject($cmd$insert into public.library_members(library_id,user_id,role) values('sandbox',pg_temp.uid(5),'viewer')$cmd$);
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(1)::text,true);
select public.revoke_team_tester('live',pg_temp.uid(2));
select public.revoke_team_tester('live',pg_temp.uid(2));
select pg_temp.ok(jsonb_array_length(public.list_team_testing_access('live'))=1 and public.list_team_testing_access('live') @>
  jsonb_build_array(jsonb_build_object('userId',pg_temp.uid(2),'revokedBy',pg_temp.uid(1),'canRead',false))
  and public.list_team_testing_access('live')->0->>'revokedAt' is not null,'owner sees exactly one attributable revocation after a retry');
select set_config('request.jwt.claim.sub',pg_temp.uid(2)::text,true);
select pg_temp.ok(public.get_my_team_test_workspace('live') is null and not public.can_read_library('live') and public.can_read_library('sandbox'),'revocation drops official access; sandbox preserved');
reset role;
insert into public.library_members(library_id,user_id,role) values('live',pg_temp.uid(2),'viewer');
select pg_temp.reject($cmd$select chordmaster_private.designate_team_tester('live',pg_temp.uid(2),'sandbox')$cmd$,'22023');
insert into public.share_links(resource_type,resource_id,created_by,token) values('song','test-song',pg_temp.uid(2),'active-test-link');
select pg_temp.reject($cmd$select chordmaster_private.restore_team_test_designation('live',pg_temp.uid(2),'sandbox','2026-01-20')$cmd$);
update public.share_links set revoked_at=now() where token='active-test-link';
select chordmaster_private.restore_team_test_designation('live',pg_temp.uid(2),'sandbox','2026-01-20');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.uid(1)::text,true);
select pg_temp.ok(jsonb_array_length(public.list_team_testing_access('live'))=1 and public.list_team_testing_access('live')->0->>'revokedAt' is null and (public.list_team_testing_access('live')->0->>'grantedAt')::timestamptz='2026-01-20'::timestamptz,'trusted recovery preserves original time and scores');
select pg_temp.reject($cmd$select chordmaster_private.restore_team_test_designation('live',pg_temp.uid(2),'sandbox',now())$cmd$);
rollback;

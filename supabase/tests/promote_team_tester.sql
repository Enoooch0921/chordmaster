begin;
create function pg_temp.person(n integer) returns uuid language sql immutable as $$
  select ('26129000-1000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.login(n integer) returns void language sql as $$
  select set_config('request.jwt.claim.sub',pg_temp.person(n)::text,true)
$$;
create function pg_temp.check(ok boolean, reason text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Promotion regression: %',reason; end if; end $$;
create function pg_temp.denied(cmd text,expected text default '42501') returns void language plpgsql as $$
begin
  begin execute cmd; exception when others then if sqlstate=expected then return; end if; raise; end;
  raise exception 'Unexpected success: %',cmd;
end $$;
insert into auth.users(id,email) select pg_temp.person(n),'promotion'||n||'@example.invalid' from generate_series(1,8)n;
insert into public.libraries(id,name,kind,owner_user_id) values
 ('promotion-team','Team','team',pg_temp.person(1)),('promotion-test','Testing','team',pg_temp.person(2)),
 ('promotion-second-test','Other Tester','team',pg_temp.person(7)),('promotion-foreign','Foreign','team',pg_temp.person(6)),
 ('promotion-personal','Personal','personal',pg_temp.person(1));
insert into public.library_members(library_id,user_id,role) values
 ('promotion-team',pg_temp.person(1),'owner'),('promotion-team',pg_temp.person(2),'viewer'),('promotion-team',pg_temp.person(3),'admin'),
 ('promotion-team',pg_temp.person(4),'viewer'),('promotion-team',pg_temp.person(7),'viewer'),('promotion-test',pg_temp.person(2),'owner'),
 ('promotion-second-test',pg_temp.person(7),'owner'),('promotion-foreign',pg_temp.person(6),'owner'),('promotion-personal',pg_temp.person(1),'owner');
insert into public.projects(id,library_id,name,created_by,updated_by) values ('live-project','promotion-team','Event',pg_temp.person(1),pg_temp.person(1));
insert into public.setlists(id,library_id,project_id,name,display_mode,created_by,updated_by) values
 ('live-set','promotion-team','live-project','Sunday','chord-fixed-key',pg_temp.person(1),pg_temp.person(1));
select chordmaster_private.designate_team_tester('promotion-team',pg_temp.person(2),'promotion-test');
select chordmaster_private.designate_team_tester('promotion-team',pg_temp.person(7),'promotion-second-test');
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('kept','promotion-test','Test Song','{"id":"kept","title":"Test Song","sections":[]}',pg_temp.person(2),pg_temp.person(2)),
 ('live-song','promotion-team','Original','{"id":"live-song","title":"Original","sections":[]}',pg_temp.person(1),pg_temp.person(1));
select set_config('fixture.joined',(select created_at::text from public.library_members where library_id='promotion-team' and user_id=pg_temp.person(2)),true);
set local role authenticated;
select pg_temp.login(1);
select set_config('fixture.designated',(select v->>'grantedAt' from jsonb_array_elements(public.list_team_testing_access('promotion-team')) v
  where v->>'userId'=pg_temp.person(2)::text),true);
select public.set_team_tester_directory_access('promotion-team',pg_temp.person(2),true,current_setting('fixture.designated')::timestamptz);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-personal',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(4),current_setting('fixture.designated')::timestamptz)$q$,'40001');
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),null)$q$,'40001');
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),now()-interval '1 day')$q$,'40001');
select pg_temp.denied($q$select public.update_team_member_role('promotion-team',pg_temp.person(2),'admin')$q$);
select pg_temp.login(2);
select pg_temp.check(public.get_team_tester_dashboard('promotion-team')->>'access'='management' and not public.can_edit_library_content('promotion-team'),
  'even an approved management-directory tester remains read-only before appointment');
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$);
select pg_temp.login(3);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$);
select pg_temp.login(6);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-foreign',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$,'40001');

-- An error from the existing promotion path must reverse retirement, the audit
-- row and its directory-consent cascade before the owner can retry.
reset role;
create function pg_temp.fixture_reject_promotion() returns trigger language plpgsql as $$
begin raise exception 'Fixture write conflict' using errcode='40001'; end $$;
create trigger fixture_reject_promotion before update of role on public.library_members
  for each row when(new.role='admin') execute function pg_temp.fixture_reject_promotion();
set local role authenticated;
select pg_temp.login(1);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$,'40001');
select pg_temp.check(public.list_team_testing_access('promotion-team') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),
  'revokedAt',null,'canRead',true,'canViewManagementDirectory',true)), 'failed promotion leaves original access and consent intact');
reset role;
drop trigger fixture_reject_promotion on public.library_members;
select pg_temp.check(not exists(select 1 from chordmaster_private.team_test_access_history where library_id='promotion-team'
  and user_id=pg_temp.person(2)),'failed transaction does not create a revocation record');
set local role authenticated;
select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),current_setting('fixture.designated')::timestamptz);
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(2),current_setting('fixture.designated')::timestamptz)$q$,'40001');
-- A stale tester revocation arriving after promotion may not remove the regular administrator.
select public.revoke_team_tester('promotion-team',pg_temp.person(2));
select pg_temp.check(public.list_team_testing_access('promotion-team') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),
  'revokedBy',pg_temp.person(1),'canRead',false,'canViewManagementDirectory',false)), 'only the owner audit retains the former tester designation');
select pg_temp.login(2);
select pg_temp.check(public.get_my_team_test_workspace('promotion-team') is null
  and public.get_admin_resource_library('setlist','live-set')='promotion-team' and not public.is_library_owner('promotion-team'),
  'effective authority comes from ordinary admin role, not tester designation or ownership');
select pg_temp.check(public.get_team_management('promotion-team')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),'role','admin'))
  and public.get_share_member_roster('project','live-project')->'participants' @> '[{"teamRole":"admin","role":"manager","sources":[]}]',
  'administrator appears in the formal team and inherited resource rosters');
select pg_temp.check((select role='admin' and created_at=current_setting('fixture.joined')::timestamptz from public.library_members
  where library_id='promotion-team' and user_id=auth.uid()), 'original membership retained');
update public.songs set title='Revised',updated_by=auth.uid() where library_id='promotion-team' and id='live-song';
update public.setlists set name='Revised list',updated_by=auth.uid() where id='live-set';
update public.projects set name='Revised project',updated_by=auth.uid() where id='live-project';
select public.update_team_member_role('promotion-team',pg_temp.person(4),'editor');
select public.appoint_project_manager('live-project',pg_temp.person(4));
select pg_temp.check((select title='Revised' from public.songs where id='live-song') and (select name='Revised list' from public.setlists where id='live-set')
  and (select name='Revised project' from public.projects where id='live-project') and public.get_team_management('promotion-team')->'members' @>
    jsonb_build_array(jsonb_build_object('userId',pg_temp.person(4),'role','editor','scope','{"projects":[{"id":"live-project"}]}'::jsonb)),
  'normal content writes and member/scoped appointments are available');
select pg_temp.check(public.is_library_owner('promotion-test') and (select title='Test Song' from public.songs where id='kept' and library_id='promotion-test')
  and not public.can_edit_library_content('promotion-foreign'), 'testing workspace, personal ownership and foreign-team boundaries remain intact');
select pg_temp.denied($q$select public.get_team_tester_dashboard('promotion-team')$q$);
select pg_temp.denied($q$select public.list_team_testing_access('promotion-team')$q$);
select pg_temp.denied($q$select public.transfer_team_ownership('promotion-team',pg_temp.person(1),pg_temp.person(2))$q$);
select pg_temp.denied($q$select public.get_team_deletion_preview('promotion-team')$q$);
select pg_temp.denied($q$select public.delete_team_library('promotion-team',pg_temp.person(1),'Team','stale')$q$);
select pg_temp.login(1);
select pg_temp.check(public.is_library_owner('promotion-team'),'customer keeps actual ownership');
-- The opposite serialization order (revocation first) must never recreate a membership.
select set_config('fixture.secondary',(select v->>'grantedAt' from jsonb_array_elements(public.list_team_testing_access('promotion-team')) v
  where v->>'userId'=pg_temp.person(7)::text),true);
select public.revoke_team_tester('promotion-team',pg_temp.person(7));
select pg_temp.denied($q$select public.promote_team_tester_to_admin('promotion-team',pg_temp.person(7),current_setting('fixture.secondary')::timestamptz)$q$,'40001');
reset role;
select pg_temp.check(not exists(select 1 from public.library_members where library_id='promotion-team' and user_id=pg_temp.person(7))
  and (select count(*)=1 from chordmaster_private.team_test_access_history where library_id='promotion-team' and user_id=pg_temp.person(2)
    and revoked_by=pg_temp.person(1) and revoked_at is not null)
  and not exists(select 1 from chordmaster_private.tester_directory_grants where library_id='promotion-team' and user_id=pg_temp.person(2)), 'single audit and no latent tester consent');
select pg_temp.check(not has_function_privilege('anon','public.promote_team_tester_to_admin(text,uuid,timestamptz)','EXECUTE')
  and not has_function_privilege('anon','chordmaster_private.promote_team_tester_to_admin(text,uuid,timestamptz)','EXECUTE')
  and not has_function_privilege('service_role','public.promote_team_tester_to_admin(text,uuid,timestamptz)','EXECUTE'), 'anonymous/service roles cannot invoke promotion');
rollback;

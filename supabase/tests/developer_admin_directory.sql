begin;
create function pg_temp.person(n int) returns uuid language sql immutable as $$
  select ('26130000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.login(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',pg_temp.person(n)::text,true)
$$;
create function pg_temp.check(ok boolean,context text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Administrator directory: %',context; end if; end $$;
create function pg_temp.denied(cmd text,code text default '42501') returns void language plpgsql as $$
begin
 begin execute cmd; exception when others then if sqlstate=code then return; end if; raise; end;
 raise exception 'Unexpected success: %',cmd;
end $$;
insert into auth.users(id,email) select pg_temp.person(n),'directory'||n||'@example.invalid' from generate_series(1,9)n;
insert into public.profiles(id,email,display_name) select pg_temp.person(n),'directory'||n||'@example.invalid','Member '||n from generate_series(1,9)n
  on conflict(id) do update set display_name=excluded.display_name;
insert into public.libraries(id,name,kind,owner_user_id) values ('directory-live','Team','team',pg_temp.person(1)),
 ('directory-test','Testing','team',pg_temp.person(2)),('directory-observer','Observing','team',pg_temp.person(6)),
 ('directory-foreign','Shared elsewhere','team',pg_temp.person(3));
insert into public.library_members(library_id,user_id,role) values
 ('directory-live',pg_temp.person(1),'owner'),('directory-live',pg_temp.person(2),'viewer'),('directory-live',pg_temp.person(3),'admin'),
 ('directory-live',pg_temp.person(4),'viewer'),('directory-live',pg_temp.person(6),'viewer'),('directory-test',pg_temp.person(2),'owner'),
 ('directory-observer',pg_temp.person(6),'owner'),('directory-foreign',pg_temp.person(3),'owner');
insert into public.projects(id,library_id,name,created_by,updated_by) values
 ('directory-project','directory-live','Service',pg_temp.person(1),pg_temp.person(1)),
 ('directory-other-project','directory-foreign','Tour',pg_temp.person(3),pg_temp.person(3));
insert into public.setlists(id,library_id,project_id,name,display_mode,created_by,updated_by) values
 ('directory-set','directory-live','directory-project','Sunday','chord-fixed-key',pg_temp.person(1),pg_temp.person(1));
insert into public.user_project_memberships(user_id,project_id,role) values
 (pg_temp.person(5),'directory-project','viewer'),(pg_temp.person(2),'directory-other-project','viewer');
insert into public.team_invites(library_id,email,role,token,invited_by) values
 ('directory-live','directory2@example.invalid','viewer','accepted-old-invite',pg_temp.person(1));
select chordmaster_private.designate_team_tester('directory-live',pg_temp.person(2),'directory-test');
select chordmaster_private.designate_team_tester('directory-live',pg_temp.person(6),'directory-observer');
set local role authenticated;
select pg_temp.login(1);
select set_config('fixture.grant',(select x->>'grantedAt' from jsonb_array_elements(public.list_team_testing_access('directory-live')) x
 where x->>'userId'=pg_temp.person(2)::text),true);
create function pg_temp.granted() returns timestamptz language sql stable as $$ select current_setting('fixture.grant')::timestamptz $$;
select pg_temp.denied($q$select public.promote_team_tester_to_private_admin('directory-live',pg_temp.person(2),pg_temp.granted()-interval '1 second')$q$,'40001');
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),true,pg_temp.granted())$q$,'40001');
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(3),true,pg_temp.granted())$q$,'40001');
select pg_temp.login(2);
select pg_temp.denied($q$select public.promote_team_tester_to_private_admin('directory-live',pg_temp.person(2),pg_temp.granted())$q$);
select pg_temp.login(3);
select pg_temp.denied($q$select public.promote_team_tester_to_private_admin('directory-live',pg_temp.person(2),pg_temp.granted())$q$);
select pg_temp.login(1);
select public.promote_team_tester_to_private_admin('directory-live',pg_temp.person(2),pg_temp.granted());
select pg_temp.check(public.list_team_testing_access('directory-live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),
 'canRead',false,'canSetDirectoryPrivacy',true,'hiddenInDirectory',true,'revokedBy',pg_temp.person(1))), 'owner sees and controls real appointment');
select pg_temp.check(public.get_team_management('directory-live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),'role','admin'))
 and public.get_share_member_roster('setlist','directory-set')->'participants' @> '[{"name":"Member 2","teamRole":"admin"}]', 'owner retains ordinary security roster');
select pg_temp.login(2);
select pg_temp.check(public.get_admin_resource_library('project','directory-project')='directory-live'
 and (select role='admin' from public.library_members where library_id='directory-live' and user_id=auth.uid())
 and public.get_team_management('directory-live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),'role','admin'))
 and public.is_library_owner('directory-test'), 'current real role and separate workspace visible to subject');
select pg_temp.denied($q$select public.list_team_testing_access('directory-live')$q$);
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),false,pg_temp.granted())$q$);
update public.setlists set name='Edited Sunday',updated_by=auth.uid() where id='directory-set';
select pg_temp.login(3);
select pg_temp.check((select updated_by=pg_temp.person(2) from public.setlists where id='directory-set'),'actual editor attribution remains accessible');
select pg_temp.check(not exists(select 1 from public.library_members where library_id='directory-live' and user_id=pg_temp.person(2))
 and not exists(select 1 from public.team_invites where library_id='directory-live' and email='directory2@example.invalid')
 and not public.get_team_management('directory-live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2))),
 'other admin cannot enumerate directory identity via ordinary tables or dashboard');
select pg_temp.check(public.get_share_member_roster('project','directory-project')::text not like '%Member 2%'
 and public.get_share_member_roster('setlist','directory-set')::text not like '%Member 2%'
 and (public.get_share_member_roster('project','directory-project')->>'participantCount')::int=3
 and not public.list_project_manager_candidates('directory-project') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2)))
 and not public.list_setlist_manager_candidates('directory-set') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2))),
 'both share rosters, counts and appointment pickers respect visibility');
select pg_temp.check(public.get_team_share_contacts('directory-foreign')::text like '%Member 2%'
 and public.get_team_share_contacts('directory-live')::text not like '%Member 2%'
 and public.get_project_share_status('directory-other-project')::text like '%Member 2%',
 'legitimate separate team relationship remains visible only in its own picker');
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),false,pg_temp.granted())$q$);
select pg_temp.login(5);
select pg_temp.check(public.get_share_member_roster('project','directory-project')::text not like '%Member 2%', 'external project readers cannot enumerate directory identity');
select pg_temp.login(4);
select pg_temp.check(not exists(select 1 from public.library_members where library_id='directory-live' and user_id=pg_temp.person(2)), 'ordinary team viewer');
select pg_temp.login(6);
select pg_temp.check(not public.get_team_tester_dashboard('directory-live')->'members' @> jsonb_build_array(jsonb_build_object('id',
 md5(jsonb_build_array('directory-live','person',pg_temp.person(2))::text))), 'basic testing directory');
select pg_temp.login(1);
select public.set_team_tester_directory_access('directory-live',pg_temp.person(6),true,(select (x->>'grantedAt')::timestamptz
 from jsonb_array_elements(public.list_team_testing_access('directory-live')) x where x->>'userId'=pg_temp.person(6)::text));
select pg_temp.login(6);
select pg_temp.check(public.get_team_tester_dashboard('directory-live')->>'access'='management'
 and public.get_team_tester_dashboard('directory-live')::text not like '%Member 2%', 'management testing directory');
select pg_temp.login(1);
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),null,pg_temp.granted())$q$,'22023');
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),false,null)$q$,'40001');
select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),false,pg_temp.granted());
select pg_temp.login(3);
select pg_temp.check(public.get_team_management('directory-live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),'role','admin'))
 and public.get_share_member_roster('project','directory-project')::text like '%Member 2%', 'owner can re-list without changing access');
select pg_temp.login(1);
select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),true,pg_temp.granted());
select pg_temp.check(public.get_team_deletion_preview('directory-live')->'blockers'='[]'::jsonb,'explicitly ephemeral preference does not block whole-team recovery');
select public.transfer_team_ownership('directory-live',pg_temp.person(1),pg_temp.person(3));
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),false,pg_temp.granted())$q$);
select pg_temp.check(not exists(select 1 from public.library_members where library_id='directory-live' and user_id=pg_temp.person(2)),
 'transfer to another person preserves an ongoing privacy preference');
select pg_temp.login(3);
select pg_temp.check(public.list_team_testing_access('directory-live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),'hiddenInDirectory',true))
 and public.get_team_management('directory-live')->'members' @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),'role','admin')), 'new owner has full oversight');
savepoint before_demotion;
select public.update_team_member_role('directory-live',pg_temp.person(2),'viewer');
select public.update_team_member_role('directory-live',pg_temp.person(2),'admin');
select pg_temp.denied($q$select public.set_team_admin_directory_privacy('directory-live',pg_temp.person(2),true,pg_temp.granted())$q$,'40001');
select pg_temp.check(public.list_team_testing_access('directory-live') @> jsonb_build_array(jsonb_build_object('userId',pg_temp.person(2),
 'hiddenInDirectory',false,'canSetDirectoryPrivacy',false)), 'demotion ends appointment permanently');
rollback to savepoint before_demotion;
select public.transfer_team_ownership('directory-live',pg_temp.person(3),pg_temp.person(2));
select pg_temp.login(4);
select pg_temp.check((select role='owner' from public.library_members where library_id='directory-live' and user_id=pg_temp.person(2)),
 'taking ownership ends the admin term and shows the owner to everyone');
reset role;
select pg_temp.check(not has_function_privilege('anon','public.set_team_admin_directory_privacy(text,uuid,boolean,timestamptz)','EXECUTE')
 and not has_function_privilege('anon','public.promote_team_tester_to_private_admin(text,uuid,timestamptz)','EXECUTE')
 and not has_function_privilege('authenticated','chordmaster_private.admin_directory_visible(text,uuid)','EXECUTE')
 and not has_table_privilege('authenticated','chordmaster_private.developer_admin_directory','SELECT,UPDATE')
 and not has_table_privilege('service_role','chordmaster_private.developer_admin_directory','SELECT,UPDATE'),
 'private metadata and mutation endpoints have no anonymous/raw client surface');
rollback;

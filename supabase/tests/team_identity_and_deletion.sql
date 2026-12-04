begin;
create function pg_temp.person(n int) returns uuid language sql immutable as $$
 select ('26127000-5000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.sign_in(n int) returns void language sql as $$
 select set_config('request.jwt.claim.sub',pg_temp.person(n)::text,true)
$$;
create function pg_temp.check(ok boolean,msg text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Team identity: %',msg; end if; end $$;
create function pg_temp.expect_sqlstate(cmd text,code text) returns void language plpgsql as $$
begin
 begin execute cmd; exception when others then if sqlstate=code then return; else raise; end if; end;
 raise exception 'Unexpected success: %',cmd;
end $$;
insert into auth.users(id,email) select pg_temp.person(n),'identity'||n||'@example.invalid' from generate_series(1,7) n;
insert into public.libraries(id,name,kind,owner_user_id) values
 ('handoff','原團隊','team',pg_temp.person(1)),('unrelated','其他團隊','team',pg_temp.person(4)),('private','個人','personal',pg_temp.person(1));
insert into public.library_members(library_id,user_id,role) values
 ('handoff',pg_temp.person(1),'owner'),('handoff',pg_temp.person(2),'admin'),('handoff',pg_temp.person(3),'viewer'),
 ('unrelated',pg_temp.person(4),'owner'),('unrelated',pg_temp.person(5),'admin'),('private',pg_temp.person(1),'owner');
insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
 values('piece','handoff','Praise','{"id":"piece","title":"Praise","sections":[]}',pg_temp.person(1),pg_temp.person(1)),
 ('other','unrelated','Other','{"id":"other","title":"Other","sections":[]}',pg_temp.person(4),pg_temp.person(4));
insert into public.projects(id,library_id,name,created_by,updated_by) values ('event','handoff','Sunday',pg_temp.person(1),pg_temp.person(1));
insert into public.setlists(id,library_id,project_id,name,display_mode,created_by,updated_by) values
 ('list','handoff','event','Worship','chord-fixed-key',pg_temp.person(1),pg_temp.person(1));
insert into public.setlist_songs(id,setlist_id,song_id,order_index) values ('entry','list','piece',0);
insert into public.user_project_memberships(user_id,project_id,role) values(pg_temp.person(3),'event','manager');
insert into public.user_setlist_memberships(user_id,setlist_id,role) values(pg_temp.person(6),'list','viewer');
insert into public.share_links(resource_type,resource_id,token,created_by) values
 ('setlist','list','old-list-token',pg_temp.person(1)),('song','piece','old-piece-token',pg_temp.person(1)),('project','event','old-project-token',pg_temp.person(2));
insert into public.team_invites(library_id,email,role,token,invited_by) values('handoff','invited@example.invalid','viewer','old-team-token',pg_temp.person(1));
insert into public.notifications(recipient_user_id,actor_user_id,type,resource_type,resource_id,resource_name)
 values(pg_temp.person(3),pg_temp.person(1),'resource_shared','project','event','Sunday');
insert into public.libraries(id,name,kind,owner_user_id) values ('sandbox','Sandbox','team',pg_temp.person(7));
insert into public.library_members(library_id,user_id,role) values ('sandbox',pg_temp.person(7),'owner'),('handoff',pg_temp.person(7),'viewer');
select chordmaster_private.designate_team_tester('handoff',pg_temp.person(7),'sandbox');
insert into chordmaster_private.team_test_access_history(library_id,user_id,designated_at,revoked_at,revoked_by)
 values('handoff',pg_temp.person(6),now()-interval '2 days',now()-interval '1 day',pg_temp.person(1));
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('testing-copy','sandbox','Test Chart','{"id":"testing-copy","title":"Test Chart","sections":[]}',pg_temp.person(7),pg_temp.person(7));
set local role authenticated;
select pg_temp.sign_in(7);
select pg_temp.check(public.get_team_deletion_preview('sandbox')->'blockers' @> '["test_workspace"]','designated test environment must be disconnected before deletion');
select pg_temp.expect_sqlstate($q$select public.delete_team_library('sandbox',pg_temp.person(7),'Sandbox',public.get_team_deletion_preview('sandbox')->>'revision')$q$,'P0001');
select pg_temp.sign_in(2);
select pg_temp.expect_sqlstate($q$select public.rename_team_library('handoff','原團隊','Hacked')$q$,'42501');
select pg_temp.expect_sqlstate($q$select public.transfer_team_ownership('handoff',pg_temp.person(1),pg_temp.person(2))$q$,'42501');
select pg_temp.expect_sqlstate($q$update public.libraries set owner_user_id=auth.uid() where id='handoff'$q$,'42501');
select pg_temp.expect_sqlstate($q$select public.get_team_deletion_preview('handoff')$q$,'42501');
select pg_temp.sign_in(1);
select pg_temp.expect_sqlstate($q$select public.rename_team_library('handoff','mistyped','New')$q$,'40001');
select pg_temp.expect_sqlstate($q$select public.rename_team_library('handoff','原團隊','  ')$q$,'22023');
select pg_temp.expect_sqlstate($q$update public.libraries set name='raw rename' where id='handoff'$q$,'42501');
select pg_temp.expect_sqlstate($q$delete from public.libraries where id='handoff'$q$,'42501');
select pg_temp.expect_sqlstate($q$select public.transfer_team_ownership('handoff',pg_temp.person(1),pg_temp.person(3))$q$,'22023');
select pg_temp.expect_sqlstate($q$select public.transfer_team_ownership('handoff',pg_temp.person(1),pg_temp.person(5))$q$,'22023');
select pg_temp.expect_sqlstate($q$select public.transfer_team_ownership('handoff',pg_temp.person(6),pg_temp.person(2))$q$,'40001');
select pg_temp.expect_sqlstate($q$select public.get_team_deletion_preview('private')$q$,'42501');
select pg_temp.expect_sqlstate($q$select public.transfer_team_ownership('private',pg_temp.person(1),pg_temp.person(2))$q$,'42501');
update public.libraries set name='個人名稱' where id='private';
insert into public.projects(id,library_id,name,created_by,updated_by) values ('formerly-shared','handoff','Old',auth.uid(),auth.uid());
insert into public.share_links(resource_type,resource_id,token,created_by) values('project','formerly-shared','orphaned-link',auth.uid());
select public.trash_workspace_resource('handoff','project','formerly-shared','{"name":"Old","archived":false}');
select public.rename_team_library('handoff','原團隊','  新團隊  ');
select set_config('fixture.old_revision',public.get_team_deletion_preview('handoff')->>'revision',true);
select public.transfer_team_ownership('handoff',pg_temp.person(1),pg_temp.person(2));
select pg_temp.check(not public.is_library_owner('handoff') and not public.can_manage_library_members('handoff')
 and not public.can_edit_library_content('handoff') and exists(select 1 from public.library_members where library_id='handoff' and user_id=auth.uid() and role='viewer'),
 'former owner is an ordinary viewer and cannot administer/edit');
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(1),'新團隊',current_setting('fixture.old_revision'))$q$,'42501');
select pg_temp.sign_in(2);
select pg_temp.check(public.is_library_owner('handoff') and public.get_admin_resource_library('setlist','list')='handoff','new owner controls existing RPCs');
select pg_temp.check(public.get_team_deletion_preview('handoff') @> '{"songCount":1,"setlistCount":1,"projectCount":1,"memberCount":3,"blockers":[],"name":"新團隊"}','accurate preview');
select set_config('fixture.revision',public.get_team_deletion_preview('handoff')->>'revision',true);
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(2),'原團隊',current_setting('fixture.revision'))$q$,'22023');
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(1),'新團隊',current_setting('fixture.revision'))$q$,'40001');
update public.songs set title='Updated',content_json='{"id":"piece","title":"Updated","sections":[]}',updated_by=auth.uid() where id='piece';
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(2),'新團隊',current_setting('fixture.revision'))$q$,'40001');
reset role;
select set_config('request.jwt.claim.sub','',true);
-- A shared-song import is an independent personal chart. Older team imports
-- also carried the source's IDs as metadata on an independent team chart.
insert into public.libraries(id,name,kind,owner_user_id) values('recipient-personal','Recipient','personal',pg_temp.person(4));
insert into public.library_members(library_id,user_id,role) values('recipient-personal',pg_temp.person(4),'owner');
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('personal-copy','recipient-personal','Copied Praise','{"id":"personal-copy","title":"Copied Praise","sections":[]}',pg_temp.person(4),pg_temp.person(4));
insert into public.song_share_imports(user_id,source_song_id,imported_song_id) values(pg_temp.person(4),'piece','personal-copy');
-- New team imports accept personal sources only. Represent a historic mapping
-- and a deliberately inconsistent destination to exercise existing NAS rows.
alter table public.team_song_imports disable trigger team_song_imports_integrity;
insert into public.team_song_imports(team_library_id,source_library_id,source_song_id,team_song_id,imported_by)
 values('unrelated','handoff','piece','other',pg_temp.person(4)),('unrelated','recipient-personal','personal-copy','piece',pg_temp.person(4));
alter table public.team_song_imports enable trigger team_song_imports_integrity;
insert into public.setlists(id,library_id,name,display_mode,created_by,updated_by)
 values('recipient-set','unrelated','Recipient Set','chord-fixed-key',pg_temp.person(4),pg_temp.person(4));
insert into public.setlist_songs(id,setlist_id,song_id,order_index) values('recipient-entry','recipient-set','other',0);
insert into public.user_setlist_memberships(user_id,setlist_id,role) values(pg_temp.person(6),'recipient-set','viewer');
set local role authenticated;
select pg_temp.sign_in(2);
select pg_temp.check(public.get_team_deletion_preview('handoff')->'blockers' @> '["external_import"]','an external destination FK to the real original still blocks');
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(2),'新團隊',current_setting('fixture.revision'))$q$,'P0001');
reset role;
delete from public.team_song_imports where team_library_id='unrelated' and team_song_id='piece';
set local role authenticated;
select pg_temp.check(public.get_team_deletion_preview('handoff')->'blockers'='[]'::jsonb,'source-only provenance on either independent copy is safe to retain');
reset role;
alter table public.setlist_songs disable trigger setlist_songs_same_library;
insert into public.setlist_songs(id,setlist_id,song_id,order_index) values('original-cross-reference','recipient-set','piece',1);
alter table public.setlist_songs enable trigger setlist_songs_same_library;
set local role authenticated;
select pg_temp.check(public.get_team_deletion_preview('handoff')->'blockers' @> '["external_setlist"]','a real foreign setlist entry using the source must block deletion');
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(2),'新團隊',current_setting('fixture.revision'))$q$,'P0001');
reset role;
delete from public.setlist_songs where id='original-cross-reference';
create table public.fixture_extension_reference(id uuid primary key, song_id text references public.songs(id) on delete cascade);
insert into public.fixture_extension_reference values(gen_random_uuid(),'piece');
set local role authenticated;
select pg_temp.check(public.get_team_deletion_preview('handoff')->'blockers' @> '["external_reference"]','unknown NAS extension FK rows block the operation');
select pg_temp.expect_sqlstate($q$select public.delete_team_library('handoff',pg_temp.person(2),'新團隊',current_setting('fixture.revision'))$q$,'P0001');
reset role;
delete from public.fixture_extension_reference;
set local role authenticated;
select set_config('fixture.deleted_receipt',public.delete_team_library('handoff',pg_temp.person(2),'新團隊',public.get_team_deletion_preview('handoff')->>'revision')::text,true);
select pg_temp.check(not public.can_read_library('handoff') and public.get_admin_resource_library('project','event') is null,'owner has no deleted workspace to access');
select pg_temp.expect_sqlstate($q$select public.join_shared_setlist('old-list-token')$q$,'P0001');
select pg_temp.expect_sqlstate($q$select public.join_shared_project('old-project-token')$q$,'P0001');
select pg_temp.expect_sqlstate($q$insert into public.libraries(id,kind,name,owner_user_id) values('handoff','team','Reload',auth.uid())$q$,'23505');
reset role;
select pg_temp.check(not exists(select 1 from public.share_links where resource_id in('list','event','piece','formerly-shared')) and
 not exists(select 1 from public.team_invites where library_id='handoff') and not exists(select 1 from public.notifications where resource_id='event')
 and not exists(select 1 from public.user_project_memberships where project_id='event') and not exists(select 1 from public.setlist_songs where id='entry')
 and exists(select 1 from public.songs where id='other' and library_id='unrelated'),'removes links, receipts, roles and owned data only');
set local role authenticated;
select pg_temp.sign_in(4);
select pg_temp.check(public.can_edit_library_content('recipient-personal') and public.can_edit_library_content('unrelated')
 and (select song_id='other' from public.setlist_songs where id='recipient-entry'),'both copied charts and the recipient setlist keep their own permissions');
update public.songs set title='Personal edit after deletion',content_json=jsonb_set(content_json,'{title}','"Personal edit after deletion"'),updated_by=auth.uid() where id='personal-copy';
update public.songs set title='Team edit after deletion',content_json=jsonb_set(content_json,'{title}','"Team edit after deletion"'),updated_by=auth.uid() where id='other';
select pg_temp.sign_in(6);
select pg_temp.check(exists(select 1 from public.setlist_songs where id='recipient-entry') and not public.can_edit_library_content('unrelated'),
 'shared recipient retains only its former read access to the copy');
reset role;
select pg_temp.check(not has_table_privilege('authenticated','chordmaster_private.deleted_team_backups','SELECT')
 and not has_function_privilege('authenticated','chordmaster_private.team_deletion_snapshot(text)','EXECUTE')
 and not has_function_privilege('anon','public.delete_team_library(text,uuid,text,text)','EXECUTE'), 'no access to backup contents or anonymous actions');
select pg_temp.check(exists(select 1 from public.songs where id='testing-copy' and library_id='sandbox') and
 not exists(select 1 from chordmaster_private.team_test_workspaces where test_library_id='sandbox') and
 not exists(select 1 from chordmaster_private.team_test_access_history where library_id='handoff'),
 'deleting formal team unlinks the designation and preserves independent sandbox and charts');
select set_config('request.jwt.claim.sub','',true);
-- Never overwrite a song created under another team after the original ID was removed.
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('piece','unrelated','Unrelated','{"id":"piece","title":"Unrelated","sections":[]}',pg_temp.person(4),pg_temp.person(4));
select pg_temp.expect_sqlstate($q$select chordmaster_private.restore_deleted_team(current_setting('fixture.deleted_receipt')::uuid)$q$,'23505');
select pg_temp.check(not exists(select 1 from public.libraries where id='handoff') and exists(select 1 from chordmaster_private.deleted_team_backups
 where receipt=current_setting('fixture.deleted_receipt')::uuid and restored_at is null),'conflicting recovery rolls back all writes');
update public.songs set archived_at=now(),archived_by=pg_temp.person(4) where id='piece' and library_id='unrelated';
delete from public.songs where id='piece' and library_id='unrelated';
select chordmaster_private.restore_deleted_team(current_setting('fixture.deleted_receipt')::uuid);
select pg_temp.check(exists(select 1 from public.user_project_memberships where project_id='event' and user_id=pg_temp.person(3) and role='manager')
 and exists(select 1 from public.setlist_songs where id='entry' and setlist_id='list') and exists(select 1 from public.songs where id='piece' and title='Updated')
 and exists(select 1 from public.libraries where id='handoff' and owner_user_id=pg_temp.person(2) and name='新團隊')
 and not exists(select 1 from public.share_links where resource_id in('list','event','piece','formerly-shared') and revoked_at is null)
 and not exists(select 1 from public.team_invites where library_id='handoff' and revoked_at is null),'guarded recovery restores exact graph and invalidates old invitations');
select pg_temp.check(exists(select 1 from chordmaster_private.team_test_workspaces where library_id='handoff' and test_library_id='sandbox'
 and user_id=pg_temp.person(7)) and exists(select 1 from chordmaster_private.team_test_access_history where library_id='handoff' and user_id=pg_temp.person(6))
 and exists(select 1 from public.songs where id='testing-copy' and library_id='sandbox'),
 'operator revalidates an existing isolated sandbox during controlled recovery');
select pg_temp.check(exists(select 1 from public.song_share_imports where user_id=pg_temp.person(4) and source_song_id='piece' and imported_song_id='personal-copy')
 and exists(select 1 from public.team_song_imports where team_library_id='unrelated' and source_library_id='handoff' and source_song_id='piece' and team_song_id='other')
 and exists(select 1 from public.songs where id='personal-copy' and content_json->>'title'='Personal edit after deletion')
 and exists(select 1 from public.songs where id='other' and content_json->>'title'='Team edit after deletion')
 and exists(select 1 from public.setlist_songs where id='recipient-entry' and song_id='other'), 'source recovery never replays or overwrites independently edited destination charts');
select pg_temp.expect_sqlstate($q$select chordmaster_private.restore_deleted_team(current_setting('fixture.deleted_receipt')::uuid)$q$,'P0001');
rollback;

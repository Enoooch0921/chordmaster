begin;
create function pg_temp.check_roster(ok boolean, reason text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Roster assertion failed: %', reason; end if;
end; $$;
create function pg_temp.expect_denied(command text) returns void language plpgsql as $$
begin
  begin execute command;
  exception when insufficient_privilege or raise_exception then
    if sqlerrm = 'Access denied' then return; end if;
    raise;
  end;
  raise exception 'Roster or mutation unexpectedly allowed: %', command;
end; $$;
create function pg_temp.account(n int) returns uuid language sql immutable as $$
  select ('26040000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;
insert into auth.users(id,email)
select pg_temp.account(n), 'person' || n || '@example.invalid' from generate_series(1,10) n;
insert into public.profiles(id,email,display_name,avatar_url)
select id,email,case when id = pg_temp.account(5) then email else 'Test ' || split_part(email,'@',1) end,
  'https://example.invalid/avatar/' || email from auth.users where id in (
    select pg_temp.account(n) from generate_series(1,10) n
  ) on conflict (id) do update set display_name = excluded.display_name, avatar_url = excluded.avatar_url;
insert into public.libraries(id,name,kind,owner_user_id) values
  ('roster-lib','Library','team',pg_temp.account(1)),('other-lib','Other team','team',pg_temp.account(9)),
  ('personal-lib','Personal','personal',pg_temp.account(1));
insert into public.library_members(library_id,user_id,role) values
  ('roster-lib',pg_temp.account(1),'owner'),('roster-lib',pg_temp.account(4),'viewer'),
  ('roster-lib',pg_temp.account(6),'editor'),('roster-lib',pg_temp.account(7),'admin'),
  ('roster-lib',pg_temp.account(8),'viewer'),('other-lib',pg_temp.account(9),'owner'),
  ('other-lib',pg_temp.account(10),'admin'),('personal-lib',pg_temp.account(1),'owner') on conflict do nothing;
insert into public.projects(id,library_id,name,created_by,updated_by) values
  ('P','roster-lib','Project',pg_temp.account(1),pg_temp.account(1)),
  ('Q','roster-lib','Outside',pg_temp.account(1),pg_temp.account(1)),
  ('foreign-P','other-lib','Other team project',pg_temp.account(9),pg_temp.account(9)),
  ('personal-P','personal-lib','Personal project',pg_temp.account(1),pg_temp.account(1));
insert into public.setlists(id,library_id,name,display_mode,project_id,archived,created_by,updated_by) values
  ('A','roster-lib','Sunday','chord-fixed-key','P',false,pg_temp.account(1),pg_temp.account(1)),
  ('B','roster-lib','Archive','chord-fixed-key','P',true,pg_temp.account(1),pg_temp.account(1)),
  ('C','roster-lib','Outside','chord-fixed-key','Q',false,pg_temp.account(1),pg_temp.account(1)),
  ('D','roster-lib','Standalone','chord-fixed-key',null,false,pg_temp.account(1),pg_temp.account(1)),
  ('E','other-lib','Another team','chord-fixed-key','foreign-P',false,pg_temp.account(9),pg_temp.account(9));
insert into public.user_project_memberships(project_id,user_id,role) values
  ('P',pg_temp.account(2),'viewer'),('P',pg_temp.account(3),'manager'),('P',pg_temp.account(8),'viewer'),
  ('Q',pg_temp.account(6),'viewer');
insert into public.user_setlist_memberships(setlist_id,user_id,role) values
  ('A',pg_temp.account(3),'viewer'),('A',pg_temp.account(4),'manager'),('A',pg_temp.account(5),null),
  ('B',pg_temp.account(4),'viewer'),('C',pg_temp.account(6),'manager'),('D',pg_temp.account(6),'manager'),
  ('A',pg_temp.account(8),'viewer'),('E',pg_temp.account(8),'viewer');
-- User 8 accepted invitations before becoming a team administrator.
update public.library_members set role='admin' where library_id='roster-lib' and user_id=pg_temp.account(8);
insert into public.share_links(resource_type,resource_id,token,created_by) values
  ('setlist','A','test-setlist-invite',pg_temp.account(1)),('project','P','test-project-invite',pg_temp.account(1));

insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
  ('roster-song','roster-lib','Song','{"title":"Song","originalKey":"C","sections":[]}',pg_temp.account(1),pg_temp.account(1)),
  ('foreign-song','other-lib','Other','{"title":"Other","originalKey":"C","sections":[]}',pg_temp.account(9),pg_temp.account(9));
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json) values
  ('roster-entry','A','roster-song',0,'{"overrideKey":"C"}'),
  ('archived-entry','B','roster-song',0,'{}'),
  ('foreign-entry','E','foreign-song',0,'{}');

set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.account(1)::text,true);
do $$ declare
  project jsonb := public.get_share_member_roster('project','P');
  sunday jsonb := public.get_share_member_roster('setlist','A');
  archive jsonb := public.get_share_member_roster('setlist','B');
  child_only jsonb;
begin
  perform pg_temp.check_roster(project @> '{"canManageMembers":true,"activeToken":"test-project-invite","participantCount":7}',
    'manager sees seven distinct scoped participants including the team owner and admins');
  select value into child_only from jsonb_array_elements(project->'participants') where value->>'name' = 'Test person4';
  perform pg_temp.check_roster(not (child_only ? 'role') and jsonb_array_length(child_only->'sources')=2
    and child_only @> '{"email":"","teamRole":"viewer","sources":[{"kind":"setlist","id":"A","name":"Sunday","role":"manager"},{"kind":"setlist","id":"B","role":"viewer"}]}',
    'administrator can distinguish both direct child grants and an independent team role from a project role');
  perform pg_temp.check_roster(not (project->'participants' @> '[{"name":"Test person6"}]'),
    'unrelated team members are not enumerated');
  perform pg_temp.check_roster(sunday @> '{"canManageMembers":true,"activeToken":"test-setlist-invite","participantCount":7}',
    'setlist roster is deduplicated and exposes its own invitation to the owner');
  perform pg_temp.check_roster(sunday->'participants' @> '[{"name":"Test person2","email":"","joinedAt":""},{"name":"Test person3","email":"person3@example.invalid"}]',
    'setlist manager gets private contact details only on existing direct members');
  perform pg_temp.check_roster(sunday->'participants' @> '[{"email":"person5@example.invalid","role":"viewer","sources":[{"kind":"setlist","id":"A","role":"viewer"}]}]',
    'a restored legacy membership with null role is still shown as a direct viewer');
  perform pg_temp.check_roster(sunday->'participants' @> '[{"name":"Test person2","role":"viewer","sources":[{"kind":"project","id":"P","role":"viewer"}]},
    {"name":"Test person3","role":"manager","sources":[{"kind":"project","role":"manager"},{"kind":"setlist","id":"A","role":"viewer"}]}]',
    'viewer inherits on a setlist; project manager with direct viewer grant retains both sources');
  perform pg_temp.check_roster(archive->'participants' @> '[{"name":"Test person2","role":"viewer"},{"name":"Test person3","role":"manager"},{"name":"Test person4","role":"viewer"}]'
    and archive->>'participantCount'='6', 'archived sibling inherits the project and team admins but excludes Sunday-only guests');
  perform pg_temp.check_roster(public.get_share_member_roster('setlist','D') @> '{"participantCount":4,"participants":[{"sources":[{"kind":"setlist","id":"D"}]}]}',
    'standalone team setlist has direct participants plus team-wide administrators');
  perform pg_temp.check_roster(public.get_share_member_roster('project','personal-P')->>'participantCount'='0',
    'personal-library ownership does not introduce a team administrator');
end; $$;

select set_config('request.jwt.claim.sub',pg_temp.account(2)::text,true);
do $$ declare
  project jsonb := public.get_share_member_roster('project','P');
  sunday jsonb := public.get_share_member_roster('setlist','A');
begin
  perform pg_temp.check_roster(public.get_joined_projects() @> '[{"id":"P","role":"viewer","setlists":[{"id":"A"},{"id":"B","archived":true}]}]',
    'read-only project participant can already read these active and archived children');
  perform pg_temp.check_roster(sunday @> '{"canManageMembers":false,"activeToken":null,"activeCreatedAt":null,"participantCount":7,"participants":[{"name":"Test person4","role":"manager","sources":[{"kind":"setlist","id":"A"}]}]}'
    and public.get_share_member_roster('setlist','B')->>'participantCount'='6', 'viewer can see correct names and roles in either setlist');
  perform pg_temp.check_roster(project @> '{"canManageMembers":false,"activeToken":null,"activeCreatedAt":null,"participantCount":7,"participants":[{"name":"Test person4","sources":[{"id":"A"},{"id":"B"}]}]}',
    'project viewer can distinguish members with individual setlists');
  perform pg_temp.check_roster(position('@' in project::text)=0 and position('26040000' in project::text)=0 and
    not exists (select 1 from jsonb_array_elements(sunday->'participants') p where p->>'joinedAt'<>'' or p ? 'picture' or p->>'email'<>''
      or (p ? 'teamRole' and p->>'teamRole' not in ('owner','admin'))),
    'viewer cannot obtain profile email, email-valued names or avatars, ordinary team roles, account IDs, or join metadata');
  perform pg_temp.check_roster(project->'participants' @> '[{"name":"Test person1","teamRole":"owner","sources":[]},{"name":"Test person7","teamRole":"admin","role":"manager","sources":[]}]'
    and sunday->'participants' @> '[{"name":"Test person8","teamRole":"admin","role":"manager","sources":[]}]'
    and not (project->'participants' @> '[{"name":"Test person10"}]'),
    'read-only project viewer sees team administrators once with their team-wide designation');
  perform pg_temp.check_roster(not public.can_manage_share_resource('project','P') and not public.can_manage_share_resource('setlist','A'),
    'read-only visibility gives no invitation privileges');
end; $$;
select pg_temp.expect_denied($q$select public.get_share_member_roster('project','Q')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist','C')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist','D')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster(null,'P')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('project','missing')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist',null)$q$);
select pg_temp.expect_denied($q$select public.set_setlist_member_role('A',pg_temp.account(4),'viewer')$q$);
select pg_temp.expect_denied($q$select public.remove_shared_member('project','P',pg_temp.account(3))$q$);

select set_config('request.jwt.claim.sub',pg_temp.account(3)::text,true);
select pg_temp.check_roster(public.get_share_member_roster('project','P') @> '{"canManageMembers":false,"activeToken":null}'
  and public.can_manage_share_resource('project','P'), 'joined project manager keeps existing separate invite right but cannot manage this roster');
select pg_temp.expect_denied($q$select public.remove_shared_member('setlist','A',pg_temp.account(4))$q$);

select set_config('request.jwt.claim.sub',pg_temp.account(7)::text,true);
select pg_temp.check_roster(public.get_joined_projects()='[]' and public.get_joined_setlists()='[]' and
  public.get_share_member_roster('project','P') @> '{"canManageMembers":true,"activeToken":"test-project-invite"}' and
  public.get_share_member_roster('setlist','A') @> '{"canManageMembers":true,"activeToken":"test-setlist-invite"}',
  'a non-creator administrator manages all sharing in their own team without joining each resource');
select public.set_project_member_role('P',pg_temp.account(2),'manager');
select public.set_setlist_member_role('A',pg_temp.account(5),'manager');
select public.set_project_member_role('P',pg_temp.account(2),'viewer');
select public.set_setlist_member_role('A',pg_temp.account(5),'viewer');
select pg_temp.expect_denied($q$select public.get_share_member_roster('project','foreign-P')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist','E')$q$);
select pg_temp.expect_denied($q$select public.set_project_member_role('foreign-P',pg_temp.account(2),'manager')$q$);

select set_config('request.jwt.claim.sub',pg_temp.account(5)::text,true);
select pg_temp.check_roster(public.get_joined_projects()='[]' and jsonb_array_length(public.get_joined_setlists())=1
  and public.get_joined_setlists()#>>'{0,id}'='A','direct-only viewer has only their invited setlist');
select pg_temp.expect_denied($q$select public.get_share_member_roster('project','P')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist','B')$q$);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist','A')$q$);

-- A real team role overrides a weaker saved invitation, without changing the
-- grant that will apply again after a demotion.
reset role;
insert into public.projects(id,library_id,name,created_by,updated_by) values
  ('editor-P','roster-lib','Owned by editor',pg_temp.account(6),pg_temp.account(6));
insert into public.user_project_memberships(project_id,user_id,role) values ('editor-P',pg_temp.account(2),'viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.account(6)::text,true);
select pg_temp.check_roster(not public.can_write_project('editor-P'),
  'creating a project does not grant a song library manager project management');
select pg_temp.expect_denied($q$select public.get_share_member_roster('project','editor-P')$q$);
select pg_temp.expect_denied($q$select public.set_project_member_role('editor-P',pg_temp.account(2),'manager')$q$);
select pg_temp.expect_denied($q$select public.appoint_project_manager('editor-P',pg_temp.account(2))$q$);

select set_config('request.jwt.claim.sub',pg_temp.account(8)::text,true);
select pg_temp.check_roster(public.get_admin_resource_library('setlist','A')='roster-lib'
  and public.get_admin_resource_library('project','P')='roster-lib'
  and public.get_admin_resource_library('setlist','E') is null
  and public.get_admin_resource_library('song','roster-song') is null
  and public.get_admin_resource_library('project','personal-P') is null
  and public.get_joined_setlists() @> '[{"id":"A","role":"manager","directRole":"viewer"},{"id":"E","role":"viewer"}]'
  and public.get_joined_projects() @> '[{"id":"P","role":"manager","directRole":"viewer"}]',
  'same-team admin resolves the canonical library and the effective joined role');
select pg_temp.check_roster((select jsonb_array_length(m->'sources')=0 from jsonb_array_elements(
  public.get_share_member_roster('setlist','A')->'participants') m where m->>'name'='Test person8'),
  'only the top team role appears even with a historical viewer grant');
select public.set_shared_entry_key_checked('roster-entry','C','D');
select pg_temp.check_roster(public.save_shared_setlist_song_settings('A','roster-entry','{"tempo":95}') @> '{"tempo":95}',
  'admin using shared APIs can really persist key and tempo');
select public.reorder_workspace_setlist('A','["roster-entry"]','["roster-entry"]');
select public.reorder_project_setlist('A','["roster-entry"]');
select pg_temp.expect_denied($q$select public.set_project_setlist_song_key('archived-entry','D')$q$);
select pg_temp.expect_denied($q$select public.set_project_setlist_song_key('foreign-entry','D')$q$);
select pg_temp.expect_denied($q$select public.reorder_project_setlist('D','[]')$q$);

select pg_temp.check_roster(public.get_share_member_roster('project','P')->>'canAppointProjectManagers'='true'
  and public.get_share_member_roster('setlist','A') ? 'canAppointProjectManagers' = false,
  'team manager authority is specific to this project');
select pg_temp.check_roster((select array_agg(c->>'userId' order by c->>'userId') =
  array[pg_temp.account(2)::text,pg_temp.account(4)::text,pg_temp.account(5)::text,pg_temp.account(6)::text]
  and position('@' in jsonb_agg(c)::text)=0 from jsonb_array_elements(public.list_project_manager_candidates('P')) c),
  'only team or scoped share participants appear as candidates, excluding already appointed and team admins');
select pg_temp.expect_denied($q$select public.appoint_project_manager('foreign-P',pg_temp.account(5))$q$);
select pg_temp.expect_denied($q$select public.appoint_project_manager('P',pg_temp.account(9))$q$);
select pg_temp.expect_denied($q$select public.appoint_project_manager('P',pg_temp.account(7))$q$);
select pg_temp.expect_denied($q$select public.set_project_member_role('P',pg_temp.account(8),'manager')$q$);
select pg_temp.expect_denied($q$select public.set_setlist_member_role('A',pg_temp.account(8),'manager')$q$);
select public.appoint_project_manager('P',pg_temp.account(5));
select public.appoint_project_manager('P',pg_temp.account(5));
select public.appoint_project_manager('P',pg_temp.account(6));

select set_config('request.jwt.claim.sub',pg_temp.account(5)::text,true);
select pg_temp.check_roster(public.get_shared_manager_scope('project','P')='project'
  and public.get_shared_manager_scope('setlist','A')='project'
  and public.get_joined_setlists() @> '[{"id":"A","role":"manager","directRole":"viewer"}]'
  and public.get_shared_manager_scope('setlist','B') is null
  and public.get_shared_manager_scope('setlist','C') is null
  and public.get_admin_resource_library('project','P') is null
  and public.get_share_member_roster('project','P')->>'canAppointProjectManagers'='false',
  'child-only viewer becomes manager across the project, with no sibling or team authority');
select public.set_shared_entry_key_checked('roster-entry','D','E');
select pg_temp.expect_denied($q$select public.appoint_project_manager('P',pg_temp.account(4))$q$);
select pg_temp.expect_denied($q$select public.list_project_manager_candidates('P')$q$);
select pg_temp.check_roster((select count(*)=1 from public.notifications where type='member_promoted'
  and resource_type='project' and resource_id='P' and recipient_user_id=auth.uid()), 'repeated appointment is idempotent');
select set_config('request.jwt.claim.sub',pg_temp.account(6)::text,true);
select pg_temp.check_roster(public.get_shared_manager_scope('setlist','A')='project'
  and public.get_shared_manager_scope('setlist','C')='setlist'
  and public.get_admin_resource_library('setlist','A') is null, 'ordinary team role can use assigned scope');
select set_config('request.jwt.claim.sub',pg_temp.account(1)::text,true);
select public.share_to_contacts('setlist','A',array[pg_temp.account(7)]);
select public.share_to_contacts('project','P',array[pg_temp.account(7)]);
select set_config('request.jwt.claim.sub',pg_temp.account(7)::text,true);
select public.join_shared_setlist('test-setlist-invite');
select public.join_shared_project('test-project-invite');
select pg_temp.check_roster(public.get_joined_projects()='[]' and public.get_joined_setlists()='[]',
  'opening an invitation creates no subordinate membership for a team administrator');
select set_config('request.jwt.claim.sub',pg_temp.account(1)::text,true);
select pg_temp.check_roster(public.get_admin_resource_library('setlist','A')='roster-lib'
  and public.get_admin_resource_library('project','personal-P') is null, 'team owner resolution excludes personal data');
select public.update_team_member_role('roster-lib',pg_temp.account(8),'viewer');
select set_config('request.jwt.claim.sub',pg_temp.account(8)::text,true);
select pg_temp.check_roster(public.get_admin_resource_library('setlist','A') is null
  and public.get_joined_setlists() @> '[{"id":"A","role":"viewer"}]'
  and public.get_joined_projects() @> '[{"id":"P","role":"viewer"}]', 'demotion immediately restores the original sharing level');
select pg_temp.expect_denied($q$select public.set_project_setlist_song_key('roster-entry','F')$q$);
select pg_temp.expect_denied($q$select public.appoint_project_manager('P',pg_temp.account(2))$q$);

select set_config('request.jwt.claim.sub',pg_temp.account(1)::text,true);
select public.remove_shared_member('project','P',pg_temp.account(2));
select set_config('request.jwt.claim.sub',pg_temp.account(2)::text,true);
select pg_temp.expect_denied($q$select public.get_share_member_roster('setlist','A')$q$);
reset role;
select pg_temp.check_roster(bool_and(has_function_privilege('authenticated', f, 'execute')
  and not has_function_privilege('anon', f, 'execute') and not (select prosecdef from pg_proc where oid = f::regprocedure)),
  'new public endpoints use invoker security and require authentication') from unnest(array[
  'public.get_admin_resource_library(text,text)', 'public.get_shared_manager_scope(text,text)',
  'public.list_project_manager_candidates(text)', 'public.appoint_project_manager(text,uuid)'
]) f;
select pg_temp.check_roster(not has_function_privilege('anon','public.get_share_member_roster(text,text)','execute')
  and not has_function_privilege('anon','chordmaster_private.share_member_roster(text,text)','execute'),
  'anonymous role cannot call roster functions');
rollback;

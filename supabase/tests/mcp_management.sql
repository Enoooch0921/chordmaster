begin;

create function pg_temp.check_ok(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAIL %',message; end if;
end $$;
create function pg_temp.denied(statement text, pattern text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when others then
    if sqlerrm not like pattern then raise exception 'Expected %, got %',pattern,sqlerrm; end if;
    return;
  end;
  raise exception 'Unexpectedly succeeded: %',statement;
end $$;
create function pg_temp.sign_in(actor text, session_id text) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('session_id',session_id)::text,true)
  from (select set_config('request.jwt.claim.sub',actor,true)) t;
$$;

insert into auth.users(id,email) values
 ('81600000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('81600000-0000-4000-8000-000000000002','guest@example.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('team','Band','team','81600000-0000-4000-8000-000000000001'),
 ('personal','Personal','personal','81600000-0000-4000-8000-000000000001');
insert into public.library_members(library_id,user_id,role) values
 ('team','81600000-0000-4000-8000-000000000001','owner'),
 ('personal','81600000-0000-4000-8000-000000000001','owner') on conflict do nothing;
insert into chordmaster_private.mcp_write_users(user_id) values ('81600000-0000-4000-8000-000000000002');
insert into chordmaster_private.mcp_connections(user_id,session_id,client_id,client_name,scopes)
values ('81600000-0000-4000-8000-000000000001','owner-ai','management-client','Management test',
    array['chordmaster.read','chordmaster.project.propose','chordmaster.setlist.propose']),
  ('81600000-0000-4000-8000-000000000001','owner-arrange','arranger','Arrangement test',
    array['chordmaster.read','chordmaster.setlist.propose']),
  ('81600000-0000-4000-8000-000000000002','guest-ai','management-client','Management test',
    array['chordmaster.read','chordmaster.setlist.propose']);
insert into public.projects(id,library_id,name,created_by,updated_by) values
 ('first-project','team','First','81600000-0000-4000-8000-000000000001','81600000-0000-4000-8000-000000000001'),
 ('personal-project','personal','Personal','81600000-0000-4000-8000-000000000001','81600000-0000-4000-8000-000000000001');
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('song','team','Original','{"title":"Original","originalKey":"C","currentKey":"C","tempo":95,"sections":[{"id":"chorus","title":"Chorus","bars":[]}]}',
 '81600000-0000-4000-8000-000000000001','81600000-0000-4000-8000-000000000001');

create temporary table cases(name text primary key, proposal jsonb);
grant all on cases to authenticated;
create function pg_temp.proposal_id(name_arg text) returns uuid language sql as $$
  select (proposal->>'id')::uuid from cases where name=name_arg;
$$;
create function pg_temp.receipt_id(name_arg text) returns text language sql as $$
  select public.mcp_get_proposal(pg_temp.proposal_id(name_arg))#>>'{receipt,resource_id}';
$$;
create function pg_temp.entry_id(name_arg text, requested_position int) returns text language sql as $$
  select id from public.setlist_songs where setlist_id=pg_temp.receipt_id(name_arg) and order_index=requested_position;
$$;
create function pg_temp.stage(k text,p jsonb) returns jsonb language sql as $$
  select public.mcp_propose(k,p,gen_random_uuid());
$$;

set local role authenticated;
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-arrange');
select pg_temp.denied($q$select pg_temp.stage('create_project','{"library_id":"team","name":"Sunday"}')$q$,'Access denied');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.check_ok((select count(*)=2 from public.mcp_projects), 'owner sees manageable projects');
insert into cases values ('project',pg_temp.stage('create_project','{"library_id":"team","name":"Sunday"}'));
select pg_temp.check_ok((select proposal#>>'{preview,library_name}'='Band' from cases where name='project'),'project preview names its library');
select pg_temp.check_ok((select count(*)=2 from public.projects),'preview did not create a project');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('project'))$q$,'Open ChordMaster%');

select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('project'))#>>'{receipt,resource_type}'='project','project created');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('list',pg_temp.stage('create_setlist',jsonb_build_object('library_id','team','name','Practice',
  'project_id',pg_temp.receipt_id('project'),'songs','[{"song_id":"song"},{"song_id":"song","key":"D"},{"song_id":"song"}]'::jsonb)));
select pg_temp.check_ok((select proposal#>>'{preview,project}'='Sunday' and proposal#>>'{preview,after,1,bpm}'='95' from cases where name='list'),
  'new setlist previews project and the original song tempo');
select pg_temp.denied($q$select pg_temp.stage('create_setlist','{"library_id":"team","name":"Cross-library","project_id":"personal-project","songs":[]}')$q$,'Access denied');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('list'))->>'status'='confirmed','placed new setlist in project');

select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('stale',pg_temp.stage('edit_setlist',jsonb_build_object('setlist_id',pg_temp.receipt_id('list'),
  'operations',jsonb_build_array(jsonb_build_object('op','set_bpm','entry_id',pg_temp.entry_id('list',1),'bpm',108)))));
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-web');
update public.setlist_songs set override_json=jsonb_set(override_json,'{songData,tempo}','98') where id=pg_temp.entry_id('list',1);
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('stale'))$q$,'Proposal conflict:%');

select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('arrange',pg_temp.stage('edit_setlist',jsonb_build_object('setlist_id',pg_temp.receipt_id('list'),
  'settings','{"name":"First rehearsal","project_id":"first-project"}'::jsonb,
  'operations',jsonb_build_array(jsonb_build_object('op','set_bpm','entry_id',pg_temp.entry_id('list',1),'bpm',108),
    jsonb_build_object('op','set_key','entry_id',pg_temp.entry_id('list',1),'key','G'),
    jsonb_build_object('op','remove','entry_id',pg_temp.entry_id('list',2))))));
select pg_temp.check_ok((select proposal#>>'{preview,before_project}'='Sunday' and proposal#>>'{preview,project}'='First'
  and proposal#>>'{preview,before,1,bpm}'='98' and proposal#>>'{preview,after,1,bpm}'='108' and proposal#>>'{preview,after,1,key}'='G'
  and jsonb_array_length(proposal#>'{preview,after}')=2 from cases where name='arrange'),'combined preview contains exact effects');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('arrange'))->>'status'='confirmed','combined edits confirmed');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('arrange'))->>'status'='confirmed','repeated confirmation is idempotent');
select pg_temp.check_ok((select content_json->>'tempo'='95' from public.songs where id='song'),'original song tempo preserved');
select pg_temp.check_ok((select override_json#>>'{songData,tempo}'='95' from public.setlist_songs where id=pg_temp.entry_id('list',0))
  and (select override_json#>>'{songData,tempo}'='108' and override_json#>>'{songData,sections,0,id}'='chorus'
    and override_json->>'overrideKey'='G' from public.setlist_songs where id=pg_temp.entry_id('list',1)),
  'only the selected occurrence changes tempo and key');
select pg_temp.check_ok((select name='First rehearsal' and project_id='first-project' from public.mcp_setlists where id=pg_temp.receipt_id('list')),
  'setlist read API reflects its new project and name');

select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('archive-list',pg_temp.stage('edit_setlist',jsonb_build_object('setlist_id',pg_temp.receipt_id('list'),
  'settings','{"archived":true}'::jsonb,'operations','[]'::jsonb)));
insert into cases values ('archive-project',pg_temp.stage('edit_project',jsonb_build_object('project_id',pg_temp.receipt_id('project'),
  'settings','{"name":"Past rehearsals","archived":true}'::jsonb)));
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('archive-list'))->>'status'='confirmed','setlist archived');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('archive-project'))->>'status'='confirmed','project renamed and archived');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('restore-list',pg_temp.stage('edit_setlist',jsonb_build_object('setlist_id',pg_temp.receipt_id('list'),
  'settings','{"archived":false,"project_id":null}'::jsonb,'operations','[]'::jsonb)));
insert into cases values ('restore-project',pg_temp.stage('edit_project',jsonb_build_object('project_id',pg_temp.receipt_id('project'),
  'settings','{"archived":false}'::jsonb)));
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('restore-list'))->>'status'='confirmed','setlist restored to ungrouped');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('restore-project'))->>'status'='confirmed','project restored');
select pg_temp.check_ok((select not archived and project_id is null from public.setlists where id=pg_temp.receipt_id('list')),'restored list remains ungrouped');
select pg_temp.check_ok((select not archived and name='Past rehearsals' from public.projects where id=pg_temp.receipt_id('project')),'restored project retains name');

create temporary table guest_targets as select pg_temp.receipt_id('list') as list_id, pg_temp.entry_id('list',1) as entry_id;
reset role;
insert into public.user_setlist_memberships(user_id,setlist_id,role)
select '81600000-0000-4000-8000-000000000002',list_id,'manager' from guest_targets;
select pg_temp.check_ok((select count(*)=1 from chordmaster_private.workspace_trash where resource_type='entry'),'removed entry preserved in workspace trash');
set local role authenticated;
select pg_temp.sign_in('81600000-0000-4000-8000-000000000002','guest-ai');
select pg_temp.check_ok((select count(*)=0 from public.mcp_projects),'direct setlist manager cannot browse projects');
select pg_temp.denied($q$select pg_temp.stage('edit_setlist',jsonb_build_object('setlist_id',list_id,
  'operations',jsonb_build_array(jsonb_build_object('op','set_bpm','entry_id',entry_id,'bpm',110)))) from guest_targets$q$,'Access denied');
select pg_temp.check_ok((select pg_temp.stage('edit_setlist',jsonb_build_object('setlist_id',list_id,
  'operations',jsonb_build_array(jsonb_build_object('op','set_key','entry_id',entry_id,'key','F'))))->>'status'='pending' from guest_targets),
  'legacy invited manager can still stage Key for the shared setlist');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000002','guest-web');
select pg_temp.denied($q$select public.save_shared_setlist_song_settings_checked(list_id,entry_id,'{"tempo":110}','98')
  from guest_targets$q$,'演出 BPM 已變更%');
select pg_temp.check_ok((select public.save_shared_setlist_song_settings_checked(list_id,entry_id,'{"tempo":110}','108')->>'tempo'='110'
  from guest_targets),'shared manager can update with current expected BPM');

rollback;

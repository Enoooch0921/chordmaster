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
create function pg_temp.sign_in(actor text, session_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',actor,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',session_id)::text,true);
end $$;
create function pg_temp.connect() returns jsonb language sql security definer set search_path='' as $$
  select public.mcp_check_connection('test-client','Personal permissions',sid,scopes,issued,encode(
    chordmaster_private.mcp_connection_mac(auth.uid(),sid,'test-client','Personal permissions',scopes,issued,
      decode(repeat('42',32),'hex')),'hex'))
  from (select auth.jwt()->>'session_id' as sid,
    array['chordmaster.project.propose','chordmaster.read','chordmaster.score.draft','chordmaster.setlist.propose'] as scopes,
    floor(extract(epoch from clock_timestamp()))::bigint as issued) t
$$;
create function pg_temp.score() returns jsonb language sql as $$
  select '{"title":"Imported chart","originalKey":"C","currentKey":"C","timeSignature":"4/4",
    "sections":[{"title":"Verse","bars":[{"chords":["1"],"chordTimingUnspecified":true}]}]}'::jsonb
$$;
create function pg_temp.stage(kind text, payload jsonb) returns jsonb language sql as $$
  select public.mcp_propose(kind,payload,gen_random_uuid());
$$;

insert into auth.users(id,email) values
 ('81700000-0000-4000-8000-000000000001','personal-owner@mcp.invalid'),
 ('81700000-0000-4000-8000-000000000002','other-owner@mcp.invalid'),
 ('81700000-0000-4000-8000-000000000003','two-team-admin@mcp.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('personal-one','My library','personal','81700000-0000-4000-8000-000000000001'),
 ('personal-two','Other personal library','personal','81700000-0000-4000-8000-000000000002'),
 ('team-a','Team A','team','81700000-0000-4000-8000-000000000002'),
 ('team-b','Team B','team','81700000-0000-4000-8000-000000000002');
insert into public.library_members(library_id,user_id,role) values
 ('personal-one','81700000-0000-4000-8000-000000000001','owner'),
 ('personal-two','81700000-0000-4000-8000-000000000002','owner'),
 ('team-a','81700000-0000-4000-8000-000000000002','owner'),
 ('team-b','81700000-0000-4000-8000-000000000002','owner'),
 ('team-b','81700000-0000-4000-8000-000000000001','editor'),
 ('team-a','81700000-0000-4000-8000-000000000003','admin'),
 ('team-b','81700000-0000-4000-8000-000000000003','viewer') on conflict do nothing;
insert into chordmaster_private.mcp_service_config(connection_key) values(decode(repeat('42',32),'hex'));
insert into public.projects(id,library_id,name,created_by,updated_by)
  select t.id,lib,label,owner_user_id,owner_user_id
  from (values ('mine','personal-one','My project'),('b-project','team-b','Team B project')) t(id,lib,label)
  join public.libraries l on l.id=lib;
insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
  select 'song-'||id,id,'Same title','{"title":"Same title","currentKey":"C","originalKey":"C","tempo":94,"sections":[]}',
    owner_user_id,owner_user_id from public.libraries;
insert into public.setlists(id,library_id,name,display_mode,created_by,updated_by)
  select 'list-'||id,id,'Same name','chord-fixed-key',owner_user_id,owner_user_id from public.libraries;
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json)
  select 'entry-'||id,'list-'||id,'song-'||id,0,'{}' from public.libraries;
insert into public.user_setlist_memberships(user_id,setlist_id,role)
values ('81700000-0000-4000-8000-000000000001','list-personal-two','manager');

create temporary table proposals(name text primary key, document jsonb);
grant all on proposals to authenticated;
create function pg_temp.proposal_id(name_arg text) returns uuid language sql as $$
  select (document->>'id')::uuid from proposals where name=name_arg;
$$;

set local role authenticated;
select pg_temp.sign_in('81700000-0000-4000-8000-000000000001','personal-ai');
select pg_temp.check_ok(pg_temp.connect()->'write_enabled'='true', 'unflagged personal owner receives proposal eligibility');
select pg_temp.check_ok((select library_id='personal-one' and library_kind='personal' and library_name='My library'
  from public.mcp_setlists where id='list-personal-one'),'the owner can identify a personal setlist destination');
select pg_temp.check_ok((select library_id is null and library_kind is null and library_name is null
  from public.mcp_setlists where id='list-personal-two'),'directly shared setlist does not disclose library metadata');
select pg_temp.check_ok((select not (t->>'can_create_setlist')::boolean and not (t->>'can_import_score')::boolean
  from jsonb_array_elements(public.mcp_list_targets()->'libraries') t where t->>'id'='team-b'),
  'ordinary editor rights in a team do not gain MCP proposal rights from personal ownership');
select pg_temp.denied($q$select pg_temp.stage('edit_setlist','{"setlist_id":"list-personal-two","operations":[{"op":"set_key","entry_id":"entry-personal-two","key":"G"}]}')$q$,'Access denied');
select pg_temp.denied($q$select pg_temp.stage('edit_setlist','{"setlist_id":"list-team-b","operations":[{"op":"set_key","entry_id":"entry-team-b","key":"G"}]}')$q$,'Access denied');
select pg_temp.denied($q$select pg_temp.stage('create_project','{"library_id":"team-b","name":"Denied"}')$q$,'Access denied');
select pg_temp.denied($q$select pg_temp.stage('import_score',jsonb_build_object('library_id','personal-two','score',pg_temp.score()))$q$,'Access denied');
select pg_temp.denied($q$select pg_temp.stage('import_score',jsonb_build_object('library_id','team-b','score',pg_temp.score()))$q$,'Access denied');

insert into proposals values
 ('personal-chart',pg_temp.stage('import_score',jsonb_build_object('library_id','personal-one','score',pg_temp.score()))),
 ('personal-project',pg_temp.stage('edit_project','{"project_id":"mine","settings":{"name":"Rehearsals"}}')),
 ('personal-list',pg_temp.stage('create_setlist','{"library_id":"personal-one","project_id":"mine","name":"Practice","songs":[{"song_id":"song-personal-one"}]}')),
 ('personal-arrangement',pg_temp.stage('edit_setlist','{"setlist_id":"list-personal-one","operations":[{"op":"set_key","entry_id":"entry-personal-one","key":"G"},{"op":"set_bpm","entry_id":"entry-personal-one","bpm":105}]}'));
select pg_temp.check_ok((select count(*)=4 and bool_and(document->'preview' @>
  '{"library_id":"personal-one","library_kind":"personal","library_name":"My library"}') from proposals),
  'every personal preview shows the trusted destination');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('personal-arrangement'))$q$,'Open ChordMaster%');
select pg_temp.check_ok((select override_json='{}' from public.setlist_songs where id='entry-personal-one'),
  'staging leaves the actual setlist unchanged');

select pg_temp.sign_in('81700000-0000-4000-8000-000000000001','personal-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('personal-chart'),pg_temp.score())
  #>>'{receipt,library_id}'='personal-one','browser can confirm own score import');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('personal-list'))
  #>>'{receipt,library_id}'='personal-one','browser can confirm own new setlist');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('personal-project'))
  #>>'{receipt,library_id}'='personal-one','browser can confirm own project edit');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('personal-arrangement'))->>'status'='confirmed',
  'browser can confirm own setlist changes');
select pg_temp.check_ok((select override_json->>'overrideKey'='G' and override_json#>>'{songData,tempo}'='105'
  from public.setlist_songs where id='entry-personal-one'),'Key and BPM applied to the selected personal occurrence');
select pg_temp.check_ok((select content_json->>'tempo'='94' from public.songs where id='song-personal-one'),
  'the personal original keeps its own BPM');

select pg_temp.sign_in('81700000-0000-4000-8000-000000000003','admin-ai');
select pg_temp.check_ok(pg_temp.connect()->'write_enabled'='true','admin without a pilot row also qualifies');
insert into proposals values ('legacy-team',public.mcp_propose('edit_setlist',
  '{"setlist_id":"list-team-a","operations":[{"op":"set_bpm","entry_id":"entry-team-a","bpm":97}]}',
  '81710000-0000-4000-8000-000000000001'));
reset role;
update public.library_members set role='admin'
where library_id='team-b' and user_id='81700000-0000-4000-8000-000000000003';
set local role authenticated;
select pg_temp.check_ok((public.mcp_propose('edit_setlist',
  '{"setlist_id":"list-team-a","operations":[{"op":"set_bpm","entry_id":"entry-team-a","bpm":97}]}',
  '81710000-0000-4000-8000-000000000001')->>'id')::uuid=pg_temp.proposal_id('legacy-team'),
  'a pending proposal created before multi-team access keeps its existing request ID and destination');
select pg_temp.sign_in('81700000-0000-4000-8000-000000000003','admin-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('legacy-team'))#>>'{receipt,library_id}'='team-a',
  'an existing unambiguous preview can still be confirmed after a second team is added');
select pg_temp.sign_in('81700000-0000-4000-8000-000000000003','admin-ai');
select pg_temp.check_ok((select count(distinct library_id)=2 from public.mcp_setlists where name='Same name'),
  'same-name setlists in two teams keep separate visible library IDs');
select pg_temp.check_ok((select library_id='team-b' and library_kind='team' and library_name='Team B'
  from public.mcp_projects where id='b-project'),'visible project includes its distinct team destination');
select pg_temp.denied($q$select pg_temp.stage('create_setlist','{"library_id":"team-a","project_id":"b-project","name":"Cross-team","songs":[]}')$q$,'Access denied');
select pg_temp.denied($q$select pg_temp.stage('create_setlist','{"library_id":"team-a","name":"Cross-team","songs":[{"song_id":"song-team-b"}]}')$q$,'Active song not found%');
select pg_temp.denied($q$select pg_temp.stage('edit_setlist','{"setlist_id":"list-team-a","operations":[{"op":"set_bpm","entry_id":"entry-team-b","bpm":106}]}')$q$,'Setlist entry not found');
select pg_temp.denied($q$select pg_temp.stage('edit_setlist','{"setlist_id":"list-team-a","operations":[{"op":"set_bpm","entry_id":"entry-team-a","bpm":106}]}')$q$,'Proposal library required');
select pg_temp.denied($q$select pg_temp.stage('edit_setlist','{"library_id":"team-b","setlist_id":"list-team-a","operations":[{"op":"set_bpm","entry_id":"entry-team-a","bpm":106}]}')$q$,'Proposal destination does not match%');
select pg_temp.denied($q$select pg_temp.stage('edit_project','{"project_id":"b-project","settings":{"name":"Explicit team needed"}}')$q$,'Proposal library required');
select pg_temp.denied($q$select pg_temp.stage('edit_project','{"library_id":"team-a","project_id":"b-project","settings":{"name":"Mismatch"}}')$q$,'Proposal destination does not match%');
insert into proposals values
 ('team-a',pg_temp.stage('edit_setlist','{"library_id":"team-a","setlist_id":"list-team-a","operations":[{"op":"set_bpm","entry_id":"entry-team-a","bpm":106}]}')),
 ('team-b',pg_temp.stage('edit_setlist','{"library_id":"team-b","setlist_id":"list-team-b","operations":[{"op":"set_bpm","entry_id":"entry-team-b","bpm":117}]}'));
select pg_temp.check_ok((select count(*)=2 and bool_and(document#>>'{preview,library_id}'=name
  and document#>>'{preview,library_kind}'='team') from proposals where name in ('team-a','team-b')),
  'each team edit previews its own trusted destination');

reset role;
update public.library_members set role='editor'
where library_id='team-b' and user_id='81700000-0000-4000-8000-000000000003';
set local role authenticated;
select pg_temp.sign_in('81700000-0000-4000-8000-000000000003','admin-web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('team-b'))$q$,'Proposal unavailable');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('team-a'))#>>'{receipt,library_id}'='team-a',
  'membership change in Team B does not disable the Team A proposal');
select pg_temp.check_ok((select override_json='{}' from public.setlist_songs where id='entry-team-b'),
  'the declined Team B change left its selected occurrence untouched');
rollback;

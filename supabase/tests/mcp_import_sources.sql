begin;

create function pg_temp.check_ok(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAIL %',message; end if;
end $$;
create function pg_temp.denied(statement text, like_message text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when others then
    if sqlerrm not like like_message then raise exception 'Expected %, got %',like_message,sqlerrm; end if;
    return;
  end;
  raise exception 'Unexpectedly succeeded: %',statement;
end $$;
create function pg_temp.sign_in(actor text, session_id text) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('session_id',session_id)::text,true)
  from (select set_config('request.jwt.claim.sub',actor,true)) t;
$$;
create function pg_temp.score() returns jsonb language sql as $$
  select '{"title":"Rehearsal song","originalKey":"G","currentKey":"G","timeSignature":"4/4", "tempo":94,
    "sections":[{"title":"Chorus","bars":[{"chords":["G","C"],"chordTimingUnspecified":true}]}]}'::jsonb
$$;
create function pg_temp.propose(library text, source jsonb, request_id uuid default gen_random_uuid())
returns jsonb language sql as $$
  select public.mcp_propose('import_score',jsonb_build_object('library_id',library,'score',pg_temp.score(),
    'questions',jsonb_build_array('01:35 Chorus bass?')) || case when source is null then '{}'::jsonb
    else jsonb_build_object('source',source) end,request_id)
$$;

insert into auth.users(id,email) values
 ('81500000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('81500000-0000-4000-8000-000000000002','admin@example.invalid'),
 ('81500000-0000-4000-8000-000000000003','editor@example.invalid'),
 ('81500000-0000-4000-8000-000000000004','manager@example.invalid'),
 ('81500000-0000-4000-8000-000000000005','viewer@example.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('owner-personal','Personal','personal','81500000-0000-4000-8000-000000000001'),
 ('shared-band','Band','team','81500000-0000-4000-8000-000000000001'),
 ('separate-band','Another band','team','81500000-0000-4000-8000-000000000003');
insert into public.library_members(library_id,user_id,role) values
 ('owner-personal','81500000-0000-4000-8000-000000000001','owner'),
 ('shared-band','81500000-0000-4000-8000-000000000001','owner'),
 ('shared-band','81500000-0000-4000-8000-000000000002','admin'),
 ('shared-band','81500000-0000-4000-8000-000000000003','editor'),
 ('shared-band','81500000-0000-4000-8000-000000000004','viewer'),
 ('shared-band','81500000-0000-4000-8000-000000000005','viewer'),
 ('separate-band','81500000-0000-4000-8000-000000000003','owner') on conflict do nothing;
insert into public.setlists(id,library_id,name,display_mode,created_by,updated_by) values
 ('import-service','shared-band','Sunday','chord-fixed-key','81500000-0000-4000-8000-000000000001','81500000-0000-4000-8000-000000000001');
insert into public.user_setlist_memberships(user_id,setlist_id,role) values
 ('81500000-0000-4000-8000-000000000004','import-service','manager');
insert into chordmaster_private.mcp_write_users(user_id) values
 ('81500000-0000-4000-8000-000000000004'),('81500000-0000-4000-8000-000000000005');
insert into chordmaster_private.mcp_connections(user_id,session_id,client_id,client_name,scopes)
select id,split_part(email,'@',1)||'-ai','import-client','Import test',array['chordmaster.read','chordmaster.score.draft']
from auth.users where id between '81500000-0000-4000-8000-000000000001' and '81500000-0000-4000-8000-000000000005';
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('original','shared-band','Rehearsal song',pg_temp.score(),
  '81500000-0000-4000-8000-000000000001','81500000-0000-4000-8000-000000000001');
create temporary table sources(name text primary key, proposal jsonb);
grant all on sources to authenticated;
create function pg_temp.proposal_id(name_arg text) returns uuid language sql as $$
  select (proposal->>'id')::uuid from sources where name=name_arg;
$$;

set local role authenticated;
select pg_temp.sign_in('81500000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.check_ok((select bool_and(t->'can_import_score'='true') and count(*)=2
  from jsonb_array_elements(public.mcp_list_targets()->'libraries') t),'owner sees personal and team destinations');
insert into sources values ('paper',pg_temp.propose('owner-personal',null));
select pg_temp.check_ok((select proposal#>>'{preview,source,kind}'='paper' and proposal#>>'{preview,library_kind}'='personal'
  from sources where name='paper'),'legacy v1 paper payload defaults to paper');
select pg_temp.denied($q$select pg_temp.propose('owner-personal','{"kind":"audio","start_seconds":30,"end_seconds":20}')$q$,
  'Invalid source range');
select pg_temp.denied($q$select pg_temp.propose('owner-personal','{"kind":"audio","start_seconds":-1}')$q$,
  'Invalid source timestamp');
select pg_temp.denied($q$select pg_temp.propose('owner-personal','{"kind":"audio","start_seconds":null}')$q$,
  'Invalid source timestamp');
select pg_temp.denied($q$select pg_temp.propose('owner-personal','{"kind":"youtube","youtube_video_id":"https://youtu.be/A1B2C3D4E5F"}')$q$,
  'Invalid score source');
select pg_temp.denied($q$select pg_temp.propose('owner-personal','{"kind":"paper","url":"https://example.invalid"}')$q$,
  'Invalid score source');
insert into sources values ('audio',pg_temp.propose('shared-band','{"kind":"audio","start_seconds":50,"end_seconds":150}'));
select pg_temp.check_ok((select proposal#>>'{preview,source,start_seconds}'='50' and proposal#>>'{preview,source,end_seconds}'='150'
  and proposal#>>'{preview,questions,0}'='01:35 Chorus bass?' from sources where name='audio'),'timed audio review');

select pg_temp.sign_in('81500000-0000-4000-8000-000000000002','admin-ai');
select pg_temp.check_ok((select bool_and(t->'can_import_score'='true') and count(*)=1
  from jsonb_array_elements(public.mcp_list_targets()->'libraries') t),'admin sees writable team only');
select pg_temp.denied($q$select pg_temp.propose('owner-personal','{"kind":"paper"}')$q$,'Access denied');
insert into sources values ('youtube',pg_temp.propose('shared-band','{"kind":"youtube","youtube_video_id":"A1B2C3D4E5F","start_seconds":90}',
  '81510000-0000-4000-8000-000000000001'));
select pg_temp.check_ok((pg_temp.propose('shared-band','{"kind":"youtube","youtube_video_id":"A1B2C3D4E5F","start_seconds":90}',
  '81510000-0000-4000-8000-000000000001')->>'id')::uuid=pg_temp.proposal_id('youtube'),'same request reuses the draft');
select pg_temp.denied($q$select pg_temp.propose('shared-band','{"kind":"youtube","youtube_video_id":"A1B2C3D4E5F","start_seconds":91}',
  '81510000-0000-4000-8000-000000000001')$q$,'Request ID already used');
select pg_temp.check_ok((select proposal#>>'{preview,library_kind}'='team' and proposal#>>'{preview,duplicates,0,id}'='original'
  from sources where name='youtube'),'team review names destination and duplicate');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('youtube'),pg_temp.score())$q$,'Open ChordMaster%');
select pg_temp.check_ok((select count(*)=1 from public.songs where library_id='shared-band'),'preview does not write a song');

select pg_temp.sign_in('81500000-0000-4000-8000-000000000002','admin-web');
select pg_temp.check_ok(public.mcp_revise_score(pg_temp.proposal_id('youtube'),pg_temp.score()||'{"tempo":96}',pg_temp.score())
  #>>'{preview,source,youtube_video_id}'='A1B2C3D4E5F','revision retains source');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('youtube'),pg_temp.score()||'{"tempo":96}')
  #>>'{receipt,library_id}'='shared-band','admin confirms new team song');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('youtube'))->>'status'='confirmed','confirmation replay is idempotent');
select pg_temp.check_ok((select count(*)=2 and count(*) filter(where id='original' and content_json=pg_temp.score())=1
  from public.songs where library_id='shared-band'),'same-title import adds one song and preserves original');
select pg_temp.check_ok((select content_json#>>'{references,band,url}'='https://www.youtube.com/watch?v=A1B2C3D4E5F'
  and content_json->>'tempo'='96' and not (content_json ? 'source') from public.songs where library_id='shared-band' and id<>'original'),
  'reviewed chart has canonical playback reference and no media draft metadata');

select pg_temp.sign_in('81500000-0000-4000-8000-000000000001','owner-web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('audio'),pg_temp.score())$q$,'Proposal conflict:%');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.proposal_id('paper'),pg_temp.score())
  #>>'{receipt,library_id}'='owner-personal','owner can still import into personal library');

select pg_temp.sign_in('81500000-0000-4000-8000-000000000003','editor-ai');
select pg_temp.check_ok((select t->'can_import_score'='false' from jsonb_array_elements(public.mcp_list_targets()->'libraries') t
  where t->>'id'='shared-band'),'owning a different team does not authorize this team');
select pg_temp.denied($q$select pg_temp.propose('shared-band','{"kind":"paper"}')$q$,'Access denied');
select pg_temp.sign_in('81500000-0000-4000-8000-000000000004','manager-ai');
select pg_temp.denied($q$select pg_temp.propose('shared-band','{"kind":"paper"}')$q$,'Access denied');
select pg_temp.sign_in('81500000-0000-4000-8000-000000000005','viewer-ai');
select pg_temp.denied($q$select pg_temp.propose('shared-band','{"kind":"paper"}')$q$,'Access denied');

select pg_temp.sign_in('81500000-0000-4000-8000-000000000002','admin-ai');
insert into sources values ('revoked',pg_temp.propose('shared-band','{"kind":"paper"}'));
reset role;
update public.library_members set role='editor' where library_id='shared-band' and user_id='81500000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.sign_in('81500000-0000-4000-8000-000000000002','admin-web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('revoked'),pg_temp.score())$q$,'Proposal unavailable');
reset role;
select pg_temp.check_ok(not has_function_privilege('authenticated','chordmaster_private.mcp_can_import_score(text)','execute'),
  'team target helper stays private');
rollback;

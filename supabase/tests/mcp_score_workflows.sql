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

select pg_temp.check_ok(not exists (
  select from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='chordmaster_private' and p.proname in (
    'mcp_validate_events','mcp_validate_map','mcp_validate_bar','mcp_patch','mcp_order_labels','mcp_performance')
  and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))
), 'internal helpers are not client-callable');
select pg_temp.check_ok(not has_function_privilege('anon','public.mcp_confirm(uuid,jsonb)','execute'),
 'anonymous confirmation is denied');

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
    array['chordmaster.read','chordmaster.score.draft','chordmaster.setlist.propose']),
  ('81600000-0000-4000-8000-000000000001','owner-arrange','arranger','Arrangement test',
    array['chordmaster.read','chordmaster.setlist.propose']),
  ('81600000-0000-4000-8000-000000000002','guest-ai','management-client','Management test',
    array['chordmaster.read','chordmaster.setlist.propose']);
insert into public.projects(id,library_id,name,created_by,updated_by) values
 ('first-project','team','First','81600000-0000-4000-8000-000000000001','81600000-0000-4000-8000-000000000001'),
 ('personal-project','personal','Personal','81600000-0000-4000-8000-000000000001','81600000-0000-4000-8000-000000000001');
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('song','team','Original','{"title":"Original","originalKey":"C","currentKey":"C","tempo":95,"sections":[{"id":"chorus","title":"Chorus","bars":[{"id":"old","chords":[],"annotation":"A","closed":false}]}]}',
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
select pg_temp.denied($q$select pg_temp.stage('edit_score','{"library_id":"team"}')$q$,'Access denied');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.denied($q$select pg_temp.stage('edit_score',jsonb_build_object('library_id','personal','song_id',id,
  'version',version,'changes','[]'::jsonb)) from public.mcp_scores where id='song'$q$,'Proposal conflict%');
select pg_temp.denied($q$select pg_temp.stage('edit_score',jsonb_build_object('library_id','team','song_id',id,
  'version',version,'changes','[{"section_index":0,"bar_index":0,"fields":{"id":"bad"}}]'::jsonb))
  from public.mcp_scores where id='song'$q$,'Invalid bar edit');
insert into cases select label,pg_temp.stage('edit_score',jsonb_build_object('library_id','team','song_id',id,
  'version',version,'changes','[{"section_index":0,"bar_index":0,"fields":{"annotation":"B","tempo":95}}]'::jsonb))
  from public.mcp_scores cross join (values ('edit'),('stale')) t(label) where id='song';
select pg_temp.check_ok((select proposal#>>'{preview,details,0,before,annotation}'='A' from cases where name='edit'),'before annotation');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('edit'))$q$,'Open ChordMaster%');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','web');
select public.mcp_confirm(pg_temp.proposal_id('edit'));
select pg_temp.check_ok((select score#>'{sections,0,bars,0}'='{"chords":[],"id":"old","closed":false,"annotation":"B","tempo":95}'
  from public.mcp_scores where id='song'),'patch preserves bar ID and layout');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('stale'))$q$,'Proposal conflict%');

select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('list',pg_temp.stage('create_setlist','{"library_id":"team","name":"Service","songs":[{"song_id":"song","bpm":80},{"song_id":"song"}]}'));
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','web');
select public.mcp_confirm(pg_temp.proposal_id('list'));
select pg_temp.check_ok((select score->>'tempo'='80' from public.mcp_scores where id=pg_temp.entry_id('list',0)),'BPM on add');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
insert into cases select 'performance',pg_temp.stage('edit_setlist',jsonb_build_object('library_id','team','setlist_id',setlist_id,
  'operations',jsonb_build_array(jsonb_build_object('op','set_performance','entry_id',id,'version',version,
  'section_order','["chorus","chorus"]'::jsonb,'song_map','[{"label":"Chorus","repeats":2}]'::jsonb,
  'capo',3,'youtube_video_id','A1B2C3D4E5F','changes','[{"section_index":0,"bar_index":0,"fields":{"annotation":null}}]'::jsonb))))
  from public.mcp_scores where id=pg_temp.entry_id('list',1);
select pg_temp.check_ok((select proposal#>>'{preview,after,1,performance,after,capo}'='3' from cases where name='performance'),'visible capo');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','web');
select public.mcp_confirm(pg_temp.proposal_id('performance'));
select pg_temp.check_ok((select section_order='["chorus","chorus"]' and capo=3 and score#>>'{setlistSongMap,0,repeats}'='2'
  and score#>>'{references,band,url}' like '%A1B2C3D4E5F' and score#>'{sections,0,bars,0,annotation}' is null
  from public.mcp_scores where id=pg_temp.entry_id('list',1)),'entry performance');
select pg_temp.check_ok((select count(*)=2 and bool_and(score#>>'{sections,0,bars,0,annotation}'='B' and capo is null)
  from public.mcp_scores where id in ('song',pg_temp.entry_id('list',0))),'other copies unaffected');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.denied($q$select pg_temp.stage('create_setlist',jsonb_build_object('library_id','personal',
 'name','Wrong library','source_setlist_id',pg_temp.receipt_id('list')))$q$,'Access denied');
insert into cases values ('copy',pg_temp.stage('create_setlist',jsonb_build_object('library_id','team','name','Copy','source_setlist_id',pg_temp.receipt_id('list'))));
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','web');
select public.mcp_confirm(pg_temp.proposal_id('copy'));
select pg_temp.check_ok((select a.score=b.score and a.section_order=b.section_order and b.capo is null and a.id<>b.id
 from public.mcp_scores a,public.mcp_scores b where a.id=pg_temp.entry_id('list',1) and b.id=pg_temp.entry_id('copy',1)),'copy chart and flow without personal capo');

select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.denied($q$select pg_temp.stage('import_batch','{"library_id":"team","items":[{"score":{"title":"Bad",
 "originalKey":"C","currentKey":"C","timeSignature":"4/4","sections":[{"title":"A","bars":[{"chords":[],"riffVoices":[{}]}]}]}}]}')$q$,'Invalid voice');
insert into cases values ('batch',pg_temp.stage('import_batch','{"library_id":"team","items":[
 {"score":{"title":"Original","originalKey":"C","currentKey":"C","timeSignature":"4/4","sections":[{"title":"A","bars":[{"chords":[],"rhythm":"qr"}]}]}},
 {"score":{"title":"Scan","originalKey":"C","currentKey":"C","timeSignature":"4/4","composer":"Test","songMap":[{"label":"A","repeats":2}],
 "pickup":{"timeSignature":"1/4","riff":"0"},"sections":[{"title":"A","bars":[{"chords":[],"riffVoices":[{"id":"v","label":"V","riff":"0"}],
 "rhythm":"qr","keyChangeTo":"D","timeSignature":"3/4","rightMarker":"coda"}]}]}},
 {"score":{"title":"scan","originalKey":"C","currentKey":"C","timeSignature":"4/4","sections":[{"title":"A","bars":[{"chords":[],"rhythm":"qr"}]}]}}
]}'));
select pg_temp.check_ok((select proposal#>>'{preview,items,0,duplicates,0,id}'='song' and proposal#>>'{preview,items,1,batch_duplicate}'='true'
 from cases where name='batch'),'existing and in-batch duplicates');
select pg_temp.sign_in('81600000-0000-4000-8000-000000000001','web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.proposal_id('batch'),'[1,1]')$q$,'Invalid batch selection');
select public.mcp_confirm(pg_temp.proposal_id('batch'),'[1]');
select pg_temp.check_ok(jsonb_array_length(public.mcp_confirm(pg_temp.proposal_id('batch'),'[1]')#>'{receipt,song_ids}')=1,'idempotent batch receipt');
select pg_temp.check_ok((select count(*)=2 from public.songs where library_id='team'),'only checked songs saved');
select pg_temp.check_ok((select score#>>'{sections,0,bars,0,riffVoices,0,id}'='v' and score#>>'{pickup,riff}'='0'
  and score#>>'{sections,0,bars,0,keyChangeTo}'='D' and score#>>'{sections,0,bars,0,id}' is not null
  from public.mcp_scores where id=pg_temp.receipt_id('batch')),'v2 roundtrip');
rollback;

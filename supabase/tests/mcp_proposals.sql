begin;
create function pg_temp.check_ok(ok boolean,msg text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL %',msg; end if; end $$;
create function pg_temp.denied(stmt text,pattern text) returns void language plpgsql as $$
begin
  begin execute stmt; exception when others then
    if sqlerrm not like pattern then raise exception 'Expected %, got %',pattern,sqlerrm; end if;
    return;
  end; raise exception 'Unexpectedly succeeded: %',stmt;
end $$;
create function pg_temp.sign_in(actor text,sess text) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('session_id',sess)::text,true)
  from (select set_config('request.jwt.claim.sub',actor,true)) t;
$$;
insert into auth.users(id,email) values
 ('81000000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('81000000-0000-4000-8000-000000000002','guest@example.invalid'),
 ('81000000-0000-4000-8000-000000000003','viewer@example.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('personal','Personal','personal','81000000-0000-4000-8000-000000000001'),
 ('team','Band','team','81000000-0000-4000-8000-000000000001');
insert into public.library_members(library_id,user_id,role) values
 ('personal','81000000-0000-4000-8000-000000000001','owner'),
 ('team','81000000-0000-4000-8000-000000000001','owner'),
 ('team','81000000-0000-4000-8000-000000000003','viewer') on conflict do nothing;
insert into chordmaster_private.mcp_write_users values ('81000000-0000-4000-8000-000000000002');
insert into chordmaster_private.mcp_service_config(connection_key) values(decode(repeat('12',32),'hex'));
insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
select id,lib,title,jsonb_build_object('title',title,'currentKey','C','originalKey','C','sections','[]'::jsonb),
 '81000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001'
from (values ('tune','team','Tune'),('again','team','Encore'),('original','personal','My tune')) x(id,lib,title);
insert into public.setlists(id,library_id,name,display_mode,created_by,updated_by)
values ('service','team','Sunday','chord-fixed-key','81000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001');
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json) values
 ('first','service','tune',0,'{}'),('repeat','service','tune',1,'{"overrideKey":"D","songData":{"title":"Encore copy","currentKey":"D","sections":[]},"sectionOrder":["v"]}');
insert into public.user_setlist_memberships(user_id,setlist_id,role) values ('81000000-0000-4000-8000-000000000002','service','manager');
create temporary table cases(case_name text primary key,id uuid,score jsonb);
grant all on cases to authenticated;
create function pg_temp.case_id(n text) returns uuid language sql as $$ select id from cases where case_name=n $$;
create function pg_temp.connect() returns boolean language sql security definer as $$
  select public.mcp_check_connection('client','Test AI',sid,scopes,issued,encode(
    chordmaster_private.mcp_connection_mac(auth.uid(),sid,'client','Test AI',scopes,issued,decode(repeat('12',32),'hex')),'hex')) is not null
  from (select auth.jwt()->>'session_id' as sid, array['chordmaster.read','chordmaster.score.draft','chordmaster.setlist.propose'] as scopes,
    floor(extract(epoch from clock_timestamp()))::bigint as issued) t
$$;
create function pg_temp.propose(k text,p jsonb,req uuid default gen_random_uuid()) returns uuid language sql as $$
  select (public.mcp_propose(k,p,req)->>'id')::uuid
$$;
set local role authenticated;
select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.connect();
select pg_temp.check_ok((select jsonb_array_length(public.mcp_list_targets()->'libraries')=2),'list user destinations');
insert into cases values ('edit',pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"move","entry_id":"repeat","before_entry_id":"first"},{"op":"set_key","entry_id":"repeat","key":"G"},{"op":"add","song_id":"again","before_entry_id":null}]}'),null);
select pg_temp.check_ok(public.mcp_get_proposal(pg_temp.case_id('edit'))#>>'{preview,after,0,title}'='Encore copy','preview actual performance copy');
select pg_temp.check_ok(public.mcp_get_proposal(pg_temp.case_id('edit'))#>>'{preview,after,0,key}'='G','preview proposed key');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.case_id('edit'))$q$,'Open ChordMaster%');
select pg_temp.denied($q$select pg_temp.propose('create_setlist','{"library_id":"personal","name":"Leak","songs":[{"song_id":"tune"}]}')$q$,'Active song not found%');
insert into cases values ('import', null,'{"title":"My tune","originalKey":"C","currentKey":"C","originalKeyUnspecified":true,"timeSignature":"4/4","timeSignatureUnspecified":true,"sections":[{"title":"Verse","bars":[{"chords":["1<","4"],"chordTimingUnspecified":true,"chordKeyUnspecified":true,"annotation":"待檢查：第二個和弦？"},{"chords":[],"unmeteredChordLines":[["1","5/7"]]}]}],"lyricsDoc":{"chinese":"歌詞一行"}}');
update cases set id=pg_temp.propose('import_score',jsonb_build_object('library_id','personal','score',score,'questions',jsonb_build_array('第 1 頁，主歌第二個和弦？')),'82000000-0000-4000-8000-000000000001') where case_name='import';
select pg_temp.check_ok((select id=pg_temp.propose('import_score',jsonb_build_object('library_id','personal','score',score,'questions',jsonb_build_array('第 1 頁，主歌第二個和弦？')),'82000000-0000-4000-8000-000000000001') from cases where case_name='import'),'idempotent creation');
select pg_temp.denied($q$select pg_temp.propose('import_score',jsonb_build_object('library_id','personal','score',score),'82000000-0000-4000-8000-000000000001') from cases where case_name='import'$q$,'Request ID already used');
select pg_temp.denied($q$select pg_temp.propose('import_score',jsonb_build_object('library_id','personal','score',score||'{"teamSource":"x"}'::jsonb)) from cases where case_name='import'$q$,'Invalid score header');
select pg_temp.check_ok((select public.mcp_get_proposal(id)#>>'{preview,duplicates,0,id}'='original' from cases where case_name='import'),'duplicates disclosed');
select pg_temp.check_ok((select count(*)=1 from public.songs where library_id='personal'),'proposal did not write a song');
insert into cases values ('create',pg_temp.propose('create_setlist','{"library_id":"team","name":"Sunday II","songs":[{"song_id":"tune"},{"song_id":"tune","key":"E"}]}'),null);
select pg_temp.sign_in('81000000-0000-4000-8000-000000000002','guest-ai');
select pg_temp.connect();
select pg_temp.denied($q$select public.mcp_get_proposal(pg_temp.case_id('edit'))$q$,'Proposal unavailable');
select pg_temp.check_ok((select count(*)=0 from public.mcp_library_song_refs),'direct share cannot enumerate library originals');
select pg_temp.check_ok(jsonb_array_length(public.mcp_list_targets()->'libraries')=0,'direct share cannot browse library destinations');
select pg_temp.denied($q$select pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"add","song_id":"again","before_entry_id":null}]}')$q$,'Access denied');
insert into cases values ('guest',pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"set_key","entry_id":"first","key":"F"}]}'),null);
select pg_temp.sign_in('81000000-0000-4000-8000-000000000003','viewer-ai');
select pg_temp.connect();
select pg_temp.denied($q$select pg_temp.propose('import_score',jsonb_build_object('library_id','team','score',score)) from cases where case_name='import'$q$,'Access denied');
select pg_temp.denied($q$select pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"set_key","entry_id":"first","key":"F"}]}')$q$,'Access denied');

select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(jsonb_array_length(public.mcp_list_proposals())=3,'own inbox');
select pg_temp.check_ok(not exists(select from jsonb_array_elements(public.mcp_list_proposals()) t(row)
  where row ? 'preview' or row ? 'score' or not (row ? 'title')),'inbox holds compact labels');

select pg_temp.check_ok(public.mcp_confirm(pg_temp.case_id('edit'))->>'status'='confirmed','edit confirmed');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.case_id('edit'))#>>'{receipt,resource_id}'='service','idempotent edit confirm');
select pg_temp.check_ok((select count(*)=3 from public.setlist_songs where setlist_id='service'),'all three edits applied exactly once');
select pg_temp.check_ok((select order_index=0 and override_json->>'overrideKey'='G' and override_json->'sectionOrder'='["v"]' from public.setlist_songs where id='repeat'),'only repeated copy changed');
select pg_temp.check_ok((select order_index=1 and not (override_json?'overrideKey') from public.setlist_songs where id='first'),'first copy preserved');
select pg_temp.check_ok((select ai_revision=1 from public.setlists where id='service'),'browser pre-existing drafts can detect AI arrangement');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.case_id('create'))->>'status'='confirmed','create setlist');
select pg_temp.check_ok((select count(*)=2 and count(distinct id)=2 from public.setlist_songs where setlist_id=(public.mcp_get_proposal(pg_temp.case_id('create'))#>>'{receipt,resource_id}')),'new list retains both instances');
select pg_temp.denied($q$select public.mcp_confirm(id,score||'{"title":"changed"}'::jsonb) from cases where case_name='import'$q$,'Proposal conflict:%');
select pg_temp.check_ok((select public.mcp_revise_score(id,score||'{"title":"Reviewed score"}'::jsonb,score)#>'{preview,duplicates}'='[]' from cases where case_name='import'),'edit title refreshes duplicates');
select pg_temp.denied($q$select public.mcp_revise_score(id,score,score) from cases where case_name='import'$q$,'Proposal conflict:%');
select pg_temp.check_ok((select public.mcp_confirm(id,score||'{"title":"Reviewed score"}'::jsonb)->>'status'='confirmed' from cases where case_name='import'),'import');
select pg_temp.check_ok((select content_json#>>'{sections,0,bars,1,unmeteredChordLines,0,1}'='5/7' and content_json->>'chordTimingVersion'='2' and content_json#>>'{sections,0,bars,0,chordKeyUnspecified}'='true' and content_json#>>'{sections,0,bars,0,chords,0}'='1<' and content_json#>>'{sections,0,id}'<>'' from public.songs where title='Reviewed score'),'full score fields and durable IDs');
select pg_temp.check_ok((select title='My tune' from public.songs where id='original'),'kept existing original');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-ai');
select pg_temp.denied($q$select pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"move","entry_id":"nonexistent","before_entry_id":null}]}')$q$,'Setlist entry not found');
insert into cases values ('expiry',pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"set_key","entry_id":"first","key":"G"}]}'),null);
reset role;
update chordmaster_private.mcp_proposals set expires_at=now()-interval '1 minute' where id=pg_temp.case_id('expiry');
set local role authenticated;
select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-web');
select pg_temp.check_ok(public.mcp_get_proposal(pg_temp.case_id('expiry'))->>'status'='expired','expired status');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.case_id('expiry'))$q$,'Proposal expired');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000002','guest-web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.case_id('guest'))$q$,'Proposal conflict:%');
select pg_temp.check_ok(public.mcp_cancel(pg_temp.case_id('guest'))->>'status'='cancelled','cancel stale proposal');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000002','guest-ai');
insert into cases values ('fresh-guest',pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"set_key","entry_id":"first","key":"F"},{"op":"move","entry_id":"first","before_entry_id":"repeat"}]}'),null);
select pg_temp.check_ok(not (public.mcp_get_proposal(pg_temp.case_id('fresh-guest'))->'preview'
  ?| array['library_id','library_kind','library_name']), 'direct guest preview hides unrelated library metadata');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000002','guest-web');
select pg_temp.check_ok(public.mcp_confirm(pg_temp.case_id('fresh-guest'))->>'status'='confirmed','shared manager can arrange');
select pg_temp.check_ok(public.mcp_get_proposal(pg_temp.case_id('fresh-guest'))#>'{receipt,library_id}'='null'::jsonb,
  'guest receipt does not expose unrelated library identity');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000002','guest-ai');
insert into cases values ('revoked-role',pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"set_key","entry_id":"first","key":"G"}]}'),null);
select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-web');
select public.revoke_scoped_manager('setlist','service','81000000-0000-4000-8000-000000000002');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000002','guest-web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.case_id('revoked-role'))$q$,'Proposal unavailable');
select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-ai');
insert into cases values ('revoked-connection',pg_temp.propose('edit_setlist','{"setlist_id":"service","operations":[{"op":"set_key","entry_id":"first","key":"G"}]}'),null);
reset role;
update chordmaster_private.mcp_connections set revoked_at=now() where session_id='owner-ai';
set local role authenticated;
select pg_temp.sign_in('81000000-0000-4000-8000-000000000001','owner-web');
select pg_temp.denied($q$select public.mcp_confirm(pg_temp.case_id('revoked-connection'))$q$,'Access denied:%');
reset role;
select pg_temp.check_ok(not exists(select 1 from chordmaster_private.mcp_proposals
  where status in ('expired','cancelled','confirmed') and (plan is not null or payload is not null)),'terminal contents removed');
select pg_temp.check_ok((select request_hash is not null and receipt is not null from chordmaster_private.mcp_proposals
  where id=pg_temp.case_id('import')),'confirmed retains replay receipt only');
update chordmaster_private.mcp_proposals set created_at=now()-interval '31 days' where id=pg_temp.case_id('expiry');
select pg_temp.check_ok(chordmaster_private.mcp_prune_proposals(2)=1,'idle maintenance purges aged tombstones');
select pg_temp.check_ok(not exists(select 1 from chordmaster_private.mcp_proposals where id=pg_temp.case_id('expiry')),'old rows removed');
select pg_temp.check_ok(not has_function_privilege('authenticated','chordmaster_private.mcp_prune_proposals(integer)','execute'),'cleanup operator only');
select pg_temp.check_ok(not has_function_privilege('anon','public.mcp_confirm(uuid,jsonb)','execute'),'anonymous cannot confirm');
select pg_temp.check_ok(not has_table_privilege('authenticated','chordmaster_private.mcp_proposals','select'),'private state');
rollback;

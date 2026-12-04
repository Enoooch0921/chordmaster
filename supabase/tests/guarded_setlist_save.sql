-- Disposable PostgreSQL only. Exercise ordinary browser saves on both sides
-- of a real MCP proposal, including old backups and source provenance.
begin;
create function pg_temp.ok(v boolean,msg text) returns void language plpgsql as $$
begin if v is distinct from true then raise exception 'FAIL %',msg; end if; end $$;
create function pg_temp.fails(q text,state text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlstate<>state then raise exception 'Expected %, got % (%)',state,sqlstate,sqlerrm; end if; return;
  end; raise exception 'Unexpected success: %',q;
end $$;
create function pg_temp.login(actor uuid,sid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('session_id',sid)::text,true);
end $$;
insert into auth.users(id,email) values ('83000000-0000-4000-8000-000000000001','band-owner@guard.invalid'),
 ('83000000-0000-4000-8000-000000000002','band-manager@guard.invalid'),
 ('83000000-0000-4000-8000-000000000003','guest-manager@guard.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values ('guard','Guard','team','83000000-0000-4000-8000-000000000001');
insert into public.library_members(library_id,user_id,role) values
 ('guard','83000000-0000-4000-8000-000000000001','owner'),
 ('guard','83000000-0000-4000-8000-000000000002','viewer') on conflict do nothing;
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
 ('s','guard','Source','{"title":"Source","originalKey":"D","currentKey":"D","sections":[{"id":"v","title":"Verse","bars":[{"id":"a","chords":["D"]}]}]}',
 '83000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001');
insert into public.setlists(id,library_id,name,ai_revision,display_mode,created_by,updated_by) values
 ('list','guard','Concert',null,'chord-fixed-key','83000000-0000-4000-8000-000000000002','83000000-0000-4000-8000-000000000002'),
 ('other','guard','Other',default,'chord-fixed-key','83000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001');
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json) values
 ('lead','list','s',0,'{}'),('ending','list','s',1,'{"overrideKey":"G","songData":{"title":"Ending","currentKey":"F","sections":[]},"sectionOrder":["v","v"]}'),
 ('unrelated','other','s',0,'{}');
insert into public.user_setlist_memberships(user_id,setlist_id,role) values ('83000000-0000-4000-8000-000000000003','list','manager'),
 ('83000000-0000-4000-8000-000000000002','list','manager');
insert into public.user_setlist_capo_overrides(user_id,setlist_song_id,capo) values ('83000000-0000-4000-8000-000000000003','ending',2);
insert into chordmaster_private.mcp_connections(user_id,session_id,client_id,client_name,scopes) values
 ('83000000-0000-4000-8000-000000000001','owner-ai','fixture','Fixture AI',array['chordmaster.read','chordmaster.setlist.propose']);
create temporary table witness(key text primary key,v jsonb);
grant all on witness to authenticated;
insert into witness select 'source',content_json from public.songs where id='s';
create function pg_temp.header(label text default 'Concert') returns jsonb language sql as $$
  select jsonb_build_object('name',label,'display_mode','chord-fixed-key','project_id',null,'archived',false,'updated_at',now())
$$;
create function pg_temp.save(rev integer,body jsonb default '[]',label text default 'Concert',role_was text default null,removed text[] default '{}') returns boolean language sql as $$
  select public.save_setlist_checked('guard','list',rev,pg_temp.header(label),body,removed,role_was)
$$;
-- A team admin editing a project's live song reference creates the first
-- independent score on a BPM change. Only the program copy should change.
savepoint admin_bpm;
create function pg_temp.retry_bpm(witness_key text) returns boolean language sql as $$
  select public.retry_setlist_save_checked('guard','program',0,
    (select v from witness where key='program-header'),
    jsonb_build_array(jsonb_build_object('id','reference','song_id','s','order_index',0,
      'override_json',jsonb_build_object('expectedTeamRole','admin','overrideKey','A',
        'sectionOrder',jsonb_build_array('v'),'sourceEditBase',source.v,'songData',source.v||'{"tempo":121}'::jsonb))),
    '{}','admin',(select v#>>'{}' from witness where key=witness_key))
  from witness source where source.key='source'
$$;
insert into auth.users (id,email) values ('83000000-0000-4000-8000-000000000004','admin@guard.invalid');
insert into public.library_members (library_id,user_id,role) values ('guard','83000000-0000-4000-8000-000000000004','admin');
set local role authenticated;
select pg_temp.login('83000000-0000-4000-8000-000000000004','admin-web');
insert into public.projects (id,library_id,name,created_by,updated_by) values ('weekly','guard','Weekly',auth.uid(),auth.uid());
insert into public.setlists (id,library_id,name,display_mode,project_id,created_by,updated_by)
values ('program','guard','Sunday','chord-movable-key','weekly',auth.uid(),auth.uid());
insert into public.setlist_songs (id,setlist_id,song_id,order_index,override_json)
values ('reference','program','s',0,'{"overrideKey":"A","sectionOrder":["v"]}');
insert into witness select 'program-header',to_jsonb(s) from public.setlists s where id='program';
insert into witness select 'read-version',to_jsonb(version) from public.get_setlist_retry_versions('guard',array['program'])
  where id='program';
select pg_temp.ok((select length(v#>>'{}')>0 from witness where key='read-version'),'captured program retry version');

-- Simulate an intervening writer changing only an entry: no header edit or AI revision bump.
savepoint before_other_writer;
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-web');
savepoint second_writer;
update public.setlist_songs set override_json=jsonb_set(override_json,'{overrideKey}','"D"') where id='reference';
release savepoint second_writer;
select pg_temp.login('83000000-0000-4000-8000-000000000004','admin-web');
select pg_temp.ok((select ai_revision=0 from public.setlists where id='program'),'AI revision unchanged after human edit');
select pg_temp.fails($q$select pg_temp.retry_bpm('read-version')$q$,'40001');
select pg_temp.ok((select override_json->>'overrideKey'='D' and not override_json?'songData'
  from public.setlist_songs where id='reference'),'retry preserves the other editor’s Key and live source');
rollback to savepoint before_other_writer;

savepoint source_edit;
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-web');
update public.songs set content_json=jsonb_set(content_json,'{title}','"Edited library song"') where id='s';
select pg_temp.login('83000000-0000-4000-8000-000000000004','admin-web');
select pg_temp.ok((select version=(select v#>>'{}' from witness where key='read-version')
  from public.get_setlist_retry_versions('guard',array['program'])),'source-only edit keeps the program version');
select pg_temp.fails($q$select pg_temp.retry_bpm('read-version')$q$,'40001');
select pg_temp.ok((select not override_json?'songData' from public.setlist_songs where id='reference'),
  'conflicting source does not create an arrangement');
rollback to savepoint source_edit;

select pg_temp.login('83000000-0000-4000-8000-000000000003','guest-web');
select pg_temp.ok(not exists(select 1 from public.get_setlist_retry_versions('guard',array['program'])),
  'an unrelated manager cannot read the program version');
select pg_temp.fails($q$select pg_temp.retry_bpm('read-version')$q$,'42501');
select pg_temp.login('83000000-0000-4000-8000-000000000004','admin-web');
select pg_temp.ok(pg_temp.retry_bpm('read-version'),'fresh admin retry saves first tempo edit on their project setlist');
select pg_temp.ok((select override_json#>>'{songData,tempo}'='121' and override_json->>'overrideKey'='A'
  and source_baseline->'sourceContent'=(select v from witness where key='source')
  from public.setlist_songs where id='reference'),'saved tempo and Key preserve the source baseline');
select pg_temp.ok((select content_json=(select v from witness where key='source') from public.songs where id='s'),
  'setlist BPM edit keeps the library score intact');
rollback to savepoint admin_bpm;

set local role authenticated;
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-web');
select pg_temp.ok(pg_temp.save(0),'legacy null revision is baseline zero');
-- Preserve the source evidence provided by the browser on its first independent arrangement.
select pg_temp.ok(pg_temp.save(0,jsonb_build_array(jsonb_build_object('id','lead','song_id','s','order_index',0,
  'override_json',jsonb_build_object('songData',v||'{"title":"Intro"}'::jsonb,'sourceEditBase',v,'sectionOrder','["v"]'::jsonb)))),'first independent score')
from witness where key='source';
select pg_temp.ok((select source_baseline->'sourceContent'=(select v from witness where key='source') and
  source_baseline->'entryContent'=(select v from witness where key='source') and not override_json?'sourceEditBase' from public.setlist_songs where id='lead'),
  'server-captured source evidence and no browser token');
insert into witness select 'lead-base',source_baseline from public.setlist_songs where id='lead';
insert into witness select 'ending-score',override_json-'overrideKey' from public.setlist_songs where id='ending';
select pg_temp.login('83000000-0000-4000-8000-000000000002','arranger-web');
select pg_temp.fails($q$select pg_temp.save(0,'[{"id":"encore","song_id":"s","order_index":2,"override_json":{"sourceSetlistSongId":"lead","overrideKey":"A"}}]','Concert','setlist_manager')$q$,'42501');
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-web');
select pg_temp.ok(pg_temp.save(0,jsonb_build_array(jsonb_build_object('id','encore','song_id','s','order_index',2,
  'override_json',override_json||'{"overrideKey":"A","sourceSetlistSongId":"lead"}'::jsonb))), 'administrator duplicates an entry with its canonical score')
from public.setlist_songs where id='lead';
select pg_temp.ok((select override_json->'songData'=(select override_json->'songData' from public.setlist_songs where id='lead') and source_baseline=(select v from witness where key='lead-base') from public.setlist_songs where id='encore'),
  'duplicate has canonical score and baseline');
select pg_temp.login('83000000-0000-4000-8000-000000000002','arranger-web');
select pg_temp.fails($q$select pg_temp.save(0,'[]','unauthorized rename','editor',array['encore'])$q$,'42501');
select pg_temp.fails($q$select public.save_setlist_checked('guard','other',0,pg_temp.header(),'[]','{}','setlist_manager')$q$,'42501');
select pg_temp.login('83000000-0000-4000-8000-000000000003','guest-web');
select pg_temp.fails($q$select pg_temp.save(0)$q$,'42501');
-- Displayed Key comes from the private copy when no override is set.
select public.set_shared_entry_key_checked('lead','D','E');
select pg_temp.fails($q$select public.set_shared_entry_key_checked('lead','D','F')$q$,'40001');
select public.set_shared_entry_key_checked('lead','E',null);
select pg_temp.fails($q$select public.set_shared_entry_key_checked('unrelated','D','G')$q$,'42501');
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-ai');
insert into witness select 'proposal',d->'id' from public.mcp_propose('edit_setlist',
 '{"setlist_id":"list","operations":[{"op":"move","entry_id":"ending","before_entry_id":"lead"},{"op":"set_key","entry_id":"lead","key":"B"}]}',gen_random_uuid()) d;
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-web');
select pg_temp.ok((select public.mcp_confirm((v#>>'{}')::uuid)->>'status'='confirmed' from witness where key='proposal'),'real MCP commit advances revision');
select pg_temp.fails($q$select pg_temp.save(0,'[{"id":"lead","song_id":"s","order_index":0,"override_json":{}}]','Offline draft',null,array['ending'])$q$,'40001');
select pg_temp.fails($q$select public.delete_setlist_checked('guard','list',0)$q$,'40001');
select pg_temp.fails($q$select public.trash_workspace_resource('guard','setlist','list','{"name":"Concert"}')$q$,'40001');
select pg_temp.fails($q$select public.trash_workspace_resources('guard','[{"type":"setlist","id":"list","expected":{"name":"Concert","aiRevision":0}}]')$q$,'40001');
select pg_temp.fails($q$update public.setlists set ai_revision=0 where id='list'$q$,'42501');
select pg_temp.fails($q$update public.setlists set name='Old app tab' where id='list'$q$,'40001');
select pg_temp.fails($q$update public.setlist_songs set override_json='{}' where id='lead'$q$,'40001');
select pg_temp.fails($q$delete from public.setlist_songs where id='ending'$q$,'40001');
select pg_temp.ok((select name='Concert' and ai_revision=1 from public.setlists where id='list'),'stale header deletion and edits rejected');
select pg_temp.ok((select override_json->>'overrideKey'='B' and order_index=1 and source_baseline=(select v from witness where key='lead-base') from public.setlist_songs where id='lead'),'fresh key order and baseline retained');
select pg_temp.ok((select content_json=(select v from witness where key='source') from public.songs where id='s'),'full original score unchanged');
select pg_temp.ok((select override_json-'overrideKey'=(select v from witness where key='ending-score') and order_index=0 from public.setlist_songs where id='ending'),'other repeated copy contents retained');
select pg_temp.ok(pg_temp.save(1,'[]','Concert II'),'reloaded editor may save');
select pg_temp.fails($q$update public.setlists set name='Old app tab' where id='list'$q$,'40001');
select pg_temp.ok(pg_temp.save(1,jsonb_build_array(jsonb_build_object('id',id,'song_id',song_id,'order_index',order_index,
  'override_json',override_json||'{"overrideKey":"E"}'::jsonb)),'Concert II'),'reloaded editor may update one entry')
from public.setlist_songs where id='encore';
select pg_temp.ok((select override_json->>'overrideKey'='E' from public.setlist_songs where id='encore'),'checked entry persisted');
-- Reversible deletion and restore must carry the new revision, complete baseline and personal Capo.
insert into witness select 'trash',to_jsonb(public.trash_workspace_resource('guard','setlist','list','{"name":"Concert II","aiRevision":1}'));
select public.restore_workspace_resource((v#>>'{}')::uuid) from witness where key='trash';
select pg_temp.ok((select ai_revision=1 from public.setlists where id='list'),'history restore preserves revision');
select pg_temp.ok((select source_baseline=(select v from witness where key='lead-base') from public.setlist_songs where id='lead'),'history restore preserves arrangement provenance');
select pg_temp.login('83000000-0000-4000-8000-000000000003','guest-web');
select pg_temp.ok((select capo=2 from public.user_setlist_capo_overrides where setlist_song_id='ending'),'personal Capo survives update and restore');
select pg_temp.fails($q$select public.set_shared_entry_key_checked('lead','D','F')$q$,'40001');
-- Simulate a PostgreSQL JSON history backup captured before the column existed.
select pg_temp.login('83000000-0000-4000-8000-000000000001','owner-web');
insert into witness select 'legacy',to_jsonb(public.trash_workspace_resource('guard','setlist','other','{"name":"Other"}'));
reset role;
update chordmaster_private.workspace_trash set snapshot=snapshot#-'{row,ai_revision}' where id=(select (v#>>'{}')::uuid from witness where key='legacy');
set local role authenticated;
select public.restore_workspace_resource((v#>>'{}')::uuid) from witness where key='legacy';
select pg_temp.ok((select ai_revision is null from public.setlists where id='other'),'old backup preserves legacy NULL');
select pg_temp.ok(public.save_setlist_checked('guard','other',0,pg_temp.header('Other'),'[]','{}',null),'legacy restored list writable at zero');
select pg_temp.ok(public.delete_setlist_checked('guard','other',0),'checked delete cascades atomically');
select pg_temp.ok(not exists(select 1 from public.setlist_songs where id='unrelated'),'only intended entries deleted');
select pg_temp.ok((select count(*)=3 from public.setlist_songs where setlist_id='list'),'other list survived');
rollback;

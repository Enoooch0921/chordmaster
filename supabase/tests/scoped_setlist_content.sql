begin;
create function pg_temp.account(n integer) returns uuid language sql immutable as $$
  select ('26120600-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid;
$$;
create function pg_temp.check_content(ok boolean, reason text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Content assertion failed: %', reason; end if; end; $$;
create function pg_temp.expect_failure(command text, code text) returns void language plpgsql as $$
begin
  begin execute command; exception when others then
    if sqlstate=code then return; end if; raise;
  end;
  raise exception 'Expected % running %',code,command;
end; $$;

insert into auth.users(id,email) select pg_temp.account(n),'content'||n||'@example.invalid' from generate_series(1,6) n;
insert into public.libraries(id,name,kind,owner_user_id) values
  ('content-lib','Church','team',pg_temp.account(1)),('foreign-lib','Other','team',pg_temp.account(6)),
  ('personal-content-lib','Private','personal',pg_temp.account(6));
insert into public.library_members(library_id,user_id,role) values
  ('content-lib',pg_temp.account(1),'owner'),('content-lib',pg_temp.account(5),'viewer'),
  ('personal-content-lib',pg_temp.account(6),'owner') on conflict do nothing;
insert into public.projects(id,library_id,name,created_by,updated_by) values
  ('p','content-lib','Managed',pg_temp.account(1),pg_temp.account(1)),('q','content-lib','Other',pg_temp.account(1),pg_temp.account(1)),
  ('solo','personal-content-lib','Shared personal project',pg_temp.account(6),pg_temp.account(6)),
  ('private','personal-content-lib','Private project',pg_temp.account(6),pg_temp.account(6));
insert into public.songs(id,library_id,title,content_json,created_by,updated_by) values
  ('song','content-lib','Song','{"title":"Song","originalKey":"C","currentKey":"C","sections":[{"id":"intro"}]}',pg_temp.account(1),pg_temp.account(1)),
  ('personal-in-project','personal-content-lib','Shared repertoire','{"title":"Shared repertoire","sections":[]}',pg_temp.account(6),pg_temp.account(6)),
  ('unshared-personal','personal-content-lib','Private repertoire','{"title":"Private repertoire","sections":[]}',pg_temp.account(6),pg_temp.account(6)),
  ('foreign','foreign-lib','Outside','{"title":"Outside","sections":[]}',pg_temp.account(6),pg_temp.account(6));
insert into public.setlists(id,library_id,name,display_mode,project_id,created_by,updated_by) values
  ('solo-original','personal-content-lib','Original','chord-fixed-key','solo',pg_temp.account(6),pg_temp.account(6)),
  ('private-list','personal-content-lib','Private','chord-fixed-key','private',pg_temp.account(6),pg_temp.account(6));
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json) values
  ('solo-original-entry','solo-original','personal-in-project',0,'{}'),('private-entry','private-list','unshared-personal',0,'{}');
insert into public.user_project_memberships(project_id,user_id,role) values ('p',pg_temp.account(2),'manager'),('solo',pg_temp.account(2),'manager');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.account(2)::text,true);
select public.change_scoped_setlist('create','personal-service','solo','{"name":"Small group"}','{}');
select public.change_scoped_setlist('rename','personal-service','solo','{"name":"Sunday group"}','{"name":"Small group"}');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('create','private-service','private','{"name":"Not mine"}','{}')$cmd$,'42501');
select pg_temp.check_content(public.read_scoped_setlist('personal-service',true)->0->>'id'='personal-in-project'
  and jsonb_array_length(public.read_scoped_setlist('personal-service',true))=1, 'personal catalogue contains only the shared project repertoire');
select public.change_scoped_setlist('add','personal-service','solo','{"entries":[{"id":"copy","songId":"personal-in-project"}]}','{"order":[]}');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('add','personal-service','solo','{"entries":[{"id":"leak","songId":"unshared-personal"}]}','{"order":["copy"]}')$cmd$,'P0001');
select pg_temp.expect_failure($cmd$select public.read_scoped_setlist('private-list',true)$cmd$,'42501');
select public.change_scoped_setlist('create','first','p','{"name":"Sunday"}','{}');
select public.change_scoped_setlist('create','second','p','{"name":"Other service"}','{}');
select public.change_scoped_setlist('rename','first','p','{"name":"Sunday morning"}','{"name":"Sunday"}');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('create','bad','q','{"name":"No"}','{}')$cmd$,'42501');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('rename','first','q','{"name":"No"}','{"name":"Sunday morning"}')$cmd$,'42501');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('rename','first','p','{"name":"No"}','{"name":"Sunday"}')$cmd$,'40001');
reset role;
insert into public.user_setlist_memberships(setlist_id,user_id,role) values ('first',pg_temp.account(3),'manager'),('first',pg_temp.account(4),'viewer');
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.account(3)::text,true);
select pg_temp.check_content(jsonb_array_length(public.read_scoped_setlist('first',true))=1 and not (public.read_scoped_setlist('first',true)->0 ? 'sections'), 'only scoped catalogue metadata');
select public.change_scoped_setlist('add','first',null,'{"entries":[{"id":"a","songId":"song"},{"id":"b","songId":"song"}]}','{"order":[]}');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('add','first',null,'{"entries":[{"id":"c","songId":"song"}]}','{"order":[]}')$cmd$,'40001');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('add','first',null,'{"entries":[{"id":"c","songId":"song"},{"id":"d","songId":"foreign"}]}','{"order":["a","b"]}')$cmd$,'P0001');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('add','second',null,'{"entries":[{"id":"z","songId":"song"}]}','{"order":[]}')$cmd$,'42501');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('delete','first','p','{}','{}')$cmd$,'42501');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('rename','first','p','{"name":"No"}','{"name":"Sunday morning"}')$cmd$,'42501');
select public.change_scoped_setlist('performance','first',null,'{"entryId":"a","version":"Acoustic","notes":"Guitar intro"}','{"version":"","notes":""}');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('performance','first',null,'{"entryId":"a","version":"","notes":"Stale"}','{"version":"","notes":""}')$cmd$,'40001');
select pg_temp.check_content(public.read_scoped_setlist('first',false)='{"a":{"version":"Acoustic","notes":"Guitar intro"}}'::jsonb,'one occurrence changed');
select public.change_scoped_setlist('remove','first',null,'{"entries":[{"id":"b"}]}','{"order":["a","b"]}');
select set_config('request.jwt.claim.sub',pg_temp.account(1)::text,true);
select pg_temp.expect_failure($cmd$select public.save_setlist_checked('content-lib','first',0,
  '{"name":"Old admin draft","display_mode":"chord-fixed-key","project_id":"p","archived":false}','[]','{}','owner')$cmd$,'40001');
select set_config('request.jwt.claim.sub',pg_temp.account(4)::text,true);
select pg_temp.check_content(public.read_scoped_setlist('first',false)->'a'->>'notes'='Guitar intro','read-only sharing sees notes');
select pg_temp.expect_failure($cmd$select public.read_scoped_setlist('first',true)$cmd$,'42501');
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('remove','first',null,'{"entries":[{"id":"a"}]}','{"order":["a"]}')$cmd$,'42501');
select set_config('request.jwt.claim.sub',pg_temp.account(6)::text,true);
select pg_temp.expect_failure($cmd$select public.read_scoped_setlist('first',false)$cmd$,'42501');
reset role;
select pg_temp.check_content((select content_json from public.songs where id='song')='{"title":"Song","originalKey":"C","currentKey":"C","sections":[{"id":"intro"}]}'::jsonb,'no source song change');
select pg_temp.check_content((select override_json->'sectionOrder' from public.setlist_songs where id='a')='["intro"]'::jsonb,'new occurrence gets original score order');
select pg_temp.check_content(not exists(select 1 from public.setlist_songs where id in ('b','c','d')),'removal and atomic add');
select set_config('test.delete.expected',(select jsonb_build_object('name',name,'order','["a"]'::jsonb,'updatedAt',floor(extract(epoch from updated_at)*1000))::text from public.setlists where id='first'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.account(2)::text,true);
select pg_temp.expect_failure($cmd$select public.change_scoped_setlist('delete','first','p','{}','{"name":"Sunday morning","order":[],"updatedAt":1}')$cmd$,'40001');
select public.change_scoped_setlist('delete','first','p','{}',current_setting('test.delete.expected')::jsonb);
reset role;
select pg_temp.check_content(not exists(select 1 from public.setlists where id='first') and exists(select 1 from public.setlists where id='second'),'only selected list was deleted');
rollback;

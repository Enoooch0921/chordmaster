begin;
create function pg_temp.expect(ok boolean, msg text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Failed: %',msg; end if; end $$;

insert into auth.users(id,email) values
 ('11000000-0000-4000-8000-000000000001','owner@example.invalid'),
 ('11000000-0000-4000-8000-000000000002','guest@example.invalid'),
 ('11000000-0000-4000-8000-000000000003','viewer@example.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('lib','Band','team','11000000-0000-4000-8000-000000000001');
insert into public.library_members(library_id,user_id,role) values
 ('lib','11000000-0000-4000-8000-000000000001','owner'),
 ('lib','11000000-0000-4000-8000-000000000003','viewer') on conflict do nothing;
insert into public.projects(id,library_id,name,created_by,updated_by) values
 ('proj','lib','Retreat','11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001');
insert into public.setlists(id,library_id,name,display_mode,project_id,created_by,updated_by)
select id,'lib',id,'chord-fixed-key',project,'11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
from (values ('one','proj'),('two','proj'),('private',null)) as v(id,project);
insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
select id,'lib',id,jsonb_build_object('title',id,'currentKey','C','tempo',90),'11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
from (values ('tune'),('private-tune')) as v(id);
insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json) values
 ('intro','one','tune',0,'{}'),
 ('repeat','one','tune',1,'{"overrideKey":"D","songData":{"title":"Encore","tempo":110,"currentKey":"F","sections":[{"title":"V"},{"id":"c","title":"C"}]},"sectionOrder":["c","section-0","c"]}'),
 ('other','two','tune',0,'{"overrideKey":"G"}'),('hidden','private','private-tune',0,'{}');

select pg_temp.expect(not has_table_privilege('anon','public.mcp_songs','select'),'no anonymous reads');
select pg_temp.expect(not has_table_privilege('authenticated','public.mcp_setlists','update'),'no writes');
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000003',true);
select pg_temp.expect((select count(*)=3 from public.mcp_setlists),'team viewer sees library setlists');
select pg_temp.expect((select count(*)=2 from public.mcp_songs where kind='library'),'team viewer sees originals');
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',true);
select pg_temp.expect(not exists(select from public.mcp_songs),'outsider cannot read songs by id');
reset role;
insert into public.user_setlist_memberships(user_id,setlist_id) values ('11000000-0000-4000-8000-000000000002','one');
set local role authenticated;
select pg_temp.expect((select count(*)=1 from public.mcp_setlists),'direct member sees only one setlist');
select pg_temp.expect((select project is null from public.mcp_setlists where id='one'),'private project name hidden');
select pg_temp.expect((select count(*)=2 from public.mcp_songs),'only shared entries visible');
select pg_temp.expect((select title='tune' and performance_key='C' from public.mcp_songs where id='intro'),'legacy entry resolves under RLS');
select pg_temp.expect((select title='Encore' and performance_key='D' and bpm='110' and sections='["C","V","C"]' from public.mcp_songs where id='repeat'),'shows setlist copy, overrides and repeated sections');
select pg_temp.expect((select count(*)=2 and bool_and(library_id is null and kind='entry') from public.mcp_scores),
 'shared full scores hide the library and unrelated songs');
select pg_temp.expect((select score->>'title'='Encore' and section_order='["c","section-0","c"]' and length(version)=64
 from public.mcp_scores where id='repeat'),'arrangement and version');
select pg_temp.expect(not has_table_privilege('anon','public.mcp_scores','select') and
 not has_table_privilege('authenticated','public.mcp_scores','update'),'read-only authenticated scores');
reset role;
insert into public.user_project_memberships(user_id,project_id,role) values ('11000000-0000-4000-8000-000000000002','proj','viewer');
delete from public.user_setlist_memberships where setlist_id='one';
set local role authenticated;
select pg_temp.expect((select count(*)=2 from public.mcp_setlists where project='Retreat'),'project grant survives direct removal');
select pg_temp.expect((select performance_key='G' from public.mcp_songs where id='other'),'same source, distinct performance');
select pg_temp.expect(not exists(select from public.mcp_songs where kind='library' or id='hidden'),'no other library content');
reset role;
delete from public.user_project_memberships where project_id='proj';
set local role authenticated;
select pg_temp.expect(not exists(select from public.mcp_scores) and not exists(select from public.mcp_songs) and not exists(select from public.mcp_setlists),'revoked access takes effect immediately');

select pg_temp.expect(not has_table_privilege('anon','public.mcp_workspace_overview','select'), 'workspace overview denies anonymous reads');
select pg_temp.expect(not has_table_privilege('authenticated','public.mcp_workspace_overview','update'), 'workspace overview is read-only');
select pg_temp.expect(not exists(select from public.mcp_workspace_overview), 'workspace overview follows revocation');
reset role;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000001',true);
insert into public.projects(id,library_id,name,created_by,updated_by)
select id,'lib',name,'11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
from (values ('previous','Previous Conference'),('future','Future Conference')) as v(id,name);
insert into public.setlists(id,library_id,name,display_mode,project_id,archived,created_by,updated_by)
select id,'lib',name,'chord-fixed-key',project,archived,'11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000001'
from (values ('previous-session','Still Used','previous',false),('older-session','Unused','proj',true)) as v(id,name,project,archived);
update public.projects set archived=true where id='previous';
insert into public.user_setlist_memberships(user_id,setlist_id) values
 ('11000000-0000-4000-8000-000000000002','one'),
 ('11000000-0000-4000-8000-000000000002','private');
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',true);
select pg_temp.expect((select count(*)=2 from public.mcp_workspace_overview),'direct guest reads only the two explicitly shared setlists');
select pg_temp.expect((select project_state='unavailable' and project_id is null and project_name is null
  and project_archived is null and library_id is null and library_name is null and library_kind is null
  from public.mcp_workspace_overview where id='one'), 'direct guest cannot identify inaccessible project or library');
select pg_temp.expect((select project_state='unassigned' and project_id is null and library_id is null
  from public.mcp_workspace_overview where id='private'), 'direct guest can distinguish truly unassigned setlist');
select set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000003',true);
select pg_temp.expect((select count(*)=8 from public.mcp_workspace_overview where library_id='lib'), 'one row per project or setlist in caller-visible library');
select pg_temp.expect((select kind='project' and not archived and project_name='Future Conference'
  from public.mcp_workspace_overview where id='future'), 'active project without a setlist is present');
select pg_temp.expect((select not archived and project_archived and project_name='Previous Conference'
  from public.mcp_workspace_overview where id='previous-session'), 'active setlist keeps its archived parent');
select pg_temp.expect((select archived and not project_archived from public.mcp_workspace_overview where id='older-session'),
  'archived setlist keeps its status under an active parent');
rollback;

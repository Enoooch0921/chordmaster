begin;
create function pg_temp.check_ok(ok boolean,message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'MCP connection test failed: %',message; end if; end $$;

insert into auth.users(id,email) values
 ('89000000-0000-4000-8000-000000000001','owner@mcp.invalid'),
 ('89000000-0000-4000-8000-000000000002','admin@mcp.invalid'),
 ('89000000-0000-4000-8000-000000000003','viewer@mcp.invalid');
insert into public.libraries(id,name,kind,owner_user_id) values
 ('auth-team','Team','team','89000000-0000-4000-8000-000000000001'),
 ('auth-other','Other','team','89000000-0000-4000-8000-000000000001');
insert into public.library_members(library_id,user_id,role) values
 ('auth-team','89000000-0000-4000-8000-000000000001','owner'),
 ('auth-other','89000000-0000-4000-8000-000000000001','owner'),
 ('auth-team','89000000-0000-4000-8000-000000000002','admin'),
 ('auth-other','89000000-0000-4000-8000-000000000002','viewer'),
 ('auth-team','89000000-0000-4000-8000-000000000003','viewer') on conflict do nothing;
insert into chordmaster_private.mcp_service_config(connection_key) values(decode(repeat('32',32),'hex'));

create function pg_temp.sign_in(actor uuid,session_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('session_id',session_id)::text,true);
end $$;

-- This fixture represents the trusted MCP service, which signs each exact grant.
create function pg_temp.check_connection(scopes text[],signed_scopes text[],delta int default 0,claimed_user uuid default auth.uid())
returns jsonb language sql security definer set search_path='' as $$
  select public.mcp_check_connection('client','我的 AI',sid,scopes,issued,encode(
    chordmaster_private.mcp_connection_mac(claimed_user,sid,'client','我的 AI',signed_scopes,issued,decode(repeat('32',32),'hex')),'hex'))
  from (select auth.jwt()->>'session_id' as sid,floor(extract(epoch from clock_timestamp()))::bigint+delta as issued) t
$$;
create function pg_temp.has_team(team text) returns boolean language sql security definer set search_path='' as $$
  select chordmaster_private.mcp_has_team_access(auth.uid(),team)
$$;

set local role authenticated;
select pg_temp.sign_in('89000000-0000-4000-8000-000000000002','admin-ai');
select pg_temp.check_ok(public.mcp_check_connection('client','我的 AI','admin-ai',array['chordmaster.read'],
  floor(extract(epoch from clock_timestamp()))::bigint,repeat('0',64)) is null,'untrusted app session cannot declare consent');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read','chordmaster.score.draft'],
  array['chordmaster.read']) is null,'signature cannot be reused for additional scopes');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read'],array['chordmaster.read'],-90) is null,'expired proof rejected');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read'],array['chordmaster.read'],0,
  '89000000-0000-4000-8000-000000000001') is null,'proof bound to exact identity');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.setlist.propose'],array['chordmaster.setlist.propose']) is null,
  'mandatory read scope required');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.setlist.propose','chordmaster.read'],
  array['chordmaster.read','chordmaster.setlist.propose'])->'write_enabled'='true'::jsonb,
  'team admin receives write eligibility without a pilot row');
select pg_temp.check_ok(pg_temp.has_team('auth-team') and not pg_temp.has_team('auth-other'),
  'role is specific to the target team');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read','chordmaster.score.draft','chordmaster.setlist.propose'],
  array['chordmaster.read','chordmaster.score.draft','chordmaster.setlist.propose']) is null,'saved consent cannot widen');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read'],array['chordmaster.read'])->'write_enabled'='true'::jsonb,
  'narrowed refresh does not revoke the connection');
select pg_temp.check_ok(public.mcp_list_connections()#>'{connections,0,scopes}'='["chordmaster.read","chordmaster.setlist.propose"]'::jsonb,
  'record shows original granted scopes');
select pg_temp.sign_in('89000000-0000-4000-8000-000000000003','viewer-ai');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read'],array['chordmaster.read'])->'write_enabled'='false'::jsonb,
  'viewer can connect and stays read-only');
select pg_temp.check_ok(jsonb_array_length(public.mcp_list_connections()->'connections')=1,'connections cannot cross accounts');

reset role;
update public.library_members set role='editor' where library_id='auth-team' and user_id='89000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.sign_in('89000000-0000-4000-8000-000000000002','admin-ai');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read','chordmaster.setlist.propose'],
  array['chordmaster.read','chordmaster.setlist.propose'])->'write_enabled'='false'::jsonb,
  'role downgrade removes effective writes on existing consent');
select pg_temp.sign_in('89000000-0000-4000-8000-000000000002','admin-web');
select public.mcp_revoke_connection((public.mcp_list_connections()#>>'{connections,0,id}')::uuid);
select pg_temp.sign_in('89000000-0000-4000-8000-000000000002','admin-ai');
select pg_temp.check_ok(pg_temp.check_connection(array['chordmaster.read'],array['chordmaster.read']) is null,'revoked session cannot be recreated');
reset role;
select pg_temp.check_ok(not has_table_privilege('authenticated','chordmaster_private.mcp_service_config','select'),
  'connection key is private');
select pg_temp.check_ok(not has_function_privilege('authenticated',
  'chordmaster_private.mcp_connection_mac(uuid,text,text,text,text[],bigint,bytea)','execute'), 'signer is private');
rollback;

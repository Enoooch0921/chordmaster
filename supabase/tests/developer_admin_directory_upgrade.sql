-- The old client supported a promotion and a separate removal operation. Only
-- an existing administrator with the original retained membership is eligible.
begin;
create function pg_temp.usr(n int) returns uuid language sql immutable as $$
 select ('26131000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
create function pg_temp.verify(ok boolean,msg text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Developer directory upgrade: %',msg; end if; end $$;
insert into auth.users(id,email) select pg_temp.usr(n),'upgrade-directory-'||n||'@example.invalid' from generate_series(1,4)n;
insert into public.libraries(id,name,kind,owner_user_id) values ('upgrade-team','Team','team',pg_temp.usr(1)),
 ('upgrade-kept','Kept tester','team',pg_temp.usr(2)),('upgrade-left','Left tester','team',pg_temp.usr(3));
insert into public.library_members(library_id,user_id,role,created_at) values
 ('upgrade-team',pg_temp.usr(1),'owner',now()),('upgrade-team',pg_temp.usr(2),'viewer',now()-interval '1 day'),
 ('upgrade-team',pg_temp.usr(3),'viewer',now()-interval '1 day'),('upgrade-kept',pg_temp.usr(2),'owner',now()),
 ('upgrade-left',pg_temp.usr(3),'owner',now()),('upgrade-team',pg_temp.usr(4),'admin',now());
select chordmaster_private.designate_team_tester('upgrade-team',pg_temp.usr(2),'upgrade-kept');
select chordmaster_private.designate_team_tester('upgrade-team',pg_temp.usr(3),'upgrade-left');
select set_config('request.jwt.claim.sub',pg_temp.usr(1)::text,true);
select public.promote_team_tester_to_admin('upgrade-team',pg_temp.usr(2),now());
select public.revoke_team_tester('upgrade-team',pg_temp.usr(3));
-- Separately rejoined after revocation.
insert into public.library_members(library_id,user_id,role,created_at) values
 ('upgrade-team',pg_temp.usr(3),'admin',clock_timestamp());
\ir ../migrations/20261204185533_developer_admin_directory_privacy.sql
set local role authenticated;
select pg_temp.verify(public.list_team_testing_access('upgrade-team') @> jsonb_build_array(
 jsonb_build_object('userId',pg_temp.usr(2),'hiddenInDirectory',false,'canSetDirectoryPrivacy',true),
 jsonb_build_object('userId',pg_temp.usr(3),'hiddenInDirectory',false,'canSetDirectoryPrivacy',false)),
 'legacy promotion recognized but never hidden automatically; no eligibility for former removed tester');
select public.set_team_admin_directory_privacy('upgrade-team',pg_temp.usr(2),true,now());
select set_config('request.jwt.claim.sub',pg_temp.usr(4)::text,true);
select pg_temp.verify(not exists(select 1 from public.library_members where library_id='upgrade-team' and user_id=pg_temp.usr(2))
 and exists(select 1 from public.library_members where library_id='upgrade-team' and user_id=pg_temp.usr(3)),
 'only owner choice affects the retained member');
rollback;

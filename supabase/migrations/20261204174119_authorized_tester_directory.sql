-- Consent belongs to one active designation and the owner who approved it.
-- There are no grants for existing testers when this migration is applied.
create table chordmaster_private.tester_directory_grants (
  library_id text not null,
  user_id uuid not null,
  approved_by uuid not null,
  primary key(library_id,user_id),
  foreign key(library_id,user_id) references chordmaster_private.team_test_workspaces(library_id,user_id) on delete cascade
);
alter table chordmaster_private.tester_directory_grants enable row level security;
revoke all on chordmaster_private.tester_directory_grants from public,anon,authenticated,service_role;

-- Like public invitation links, management-directory consent must be reissued
-- after recovery. Only the FK for this deliberately non-restorable grant is
-- exempt from the team's guard for unknown, potentially destructive cascades.
alter function chordmaster_private.additional_team_references() rename to additional_team_references_before_directory_grants;
create function chordmaster_private.additional_team_references()
returns table(child_table regclass,parent_table regclass,parent_key text,join_clause text)
language sql stable security invoker set search_path='' as $$
  select r.* from chordmaster_private.additional_team_references_before_directory_grants() r
  where not (r.child_table='chordmaster_private.tester_directory_grants'::regclass
    and r.parent_table='chordmaster_private.team_test_workspaces'::regclass
    and r.join_clause='c.library_id = p.library_id and c.user_id = p.user_id')
$$;
revoke all on function chordmaster_private.additional_team_references() from public,anon,authenticated,service_role;

create function chordmaster_private.revoke_tester_directory_on_owner_change()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from chordmaster_private.tester_directory_grants where library_id=new.id;
  return new;
end $$;
revoke all on function chordmaster_private.revoke_tester_directory_on_owner_change() from public,anon,authenticated,service_role;
create trigger revoke_tester_directory_on_owner_change after update of owner_user_id on public.libraries
for each row when(old.owner_user_id is distinct from new.owner_user_id) execute function chordmaster_private.revoke_tester_directory_on_owner_change();

create function chordmaster_private.set_team_tester_directory_access(
  p_library_id text,p_user_id uuid,p_enabled boolean,p_expected_designated_at timestamptz
) returns void language plpgsql volatile security definer set search_path='' as $$
declare designation timestamptz;
begin
  perform chordmaster_private.lock_owned_team(p_library_id);
  perform chordmaster_private.lock_test_workspace(p_library_id);
  select t.designated_at into designation from chordmaster_private.team_test_workspaces t
    join public.library_members m on m.library_id=t.library_id and m.user_id=t.user_id and m.role='viewer'
    where t.library_id=p_library_id and t.user_id=p_user_id for update of t,m;
  if not found or designation is distinct from p_expected_designated_at then
    raise exception 'Tester designation changed' using errcode='40001';
  end if;
  if p_enabled is null then raise exception 'An explicit choice is required' using errcode='22023'; end if;
  if p_enabled then
    insert into chordmaster_private.tester_directory_grants(library_id,user_id,approved_by)
      values(p_library_id,p_user_id,auth.uid()) on conflict(library_id,user_id) do nothing;
  else
    delete from chordmaster_private.tester_directory_grants where library_id=p_library_id and user_id=p_user_id;
  end if;
  -- Invalidate a destructive preview prepared before this consent changed.
  if found then update public.libraries set updated_at=clock_timestamp() where id=p_library_id; end if;
end $$;
create function public.set_team_tester_directory_access(p_library_id text,p_user_id uuid,p_enabled boolean,p_expected_designated_at timestamptz)
returns void language sql volatile security invoker set search_path=''
return chordmaster_private.set_team_tester_directory_access(p_library_id,p_user_id,p_enabled,p_expected_designated_at);

-- Preserve the owner's audit rows, recipient and timestamps; other accounts
-- cannot call this endpoint. A revoked designation has no active consent.
create or replace function public.list_team_testing_access(p_library_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.libraries l where l.id=p_library_id and l.kind='team' and public.is_library_owner(l.id)) then
    raise exception 'Access denied' using errcode='42501'; end if;
  return (with recent as (
    select distinct on (user_id) records.* from (
      select t.user_id,t.designated_at,null::timestamptz as revoked_at,null::uuid as revoked_by
        from chordmaster_private.team_test_workspaces t where t.library_id=p_library_id
      union all
      select h.user_id,h.designated_at,h.revoked_at,h.revoked_by from chordmaster_private.team_test_access_history h
        where h.library_id=p_library_id
    ) records order by user_id,revoked_at desc nulls first,designated_at desc
  ) select coalesce(jsonb_agg(jsonb_build_object('userId',r.user_id,'name',coalesce(nullif(p.display_name,''),u.email,''),
    'email',coalesce(u.email,''),'grantedAt',r.designated_at,'revokedAt',r.revoked_at,'revokedBy',r.revoked_by,
    'canRead',r.revoked_at is null and m.role is not distinct from 'viewer',
    'canViewManagementDirectory',r.revoked_at is null and m.role is not distinct from 'viewer' and g.approved_by is not distinct from auth.uid()
  ) order by r.designated_at,r.user_id),'[]'::jsonb)
    from recent r left join auth.users u on u.id=r.user_id left join public.profiles p on p.id=r.user_id
    left join public.library_members m on m.library_id=p_library_id and m.user_id=r.user_id
    left join chordmaster_private.tester_directory_grants g on g.library_id=p_library_id and g.user_id=r.user_id);
end $$;

-- Identifiers only correlate a displayed person across this one team's lists.
-- In particular an email used as a profile name must not leak through a label.
create function chordmaster_private.observer_label(p_name text)
returns text language sql immutable security invoker set search_path='' as $$
  select coalesce(case when position('@' in p_name)=0 then nullif(btrim(p_name),'') end,'')
$$;
create function chordmaster_private.observer_id(p_library_id text,p_kind text,p_id uuid)
returns text language sql immutable strict security invoker set search_path='' as $$
  select md5(jsonb_build_array(p_library_id,p_kind,p_id)::text)
$$;

-- NULL means the requester is an active tester who may use the RLS-only basic
-- projection. Non-testers cannot use this entry point or the public dashboard.
create function chordmaster_private.get_authorized_tester_directory(p_library_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare allowed boolean;
begin
  select exists(select 1 from chordmaster_private.tester_directory_grants g where g.library_id=t.library_id
    and g.user_id=t.user_id and g.approved_by=l.owner_user_id) into allowed
  from chordmaster_private.team_test_workspaces t join public.library_members m
    on m.library_id=t.library_id and m.user_id=t.user_id and m.role='viewer'
  join public.libraries l on l.id=t.library_id and l.kind='team'
  where t.library_id=p_library_id and t.user_id=auth.uid();
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  if not allowed then return null; end if;

  return (with hidden as (
    select t.user_id from chordmaster_private.team_test_workspaces t where t.library_id=p_library_id
  ), team as (
    select m.user_id,m.role from public.library_members m where m.library_id=p_library_id and not exists(select 1 from hidden h where h.user_id=m.user_id)
  ), projects as (select id,name,archived from public.projects where library_id=p_library_id),
    lists as (select id,name,project_id,archived from public.setlists where library_id=p_library_id),
  project_shares as (
    select pm.project_id,pm.user_id,coalesce(pm.role,'viewer') as role from public.user_project_memberships pm join projects p on p.id=pm.project_id
    where not exists(select 1 from hidden h where h.user_id=pm.user_id)
      and not exists(select 1 from team m where m.user_id=pm.user_id and m.role in ('owner','admin'))
  ), list_shares as (
    select distinct on (list_id,user_id) list_id,user_id,role,source from (
      select l.id as list_id,p.user_id,p.role,'project' as source from lists l join project_shares p on p.project_id=l.project_id
      union all
      select sm.setlist_id,sm.user_id,coalesce(sm.role,'viewer'),'setlist' from public.user_setlist_memberships sm join lists l on l.id=sm.setlist_id
      where not exists(select 1 from hidden h where h.user_id=sm.user_id)
        and not exists(select 1 from team m where m.user_id=sm.user_id and m.role in ('owner','admin'))
    ) rights order by list_id,user_id,(role='manager') desc,(source='project') desc
  ), labels as (
    select u.user_id,chordmaster_private.observer_id(p_library_id,'person',u.user_id) id,chordmaster_private.observer_label(p.display_name) name
    from (select user_id from team union select user_id from project_shares union select user_id from list_shares) u
    left join public.profiles p on p.id=u.user_id
  ) select jsonb_build_object('access','management',
    'members',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'role',t.role) order by u.name,u.id)
      from team t join labels u using(user_id)),'[]'),
    'projects',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'archived',p.archived,'members',
      coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'role',pm.role,'source','project') order by u.name,u.id)
        from project_shares pm join labels u using(user_id) where pm.project_id=p.id),'[]')) order by p.archived,p.name,p.id) from projects p),'[]'),
    'setlists',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'projectId',l.project_id,'archived',l.archived,'members',
      coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'name',u.name,'role',sm.role,'source',sm.source) order by u.name,u.id)
        from list_shares sm join labels u using(user_id) where sm.list_id=l.id),'[]')) order by l.archived,l.name,l.id) from lists l),'[]'),
    'invites',coalesce((select jsonb_agg(jsonb_build_object('id',chordmaster_private.observer_id(p_library_id,'invite',i.id),
      'name',coalesce(known.name,''),'role',i.role,'status','pending') order by i.created_at desc,i.id)
      from public.team_invites i
      -- An invitation is not permission to look up a stranger's account profile.
      left join (select a.email,u.name from labels u join auth.users a on a.id=u.user_id) known on lower(known.email)=lower(i.email)
      where i.library_id=p_library_id and i.accepted_at is null and i.revoked_at is null and (i.expires_at is null or i.expires_at>now())
      and not exists(select 1 from hidden h join auth.users tu on tu.id=h.user_id where lower(tu.email)=lower(i.email))),'[]')
  ));
end $$;

-- SQL-standard bodies bind the private helper OIDs at migration time. The
-- authenticated role needs no general USAGE on the internal schema.
create function chordmaster_private.basic_tester_directory(p_library_id text)
returns jsonb language sql stable security invoker set search_path='' return (
  with contacts as (
    select c->>'userId' as user_id,c->>'name' as name from jsonb_array_elements(public.get_team_share_contacts(p_library_id)) c
  ), visible as (
    select chordmaster_private.observer_id(p_library_id,'person',m.user_id) id,m.role,
      coalesce(nullif(chordmaster_private.observer_label(p.display_name),''),chordmaster_private.observer_label(c.name)) name
    from public.library_members m left join public.profiles p on p.id=m.user_id left join contacts c on c.user_id=m.user_id::text
    where m.library_id=p_library_id and m.user_id<>auth.uid()
  ) select jsonb_build_object('access','basic','members',coalesce((select jsonb_agg(to_jsonb(v) order by v.name,v.id) from visible v),'[]'),
    'projects','[]'::jsonb,'setlists','[]'::jsonb,'invites','[]'::jsonb)
    where public.get_my_team_test_workspace(p_library_id) is not null
);
create function public.get_team_tester_dashboard(p_library_id text)
returns jsonb language sql stable security invoker set search_path='' return coalesce(
  chordmaster_private.get_authorized_tester_directory(p_library_id),chordmaster_private.basic_tester_directory(p_library_id));

revoke all on function public.get_team_tester_dashboard(text),chordmaster_private.get_authorized_tester_directory(text),chordmaster_private.basic_tester_directory(text),
 chordmaster_private.observer_label(text),chordmaster_private.observer_id(text,text,uuid),
 public.set_team_tester_directory_access(text,uuid,boolean,timestamptz),chordmaster_private.set_team_tester_directory_access(text,uuid,boolean,timestamptz)
 from public,anon;
grant execute on function public.get_team_tester_dashboard(text),chordmaster_private.get_authorized_tester_directory(text),chordmaster_private.basic_tester_directory(text),
 chordmaster_private.observer_label(text),chordmaster_private.observer_id(text,text,uuid),
 public.set_team_tester_directory_access(text,uuid,boolean,timestamptz),chordmaster_private.set_team_tester_directory_access(text,uuid,boolean,timestamptz)
 to authenticated;
notify pgrst,'reload schema';

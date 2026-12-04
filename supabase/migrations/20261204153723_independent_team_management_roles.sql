-- Catalogue access belongs to a team membership. Project and setlist manager
-- appointments belong to their individual resources. A new manager-only entry
-- can be removed without issuing a new viewer invitation on revocation.
alter table public.user_project_memberships add column manager_only boolean not null default false;
alter table public.user_setlist_memberships add column manager_only boolean not null default false;

-- The release transaction takes one consistent snapshot of membership tables;
-- the permanent journal keeps only the before/after rows actually changed.
lock table public.projects, public.setlists, public.libraries, public.library_members,
  public.team_invites, public.user_project_memberships, public.user_setlist_memberships,
  public.setlist_editor_assignments in share row exclusive mode;
create table chordmaster_private.team_scope_migration_journal(
  kind text not null, row_key jsonb not null, before_row jsonb, after_row jsonb,
  primary key(kind,row_key)
);
alter table chordmaster_private.team_scope_migration_journal enable row level security;
revoke all on chordmaster_private.team_scope_migration_journal from public, anon, authenticated, service_role;
create temporary view team_scope_snapshot as
select 'project'::text kind, jsonb_build_array(pm.project_id,pm.user_id) row_key,to_jsonb(pm) data
from public.user_project_memberships pm join public.projects p on p.id=pm.project_id
join public.libraries l on l.id=p.library_id and l.kind='team'
union all select 'setlist',jsonb_build_array(sm.setlist_id,sm.user_id),to_jsonb(sm)
from public.user_setlist_memberships sm join public.setlists s on s.id=sm.setlist_id
join public.libraries l on l.id=s.library_id and l.kind='team'
union all select 'legacy_assignment',jsonb_build_array(a.setlist_id,a.user_id),to_jsonb(a)
from public.setlist_editor_assignments a join public.libraries l on l.id=a.library_id and l.kind='team'
union all select 'team_role',jsonb_build_array(m.library_id,m.user_id),jsonb_build_object('role',m.role)
from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
union all select 'invite_role',jsonb_build_array(i.id),jsonb_build_object('role',i.role)
from public.team_invites i join public.libraries l on l.id=i.library_id and l.kind='team';
create temporary table team_scope_before as select * from team_scope_snapshot;

insert into public.user_project_memberships as pm (project_id,user_id,role,manager_only)
select p.id,m.user_id,'manager',true from public.projects p
join public.libraries l on l.id=p.library_id and l.kind='team'
join public.library_members m on m.library_id=l.id and m.user_id=p.created_by
where m.role in ('editor','setlist_manager')
on conflict(project_id,user_id) do update set role='manager' where pm.role is distinct from 'manager';

insert into public.user_setlist_memberships as sm (setlist_id,user_id,role,manager_only)
select s.id,m.user_id,'manager',true from public.setlists s
join public.libraries l on l.id=s.library_id and l.kind='team'
join public.library_members m on m.library_id=l.id and m.role in ('editor','setlist_manager')
where (s.created_by=m.user_id or exists(select 1 from public.setlist_editor_assignments a
  where a.setlist_id=s.id and a.library_id=l.id and a.user_id=m.user_id))
  and not exists(select 1 from public.user_project_memberships pm where pm.project_id=s.project_id
    and pm.user_id=m.user_id and pm.role='manager')
on conflict(setlist_id,user_id) do update set role='manager' where sm.role is distinct from 'manager';

-- Existing explicit invitations keep read access. A known manager-only
-- appointment is removed entirely when a superior role supersedes it.
update public.user_project_memberships pm set role='viewer',manager_only=false
from public.projects p join public.libraries l on l.id=p.library_id and l.kind='team'
join public.library_members m on m.library_id=l.id and m.role in ('owner','admin')
where pm.project_id=p.id and pm.user_id=m.user_id and pm.role='manager';
update public.user_setlist_memberships sm set role='viewer',manager_only=false
from public.setlists s join public.libraries l on l.id=s.library_id and l.kind='team'
where sm.setlist_id=s.id and sm.role='manager' and (exists(select 1 from public.library_members m
  where m.library_id=l.id and m.user_id=sm.user_id and m.role in ('owner','admin')) or exists(
    select 1 from public.user_project_memberships pm where pm.project_id=s.project_id and pm.user_id=sm.user_id and pm.role='manager'));
delete from public.setlist_editor_assignments a using public.libraries l where l.id=a.library_id and l.kind='team';
update public.library_members m set role='viewer' from public.libraries l
where l.id=m.library_id and l.kind='team' and m.role='setlist_manager';
update public.team_invites set role='viewer' where role='setlist_manager' and revoked_at is null and accepted_at is null;
insert into chordmaster_private.team_scope_migration_journal(kind,row_key,before_row,after_row)
select coalesce(b.kind,a.kind),coalesce(b.row_key,a.row_key),b.data,a.data
from team_scope_before b full outer join team_scope_snapshot a using(kind,row_key)
where b.data is distinct from a.data;
drop table team_scope_before;
drop view team_scope_snapshot;

-- Raw writes contain unrestricted chart JSON. Only administrators write whole
-- team resources; scoped managers use the field-checked arrangement RPCs.
create or replace function public.can_create_setlist(target_library_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select public.can_manage_library_members(target_library_id)
$$;
create or replace function public.can_write_project(target_project_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.projects p where p.id=target_project_id and public.can_manage_library_members(p.library_id))
$$;
create or replace function public.can_write_setlist(target_setlist_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.setlists s where s.id=target_setlist_id and public.can_manage_library_members(s.library_id))
$$;
create or replace function public.can_manage_setlist_assignments(target_setlist_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.setlists s join public.libraries l on l.id=s.library_id and l.kind='team'
    where s.id=target_setlist_id and (public.can_manage_library_members(l.id) or public.has_project_manager_role(s.project_id)))
$$;

create function chordmaster_private.lock_project_manager(p_project_id text)
returns boolean language plpgsql volatile security invoker set search_path='' as $$
declare project_library text;
begin
  select p.library_id into project_library from public.projects p
    where p.id=p_project_id and not p.archived for share;
  if not found then return false; end if;
  perform 1 from public.library_members m where m.library_id=project_library and m.user_id=auth.uid()
    and m.role in ('owner','admin') for share;
  if found then return true; end if;
  perform 1 from public.user_project_memberships pm where pm.project_id=p_project_id and pm.user_id=auth.uid() and pm.role='manager' for share;
  return found;
end $$;
revoke all on function chordmaster_private.lock_project_manager(text) from public,anon,authenticated;

-- A project manager may put a new scoped setlist in their project; the
-- unrestricted table INSERT policy still requires a team administrator.
create or replace function public.enforce_setlist_project_scope()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and new.project_id is not distinct from old.project_id then return new; end if;
  if new.project_id is not null and not exists(select 1 from public.projects p where p.id=new.project_id and p.library_id=new.library_id) then
    raise exception 'A setlist and its project must belong to the same library';
  end if;
  if auth.uid() is null or public.can_manage_library_members(new.library_id) then return new; end if;
  if tg_op='INSERT' and chordmaster_private.lock_project_manager(new.project_id) then return new; end if;
  raise exception 'Access denied' using errcode='42501';
end $$;

create function chordmaster_private.reject_team_wide_setlist_role()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.role='setlist_manager' then raise exception '請在指定歌單任命歌單管理員。' using errcode='22023'; end if;
  return new;
end $$;
revoke all on function chordmaster_private.reject_team_wide_setlist_role() from public,anon,authenticated;
create trigger team_member_scope_role before insert or update of role on public.library_members
  for each row execute function chordmaster_private.reject_team_wide_setlist_role();
create trigger team_invite_scope_role before insert or update of role on public.team_invites
  for each row execute function chordmaster_private.reject_team_wide_setlist_role();

-- Serialize scope changes with team role changes on the owning library. A
-- project manager's personal invitation never extends to another project.
create function chordmaster_private.lock_scope_appointment(kind text, resource_id text)
returns text language plpgsql volatile security invoker set search_path='' as $$
declare lib text; parent_id text;
begin
  if kind='project' then
    select l.id,p.id into lib,parent_id from public.projects p join public.libraries l on l.id=p.library_id and l.kind='team'
      where p.id=resource_id for no key update of l for share of p;
  elsif kind='setlist' then
    select l.id,s.project_id into lib,parent_id from public.setlists s join public.libraries l on l.id=s.library_id and l.kind='team'
      where s.id=resource_id for no key update of l for share of s;
  end if;
  if lib is null or auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
  perform 1 from public.library_members where library_id=lib and user_id=auth.uid() and role in ('owner','admin') for share;
  if found then return lib; end if;
  if kind='setlist' then
    perform 1 from public.user_project_memberships where project_id=parent_id and user_id=auth.uid() and role='manager' for share;
    if found then return lib; end if;
  end if;
  raise exception 'Access denied' using errcode='42501';
end $$;
revoke all on function chordmaster_private.lock_scope_appointment(text,text) from public,anon,authenticated;

create function chordmaster_private.setlist_manager_candidates(p_setlist_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare lib text; parent_id text; show_team boolean;
begin
  if not public.can_manage_setlist_assignments(p_setlist_id) then raise exception 'Access denied' using errcode='42501'; end if;
  select library_id,project_id into lib,parent_id from public.setlists where id=p_setlist_id;
  select exists(select 1 from public.library_members where library_id=lib and user_id=auth.uid()) into show_team;
  return (with eligible as (
    select user_id from public.library_members where library_id=lib and show_team
    union select user_id from public.user_project_memberships where project_id=parent_id
    union select sm.user_id from public.user_setlist_memberships sm join public.setlists s on s.id=sm.setlist_id
      where s.id=p_setlist_id or (s.project_id=parent_id and s.library_id=lib)
  ), candidates as (
    select e.user_id,coalesce(nullif(trim(case when position('@' in p.display_name)=0 then p.display_name end),''),
      left(md5(p_setlist_id||':'||e.user_id::text),8)) name from eligible e left join public.profiles p on p.id=e.user_id
    where not exists(select 1 from public.library_members m where m.user_id=e.user_id and m.library_id=lib and m.role in ('owner','admin'))
      and not exists(select 1 from public.user_project_memberships pm where pm.project_id=parent_id and pm.user_id=e.user_id and pm.role='manager')
      and not exists(select 1 from public.user_setlist_memberships sm where sm.setlist_id=p_setlist_id and sm.user_id=e.user_id and sm.role='manager')
  ) select coalesce(jsonb_agg(jsonb_build_object('userId',user_id,'name',name) order by name,user_id),'[]'::jsonb) from candidates);
end $$;
create function public.list_setlist_manager_candidates(p_setlist_id text)
returns jsonb language sql stable security invoker set search_path=''
return chordmaster_private.setlist_manager_candidates(p_setlist_id);

create or replace function chordmaster_private.guard_subordinate_share_grant()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  kind text; rid text; lib text; parent_id text; target_user uuid; target_role text; new_manager boolean; old_manager boolean;
begin
  if tg_op <> 'DELETE' then new.manager_only:=coalesce(new.manager_only,false); end if;
  if tg_table_name='user_project_memberships' then
    kind:='project'; rid:=case when tg_op='DELETE' then old.project_id else new.project_id end;
    select p.library_id into lib from public.projects p join public.libraries l on l.id=p.library_id and l.kind='team' where p.id=rid;
  else
    kind:='setlist'; rid:=case when tg_op='DELETE' then old.setlist_id else new.setlist_id end;
    select s.library_id,s.project_id into lib,parent_id from public.setlists s join public.libraries l on l.id=s.library_id and l.kind='team' where s.id=rid;
  end if;
  if lib is null then if tg_op='DELETE' then return old; else return new; end if; end if;
  target_user:=case when tg_op='DELETE' then old.user_id else new.user_id end;
  new_manager:=tg_op<>'DELETE' and coalesce(new.role='manager',false);
  old_manager:=tg_op<>'INSERT' and coalesce(old.role='manager',false);
  -- Leaving a share only affects one's own membership. All other explicit role
  -- mutations, including older RPCs, must hold the correct assignment authority.
  if auth.uid() is not null and (new_manager or old_manager)
      and not (tg_op='DELETE' and target_user=auth.uid()) then
    perform chordmaster_private.lock_scope_appointment(kind,rid);
  end if;
  if tg_op='DELETE' then return old; end if;
  select role into target_role from public.library_members where library_id=lib and user_id=target_user for share;
  if new_manager and (target_role in ('owner','admin') or (kind='setlist' and exists(
    select 1 from public.user_project_memberships pm where pm.project_id=parent_id and pm.user_id=target_user and pm.role='manager'
  ))) then raise exception 'Access denied' using errcode='42501'; end if;
  if tg_op='INSERT' and not new_manager and target_role in ('owner','admin') then return null; end if;
  if not new_manager then new.manager_only:=false; end if;
  return new;
end $$;

-- Rebuild with DELETE coverage for the prior bulk-revocation and self-leave paths.
drop trigger guard_subordinate_setlist_grants on public.user_setlist_memberships;
create trigger guard_subordinate_setlist_grants before insert or update of role or delete
  on public.user_setlist_memberships for each row execute function chordmaster_private.guard_subordinate_share_grant();

create function chordmaster_private.discard_setlist_manager(p_setlist_id text,p_user_id uuid)
returns void language plpgsql volatile security invoker set search_path='' as $$
begin
  delete from public.user_setlist_memberships where setlist_id=p_setlist_id and user_id=p_user_id and role='manager' and manager_only;
  update public.user_setlist_memberships set role='viewer',manager_only=false where setlist_id=p_setlist_id
    and user_id=p_user_id and role='manager' and not manager_only;
end $$;
create function chordmaster_private.discard_project_manager(p_project_id text,p_user_id uuid)
returns void language plpgsql volatile security invoker set search_path='' as $$
begin
  delete from public.user_project_memberships where project_id=p_project_id and user_id=p_user_id and role='manager' and manager_only;
  update public.user_project_memberships set role='viewer',manager_only=false where project_id=p_project_id
    and user_id=p_user_id and role='manager' and not manager_only;
end $$;
revoke all on function chordmaster_private.discard_setlist_manager(text,uuid),
  chordmaster_private.discard_project_manager(text,uuid) from public,anon,authenticated;

create function chordmaster_private.absorb_lower_management_grants()
returns trigger language plpgsql security definer set search_path='' as $$
declare item record;
begin
  if tg_table_name='user_project_memberships' then
    if new.role='manager' then
      for item in select sm.setlist_id from public.user_setlist_memberships sm join public.setlists s on s.id=sm.setlist_id
        join public.libraries l on l.id=s.library_id and l.kind='team'
        where s.project_id=new.project_id and sm.user_id=new.user_id and sm.role='manager' order by s.id
      loop perform chordmaster_private.discard_setlist_manager(item.setlist_id,new.user_id); end loop;
    end if;
  elsif tg_table_name='setlists' then
    if new.project_id is distinct from old.project_id then
      for item in select sm.user_id from public.user_setlist_memberships sm
        join public.user_project_memberships pm on pm.project_id=new.project_id and pm.user_id=sm.user_id and pm.role='manager'
        join public.libraries l on l.id=new.library_id and l.kind='team' where sm.setlist_id=new.id and sm.role='manager'
      loop perform chordmaster_private.discard_setlist_manager(new.id,item.user_id); end loop;
    end if;
  elsif new.role in ('owner','admin') and exists(select 1 from public.libraries where id=new.library_id and kind='team') then
    for item in select pm.project_id from public.user_project_memberships pm join public.projects p on p.id=pm.project_id
      where pm.user_id=new.user_id and pm.role='manager' and p.library_id=new.library_id order by p.id
    loop perform chordmaster_private.discard_project_manager(item.project_id,new.user_id); end loop;
    for item in select sm.setlist_id from public.user_setlist_memberships sm join public.setlists s on s.id=sm.setlist_id
      where sm.user_id=new.user_id and sm.role='manager' and s.library_id=new.library_id order by s.id
    loop perform chordmaster_private.discard_setlist_manager(item.setlist_id,new.user_id); end loop;
  end if;
  return new;
end $$;
revoke all on function chordmaster_private.absorb_lower_management_grants() from public,anon,authenticated;
create trigger project_manager_covers_setlists after insert or update of role on public.user_project_memberships
  for each row execute function chordmaster_private.absorb_lower_management_grants();
create trigger team_admin_covers_scopes after insert or update of role on public.library_members
  for each row execute function chordmaster_private.absorb_lower_management_grants();
create trigger project_move_covers_setlists after update of project_id on public.setlists
  for each row execute function chordmaster_private.absorb_lower_management_grants();

create function chordmaster_private.appoint_setlist_manager(p_setlist_id text,p_user_id uuid)
returns void language plpgsql volatile security definer set search_path='' as $$
declare lib text; parent_id text; list_name text; target_team_role text; eligible boolean;
begin
  lib:=chordmaster_private.lock_scope_appointment('setlist',p_setlist_id);
  select s.project_id,s.name into parent_id,list_name from public.setlists s where s.id=p_setlist_id;
  if p_user_id is null or p_user_id=auth.uid() then raise exception 'Access denied' using errcode='42501'; end if;
  select m.role into target_team_role from public.library_members m where m.library_id=lib and m.user_id=p_user_id for share;
  if target_team_role in ('owner','admin') then raise exception 'Access denied' using errcode='42501'; end if;
  perform 1 from public.user_project_memberships where project_id=parent_id and user_id=p_user_id and role='manager' for share;
  if found then raise exception 'Access denied' using errcode='42501'; end if;
  select target_team_role is not null and exists(select 1 from public.library_members where library_id=lib and user_id=auth.uid()) into eligible;
  if not eligible then
    perform 1 from public.user_project_memberships where project_id=parent_id and user_id=p_user_id for share;
    if not found then
      perform 1 from public.user_setlist_memberships sm join public.setlists s on s.id=sm.setlist_id
      where sm.user_id=p_user_id and (s.id=p_setlist_id or (s.library_id=lib and s.project_id=parent_id))
      order by s.id limit 1 for share of s,sm;
      if not found then raise exception 'Access denied' using errcode='42501'; end if;
    end if;
  end if;
  insert into public.user_setlist_memberships as sm(user_id,setlist_id,role,manager_only)
  values(p_user_id,p_setlist_id,'manager',true) on conflict(user_id,setlist_id) do update
    set role='manager' where sm.role is distinct from 'manager';
  if found then insert into public.notifications(recipient_user_id,actor_user_id,type,resource_type,resource_id,resource_name)
    values(p_user_id,auth.uid(),'member_promoted','setlist',p_setlist_id,list_name); end if;
end $$;
create function public.appoint_setlist_manager(p_setlist_id text,p_user_id uuid)
returns void language sql volatile security invoker set search_path=''
return chordmaster_private.appoint_setlist_manager(p_setlist_id,p_user_id);
create function chordmaster_private.revoke_scoped_manager(p_resource_type text,p_resource_id text,p_user_id uuid)
returns void language plpgsql volatile security definer set search_path='' as $$
begin
  perform chordmaster_private.lock_scope_appointment(p_resource_type,p_resource_id);
  if p_resource_type='project' then perform chordmaster_private.discard_project_manager(p_resource_id,p_user_id);
  else perform chordmaster_private.discard_setlist_manager(p_resource_id,p_user_id); end if;
end $$;
create function public.revoke_scoped_manager(p_resource_type text,p_resource_id text,p_user_id uuid)
returns void language sql volatile security invoker set search_path=''
return chordmaster_private.revoke_scoped_manager(p_resource_type,p_resource_id,p_user_id);

revoke all on function public.list_setlist_manager_candidates(text),chordmaster_private.setlist_manager_candidates(text),
  public.appoint_setlist_manager(text,uuid),chordmaster_private.appoint_setlist_manager(text,uuid),
  public.revoke_scoped_manager(text,text,uuid),chordmaster_private.revoke_scoped_manager(text,text,uuid) from public,anon;
grant execute on function public.list_setlist_manager_candidates(text),chordmaster_private.setlist_manager_candidates(text),
  public.appoint_setlist_manager(text,uuid),chordmaster_private.appoint_setlist_manager(text,uuid),
  public.revoke_scoped_manager(text,text,uuid),chordmaster_private.revoke_scoped_manager(text,text,uuid) to authenticated;

create or replace function chordmaster_private.appoint_project_manager(p_project_id text, p_user_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  target_library text;
  target_name text;
  target_role text;
begin
  target_library := chordmaster_private.lock_scope_appointment('project',p_project_id);
  select name into target_name from public.projects where id=p_project_id;
  if p_user_id is null then raise exception 'Access denied' using errcode='42501'; end if;

  select role into target_role from public.library_members where library_id = target_library and user_id = p_user_id for share;
  if target_role in ('owner','admin') then raise exception 'Access denied' using errcode = '42501'; end if;
  if target_role is null then
    perform 1 from public.user_project_memberships where project_id = p_project_id and user_id = p_user_id for update;
    if not found then
      perform 1 from public.user_setlist_memberships sm join public.setlists sl on sl.id = sm.setlist_id
      where sm.user_id = p_user_id and sl.project_id = p_project_id and sl.library_id = target_library
      order by sl.id limit 1 for share of sm,sl;
      if not found then raise exception 'Access denied' using errcode = '42501'; end if;
    end if;
  end if;
  insert into public.user_project_memberships as pm (user_id,project_id,role,manager_only)
    values(p_user_id,p_project_id,'manager',true) on conflict (user_id,project_id) do update
    set role = excluded.role where pm.role is distinct from 'manager';
  if found then
    insert into public.notifications(recipient_user_id,actor_user_id,type,resource_type,resource_id,resource_name)
      values(p_user_id,auth.uid(),'member_promoted','project',p_project_id,target_name);
  end if;
end;
$$;

create or replace function public.set_project_member_role(
  p_project_id text,
  p_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project_name text;
begin
  if exists(select 1 from public.projects r join public.libraries l on l.id=r.library_id and l.kind='team' where r.id=p_project_id) then
    if p_role='manager' then perform public.appoint_project_manager(p_project_id,p_user_id);
    elsif p_role='viewer' then perform chordmaster_private.revoke_scoped_manager('project',p_project_id,p_user_id);
    else raise exception 'Invalid role'; end if;
    return;
  end if;
  if p_role not in ('viewer', 'manager') then
    raise exception 'Invalid role';
  end if;

  select name into v_project_name
  from public.projects
  where id = p_project_id;

  if v_project_name is null then
    raise exception 'Project not found';
  end if;
  if not chordmaster_private.can_manage_project_participants(p_project_id) then
    raise exception 'Access denied';
  end if;

  update public.user_project_memberships
  set role = p_role
  where project_id = p_project_id
    and user_id = p_user_id;

  if found and p_user_id <> auth.uid() then
    insert into public.notifications (
      recipient_user_id,
      actor_user_id,
      type,
      resource_type,
      resource_id,
      resource_name
    ) values (
      p_user_id,
      auth.uid(),
      case when p_role = 'manager' then 'member_promoted' else 'member_demoted' end,
      'project',
      p_project_id,
      coalesce(v_project_name, '')
    );
  end if;
end;
$$;

create or replace function public.set_setlist_member_role(p_setlist_id text, p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  previous_role text;
begin
  if exists(select 1 from public.setlists r join public.libraries l on l.id=r.library_id and l.kind='team' where r.id=p_setlist_id) then
    if p_role='manager' then perform public.appoint_setlist_manager(p_setlist_id,p_user_id);
    elsif p_role='viewer' then perform chordmaster_private.revoke_scoped_manager('setlist',p_setlist_id,p_user_id);
    else raise exception 'Invalid role'; end if;
    return;
  end if;
  if auth.uid() is null or not public.can_manage_share_resource('setlist', p_setlist_id) then
    raise exception 'Access denied';
  end if;
  if p_role is null or p_role not in ('manager', 'viewer') then
    raise exception 'Invalid role';
  end if;

  select coalesce(role, 'viewer') into previous_role from public.user_setlist_memberships
  where setlist_id = p_setlist_id and user_id = p_user_id for update;
  if not found then raise exception 'Member not found'; end if;
  if previous_role = p_role then return; end if;

  update public.user_setlist_memberships set role = p_role
  where setlist_id = p_setlist_id and user_id = p_user_id;
  if p_user_id <> auth.uid() then
    insert into public.notifications (recipient_user_id, actor_user_id, type, resource_type, resource_id, resource_name)
    select p_user_id, auth.uid(), case when p_role = 'manager' then 'member_promoted' else 'member_demoted' end,
      'setlist', id, name from public.setlists where id = p_setlist_id;
  end if;
end;
$$;

create or replace function public.reorder_workspace_setlist(p_id text,p_expected jsonb,p_order jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  parent public.setlists;
  actual jsonb;
  v_role text;
  v_owned_arranger boolean;
begin
  if jsonb_typeof(p_expected) is distinct from 'array' or jsonb_typeof(p_order) is distinct from 'array' then
    raise exception 'Invalid order';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1', 0));
  select * into parent from public.setlists where id = p_id for update;
  if not found or auth.uid() is null then raise exception 'Access denied' using errcode = '42501'; end if;

  select role into v_role from public.library_members
  where library_id = parent.library_id and user_id = auth.uid() for share;
  v_owned_arranger := coalesce(v_role in ('owner', 'admin'), false);

  if not v_owned_arranger then
    if coalesce(parent.archived, false)
        or not chordmaster_private.lock_joined_setlist_manager(parent.id, parent.project_id) then
      raise exception 'Access denied' using errcode = '42501';
    end if;
    v_role := 'setlist_manager';
  end if;

  select coalesce(jsonb_agg(id order by order_index,id),'[]'::jsonb) into actual
  from public.setlist_songs where setlist_id = p_id;
  if actual is distinct from p_expected or jsonb_array_length(p_order) <> jsonb_array_length(actual)
    or (select count(distinct value) from jsonb_array_elements_text(p_order)) <> jsonb_array_length(actual)
    or exists (select value from jsonb_array_elements_text(p_order) except select value from jsonb_array_elements_text(actual)) then
    raise exception 'History conflict: setlist order changed';
  end if;

  update public.setlist_songs entry
  set order_index = ordered.idx::integer - 1,
      override_json = coalesce(entry.override_json,'{}') || jsonb_build_object('expectedTeamRole',v_role)
  from jsonb_array_elements_text(p_order) with ordinality ordered(id,idx)
  where entry.id = ordered.id and entry.setlist_id = p_id;
  update public.setlists set updated_at = now(), updated_by = auth.uid() where id = p_id;
end;
$$;

create or replace function public.get_setlist_editor_assignments(p_setlist_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare candidates jsonb; assigned jsonb;
begin
  candidates:=chordmaster_private.setlist_manager_candidates(p_setlist_id);
  select coalesce(jsonb_agg(jsonb_build_object('userId',sm.user_id,'assignedAt',sm.joined_at,
    'name',coalesce(nullif(trim(case when position('@' in p.display_name)=0 then p.display_name end),''),left(md5(sm.user_id::text),8)))
    order by sm.joined_at,sm.user_id),'[]'::jsonb) into assigned
  from public.user_setlist_memberships sm left join public.profiles p on p.id=sm.user_id
  where sm.setlist_id=p_setlist_id and sm.role='manager';
  return jsonb_build_object('setlistId',p_setlist_id,'assignableMembers',candidates||assigned,'assignments',assigned);
end $$;
create or replace function public.set_setlist_editor_assignment(p_setlist_id text,p_user_id uuid,p_assigned boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if p_assigned then perform chordmaster_private.appoint_setlist_manager(p_setlist_id,p_user_id);
  else perform chordmaster_private.revoke_scoped_manager('setlist',p_setlist_id,p_user_id); end if;
  return public.get_setlist_editor_assignments(p_setlist_id);
end $$;

create function chordmaster_private.team_management_scope(p_library_id text,p_user_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  with membership as (select role in ('owner','admin') as administrator from public.library_members
    where library_id=p_library_id and user_id=p_user_id),
  managed_projects as (
    select p.id,p.name,p.archived from public.projects p cross join membership m where p.library_id=p_library_id and
      (m.administrator or exists(select 1 from public.user_project_memberships pm
        where pm.project_id=p.id and pm.user_id=p_user_id and pm.role='manager'))),
  managed_setlists as (
    select s.id,s.name,s.archived,s.project_id,
      case when m.administrator then 'administrator' when p.id is not null then 'project' else 'assigned' end as access
    from public.setlists s cross join membership m left join managed_projects p on p.id=s.project_id
    where s.library_id=p_library_id and (m.administrator or p.id is not null or exists(
      select 1 from public.user_setlist_memberships sm where sm.setlist_id=s.id and sm.user_id=p_user_id and sm.role='manager')))
  select jsonb_build_object('projects',coalesce((select jsonb_agg(to_jsonb(p) order by p.archived,p.name,p.id)
    from managed_projects p),'[]'::jsonb),'setlists',coalesce((select jsonb_agg(jsonb_build_object(
      'id',s.id,'name',s.name,'archived',s.archived,'projectId',s.project_id,'access',s.access) order by s.archived,s.name,s.id)
    from managed_setlists s),'[]'::jsonb)) from membership
$$;
revoke all on function chordmaster_private.team_management_scope(text,uuid) from public,anon,authenticated;
create function chordmaster_private.my_team_management_scope(p_library_id text)
returns jsonb language sql stable security definer set search_path='' as $$
  select chordmaster_private.team_management_scope(l.id,auth.uid()) from public.libraries l
  where l.id=p_library_id and l.kind='team'
$$;
create function public.get_my_team_management_scope(p_library_id text)
returns jsonb language sql stable security invoker set search_path=''
return chordmaster_private.my_team_management_scope(p_library_id);
revoke all on function public.get_my_team_management_scope(text),chordmaster_private.my_team_management_scope(text) from public,anon;
grant execute on function public.get_my_team_management_scope(text),chordmaster_private.my_team_management_scope(text) to authenticated;

create or replace function public.get_team_management(p_library_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_members jsonb;
  v_invites jsonb;
begin
  if not public.can_manage_library_members(p_library_id) then
    raise exception 'Access denied';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'userId', lm.user_id,
        'email', coalesce(p.email, ''),
        'name', coalesce(p.display_name, p.email, ''),
        'picture', p.avatar_url,
        'role', lm.role,
        'joinedAt', lm.created_at,
        'scope', chordmaster_private.team_management_scope(p_library_id,lm.user_id)
      )
      order by case lm.role when 'owner' then 0 when 'admin' then 1 else 2 end, lm.created_at, lm.user_id
    ),
    '[]'::jsonb
  )
  into v_members
  from public.library_members lm
  left join public.profiles p on p.id = lm.user_id
  where lm.library_id = p_library_id;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', ti.id,
        'email', ti.email,
        'role', ti.role,
        'token', ti.token,
        'invitedBy', ti.invited_by,
        'invitedAt', ti.created_at,
        'expiresAt', ti.expires_at,
        'acceptedAt', ti.accepted_at,
        'revokedAt', ti.revoked_at
      )
      order by ti.created_at desc
    ),
    '[]'::jsonb
  )
  into v_invites
  from public.team_invites ti
  where ti.library_id = p_library_id
    and ti.accepted_at is null
    and ti.revoked_at is null
    and (ti.expires_at is null or ti.expires_at > now());

  return jsonb_build_object(
    'members', v_members,
    'invites', v_invites
  );
end;
$$;

create or replace function chordmaster_private.share_member_roster(p_resource_type text, p_resource_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  project_id_for_roster text;
  resource_library_id text;
  team_id_for_roster text;
  can_read_team_roles boolean;
  can_manage boolean;
  can_appoint_setlist boolean;
  invite_token text;
  invite_created_at timestamptz;
  participants jsonb;
begin
  if auth.uid() is null then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  case p_resource_type
    when 'project' then
      select p.id, p.library_id into project_id_for_roster, resource_library_id
      from public.projects p where p.id = p_resource_id;
      can_manage := chordmaster_private.can_manage_project_participants(p_resource_id);
    when 'setlist' then
      select s.project_id, s.library_id into project_id_for_roster, resource_library_id
      from public.setlists s where s.id = p_resource_id;
      can_manage := public.can_manage_share_resource('setlist', p_resource_id);
    else
      raise exception 'Access denied' using errcode = '42501';
  end case;

  can_manage := coalesce(can_manage, false);
  if resource_library_id is null or (not can_manage and not exists (
    select 1 from public.user_project_memberships pm
    where pm.project_id = project_id_for_roster and pm.user_id = auth.uid()
  ) and not exists (
    select 1 from public.user_setlist_memberships sm join public.libraries l on l.id=resource_library_id and l.kind='team'
    where p_resource_type='setlist' and sm.setlist_id=p_resource_id and sm.user_id=auth.uid() and sm.role='manager'
  )) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  select l.id into team_id_for_roster from public.libraries l
  where l.id = resource_library_id and l.kind = 'team';
  can_read_team_roles := can_manage and public.can_manage_library_members(team_id_for_roster);
  can_appoint_setlist := p_resource_type='setlist' and public.can_manage_setlist_assignments(p_resource_id);
  if can_manage then
    select link.token, link.created_at into invite_token, invite_created_at
    from public.share_links link
    where link.resource_type = p_resource_type and link.resource_id = p_resource_id
      and link.revoked_at is null and (link.expires_at is null or link.expires_at > now())
    order by link.created_at desc limit 1;
  end if;

  with sources as (
    select pm.user_id, pm.joined_at, 'project' as kind, p.id, p.name, coalesce(pm.role, 'viewer') as role
    from public.user_project_memberships pm
    join public.projects p on p.id = pm.project_id
    where pm.project_id = project_id_for_roster
    union all
    select sm.user_id, sm.joined_at, 'setlist', s.id, s.name, coalesce(sm.role, 'viewer')
    from public.user_setlist_memberships sm
    join public.setlists s on s.id = sm.setlist_id
    where (p_resource_type = 'setlist' and s.id = p_resource_id)
       or (p_resource_type = 'project' and s.project_id = p_resource_id)
    union all
    select lm.user_id, lm.created_at, 'team', lm.library_id, null, lm.role
    from public.library_members lm
    where lm.library_id = team_id_for_roster and lm.role in ('owner', 'admin')
  ), members as (
    select user_id, min(joined_at) as first_joined_at,
      min(joined_at) filter (where kind = p_resource_type) as direct_joined_at,
      can_manage and bool_or(kind = p_resource_type) and not bool_or(kind = 'team') as show_contact,
      can_appoint_setlist and bool_or(kind = 'setlist' and role = 'manager') and not bool_or(kind='team') as can_revoke,
      max(role) filter (where kind = 'team') as team_admin_role,
      case when bool_or(kind = 'team') then 'manager'
           when p_resource_type = 'project' then max(role) filter (where kind = 'project')
           when bool_or(role = 'manager') then 'manager' else 'viewer' end as resource_role,
      coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'name', name, 'role', role)
                         order by kind, name, id) filter (where kind <> 'team'), '[]'::jsonb) as sources
    from sources group by user_id
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'userId', case when m.show_contact or m.can_revoke then m.user_id::text
                   else md5(jsonb_build_array(p_resource_type, p_resource_id, m.user_id)::text) end,
    'name', case when m.show_contact then coalesce(nullif(profile.display_name, ''), profile.email, '')
                 when position('@' in profile.display_name) = 0 then profile.display_name else '' end,
    'email', case when m.show_contact then coalesce(profile.email, '') else '' end,
    'picture', case when m.show_contact then profile.avatar_url end,
    'joinedAt', case when m.show_contact then to_jsonb(m.direct_joined_at) else '""'::jsonb end,
    'role', m.resource_role, 'sources', case when m.team_admin_role is not null then '[]'::jsonb else m.sources end, 'teamRole', coalesce(m.team_admin_role, team_member.role)
  )) order by m.first_joined_at, m.user_id), '[]'::jsonb) into participants
  from members m left join public.profiles profile on profile.id = m.user_id
  left join public.library_members team_member on (can_read_team_roles or (can_appoint_setlist and team_member.role='editor')) and team_member.user_id = m.user_id
    and team_member.library_id = team_id_for_roster;

  return jsonb_strip_nulls(jsonb_build_object(
    'canAppointSetlistManagers', case when team_id_for_roster is not null and p_resource_type='setlist' then can_appoint_setlist end,
    'canAppointProjectManagers', case when team_id_for_roster is not null and p_resource_type = 'project' then can_read_team_roles end
  )) || jsonb_build_object(
    'canManageMembers', can_manage, 'activeToken', invite_token, 'activeCreatedAt', invite_created_at,
    'participantCount', jsonb_array_length(participants), 'participants', participants
  );
end;
$$;

create or replace function public.join_shared_project(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_project_id text;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select resource_id into v_project_id
  from public.share_links
  where token = p_token
    and resource_type = 'project'
    and revoked_at is null
    and (expires_at is null or expires_at > now())
  for share;
  if v_project_id is null then
    raise exception 'Invalid or expired share link';
  end if;

  insert into public.user_project_memberships (user_id, project_id, token_used)
  values (v_user, v_project_id, p_token)
  on conflict (user_id, project_id) do update set manager_only=false, token_used=excluded.token_used
  where public.user_project_memberships.manager_only;

  return v_project_id;
end;
$$;

create or replace function public.join_shared_setlist(p_token text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_setlist_id text;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select resource_id into v_setlist_id
  from public.share_links
  where token = p_token
    and resource_type = 'setlist'
    and revoked_at is null
    and (expires_at is null or expires_at > now())
  for share;
  if v_setlist_id is null then
    raise exception 'Invalid or expired share link';
  end if;

  insert into public.user_setlist_memberships (user_id, setlist_id, token_used)
  values (v_user, v_setlist_id, p_token)
  on conflict (user_id, setlist_id) do update set manager_only=false, token_used=excluded.token_used
  where public.user_setlist_memberships.manager_only;

  return v_setlist_id;
end;
$$;

create or replace function public.share_to_contacts(
  p_resource_type text,
  p_resource_id text,
  p_user_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resource_name text;
  v_actor uuid := auth.uid();
  v_count integer := 0;
  v_user uuid;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;

  if p_resource_type = 'setlist' then
    select name into v_resource_name
    from public.setlists where id = p_resource_id;
    if v_resource_name is null then
      raise exception 'Resource not found';
    end if;
    if not public.can_manage_share_resource('setlist', p_resource_id) then
      raise exception 'Access denied';
    end if;
  elsif p_resource_type = 'project' then
    select name into v_resource_name
    from public.projects where id = p_resource_id;
    if v_resource_name is null then
      raise exception 'Resource not found';
    end if;
    if not public.can_manage_share_resource('project', p_resource_id) then
      raise exception 'Access denied';
    end if;
  else
    raise exception 'Invalid resource type';
  end if;

  foreach v_user in array coalesce(p_user_ids, '{}'::uuid[])
  loop
    if v_user is null or v_user = v_actor then
      continue;
    end if;

    if p_resource_type = 'setlist' then
      insert into public.user_setlist_memberships (user_id, setlist_id, token_used)
      values (v_user, p_resource_id, null)
      on conflict (user_id, setlist_id) do update set manager_only=false where public.user_setlist_memberships.manager_only;
    else
      insert into public.user_project_memberships (user_id, project_id, token_used)
      values (v_user, p_resource_id, null)
      on conflict (user_id, project_id) do update set manager_only=false where public.user_project_memberships.manager_only;
    end if;

    insert into public.notifications (
      recipient_user_id,
      actor_user_id,
      type,
      resource_type,
      resource_id,
      resource_name
    ) values (
      v_user,
      v_actor,
      'resource_shared',
      p_resource_type,
      p_resource_id,
      coalesce(v_resource_name, '')
    );
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

create or replace function public.restore_workspace_resource(p_trash_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare trash chordmaster_private.workspace_trash; item jsonb; parent_id text; actual jsonb; expected jsonb;
begin
  select * into trash from chordmaster_private.workspace_trash where id=p_trash_id and actor=auth.uid() for update;
  if trash.id is null or trash.restored_at is not null or not public.can_read_library(trash.library_id) then raise exception 'Access denied or already restored'; end if;
  if trash.resource_type='project' then
    -- INSERT fails on identity reuse; never overwrite a concurrently recreated row.
    insert into public.projects select (jsonb_populate_record(null::public.projects,trash.snapshot->'row')).*;
    if not public.can_manage_project(trash.resource_id) then raise exception 'Access denied'; end if;
    for item in select value from jsonb_array_elements(trash.snapshot->'setlists') loop
      perform 1 from public.setlists where id=item->>'id' and library_id=trash.library_id and project_id is null for update;
      if not found then raise exception 'History conflict: a project setlist changed'; end if;
      update public.setlists set project_id=trash.resource_id where id=item->>'id' and library_id=trash.library_id;
    end loop;
    insert into public.user_project_memberships(user_id,project_id,role,joined_at,token_used,manager_only)
    select pm.user_id,pm.project_id,pm.role,pm.joined_at,pm.token_used,coalesce(pm.manager_only,false)
    from jsonb_populate_recordset(null::public.user_project_memberships,trash.snapshot->'members') pm
    where not exists(select 1 from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
      where m.library_id=trash.library_id and m.user_id=pm.user_id and m.role in ('owner','admin'));
  elsif trash.resource_type='setlist' then
    insert into chordmaster_private.workspace_restore_context(backend_pid,transaction_id,trash_id)
      values(pg_backend_pid(),txid_current(),trash.id);
    insert into public.setlists select (jsonb_populate_record(null::public.setlists,trash.snapshot->'row')).*;
    delete from chordmaster_private.workspace_restore_context where backend_pid=pg_backend_pid() and transaction_id=txid_current();
    if not public.can_write_setlist(trash.resource_id) then raise exception 'Access denied'; end if;
    perform set_config('chordmaster.restore_trash_id',p_trash_id::text,true);
    insert into public.setlist_songs select * from jsonb_populate_recordset(null::public.setlist_songs,trash.snapshot->'entries');
    -- Keep independent reads while skipping any manager role now inherited.
    insert into public.user_setlist_memberships(user_id,setlist_id,role,joined_at,token_used,manager_only)
    select sm.user_id,sm.setlist_id,case when inherited.granted then 'viewer' else sm.role end,
      sm.joined_at,sm.token_used,coalesce(sm.manager_only,false)
    from jsonb_populate_recordset(null::public.user_setlist_memberships,trash.snapshot->'members') sm
    cross join lateral(select exists(select 1 from public.user_project_memberships pm join public.libraries l
      on l.id=trash.library_id and l.kind='team' where pm.project_id=trash.snapshot->'row'->>'project_id'
      and pm.user_id=sm.user_id and pm.role='manager') as granted) inherited
    where not (coalesce(sm.manager_only,false) and inherited.granted) and not exists(
      select 1 from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
      where m.library_id=trash.library_id and m.user_id=sm.user_id and m.role in ('owner','admin'));
    -- A pre-migration trash row can carry an assignment from the retired table.
    insert into public.user_setlist_memberships as sm(user_id,setlist_id,role,joined_at,manager_only)
    select a.user_id,a.setlist_id,'manager',a.assigned_at,true
    from jsonb_populate_recordset(null::public.setlist_editor_assignments,trash.snapshot->'assignments') a
    join public.library_members m on m.library_id=trash.library_id and m.user_id=a.user_id and m.role in ('editor','viewer')
    where a.library_id=trash.library_id and a.setlist_id=trash.resource_id and not exists(
      select 1 from public.user_project_memberships pm where pm.project_id=trash.snapshot->'row'->>'project_id'
      and pm.user_id=a.user_id and pm.role='manager')
    on conflict(user_id,setlist_id) do update set role='manager' where sm.role is distinct from 'manager';
    insert into public.user_setlist_capo_overrides select * from jsonb_populate_recordset(null::public.user_setlist_capo_overrides,trash.snapshot->'capos');
  elsif trash.resource_type='entry' then
    parent_id:=trash.snapshot->'row'->>'setlist_id';
    perform 1 from public.setlists where id=parent_id and library_id=trash.library_id for update;
    if not found or not public.can_write_setlist(parent_id) then raise exception 'Access denied'; end if;
    select coalesce(jsonb_agg(id order by order_index,id),'[]'::jsonb) into actual from public.setlist_songs where setlist_id=parent_id;
    select coalesce(jsonb_agg(value),'[]'::jsonb) into expected from jsonb_array_elements(trash.snapshot->'order') where value<>to_jsonb(trash.resource_id);
    if actual<>expected then raise exception 'History conflict: setlist order changed'; end if;
    perform set_config('chordmaster.restore_trash_id',p_trash_id::text,true);
    insert into public.setlist_songs select (jsonb_populate_record(null::public.setlist_songs,trash.snapshot->'row')).*;
    update public.setlist_songs e set order_index=ordered.idx::integer-1 from jsonb_array_elements_text(trash.snapshot->'order') with ordinality ordered(id,idx) where e.id=ordered.id and e.setlist_id=parent_id;
    insert into public.user_setlist_capo_overrides select * from jsonb_populate_recordset(null::public.user_setlist_capo_overrides,trash.snapshot->'capos');
  end if;
  update chordmaster_private.workspace_trash set restored_at=now() where id=trash.id;
end; $$;

notify pgrst, 'reload schema';

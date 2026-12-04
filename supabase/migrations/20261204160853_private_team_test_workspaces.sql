-- A designation controls directory visibility only. Reading scores still requires the ordinary viewer membership.
create table chordmaster_private.team_test_workspaces (
  library_id text not null references public.libraries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  test_library_id text not null unique references public.libraries(id) on delete restrict,
  designated_at timestamptz not null default now(),
  primary key(library_id,user_id),
  check (library_id<>test_library_id)
);
alter table chordmaster_private.team_test_workspaces enable row level security;
revoke all on chordmaster_private.team_test_workspaces from public, anon, authenticated, service_role;

-- Records never participate in authorization. Real account IDs remain attributable if a profile is later removed.
create table chordmaster_private.team_test_access_history (
  id uuid primary key default gen_random_uuid(),
  library_id text not null references public.libraries(id) on delete cascade,
  user_id uuid not null,
  designated_at timestamptz not null,
  revoked_at timestamptz not null,
  revoked_by uuid
);
create index team_test_history_subject on chordmaster_private.team_test_access_history(library_id,user_id,revoked_at desc);
alter table chordmaster_private.team_test_access_history enable row level security;
revoke all on chordmaster_private.team_test_access_history from public, anon, authenticated, service_role;

-- Serialize provisioning with team grants, invitations, and shared-access changes.
create function chordmaster_private.lock_test_workspace(p_library_id text) returns void
language plpgsql volatile security invoker set search_path='' as $$
begin
  perform 1 from public.libraries where id=p_library_id for key share;
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:test-workspace:' || p_library_id,0));
end $$;
revoke all on function chordmaster_private.lock_test_workspace(text) from public,anon,authenticated;

-- Only a trusted database operator may connect the pre-existing official viewer and new dedicated team.
create function chordmaster_private.configure_team_tester(p_library_id text,p_user_id uuid,p_test_library_id text,p_original_grant timestamptz)
returns void language plpgsql volatile security definer set search_path='' as $$
declare prior text;
begin
  if p_library_id is null or p_test_library_id is null or p_user_id is null or p_library_id=p_test_library_id then
    raise exception 'Choose a separate test workspace' using errcode='22023'; end if;
  perform 1 from public.libraries where id in (p_library_id,p_test_library_id) order by id for update;
  perform chordmaster_private.lock_test_workspace(least(p_library_id,p_test_library_id));
  perform chordmaster_private.lock_test_workspace(greatest(p_library_id,p_test_library_id));
  if not exists(select 1 from public.libraries l join public.library_members m on m.library_id=l.id
      where l.id=p_library_id and l.kind='team' and l.owner_user_id<>p_user_id and m.user_id=p_user_id and m.role='viewer')
    or not exists(select 1 from public.libraries l join public.library_members m on m.library_id=l.id
      where l.id=p_test_library_id and l.kind='team' and l.owner_user_id=p_user_id and m.user_id=p_user_id and m.role='owner')
    or exists(select 1 from public.library_members where library_id=p_test_library_id and user_id<>p_user_id)
    or exists(select 1 from chordmaster_private.team_test_workspaces where test_library_id=p_library_id or library_id=p_test_library_id)
    then raise exception 'Expected an official viewer and an exclusively owned test team' using errcode='42501'; end if;
  select test_library_id into prior from chordmaster_private.team_test_workspaces where library_id=p_library_id and user_id=p_user_id;
  if prior=p_test_library_id then return; end if;
  if prior is not null then raise exception 'An existing designation must be revoked before reassignment'; end if;
  if p_original_grant is null and (exists(select 1 from public.team_invites where library_id=p_test_library_id)
    or exists(select 1 from public.songs where library_id=p_test_library_id)
    or exists(select 1 from public.projects where library_id=p_test_library_id)
    or exists(select 1 from public.setlists where library_id=p_test_library_id)
    or exists(select 1 from public.song_share_bundles where library_id=p_test_library_id)
    or exists(select 1 from chordmaster_private.workspace_trash where library_id=p_test_library_id))
    then raise exception 'The dedicated team must be new and empty' using errcode='22023'; end if;
  if p_original_grant is not null and (exists(select 1 from public.team_invites where library_id=p_test_library_id
      and accepted_at is null and revoked_at is null and (expires_at is null or expires_at>now()))
    or exists(select 1 from public.user_project_memberships m join public.projects p on p.id=m.project_id where p.library_id=p_test_library_id)
    or exists(select 1 from public.user_setlist_memberships m join public.setlists s on s.id=m.setlist_id where s.library_id=p_test_library_id)
    or exists(select 1 from public.setlist_editor_assignments where library_id=p_test_library_id)
    or exists(select 1 from public.share_links link join (
      select 'project' kind,id from public.projects where library_id=p_test_library_id union all
      select 'setlist',id from public.setlists where library_id=p_test_library_id union all
      select 'song',id from public.songs where library_id=p_test_library_id union all
      select 'song_bundle',id from public.song_share_bundles where library_id=p_test_library_id
    ) resource on resource.kind=link.resource_type and resource.id=link.resource_id
    where link.revoked_at is null and (link.expires_at is null or link.expires_at>now())))
    then raise exception 'Existing test workspace has shared access' using errcode='42501'; end if;
  insert into chordmaster_private.team_test_workspaces(library_id,user_id,test_library_id,designated_at)
  values(p_library_id,p_user_id,p_test_library_id,coalesce(p_original_grant,now()));
  delete from public.user_setlist_memberships sm using public.setlists sl
    where sm.setlist_id=sl.id and sl.library_id=p_library_id and sm.user_id=p_user_id;
  delete from public.user_project_memberships pm using public.projects p
    where pm.project_id=p.id and p.library_id=p_library_id and pm.user_id=p_user_id;
  delete from public.setlist_editor_assignments a using public.setlists sl
    where a.setlist_id=sl.id and sl.library_id=p_library_id and a.user_id=p_user_id;
  update public.team_invites i set revoked_at=now() from auth.users u where i.library_id=p_library_id and u.id=p_user_id
    and lower(trim(i.email))=lower(trim(u.email)) and i.accepted_at is null and i.revoked_at is null;
end $$;
revoke all on function chordmaster_private.configure_team_tester(text,uuid,text,timestamptz) from public,anon,authenticated,service_role;
create function chordmaster_private.designate_team_tester(p_library_id text,p_user_id uuid,p_test_library_id text)
returns void language sql volatile security invoker set search_path=''
return chordmaster_private.configure_team_tester(p_library_id,p_user_id,p_test_library_id,null);
-- Trusted recovery can reattach the exact backed-up designation to its still-private, populated sandbox.
create function chordmaster_private.restore_team_test_designation(p_library_id text,p_user_id uuid,p_test_library_id text,p_designated_at timestamptz)
returns void language plpgsql volatile security invoker set search_path='' as $$
begin
  if p_designated_at is null or p_designated_at>clock_timestamp() then raise exception 'Invalid backed-up grant time' using errcode='22023'; end if;
  perform chordmaster_private.configure_team_tester(p_library_id,p_user_id,p_test_library_id,p_designated_at);
end $$;
revoke all on function chordmaster_private.restore_team_test_designation(text,uuid,text,timestamptz) from public,anon,authenticated,service_role;
revoke all on function chordmaster_private.designate_team_tester(text,uuid,text) from public,anon,authenticated,service_role;

create function public.get_my_team_test_workspace(p_library_id text) returns text
language sql stable security definer set search_path='' as $$
  select t.test_library_id from chordmaster_private.team_test_workspaces t
  join public.library_members m on m.library_id=t.library_id and m.user_id=t.user_id and m.role='viewer'
  where t.library_id=p_library_id and t.user_id=auth.uid();
$$;
create function public.list_team_testing_access(p_library_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.libraries where id=p_library_id and kind='team' and owner_user_id=auth.uid()) then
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
    'canRead',r.revoked_at is null and exists(select 1 from public.library_members m
      where m.library_id=p_library_id and m.user_id=r.user_id and m.role='viewer')) order by r.designated_at,r.user_id),'[]'::jsonb)
    from recent r left join auth.users u on u.id=r.user_id left join public.profiles p on p.id=r.user_id);
end $$;
create function chordmaster_private.retire_team_tester(p_library_id text,p_user_id uuid) returns void
language sql volatile security invoker set search_path='' as $$
  with removed as (delete from chordmaster_private.team_test_workspaces where library_id=p_library_id and user_id=p_user_id
    returning library_id,user_id,designated_at)
  insert into chordmaster_private.team_test_access_history(library_id,user_id,designated_at,revoked_at,revoked_by)
  select library_id,user_id,designated_at,clock_timestamp(),auth.uid() from removed;
$$;
revoke all on function chordmaster_private.retire_team_tester(text,uuid) from public,anon,authenticated,service_role;
create function public.revoke_team_tester(p_library_id text,p_user_id uuid) returns void
language plpgsql volatile security definer set search_path='' as $$
begin
  perform 1 from public.libraries where id=p_library_id and kind='team' and owner_user_id=auth.uid() for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  perform chordmaster_private.lock_test_workspace(p_library_id);
  if not exists(select 1 from chordmaster_private.team_test_workspaces where library_id=p_library_id and user_id=p_user_id) then return; end if;
  delete from public.library_members where library_id=p_library_id and user_id=p_user_id and role='viewer';
  perform chordmaster_private.retire_team_tester(p_library_id,p_user_id);
end $$;
revoke all on function public.get_my_team_test_workspace(text),public.list_team_testing_access(text),public.revoke_team_tester(text,uuid) from public,anon;
grant execute on function public.get_my_team_test_workspace(text),public.list_team_testing_access(text),public.revoke_team_tester(text,uuid) to authenticated;

-- The owner can inspect the genuine membership for security and remove it. Directory RPCs below always omit the row.
create function chordmaster_private.directory_member_visible(p_library_id text,p_user_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.library_members m where m.library_id=p_library_id and m.user_id=p_user_id and
    (p_user_id=auth.uid() or public.is_library_owner(p_library_id) or (public.can_read_library(p_library_id) and
      not exists(select 1 from chordmaster_private.team_test_workspaces t where t.library_id=p_library_id and t.user_id=p_user_id))));
$$;
revoke all on function chordmaster_private.directory_member_visible(text,uuid) from public,anon;
grant execute on function chordmaster_private.directory_member_visible(text,uuid) to authenticated;
create policy team_directory_member_visibility on public.library_members as restrictive for select to authenticated
using (chordmaster_private.directory_member_visible(library_id,user_id));

-- Enforce invariants on every existing and future API, including a stale invite, an old client, or a direct scoped grant.
create function chordmaster_private.guard_test_workspace_access() returns trigger
language plpgsql volatile security definer set search_path='' as $$
declare lib text; subject uuid; dedicated_owner uuid;
begin
  case tg_table_name
    when 'library_members' then lib:=new.library_id; subject:=new.user_id;
    when 'libraries' then lib:=new.id; subject:=new.owner_user_id;
    when 'team_invites' then
      if new.revoked_at is not null or new.accepted_at is not null then return new; end if;
      lib:=new.library_id;
      select u.id into subject from auth.users u where lower(trim(u.email))=lower(trim(new.email));
    when 'user_project_memberships' then
      select library_id into lib from public.projects where id=new.project_id for share;
      subject:=new.user_id;
    when 'user_setlist_memberships' then
      select library_id into lib from public.setlists where id=new.setlist_id for share;
      subject:=new.user_id;
    when 'setlist_editor_assignments' then
      select library_id into lib from public.setlists where id=new.setlist_id for share;
      subject:=new.user_id;
    when 'share_links' then
      if new.revoked_at is not null then return new; end if;
      case new.resource_type
        when 'song' then select library_id into lib from public.songs where id=new.resource_id for share;
        when 'song_bundle' then select library_id into lib from public.song_share_bundles where id=new.resource_id for share;
        when 'project' then select library_id into lib from public.projects where id=new.resource_id for share;
        when 'setlist' then select library_id into lib from public.setlists where id=new.resource_id for share;
        else return new;
      end case;
  end case;
  if lib is null then return new; end if;
  perform chordmaster_private.lock_test_workspace(lib);
  select user_id into dedicated_owner from chordmaster_private.team_test_workspaces where test_library_id=lib;
  if dedicated_owner is not null then
    if tg_table_name='libraries' and subject=dedicated_owner then return new; end if;
    if tg_table_name='library_members' then
      if subject=dedicated_owner and new.role='owner' then return new; end if;
    end if;
    raise exception '專屬測試區只供本人使用。' using errcode='42501';
  end if;
  if exists(select 1 from chordmaster_private.team_test_workspaces where library_id=lib and user_id=subject) then
    if tg_table_name='library_members' then
      if new.role='viewer' then return new; end if;
    end if;
    raise exception '無法授予此帳號這項權限。' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function chordmaster_private.guard_test_workspace_access() from public,anon,authenticated;
create trigger team_testing_member_guard before insert or update of library_id,user_id,role on public.library_members
for each row execute function chordmaster_private.guard_test_workspace_access();
create trigger team_testing_owner_guard before update of owner_user_id on public.libraries
for each row execute function chordmaster_private.guard_test_workspace_access();
create trigger team_testing_invite_guard before insert or update on public.team_invites
for each row execute function chordmaster_private.guard_test_workspace_access();
create trigger team_testing_project_guard before insert or update on public.user_project_memberships
for each row execute function chordmaster_private.guard_test_workspace_access();
create trigger team_testing_setlist_guard before insert or update on public.user_setlist_memberships
for each row execute function chordmaster_private.guard_test_workspace_access();
create trigger team_testing_assignment_guard before insert or update on public.setlist_editor_assignments
for each row execute function chordmaster_private.guard_test_workspace_access();
create trigger team_testing_share_guard before insert or update on public.share_links
for each row execute function chordmaster_private.guard_test_workspace_access();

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
  where lm.library_id = p_library_id and not exists (
    select 1 from chordmaster_private.team_test_workspaces t where t.library_id=lm.library_id and t.user_id=lm.user_id
  );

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

create or replace function chordmaster_private.setlist_manager_candidates(p_setlist_id text)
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
    where not exists(select 1 from chordmaster_private.team_test_workspaces t where t.library_id=lib and t.user_id=e.user_id)
      and not exists(select 1 from public.library_members m where m.user_id=e.user_id and m.library_id=lib and m.role in ('owner','admin'))
      and not exists(select 1 from public.user_project_memberships pm where pm.project_id=parent_id and pm.user_id=e.user_id and pm.role='manager')
      and not exists(select 1 from public.user_setlist_memberships sm where sm.setlist_id=p_setlist_id and sm.user_id=e.user_id and sm.role='manager')
  ) select coalesce(jsonb_agg(jsonb_build_object('userId',user_id,'name',name) order by name,user_id),'[]'::jsonb) from candidates);
end $$;

create or replace function chordmaster_private.project_manager_candidates(p_project_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  target_library text := public.get_admin_resource_library('project', p_project_id);
begin
  if target_library is null then raise exception 'Access denied' using errcode = '42501'; end if;

  return (with eligible as (
    select user_id from public.library_members where library_id = target_library
    union select user_id from public.user_project_memberships where project_id = p_project_id
    union select sm.user_id from public.user_setlist_memberships sm join public.setlists sl on sl.id = sm.setlist_id
      where sl.project_id = p_project_id and sl.library_id = target_library
  ), candidates as (
    select e.user_id, coalesce(nullif(trim(case when position('@' in p.display_name) = 0 then p.display_name end), ''),
      left(md5(p_project_id || ':' || e.user_id::text), 8)) as name
    from eligible e left join public.profiles p on p.id = e.user_id
    where not exists(select 1 from chordmaster_private.team_test_workspaces t where t.library_id=target_library and t.user_id=e.user_id)
      and not exists (select 1 from public.library_members lm
      where lm.library_id = target_library and lm.user_id = e.user_id and lm.role in ('owner','admin'))
    and not exists (select 1 from public.user_project_memberships pm
      where pm.project_id = p_project_id and pm.user_id = e.user_id and pm.role = 'manager')
  ) select coalesce(jsonb_agg(jsonb_build_object('userId',user_id,'name',name) order by name,user_id),'[]'::jsonb)
    from candidates);
end;
$$;

-- A contact from another legitimately shared project must not appear in this team's recipient picker.
create function public.get_team_share_contacts(p_library_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
    where m.library_id=p_library_id and m.user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(contact order by position),'[]'::jsonb)
    from jsonb_array_elements(public.get_share_contacts()) with ordinality as contacts(contact,position)
    where not exists(select 1 from chordmaster_private.team_test_workspaces t
      where t.library_id=p_library_id and t.user_id::text=contact->>'userId'));
end $$;
revoke all on function public.get_team_share_contacts(text) from public,anon;
grant execute on function public.get_team_share_contacts(text) to authenticated;

-- A known UUID is not a substitute for the owner's security management screen.
create function chordmaster_private.guard_tester_member_removal() returns trigger
language plpgsql volatile security definer set search_path='' as $$
begin
  if auth.uid() is not null and auth.uid()<>old.user_id and exists(select 1 from chordmaster_private.team_test_workspaces t
    join public.libraries l on l.id=t.library_id where t.library_id=old.library_id and t.user_id=old.user_id and l.owner_user_id<>auth.uid())
    then raise exception 'Team member not found' using errcode='42501'; end if;
  -- A voluntary leave or the regular owner removal also retires the designation.
  -- A cascading team delete is already represented by the independent, owner-confirmed deletion receipt.
  if exists(select 1 from public.libraries where id=old.library_id) then
    perform chordmaster_private.retire_team_tester(old.library_id,old.user_id);
  end if;
  return old;
end $$;
revoke all on function chordmaster_private.guard_tester_member_removal() from public,anon,authenticated;
create trigger team_testing_removal_guard before delete on public.library_members
for each row execute function chordmaster_private.guard_tester_member_removal();

-- Historical invites keep their true recipients. Only the owner's security view may inspect a designated viewer's invite.
create function chordmaster_private.directory_invitation_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.team_invites i where i.id=p_id and public.can_manage_library_members(i.library_id)
    and (public.is_library_owner(i.library_id) or not exists(select 1 from chordmaster_private.team_test_workspaces t
      join auth.users u on u.id=t.user_id where t.library_id=i.library_id and lower(trim(u.email))=lower(trim(i.email)))));
$$;
revoke all on function chordmaster_private.directory_invitation_visible(uuid) from public,anon;
grant execute on function chordmaster_private.directory_invitation_visible(uuid) to authenticated;
create policy team_directory_invitation_visibility on public.team_invites as restrictive for select to authenticated
using (chordmaster_private.directory_invitation_visible(id));

-- Restore historical charts and the remaining memberships without restoring superseded test-account grants.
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
    where not exists(select 1 from chordmaster_private.team_test_workspaces t where t.test_library_id=trash.library_id
      or (t.library_id=trash.library_id and t.user_id=pm.user_id))
    and not exists(select 1 from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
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
    where not exists(select 1 from chordmaster_private.team_test_workspaces t where t.test_library_id=trash.library_id
      or (t.library_id=trash.library_id and t.user_id=sm.user_id))
    and not (coalesce(sm.manager_only,false) and inherited.granted) and not exists(
      select 1 from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
      where m.library_id=trash.library_id and m.user_id=sm.user_id and m.role in ('owner','admin'));
    -- A pre-migration trash row can carry an assignment from the retired table.
    insert into public.user_setlist_memberships as sm(user_id,setlist_id,role,joined_at,manager_only)
    select a.user_id,a.setlist_id,'manager',a.assigned_at,true
    from jsonb_populate_recordset(null::public.setlist_editor_assignments,trash.snapshot->'assignments') a
    join public.library_members m on m.library_id=trash.library_id and m.user_id=a.user_id and m.role in ('editor','viewer')
    where a.library_id=trash.library_id and a.setlist_id=trash.resource_id
    and not exists(select 1 from chordmaster_private.team_test_workspaces t where t.test_library_id=trash.library_id
      or (t.library_id=trash.library_id and t.user_id=a.user_id)) and not exists(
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

-- Rejected invitations do not confirm whether a typed address belongs to a registered team member.
CREATE OR REPLACE FUNCTION public.create_team_invite(p_library_id text, p_email text, p_role text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_email text := lower(trim(p_email));
  v_role text := p_role;
  v_token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_invite public.team_invites;
  v_library_name text;
  v_recipient_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  if not public.can_manage_library_members(p_library_id) then
    raise exception 'Access denied';
  end if;

  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'This invitation could not be sent. Check the email address.' using errcode='22023';
  end if;

  if v_role not in ('editor', 'setlist_manager', 'viewer') then
    raise exception 'Invalid role';
  end if;

  if exists (
    select 1
    from public.library_members lm
    join auth.users u on u.id = lm.user_id
    where lm.library_id = p_library_id
      and lower(u.email) = v_email
  ) then
    raise exception 'This invitation could not be sent. Check the email address.' using errcode='22023';
  end if;

  -- Retire the prior invitation and its inbox item before issuing a fresh one.
  delete from public.notifications n
  where n.type = 'team_invite'
    and n.resource_type = 'team'
    and n.resource_id in (
      select ti.id::text
      from public.team_invites ti
      where ti.library_id = p_library_id
        and lower(ti.email) = v_email
        and ti.accepted_at is null
        and ti.revoked_at is null
    );

  update public.team_invites
  set revoked_at = now()
  where library_id = p_library_id
    and lower(email) = v_email
    and accepted_at is null
    and revoked_at is null;

  insert into public.team_invites (library_id, email, role, token, invited_by, expires_at)
  values (p_library_id, v_email, v_role, v_token, auth.uid(), now() + interval '30 days')
  returning * into v_invite;

  select l.name into v_library_name
  from public.libraries l
  where l.id = p_library_id;

  select u.id into v_recipient_id
  from auth.users u
  where lower(u.email) = v_email
  limit 1;

  if v_recipient_id is not null and v_recipient_id <> auth.uid() then
    insert into public.notifications (
      recipient_user_id,
      actor_user_id,
      type,
      resource_type,
      resource_id,
      resource_name
    ) values (
      v_recipient_id,
      auth.uid(),
      'team_invite',
      'team',
      v_invite.id::text,
      coalesce(v_library_name, '')
    );
  end if;

  return jsonb_build_object(
    'id', v_invite.id,
    'email', v_invite.email,
    'role', v_invite.role,
    'token', v_invite.token,
    'invitedBy', v_invite.invited_by,
    'invitedAt', v_invite.created_at,
    'expiresAt', v_invite.expires_at,
    'acceptedAt', v_invite.accepted_at,
    'revokedAt', v_invite.revoked_at,
    'notificationSent', v_recipient_id is not null and v_recipient_id <> auth.uid()
  );
end;
$function$;

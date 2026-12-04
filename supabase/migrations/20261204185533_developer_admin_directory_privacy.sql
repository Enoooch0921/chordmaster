-- Directory preferences never confer access. The canonical team role, the
-- owner's security roster and the identities attached to edits remain intact.
create table chordmaster_private.developer_admin_directory (
  library_id text not null,
  user_id uuid not null,
  designated_at timestamptz not null,
  hidden_by uuid,
  primary key(library_id,user_id),
  foreign key(library_id,user_id) references public.library_members(library_id,user_id) on delete cascade
);
alter table chordmaster_private.developer_admin_directory enable row level security;
revoke all on chordmaster_private.developer_admin_directory from public,anon,authenticated,service_role;

-- An older promotion kept the original membership while retiring the tester.
-- Ordinary retirement deletes that membership; a subsequent join cannot use
-- its predecessor's designation. Never apply an implicit privacy preference.
insert into chordmaster_private.developer_admin_directory(library_id,user_id,designated_at)
select distinct on (h.library_id,h.user_id) h.library_id,h.user_id,h.designated_at
from chordmaster_private.team_test_access_history h
join public.library_members m on m.library_id=h.library_id and m.user_id=h.user_id and m.role='admin'
  and m.created_at<=h.designated_at
where h.revoked_by is not null and h.revoked_by<>h.user_id
order by h.library_id,h.user_id,h.revoked_at desc,h.designated_at desc;

-- On recovery, restored memberships are visible. Previous directory settings
-- and their eligibility tokens are never recreated implicitly.
alter function chordmaster_private.additional_team_references() rename to additional_team_references_before_admin_directory;
create function chordmaster_private.additional_team_references()
returns table(child_table regclass,parent_table regclass,parent_key text,join_clause text)
language sql stable security invoker set search_path='' as $$
  select r.* from chordmaster_private.additional_team_references_before_admin_directory() r
  where not (r.child_table='chordmaster_private.developer_admin_directory'::regclass
    and r.parent_table='public.library_members'::regclass
    and r.join_clause='c.library_id = p.library_id and c.user_id = p.user_id')
$$;
revoke all on function chordmaster_private.additional_team_references() from public,anon,authenticated,service_role;

create function chordmaster_private.clear_developer_admin_term() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from chordmaster_private.developer_admin_directory where library_id=old.library_id and user_id=old.user_id;
  return new;
end $$;
create trigger clear_developer_admin_term after update of role,library_id,user_id on public.library_members
for each row when(old.role='admin' and (new.role<>'admin' or old.library_id<>new.library_id or old.user_id<>new.user_id))
execute function chordmaster_private.clear_developer_admin_term();
revoke all on function chordmaster_private.clear_developer_admin_term()
from public,anon,authenticated,service_role;

-- Both forms go through the same owner-only, timestamp-checked promotion. The
-- original RPC remains public by default; the term binds later decisions to
-- this particular appointment and ends on demotion/removal.
create or replace function chordmaster_private.promote_team_tester_to_admin(
  p_library_id text,p_user_id uuid,p_expected_designated_at timestamptz
) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  perform chordmaster_private.lock_owned_team(p_library_id);
  perform chordmaster_private.lock_test_workspace(p_library_id);
  perform 1 from chordmaster_private.team_test_workspaces t
    join public.library_members m on m.library_id=t.library_id and m.user_id=t.user_id and m.role='viewer'
    where t.library_id=p_library_id and t.user_id=p_user_id and t.designated_at=p_expected_designated_at for update of t,m;
  if not found then raise exception 'Tester designation changed' using errcode='40001'; end if;
  perform chordmaster_private.retire_team_tester(p_library_id,p_user_id);
  perform public.update_team_member_role(p_library_id,p_user_id,'admin');
  insert into chordmaster_private.developer_admin_directory(library_id,user_id,designated_at)
    values(p_library_id,p_user_id,p_expected_designated_at);
end $$;

create function chordmaster_private.set_team_admin_directory_privacy(
  p_library_id text,p_user_id uuid,p_hidden_in_directory boolean,p_expected_designated_at timestamptz
) returns void language plpgsql volatile security definer set search_path='' as $$
begin
  perform chordmaster_private.lock_owned_team(p_library_id);
  perform chordmaster_private.lock_test_workspace(p_library_id);
  if p_hidden_in_directory is null then raise exception 'An explicit choice is required' using errcode='22023'; end if;
  perform 1 from chordmaster_private.developer_admin_directory d join public.library_members m using(library_id,user_id)
    where d.library_id=p_library_id and d.user_id=p_user_id and d.designated_at=p_expected_designated_at and m.role='admin'
    for update of d,m;
  if not found then raise exception 'Administrator appointment changed' using errcode='40001'; end if;
  update chordmaster_private.developer_admin_directory set hidden_by=case when p_hidden_in_directory then auth.uid() end
    where library_id=p_library_id and user_id=p_user_id and (hidden_by is not null)<>p_hidden_in_directory;
  if found then update public.libraries set updated_at=clock_timestamp() where id=p_library_id; end if;
end $$;
create function public.set_team_admin_directory_privacy(
  p_library_id text,p_user_id uuid,p_hidden_in_directory boolean,p_expected_designated_at timestamptz
) returns void language sql volatile security invoker set search_path=''
return chordmaster_private.set_team_admin_directory_privacy(p_library_id,p_user_id,p_hidden_in_directory,p_expected_designated_at);
create function public.promote_team_tester_to_private_admin(p_library_id text,p_user_id uuid,p_expected_designated_at timestamptz)
returns void language sql volatile security invoker set search_path=''
begin atomic
  select chordmaster_private.promote_team_tester_to_admin(p_library_id,p_user_id,p_expected_designated_at);
  select chordmaster_private.set_team_admin_directory_privacy(p_library_id,p_user_id,true,p_expected_designated_at);
end;
revoke all on function public.promote_team_tester_to_private_admin(text,uuid,timestamptz),
  public.set_team_admin_directory_privacy(text,uuid,boolean,timestamptz),
  chordmaster_private.set_team_admin_directory_privacy(text,uuid,boolean,timestamptz) from public,anon,service_role;
grant execute on function public.promote_team_tester_to_private_admin(text,uuid,timestamptz),
  public.set_team_admin_directory_privacy(text,uuid,boolean,timestamptz),
  chordmaster_private.set_team_admin_directory_privacy(text,uuid,boolean,timestamptz) to authenticated;

-- Deliberately private: a caller cannot use this predicate as a hidden-account
-- lookup. All callers below either enforce audience authorization or implement
-- a restrictive row policy that treats unknown and omitted members alike.
create function chordmaster_private.admin_directory_visible(p_library_id text,p_user_id uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select not exists(select 1 from chordmaster_private.developer_admin_directory d join public.libraries l on l.id=d.library_id
    where d.library_id=p_library_id and d.user_id=p_user_id and d.hidden_by is not null
      and auth.uid() is distinct from d.user_id and auth.uid() is distinct from l.owner_user_id)
$$;
revoke all on function chordmaster_private.admin_directory_visible(text,uuid) from public,anon,authenticated,service_role;

create or replace function chordmaster_private.directory_member_visible(p_library_id text,p_user_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.library_members m where m.library_id=p_library_id and m.user_id=p_user_id and
    (p_user_id=auth.uid() or public.is_library_owner(p_library_id) or (public.can_read_library(p_library_id) and
      chordmaster_private.admin_directory_visible(p_library_id,p_user_id) and
      not exists(select 1 from chordmaster_private.team_test_workspaces t where t.library_id=p_library_id and t.user_id=p_user_id))));
$$;

create or replace function chordmaster_private.directory_invitation_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.team_invites i where i.id=p_id and public.can_manage_library_members(i.library_id)
    and not exists(select 1 from auth.users u where lower(trim(u.email))=lower(trim(i.email))
      and not chordmaster_private.admin_directory_visible(i.library_id,u.id))
    and (public.is_library_owner(i.library_id) or not exists(select 1 from chordmaster_private.team_test_workspaces t
      join auth.users u on u.id=t.user_id where t.library_id=i.library_id and lower(trim(u.email))=lower(trim(i.email)))));
$$;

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
  where lm.library_id = p_library_id and chordmaster_private.admin_directory_visible(p_library_id,lm.user_id) and not exists (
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
  where ti.library_id = p_library_id and chordmaster_private.directory_invitation_visible(ti.id)
    and ti.accepted_at is null
    and ti.revoked_at is null
    and (ti.expires_at is null or ti.expires_at > now());

  return jsonb_build_object(
    'members', v_members,
    'invites', v_invites
  );
end;
$$;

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
    'hiddenInDirectory',d.hidden_by is not null,
    'canSetDirectoryPrivacy',d.user_id is not null and m.role is not distinct from 'admin',
    'canRead',r.revoked_at is null and m.role is not distinct from 'viewer',
    'canViewManagementDirectory',r.revoked_at is null and m.role is not distinct from 'viewer' and g.approved_by is not distinct from auth.uid()
  ) order by r.designated_at,r.user_id),'[]'::jsonb)
    from recent r left join auth.users u on u.id=r.user_id left join public.profiles p on p.id=r.user_id
    left join public.library_members m on m.library_id=p_library_id and m.user_id=r.user_id
    left join chordmaster_private.developer_admin_directory d on d.library_id=p_library_id and d.user_id=r.user_id and d.designated_at=r.designated_at
    left join chordmaster_private.tester_directory_grants g on g.library_id=p_library_id and g.user_id=r.user_id);
end $$;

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
    from sources where chordmaster_private.admin_directory_visible(team_id_for_roster,user_id) group by user_id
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

create or replace function public.get_project_share_status(p_project_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_active_token text;
  v_active_created_at timestamptz;
  v_participants jsonb;
  v_participant_count integer;
begin
  if not exists (select 1 from public.projects where id = p_project_id) then
    raise exception 'Project not found';
  end if;
  if not chordmaster_private.can_manage_project_participants(p_project_id) then
    raise exception 'Access denied';
  end if;

  select token, created_at into v_active_token, v_active_created_at
  from public.share_links
  where resource_type = 'project'
    and resource_id = p_project_id
    and revoked_at is null
    and (expires_at is null or expires_at > now())
  order by created_at desc
  limit 1;

  select
    count(*)::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'userId', upm.user_id,
          'email', coalesce(profile.email, ''),
          'name', coalesce(profile.display_name, profile.email, ''),
          'picture', profile.avatar_url,
          'role', upm.role,
          'joinedAt', upm.joined_at
        ) order by upm.joined_at
      ),
      '[]'::jsonb
    )
  into v_participant_count, v_participants
  from public.user_project_memberships upm
  left join public.profiles profile on profile.id = upm.user_id
  where upm.project_id = p_project_id and chordmaster_private.admin_directory_visible(
    (select library_id from public.projects where id=p_project_id),upm.user_id);

  return jsonb_build_object(
    'activeToken', v_active_token,
    'activeCreatedAt', v_active_created_at,
    'participantCount', coalesce(v_participant_count, 0),
    'participants', coalesce(v_participants, '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_setlist_share_status(p_setlist_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_active_token text;
  v_active_created_at timestamptz;
  v_participants jsonb;
  v_participant_count integer;
begin
  if not exists (select 1 from public.setlists where id = p_setlist_id) then
    raise exception 'Setlist not found';
  end if;
  if not public.can_manage_share_resource('setlist', p_setlist_id) then
    raise exception 'Access denied';
  end if;

  select token, created_at into v_active_token, v_active_created_at
  from public.share_links
  where resource_type = 'setlist'
    and resource_id = p_setlist_id
    and revoked_at is null
    and (expires_at is null or expires_at > now())
  order by created_at desc
  limit 1;

  select
    count(*)::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'userId', usm.user_id,
          'email', coalesce(profile.email, ''),
          'name', coalesce(profile.display_name, profile.email, ''),
          'picture', profile.avatar_url,
          'inheritsProjectManager', exists (
            select 1 from public.setlists sl
            join public.user_project_memberships pm on pm.project_id = sl.project_id
            where sl.id = usm.setlist_id and pm.user_id = usm.user_id and pm.role = 'manager'
          ),
          'role', coalesce(usm.role, 'viewer'),
          'joinedAt', usm.joined_at
        ) order by usm.joined_at
      ),
      '[]'::jsonb
    )
  into v_participant_count, v_participants
  from public.user_setlist_memberships usm
  left join public.profiles profile on profile.id = usm.user_id
  where usm.setlist_id = p_setlist_id and chordmaster_private.admin_directory_visible(
    (select library_id from public.setlists where id=p_setlist_id),usm.user_id);

  return jsonb_build_object(
    'activeToken', v_active_token,
    'activeCreatedAt', v_active_created_at,
    'participantCount', coalesce(v_participant_count, 0),
    'participants', coalesce(v_participants, '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_share_contacts()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with setlist_contacts as (
    select distinct usm.user_id
    from public.user_setlist_memberships usm
    join public.setlists sl on sl.id = usm.setlist_id
    where public.can_manage_share_resource('setlist', sl.id)
      and usm.user_id <> auth.uid() and chordmaster_private.admin_directory_visible(sl.library_id,usm.user_id)
  ), project_contacts as (
    select distinct upm.user_id
    from public.user_project_memberships upm
    join public.projects p on p.id = upm.project_id
    where public.can_manage_share_resource('project', p.id)
      and upm.user_id <> auth.uid() and chordmaster_private.admin_directory_visible(p.library_id,upm.user_id)
  ), contacts as (
    select user_id from setlist_contacts
    union
    select user_id from project_contacts
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'userId', contacts.user_id,
        'email', coalesce(profile.email, ''),
        'name', coalesce(profile.display_name, profile.email, ''),
        'picture', profile.avatar_url
      ) order by coalesce(profile.display_name, profile.email, '')
    ),
    '[]'::jsonb
  )
  from contacts
  left join public.profiles profile on profile.id = contacts.user_id
$$;

create or replace function public.get_team_share_contacts(p_library_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.library_members m join public.libraries l on l.id=m.library_id and l.kind='team'
    where m.library_id=p_library_id and m.user_id=auth.uid()) then raise exception 'Access denied' using errcode='42501'; end if;
  return (select coalesce(jsonb_agg(contact order by position),'[]'::jsonb)
    from jsonb_array_elements(public.get_share_contacts()) with ordinality as contacts(contact,position)
    where chordmaster_private.admin_directory_visible(p_library_id,(contact->>'userId')::uuid)
      and not exists(select 1 from chordmaster_private.team_test_workspaces t
      where t.library_id=p_library_id and t.user_id::text=contact->>'userId'));
end $$;

create or replace function chordmaster_private.get_authorized_tester_directory(p_library_id text)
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
    union all
    select d.user_id from chordmaster_private.developer_admin_directory d where d.library_id=p_library_id and d.hidden_by is not null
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

notify pgrst,'reload schema';

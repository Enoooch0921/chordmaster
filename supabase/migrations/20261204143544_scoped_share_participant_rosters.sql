-- Roster reads can span multiple users' membership rows. Keep those tables'
-- self-only policies, and authorize the selected resource before reading them.
create function chordmaster_private.share_member_roster(p_resource_type text, p_resource_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  project_id_for_roster text;
  resource_library_id text;
  team_id_for_roster text;
  can_read_team_roles boolean;
  can_manage boolean;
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
  )) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  select l.id into team_id_for_roster from public.libraries l
  where l.id = resource_library_id and l.kind = 'team';
  can_read_team_roles := can_manage and public.can_manage_library_members(team_id_for_roster);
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
      can_manage and bool_or(kind = p_resource_type) as show_contact,
      max(role) filter (where kind = 'team') as team_admin_role,
      case when bool_or(kind = 'team') then 'manager'
           when p_resource_type = 'project' then max(role) filter (where kind = 'project')
           when bool_or(role = 'manager') then 'manager' else 'viewer' end as resource_role,
      coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'id', id, 'name', name, 'role', role)
                         order by kind, name, id) filter (where kind <> 'team'), '[]'::jsonb) as sources
    from sources group by user_id
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'userId', case when m.show_contact then m.user_id::text
                   else md5(jsonb_build_array(p_resource_type, p_resource_id, m.user_id)::text) end,
    'name', case when m.show_contact then coalesce(nullif(profile.display_name, ''), profile.email, '')
                 when position('@' in profile.display_name) = 0 then profile.display_name else '' end,
    'email', case when m.show_contact then coalesce(profile.email, '') else '' end,
    'picture', case when m.show_contact then profile.avatar_url end,
    'joinedAt', case when m.show_contact then to_jsonb(m.direct_joined_at) else '""'::jsonb end,
    'role', m.resource_role, 'sources', m.sources, 'teamRole', coalesce(m.team_admin_role, team_member.role)
  )) order by m.first_joined_at, m.user_id), '[]'::jsonb) into participants
  from members m left join public.profiles profile on profile.id = m.user_id
  left join public.library_members team_member on can_read_team_roles and team_member.user_id = m.user_id
    and team_member.library_id = team_id_for_roster;

  return jsonb_build_object(
    'canManageMembers', can_manage, 'activeToken', invite_token, 'activeCreatedAt', invite_created_at,
    'participantCount', jsonb_array_length(participants), 'participants', participants
  );
end;
$$;

-- Bind the private function at definition time without opening its schema.
create function public.get_share_member_roster(p_resource_type text, p_resource_id text)
returns jsonb language sql stable security invoker set search_path = ''
return chordmaster_private.share_member_roster(p_resource_type, p_resource_id);

revoke all on function public.get_share_member_roster(text,text),
  chordmaster_private.share_member_roster(text,text) from public, anon;
grant execute on function public.get_share_member_roster(text,text),
  chordmaster_private.share_member_roster(text,text) to authenticated;

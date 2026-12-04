-- A signed-in team administrator uses the same team workspace for every entry
-- point. Ordinary share recipients get no team ID, including when the ID is valid.
create function public.get_admin_resource_library(p_resource_type text, p_resource_id text)
returns text language sql stable security invoker set search_path = '' as $$
  select l.id
  from public.libraries l
  join public.library_members m on m.library_id = l.id and m.user_id = auth.uid()
  where l.kind = 'team' and m.role in ('owner','admin') and l.id = (
    select sl.library_id from public.setlists sl where p_resource_type = 'setlist' and sl.id = p_resource_id
    union all
    select p.library_id from public.projects p where p_resource_type = 'project' and p.id = p_resource_id
  )
$$;
revoke all on function public.get_admin_resource_library(text,text) from public, anon;
grant execute on function public.get_admin_resource_library(text,text) to authenticated;

create or replace function chordmaster_private.can_arrange_shared_setlist(p_setlist_id text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.setlists sl
    where sl.id = p_setlist_id and not coalesce(sl.archived, false)
      and (public.get_admin_resource_library('setlist', sl.id) is not null
        or public.has_project_manager_role(sl.project_id)
        or exists (
          select 1 from public.user_setlist_memberships sm
          where sm.setlist_id = sl.id and sm.user_id = auth.uid() and sm.role = 'manager'
        )
      )
  );
$$;

-- The caller already locks the target setlist against moves and archiving.
-- Lock the live grant too, just as for a direct or inherited shared manager.
create or replace function chordmaster_private.lock_joined_setlist_manager(
  p_setlist_id text, p_project_id text, p_project_only boolean default false
)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
begin
  if p_project_only and p_project_id is null then return false; end if;
  perform 1 from public.setlists sl
  join public.libraries l on l.id = sl.library_id and l.kind = 'team'
  join public.library_members m on m.library_id = l.id
  where sl.id = p_setlist_id and m.user_id = auth.uid() and m.role in ('owner','admin')
  for share of m;
  if found then return true; end if;
  if not p_project_only then
    perform 1 from public.user_setlist_memberships
    where setlist_id = p_setlist_id and user_id = auth.uid() and role = 'manager'
    for share;
    if found then return true; end if;
  end if;
  perform 1 from public.user_project_memberships
  where project_id = p_project_id and user_id = auth.uid() and role = 'manager'
  for share;
  return found;
end;
$$;

-- Joined snapshots and the conditional refresh must reflect team promotions and
-- downgrades even if the original direct grant and score contents never change.
create or replace function public.get_joined_setlists()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sl.id,
        'directRole', coalesce(usm.role, 'viewer'),
        'role', case when public.get_admin_resource_library('setlist', sl.id) is not null
                     or public.has_project_manager_role(sl.project_id) then 'manager' else coalesce(usm.role, 'viewer') end,
        'name', sl.name,
        'archived', coalesce(sl.archived, false),
        'displayMode', sl.display_mode,
        'showLyrics', sl.show_lyrics,
        'createdAt', sl.created_at,
        'updatedAt', sl.updated_at,
        'songs', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', ss.id,
              'setlistId', ss.setlist_id,
              'songId', ss.song_id,
              'order', ss.order_index,
              'overrideKey', ss.override_json ->> 'overrideKey',
              'capo',
                case
                  when ucco.capo is not null then ucco.capo
                  when jsonb_typeof(ss.override_json -> 'capo') = 'number'
                    then (ss.override_json ->> 'capo')::integer
                  else null
                end,
              'sectionOrder', coalesce(ss.override_json -> 'sectionOrder', '[]'::jsonb),
              'songData', coalesce(ss.override_json -> 'songData', s.content_json),
              'sourceArchivedAt', s.archived_at
            )
            order by ss.order_index asc
          )
          from public.setlist_songs ss
          left join public.songs s on s.id = ss.song_id
          left join public.user_setlist_capo_overrides ucco
            on ucco.setlist_song_id = ss.id
           and ucco.user_id = auth.uid()
          where ss.setlist_id = sl.id
        ), '[]'::jsonb)
      )
      order by usm.joined_at asc
    ),
    '[]'::jsonb
  )
  from public.user_setlist_memberships usm
  join public.setlists sl on sl.id = usm.setlist_id
  where usm.user_id = auth.uid()
$$;

create or replace function public.get_joined_projects()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'name', p.name,
        'archived', p.archived,
        'directRole', coalesce(upm.role, 'viewer'),
        'role', case when public.get_admin_resource_library('project', p.id) is not null
                     then 'manager' else coalesce(upm.role, 'viewer') end,
        'createdAt', p.created_at,
        'updatedAt', p.updated_at,
        'setlists', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', sl.id,
              'name', sl.name,
              'displayMode', sl.display_mode,
              'showLyrics', sl.show_lyrics,
              'archived', sl.archived,
              'projectId', sl.project_id,
              'createdAt', sl.created_at,
              'updatedAt', sl.updated_at,
              'songs', coalesce((
                select jsonb_agg(
                  jsonb_build_object(
                    'id', ss.id,
                    'setlistId', ss.setlist_id,
                    'songId', ss.song_id,
                    'order', ss.order_index,
                    'overrideKey', ss.override_json ->> 'overrideKey',
                    'capo',
                      case
                        when jsonb_typeof(ss.override_json -> 'capo') = 'number'
                          then (ss.override_json ->> 'capo')::integer
                        else null
                      end,
                    'sectionOrder', coalesce(ss.override_json -> 'sectionOrder', '[]'::jsonb),
                    'songData', coalesce(ss.override_json -> 'songData', s.content_json),
                    'sourceArchivedAt', s.archived_at
                  )
                  order by ss.order_index asc
                )
                from public.setlist_songs ss
                left join public.songs s on s.id = ss.song_id
                where ss.setlist_id = sl.id
              ), '[]'::jsonb)
            )
            order by sl.created_at asc
          )
          from public.setlists sl
          where sl.project_id = p.id
        ), '[]'::jsonb)
      )
      order by upm.joined_at asc
    ),
    '[]'::jsonb
  )
  from public.user_project_memberships upm
  join public.projects p on p.id = upm.project_id
  where upm.user_id = auth.uid()
$$;

revoke all on function chordmaster_private.can_arrange_shared_setlist(text),
  chordmaster_private.lock_joined_setlist_manager(text,text,boolean) from public, anon, authenticated;
revoke all on function public.get_joined_setlists(), public.get_joined_projects() from public, anon;
grant execute on function public.get_joined_setlists(), public.get_joined_projects() to authenticated;

-- Team members can also receive an explicit project or setlist manager grant.
-- RLS and the current account's own memberships suffice for these lookups.
create function public.get_shared_manager_scope(p_resource_type text, p_resource_id text)
returns text language sql stable security invoker set search_path = '' as $$
  select case
    when public.get_admin_resource_library(p_resource_type,p_resource_id) is not null then null
    when p_resource_type = 'project' and exists (
      select 1 from public.user_project_memberships pm where pm.user_id = auth.uid()
        and pm.project_id = p_resource_id and pm.role = 'manager'
    ) then 'project'
    when p_resource_type = 'setlist' then (
      select case when exists (
        select 1 from public.user_project_memberships pm where pm.project_id = sl.project_id
          and pm.user_id = auth.uid() and pm.role = 'manager'
      ) then 'project' when exists (
        select 1 from public.user_setlist_memberships sm where sm.setlist_id = sl.id
          and sm.user_id = auth.uid() and sm.role = 'manager'
      ) then 'setlist' end
      from public.setlists sl where sl.id = p_resource_id and not sl.archived
    ) end
$$;
revoke all on function public.get_shared_manager_scope(text,text) from public, anon;
grant execute on function public.get_shared_manager_scope(text,text) to authenticated;

-- Existing role setters, contact invitations and token joins all write the same
-- two membership tables. A team administrator already has their access.
create function chordmaster_private.guard_subordinate_share_grant()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_library text;
  target_user uuid;
  target_role text;
  actor uuid := auth.uid();
begin
  if actor is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tg_table_name = 'user_project_memberships' then
    select l.id into target_library from public.projects p
    join public.libraries l on l.id = p.library_id and l.kind = 'team'
    where p.id = case when tg_op = 'DELETE' then old.project_id else new.project_id end;
  else
    select l.id into target_library from public.setlists sl
    join public.libraries l on l.id = sl.library_id and l.kind = 'team' where sl.id = new.setlist_id;
  end if;
  if target_library is null then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  target_user := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
  select role into target_role from public.library_members
  where user_id = target_user and library_id = target_library for share;

  if tg_op <> 'DELETE' and target_role in ('owner','admin') then
    if tg_op = 'INSERT' and coalesce(new.role,'viewer') = 'viewer' then return null; end if;
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if tg_table_name = 'user_project_memberships' and (
    (tg_op <> 'DELETE' and new.role = 'manager') or
    (tg_op <> 'INSERT' and old.role = 'manager' and not (tg_op = 'DELETE' and actor = target_user))
  ) then
    perform 1 from public.library_members where library_id = target_library and user_id = actor
      and role in ('owner','admin') for share;
    if not found then raise exception 'Access denied' using errcode = '42501'; end if;
  end if;
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;
revoke all on function chordmaster_private.guard_subordinate_share_grant() from public, anon, authenticated;
create trigger guard_subordinate_project_grants before insert or update of role or delete
  on public.user_project_memberships for each row execute function chordmaster_private.guard_subordinate_share_grant();
create trigger guard_subordinate_setlist_grants before insert or update of role
  on public.user_setlist_memberships for each row execute function chordmaster_private.guard_subordinate_share_grant();

create function chordmaster_private.project_manager_candidates(p_project_id text)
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
    where not exists (select 1 from public.library_members lm
      where lm.library_id = target_library and lm.user_id = e.user_id and lm.role in ('owner','admin'))
    and not exists (select 1 from public.user_project_memberships pm
      where pm.project_id = p_project_id and pm.user_id = e.user_id and pm.role = 'manager')
  ) select coalesce(jsonb_agg(jsonb_build_object('userId',user_id,'name',name) order by name,user_id),'[]'::jsonb)
    from candidates);
end;
$$;
create function public.list_project_manager_candidates(p_project_id text)
returns jsonb language sql stable security invoker set search_path = ''
return chordmaster_private.project_manager_candidates(p_project_id);

create function chordmaster_private.appoint_project_manager(p_project_id text, p_user_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  target_library text;
  target_name text;
  target_role text;
begin
  select p.library_id, p.name into target_library,target_name from public.projects p
  join public.libraries l on l.id = p.library_id and l.kind = 'team'
  join public.library_members lm on lm.library_id = l.id and lm.user_id = auth.uid() and lm.role in ('owner','admin')
  where p.id = p_project_id for share of p,l,lm;
  if not found or p_user_id is null then raise exception 'Access denied' using errcode = '42501'; end if;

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
  insert into public.user_project_memberships as pm (user_id,project_id,role)
    values(p_user_id,p_project_id,'manager') on conflict (user_id,project_id) do update
    set role = excluded.role where pm.role is distinct from 'manager';
  if found then
    insert into public.notifications(recipient_user_id,actor_user_id,type,resource_type,resource_id,resource_name)
      values(p_user_id,auth.uid(),'member_promoted','project',p_project_id,target_name);
  end if;
end;
$$;
create function public.appoint_project_manager(p_project_id text,p_user_id uuid)
returns void language sql volatile security invoker set search_path = ''
return chordmaster_private.appoint_project_manager(p_project_id,p_user_id);

revoke all on function public.list_project_manager_candidates(text), chordmaster_private.project_manager_candidates(text),
  public.appoint_project_manager(text,uuid), chordmaster_private.appoint_project_manager(text,uuid) from public,anon;
grant execute on function public.list_project_manager_candidates(text), chordmaster_private.project_manager_candidates(text),
  public.appoint_project_manager(text,uuid), chordmaster_private.appoint_project_manager(text,uuid) to authenticated;

create or replace function chordmaster_private.share_member_roster(p_resource_type text, p_resource_id text)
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
      can_manage and bool_or(kind = p_resource_type) and not bool_or(kind = 'team') as show_contact,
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
    'role', m.resource_role, 'sources', case when m.team_admin_role is not null then '[]'::jsonb else m.sources end, 'teamRole', coalesce(m.team_admin_role, team_member.role)
  )) order by m.first_joined_at, m.user_id), '[]'::jsonb) into participants
  from members m left join public.profiles profile on profile.id = m.user_id
  left join public.library_members team_member on can_read_team_roles and team_member.user_id = m.user_id
    and team_member.library_id = team_id_for_roster;

  return jsonb_strip_nulls(jsonb_build_object(
    'canAppointProjectManagers', case when team_id_for_roster is not null and p_resource_type = 'project' then can_read_team_roles end
  )) || jsonb_build_object(
    'canManageMembers', can_manage, 'activeToken', invite_token, 'activeCreatedAt', invite_created_at,
    'participantCount', jsonb_array_length(participants), 'participants', participants
  );
end;
$$;

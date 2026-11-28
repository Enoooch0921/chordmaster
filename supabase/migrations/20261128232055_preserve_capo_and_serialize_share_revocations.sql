-- Stopping direct sharing does not change a user's personal chart preferences.
-- Their chart access is still determined by the remaining membership and RLS.
create or replace function public.revoke_setlist_sharing(p_setlist_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.can_manage_share_resource('setlist', p_setlist_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  update public.share_links
  set revoked_at = now()
  where resource_type = 'setlist'
    and resource_id = p_setlist_id
    and revoked_at is null;

  delete from public.user_setlist_memberships where setlist_id = p_setlist_id;
end;
$$;

-- Project invitations can be shared by delegated managers, but revoking all
-- members requires the same project and library rights as managing members.
create or replace function public.revoke_project_sharing(p_project_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not chordmaster_private.can_manage_project_participants(p_project_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  update public.share_links
  set revoked_at = now()
  where resource_type = 'project'
    and resource_id = p_project_id
    and revoked_at is null;

  delete from public.user_project_memberships where project_id = p_project_id;
end;
$$;

-- Hold the token row through the membership insert. The corresponding revoke
-- updates the token first so it waits for a join already in progress. A join
-- that waits behind a revocation rechecks whether the token is still active.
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
  on conflict (user_id, setlist_id) do nothing;

  return v_setlist_id;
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
  on conflict (user_id, project_id) do nothing;

  return v_project_id;
end;
$$;

revoke execute on function public.revoke_setlist_sharing(text), public.revoke_project_sharing(text),
  public.join_shared_setlist(text), public.join_shared_project(text) from public, anon;
grant execute on function public.revoke_setlist_sharing(text), public.revoke_project_sharing(text),
  public.join_shared_setlist(text), public.join_shared_project(text) to authenticated;

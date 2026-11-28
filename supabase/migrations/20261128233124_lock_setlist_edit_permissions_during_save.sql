-- Writers hold the grant they actually use until the transaction finishes.
-- A FOR SHARE lock conflicts with both role updates and membership deletion.
create function chordmaster_private.lock_joined_setlist_manager(
  p_setlist_id text, p_project_id text, p_project_only boolean default false
)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
begin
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
revoke all on function chordmaster_private.lock_joined_setlist_manager(text,text,boolean)
  from public, anon, authenticated;

create or replace function public.set_project_setlist_song_key(p_setlist_song_id text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target_setlist public.setlists;
begin
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1', 0));
  select sl.* into target_setlist
  from public.setlists sl join public.setlist_songs ss on ss.setlist_id = sl.id
  where ss.id = p_setlist_song_id for update of sl, ss;
  if not found or coalesce(target_setlist.archived, false)
      or not chordmaster_private.lock_joined_setlist_manager(target_setlist.id, target_setlist.project_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  if p_key is not null and p_key !~ '^[A-G](#|b)?$' then raise exception 'Invalid shared Key'; end if;
  update public.setlist_songs
  set override_json = (coalesce(override_json, '{}'::jsonb) - 'overrideKey')
    || jsonb_strip_nulls(jsonb_build_object('overrideKey', p_key, 'expectedTeamRole', 'setlist_manager'))
  where id = p_setlist_song_id and setlist_id = target_setlist.id;
  update public.setlists set updated_at = now() where id = target_setlist.id;
end;
$$;

create or replace function public.save_shared_setlist_song_settings(p_setlist_id text, p_entry_id text, p_settings jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  parent public.setlists;
  entry public.setlist_songs;
  previous_score jsonb;
  next_score jsonb;
begin
  if auth.uid() is null or not chordmaster_private.can_arrange_shared_setlist(p_setlist_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1', 0));
  select * into parent from public.setlists
  where id = p_setlist_id and not coalesce(archived, false) for update;
  if not found or not chordmaster_private.lock_joined_setlist_manager(parent.id, parent.project_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  select * into entry from public.setlist_songs
  where id = p_entry_id and setlist_id = p_setlist_id for update;
  if not found then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  previous_score := entry.override_json->'songData';
  if jsonb_typeof(previous_score) is distinct from 'object' then
    select content_json into previous_score from public.songs where id = entry.song_id;
  end if;
  if jsonb_typeof(previous_score) is distinct from 'object' then
    raise exception 'Song is unavailable';
  end if;

  next_score := chordmaster_private.apply_shared_setlist_song_settings(previous_score, p_settings);
  if next_score = previous_score then
    return previous_score;
  end if;

  update public.setlist_songs
  set override_json = coalesce(entry.override_json, '{}'::jsonb) || jsonb_build_object(
    'songData', next_score, 'sharedSongSettings', p_settings, 'expectedTeamRole', 'setlist_manager'
  )
  where id = entry.id and setlist_id = parent.id
  returning override_json->'songData' into next_score;
  update public.setlists set updated_at = now(), updated_by = auth.uid() where id = parent.id;
  return next_score;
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
  if v_role in ('editor', 'setlist_manager') then
    if parent.created_by = auth.uid() then
      v_owned_arranger := true;
    else
      perform 1 from public.setlist_editor_assignments
      where library_id = parent.library_id and setlist_id = p_id and user_id = auth.uid()
      for share;
      v_owned_arranger := found;
    end if;
  end if;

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

-- Preserve the older project's inherited-only entry point and use the same
-- full-order validation and transaction as current clients.
create or replace function public.reorder_project_setlist(p_setlist_id text, p_song_ids jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_project_id text;
  v_order jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1', 0));
  select project_id into v_project_id from public.setlists
  where id = p_setlist_id and not coalesce(archived, false) for update;
  if not found or not chordmaster_private.lock_joined_setlist_manager(p_setlist_id, v_project_id, true) then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(id order by order_index,id),'[]'::jsonb) into v_order
  from public.setlist_songs where setlist_id = p_setlist_id;
  perform public.reorder_workspace_setlist(p_setlist_id, v_order, p_song_ids);
end;
$$;

revoke execute on function public.set_project_setlist_song_key(text,text),
  public.save_shared_setlist_song_settings(text,text,jsonb),
  public.reorder_workspace_setlist(text,jsonb,jsonb), public.reorder_project_setlist(text,jsonb)
  from public, anon;
grant execute on function public.set_project_setlist_song_key(text,text),
  public.save_shared_setlist_song_settings(text,text,jsonb),
  public.reorder_workspace_setlist(text,jsonb,jsonb), public.reorder_project_setlist(text,jsonb)
  to authenticated;

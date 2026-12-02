-- Old trash/history snapshots have no revision. Treat NULL as revision zero.
alter table public.setlists add column ai_revision integer default 0 check (ai_revision >= 0);

-- Check and lock only the caller's grants. The save itself still runs with
-- the authenticated user's ordinary row policies and triggers.
create function public.lock_checked_setlist_writer(p_id text, p_expected_role text)
returns void language plpgsql security definer set search_path='' as $$
declare list public.setlists; actor uuid:=auth.uid(); role_now text; library_kind text;
begin
  if actor is null then raise exception 'Access denied' using errcode='42501'; end if;
  select * into list from public.setlists where id=p_id;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  select role into role_now from public.library_members where library_id=list.library_id and user_id=actor for share;
  if role_now in ('editor','setlist_manager') and list.created_by is distinct from actor then
    perform 1 from public.setlist_editor_assignments
    where setlist_id=p_id and library_id=list.library_id and user_id=actor for share;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
  end if;
  if not public.can_write_setlist(p_id) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_expected_role is not null then
    select kind into library_kind from public.libraries where id=list.library_id;
    if library_kind is distinct from 'team' or role_now is distinct from p_expected_role then
      raise exception 'Your team role changed. Reload permissions before saving.' using errcode='42501';
    end if;
  end if;
end $$;
revoke all on function public.lock_checked_setlist_writer(text,text) from public,anon,authenticated;
grant execute on function public.lock_checked_setlist_writer(text,text) to authenticated;

-- The app and the human confirmation RPC both lock the same parent before
-- writing its entries. RLS and the ordinary role / source-baseline triggers
-- remain in force for all inserts, updates and deletes.
create function public.save_setlist_checked(p_library_id text, p_id text, p_revision integer,
  p_header jsonb, p_changes jsonb, p_removed text[], p_team_role text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  parent public.setlists;
  item jsonb;
  previous_checked_id text;
begin
  if auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_typeof(p_header) is distinct from 'object' then
    raise exception 'Invalid setlist save' using errcode='22023'; end if;
  -- Match the lock order used by entry triggers and MCP confirmation.
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0));
  select * into parent from public.setlists where id=p_id and library_id=p_library_id for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  perform public.lock_checked_setlist_writer(p_id,p_team_role);
  if coalesce(parent.ai_revision,0) is distinct from p_revision then
    raise exception '歌單已經有新的 AI 編排，請重新載入歌單再套用草稿。' using errcode='40001';
  end if;
  previous_checked_id:=current_setting('chordmaster.checked_setlist',true);
  perform set_config('chordmaster.checked_setlist',p_id,true);
  update public.setlists set name=p_header->>'name', display_mode=p_header->>'display_mode',
    project_id=p_header->>'project_id', archived=(p_header->>'archived')::boolean,
    updated_by=auth.uid(), updated_at=(p_header->>'updated_at')::timestamptz where id=p_id;
  if not found then raise exception 'Setlist save was not authorized' using errcode='42501'; end if;
  for item in select value from jsonb_array_elements(p_changes) loop
    insert into public.setlist_songs as existing(id,setlist_id,song_id,order_index,override_json)
    values(item->>'id',p_id,item->>'song_id',(item->>'order_index')::integer,item->'override_json')
    on conflict(id) do update set song_id=excluded.song_id,order_index=excluded.order_index,override_json=excluded.override_json
    where existing.setlist_id=p_id;
    if not found then raise exception 'This entry belongs to another setlist'; end if;
  end loop;
  delete from public.setlist_songs where setlist_id=p_id and id=any(p_removed);
  perform set_config('chordmaster.checked_setlist',coalesce(previous_checked_id,''),true);
  return true;
end $$;
revoke all on function public.save_setlist_checked(text,text,integer,jsonb,jsonb,text[],text) from public,anon;
grant execute on function public.save_setlist_checked(text,text,integer,jsonb,jsonb,text[],text) to authenticated;

-- Existing shared arrangements use a privileged RPC. Check the expected
-- override while holding the same locks used by the legacy writer.
create function public.set_shared_entry_key_checked(p_entry_id text,p_expected text,p_key text)
returns void language plpgsql security definer set search_path='' as $$
declare parent_id text; current_key text;
begin
  if auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0));
  select sl.id,e.override_json->>'overrideKey' into parent_id,current_key
    from public.setlist_songs e join public.setlists sl on sl.id=e.setlist_id
    where e.id=p_entry_id for update of sl,e;
  if parent_id is null or not chordmaster_private.can_arrange_shared_setlist(parent_id) then
    raise exception 'Access denied' using errcode='42501'; end if;
  if current_key is null then
    select performance_key into current_key from public.mcp_songs where kind='entry' and id=p_entry_id;
  end if;
  if current_key is distinct from p_expected then
    raise exception '演出調已變更，請重新載入歌單。' using errcode='40001'; end if;
  perform public.set_project_setlist_song_key(p_entry_id,p_key);
end $$;
revoke all on function public.set_shared_entry_key_checked(text,text,text) from public,anon;
grant execute on function public.set_shared_entry_key_checked(text,text,text) to authenticated;

-- Preserve the server-owned counter on ordinary browser updates/inserts.
-- Trusted history restoration still recovers the complete server snapshot,
-- including NULL for a backup taken before this column existed.
create function chordmaster_private.guard_setlist_ai_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op='UPDATE' and new.ai_revision is distinct from old.ai_revision then
      raise exception 'The arrangement revision is managed by ChordMaster' using errcode='42501';
    elsif tg_op='INSERT' and coalesce(new.ai_revision,0)<>0 then
      raise exception 'Invalid initial arrangement revision' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function chordmaster_private.guard_setlist_ai_revision() from public,anon,authenticated;
create trigger setlists_guard_ai_revision before insert or update of ai_revision on public.setlists
for each row execute function chordmaster_private.guard_setlist_ai_revision();

-- An already open tab from an earlier release may still issue table writes.
-- Once an AI arrangement exists, its parent and direct entry writes need the
-- observed counter. Existing trusted RPCs and FK cascades keep their own checks.
create function chordmaster_private.require_checked_setlist_write() returns trigger
language plpgsql set search_path='' as $$
declare checked text:=nullif(current_setting('chordmaster.checked_setlist',true),''); ids text[];
begin
  if current_user in ('authenticated','anon') and pg_trigger_depth()=1 then
    if tg_table_name='setlists' then
      if old.ai_revision>0 and old.id is distinct from checked then
        raise exception '歌單已有 AI 編排，請更新 ChordMaster 後重新開啟歌單。' using errcode='40001';
      end if;
    else
      if tg_op='INSERT' then ids:=array[new.setlist_id];
      elsif tg_op='DELETE' then ids:=array[old.setlist_id];
      else ids:=array[old.setlist_id,new.setlist_id]; end if;
      if exists (select 1 from public.setlists where id=any(ids) and id is distinct from checked and ai_revision>0) then
        raise exception '歌單已有 AI 編排，請更新 ChordMaster 後重新開啟歌單。' using errcode='40001';
      end if;
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function chordmaster_private.require_checked_setlist_write() from public,anon,authenticated;
create trigger zz_setlists_require_checked_write before update or delete on public.setlists
for each row execute function chordmaster_private.require_checked_setlist_write();
create trigger zz_setlist_entries_require_checked_write before insert or update or delete on public.setlist_songs
for each row execute function chordmaster_private.require_checked_setlist_write();

-- The FK already cascades to entries and Capos. A stale delete must never
-- remove children before the parent version and library have been checked.
create function public.delete_setlist_checked(p_library_id text,p_id text,p_revision integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare rev integer; previous_checked_id text;
begin
  if auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0));
  select coalesce(ai_revision,0) into rev from public.setlists where id=p_id and library_id=p_library_id for update;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  perform public.lock_checked_setlist_writer(p_id,null);
  if rev is distinct from p_revision then raise exception '歌單已變更，請重新載入後再刪除。' using errcode='40001'; end if;
  previous_checked_id:=current_setting('chordmaster.checked_setlist',true);
  perform set_config('chordmaster.checked_setlist',p_id,true);
  delete from public.setlists where id=p_id and library_id=p_library_id;
  if not found then raise exception 'Access denied' using errcode='42501'; end if;
  perform set_config('chordmaster.checked_setlist',coalesce(previous_checked_id,''),true);
  return true;
end $$;
revoke all on function public.delete_setlist_checked(text,text,integer) from public,anon;
grant execute on function public.delete_setlist_checked(text,text,integer) to authenticated;

-- Preserve the established trash function, including its original authorization,
-- full snapshot, history context and entry/project checks. Both the singleton
-- API and the established batch API now guard a setlist's observed revision.
alter function public.trash_workspace_resource(text,text,text,jsonb) set schema chordmaster_private;
revoke all on function chordmaster_private.trash_workspace_resource(text,text,text,jsonb) from public,anon,authenticated;
create function public.trash_workspace_resource(p_library_id text,p_type text,p_id text,p_expected jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare rev integer;
begin
  if auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
  if p_type='setlist' then
    perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0));
    select coalesce(ai_revision,0) into rev from public.setlists where id=p_id and library_id=p_library_id for update;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    perform public.lock_checked_setlist_writer(p_id,null);
    if rev is distinct from coalesce((p_expected->>'aiRevision')::integer,0) then
      raise exception 'History conflict: setlist arrangement changed' using errcode='40001'; end if;
  end if;
  return chordmaster_private.trash_workspace_resource(p_library_id,p_type,p_id,p_expected);
end $$;
revoke all on function public.trash_workspace_resource(text,text,text,jsonb) from public,anon;
grant execute on function public.trash_workspace_resource(text,text,text,jsonb) to authenticated;

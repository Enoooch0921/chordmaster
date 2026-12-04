-- Capture a setlist's database version before reading the workspace for replay.
-- Entry-only updates have their own row versions and need not touch the header.
create function public.get_setlist_retry_versions(p_library_id text, p_ids text[])
returns table(id text, version text)
language sql stable security invoker set search_path = '' as $$
  select s.id, md5(jsonb_build_array(
    s.xmin::text,
    (select jsonb_agg(jsonb_build_array(e.id, e.xmin::text) order by e.id)
       from public.setlist_songs e where e.setlist_id = s.id)
  )::text)
  from public.setlists s
  where auth.uid() is not null and s.library_id = p_library_id and s.id = any(p_ids);
$$;

create function public.retry_setlist_save_checked(
  p_library_id text, p_id text, p_revision integer, p_header jsonb, p_changes jsonb,
  p_removed text[], p_team_role text, p_expected_version text
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  current_version text;
  edit jsonb;
  source_content jsonb;
begin
  if auth.uid() is null or p_team_role is null then
    raise exception 'Team access is required' using errcode = '42501';
  end if;
  -- Use the normal save's lock order. The parent lock also keeps new FK
  -- references out until the entry check and the write have both completed.
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1', 0));
  perform 1 from public.setlists where id = p_id and library_id = p_library_id for update;
  if not found then raise exception 'Setlist not accessible' using errcode = '42501'; end if;
  perform public.lock_checked_setlist_writer(p_id, p_team_role);
  perform 1 from public.setlist_songs where setlist_id = p_id order by id for update;
  select v.version into current_version from public.get_setlist_retry_versions(p_library_id, array[p_id]) v;
  if p_expected_version is null or current_version is distinct from p_expected_version then
    raise exception 'Setlist changed before retry' using errcode = '40001';
  end if;

  -- A first private score edit was made against a live library song. Recheck
  -- its musical content under lock and pass its original proof to the save.
  for edit in select item from jsonb_array_elements(p_changes) item
    join public.setlist_songs e on e.id = item->>'id' and e.setlist_id = p_id
    where jsonb_typeof(item#>'{override_json,songData}') = 'object'
      and jsonb_typeof(e.override_json->'songData') is distinct from 'object'
    order by item->>'song_id', item->>'id'
  loop
    select s.content_json into source_content from public.songs s
      where s.id = edit->>'song_id' and s.library_id = p_library_id and s.archived_at is null for share;
    if not found or jsonb_typeof(edit#>'{override_json,sourceEditBase}') is distinct from 'object'
      or public.setlist_source_score(edit#>'{override_json,sourceEditBase}') is distinct from public.setlist_source_score(source_content) then
      raise exception 'Source score changed before retry' using errcode = '40001';
    end if;
  end loop;
  return public.save_setlist_checked(p_library_id,p_id,p_revision,p_header,p_changes,p_removed,p_team_role);
end;
$$;

revoke all on function public.get_setlist_retry_versions(text,text[]),
  public.retry_setlist_save_checked(text,text,integer,jsonb,jsonb,text[],text,text) from public, anon;
grant execute on function public.get_setlist_retry_versions(text,text[]),
  public.retry_setlist_save_checked(text,text,integer,jsonb,jsonb,text[],text,text) to authenticated;

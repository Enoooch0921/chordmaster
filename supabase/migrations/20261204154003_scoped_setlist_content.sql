-- Occurrence-specific annotations are kept outside source scores and their synchronization history.
create table chordmaster_private.setlist_entry_performance (
  entry_id text primary key references public.setlist_songs(id) on delete cascade,
  version_name text not null default '',
  notes text not null default ''
);
alter table chordmaster_private.setlist_entry_performance enable row level security;
revoke all on chordmaster_private.setlist_entry_performance from public, anon, authenticated;

-- Team libraries are the shared song catalogue. A personal project shares only its own repertoire.
create function chordmaster_private.scoped_catalog_song(p_library text,p_list text,p_project text,p_song text)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists(select 1 from public.libraries l where l.id=p_library and (l.kind='team' or l.owner_user_id=auth.uid()))
    or exists(select 1 from public.setlist_songs entry join public.setlists sl on sl.id=entry.setlist_id
      where entry.song_id=p_song and sl.library_id=p_library and not sl.archived and (sl.id=p_list or
        (sl.project_id=p_project and public.has_project_manager_role(p_project))));
$$;
revoke all on function chordmaster_private.scoped_catalog_song(text,text,text,text) from public,anon,authenticated;

create function chordmaster_private.scoped_setlist_read(p_id text, p_catalog boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare sl public.setlists; result jsonb;
begin
  select * into sl from public.setlists where id=p_id;
  if not found or auth.uid() is null then raise exception 'Access denied' using errcode='42501'; end if;
  if p_catalog then
    if sl.archived or not (public.can_write_setlist(p_id) or chordmaster_private.can_arrange_shared_setlist(p_id))
      then raise exception 'Access denied' using errcode='42501'; end if;
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',s.id,'title',s.title,
      'lyricist',s.content_json->>'lyricist','composer',s.content_json->>'composer','translator',s.content_json->>'translator',
      'originalKey',s.content_json->>'originalKey','currentKey',s.content_json->>'currentKey',
      'timeSignature',s.content_json->>'timeSignature','tempo',s.content_json->'tempo','groove',s.content_json->>'groove',
      'shuffle',s.content_json->'shuffle')) order by s.title,s.id),'[]'::jsonb)
    into result from public.songs s where s.library_id=sl.library_id and s.archived_at is null
      and chordmaster_private.scoped_catalog_song(sl.library_id,sl.id,sl.project_id,s.id);
  else
    if not (public.can_read_library(sl.library_id) or exists(select 1 from public.user_setlist_memberships
      where setlist_id=p_id and user_id=auth.uid()) or exists(select 1 from public.user_project_memberships
      where project_id=sl.project_id and user_id=auth.uid())) then raise exception 'Access denied' using errcode='42501'; end if;
    select coalesce(jsonb_object_agg(e.id,jsonb_build_object('version',p.version_name,'notes',p.notes)),'{}'::jsonb)
    into result from public.setlist_songs e join chordmaster_private.setlist_entry_performance p on p.entry_id=e.id where e.setlist_id=p_id;
  end if;
  return result;
end;
$$;

create function chordmaster_private.change_scoped_setlist(
  p_action text,p_id text,p_project text,p_data jsonb,p_expected jsonb
) returns void language plpgsql volatile security definer set search_path='' as $$
declare sl public.setlists; project public.projects; source public.songs; item jsonb;
  old_entry chordmaster_private.setlist_entry_performance; new_version text; new_notes text; next_order integer; actual jsonb;
begin
  if auth.uid() is null or p_action is null or p_id is null or btrim(p_id)='' then raise exception 'Access denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0));
  if p_action='create' then
    if p_project is null or not chordmaster_private.lock_project_manager(p_project) then raise exception 'Access denied' using errcode='42501'; end if;
    select * into strict project from public.projects where id=p_project and not archived for share;
    if nullif(btrim(p_data->>'name'),'') is null or length(p_data->>'name')>300 then raise exception 'Invalid setlist name'; end if;
    insert into public.setlists(id,library_id,project_id,name,display_mode,created_by,updated_by)
    values(p_id,project.library_id,project.id,btrim(p_data->>'name'),'chord-movable-key',auth.uid(),auth.uid());
    return;
  end if;
  select * into sl from public.setlists where id=p_id for update;
  if not found or sl.archived or (p_project is not null and sl.project_id is distinct from p_project) then raise exception 'Access denied' using errcode='42501'; end if;
  if p_action in ('rename','delete') then
    if p_project is null or sl.project_id is distinct from p_project or not chordmaster_private.lock_project_manager(sl.project_id) then raise exception 'Access denied' using errcode='42501'; end if;
    if sl.name is distinct from p_expected->>'name' then raise exception 'Setlist changed; reopen it and try again' using errcode='40001'; end if;
    if p_action='rename' then
      if nullif(btrim(p_data->>'name'),'') is null or length(p_data->>'name')>300 then raise exception 'Invalid setlist name'; end if;
      -- The canonical workspace submits its observed arrangement revision when saving a draft.
      update public.setlists set name=btrim(p_data->>'name'),ai_revision=coalesce(ai_revision,0)+1,updated_by=auth.uid() where id=p_id;
      return;
    end if;
  elsif not (chordmaster_private.lock_joined_setlist_manager(sl.id,sl.project_id) or
      exists(select 1 from public.libraries l where l.id=sl.library_id and l.kind='personal' and l.owner_user_id=auth.uid()))
    then raise exception 'Access denied' using errcode='42501';
  end if;

  if p_action in ('delete','add','remove') then
    select coalesce(jsonb_agg(id order by order_index,id),'[]'::jsonb) into actual from public.setlist_songs where setlist_id=p_id;
    if actual is distinct from p_expected->'order' then raise exception 'Setlist order changed; refresh and try again' using errcode='40001'; end if;
    if p_action='delete' then
      if floor(extract(epoch from sl.updated_at)*1000) is distinct from (p_expected->>'updatedAt')::numeric then
        raise exception 'Setlist changed; refresh and try again' using errcode='40001'; end if;
      delete from public.setlists where id=p_id;
      return;
    end if;
    if jsonb_typeof(p_data->'entries') is distinct from 'array' or jsonb_array_length(p_data->'entries') not between 1 and 500 then raise exception 'Invalid entries'; end if;
    if p_action='add' then
      select coalesce(max(order_index),-1)+1 into next_order from public.setlist_songs where setlist_id=p_id;
      for item in select value from jsonb_array_elements(p_data->'entries') loop
        if nullif(item->>'id','') is null then raise exception 'Invalid entry ID'; end if;
        select * into source from public.songs s where s.id=item->>'songId' and s.library_id=sl.library_id and s.archived_at is null
          and chordmaster_private.scoped_catalog_song(sl.library_id,sl.id,sl.project_id,s.id) for share;
        if not found then raise exception 'Choose an active song from this library'; end if;
        insert into public.setlist_songs (id,setlist_id,song_id,order_index,override_json) values
          (item->>'id',sl.id,source.id,next_order,jsonb_build_object('expectedTeamRole','setlist_manager','songData',source.content_json,'sectionOrder',
            (select coalesce(jsonb_agg(section->'id' order by n),'[]'::jsonb) from jsonb_array_elements(source.content_json->'sections') with ordinality as sections(section,n) where jsonb_typeof(section->'id')='string')));
        next_order:=next_order+1;
      end loop;
    else
      for item in select value from jsonb_array_elements(p_data->'entries') loop
        delete from public.setlist_songs where id=item->>'id' and setlist_id=p_id;
        if not found then raise exception 'Entry not in this setlist'; end if;
      end loop;
    end if;
  elsif p_action='performance' then
    perform 1 from public.setlist_songs where id=p_data->>'entryId' and setlist_id=p_id for update;
    if not found then raise exception 'Entry not in this setlist'; end if;
    select * into old_entry from chordmaster_private.setlist_entry_performance where entry_id=p_data->>'entryId';
    if jsonb_build_object('version',coalesce(old_entry.version_name,''),'notes',coalesce(old_entry.notes,'')) is distinct from p_expected
      then raise exception 'Performance details changed; reopen them and try again' using errcode='40001'; end if;
    new_version:=p_data->>'version'; new_notes:=p_data->>'notes';
    if new_version is null or new_notes is null or length(new_version)>300 or length(new_notes)>4000 then raise exception 'Invalid performance details'; end if;
    insert into chordmaster_private.setlist_entry_performance(entry_id,version_name,notes)
    values(p_data->>'entryId',new_version,new_notes) on conflict(entry_id) do update set version_name=excluded.version_name,notes=excluded.notes;
  else
    raise exception 'Unknown setlist action';
  end if;
  if p_action in ('add','remove') then
    update public.setlists set ai_revision=coalesce(ai_revision,0)+1,updated_by=auth.uid(),updated_at=now() where id=p_id;
  else
    update public.setlists set updated_by=auth.uid(),updated_at=now() where id=p_id;
  end if;
end;
$$;

create function public.read_scoped_setlist(p_id text,p_catalog boolean) returns jsonb language sql stable security invoker set search_path=''
return chordmaster_private.scoped_setlist_read(p_id,p_catalog);
create function public.change_scoped_setlist(p_action text,p_id text,p_project text,p_data jsonb,p_expected jsonb) returns void language sql volatile security invoker set search_path=''
return chordmaster_private.change_scoped_setlist(p_action,p_id,p_project,p_data,p_expected);
revoke all on function chordmaster_private.scoped_setlist_read(text,boolean),chordmaster_private.change_scoped_setlist(text,text,text,jsonb,jsonb),
  public.read_scoped_setlist(text,boolean),public.change_scoped_setlist(text,text,text,jsonb,jsonb) from public,anon;
grant execute on function chordmaster_private.scoped_setlist_read(text,boolean),chordmaster_private.change_scoped_setlist(text,text,text,jsonb,jsonb),
  public.read_scoped_setlist(text,boolean),public.change_scoped_setlist(text,text,text,jsonb,jsonb) to authenticated;

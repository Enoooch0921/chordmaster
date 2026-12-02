-- AI sessions can stage narrowly typed changes. A different ChordMaster app
-- session belonging to the same user reviews and commits the stored proposal.
create table chordmaster_private.mcp_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  creator_session text not null,
  kind text not null check (kind in ('edit_setlist','create_setlist','edit_project','create_project','import_score')),
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','expired')),
  title text not null,
  library_id text not null,
  setlist_id text,
  project_id text,
  requires_full_writer boolean not null,
  request_hash text not null,
  payload jsonb,
  plan jsonb,
  receipt jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 day',
  unique (user_id,request_id)
);
create index mcp_proposals_inbox on chordmaster_private.mcp_proposals(user_id,created_at desc);
create index mcp_proposals_expiring on chordmaster_private.mcp_proposals(expires_at) where status='pending';
create index mcp_proposals_retention on chordmaster_private.mcp_proposals(created_at);
alter table chordmaster_private.mcp_proposals enable row level security;
revoke all on chordmaster_private.mcp_proposals from public,anon,authenticated;

create view public.mcp_library_song_refs with (security_invoker=true) as
select s.id,s.library_id,s.title,s.archived_at is not null as archived
from public.songs s join public.libraries l on l.id=s.library_id;
revoke all on public.mcp_library_song_refs from public,anon,authenticated;
grant select on public.mcp_library_song_refs to authenticated;

create function chordmaster_private.mcp_can_import_score(target_library_id text) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from public.libraries l where l.id=target_library_id and (
    l.kind='personal' and public.is_library_owner(l.id) or
    l.kind='team' and public.can_edit_library_content(l.id)
      and chordmaster_private.mcp_has_team_access(auth.uid(),l.id)
  ))
$$;

create function chordmaster_private.mcp_can_manage_library(target_library_id text) returns boolean
language sql stable set search_path='' as $$
  select exists (select from public.libraries l where l.id=target_library_id and (
    (l.kind='personal' and public.is_library_owner(l.id))
    or (l.kind='team' and chordmaster_private.mcp_has_team_access(auth.uid(),l.id))))
$$;

create function public.mcp_list_targets() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('libraries',coalesce(jsonb_agg(jsonb_build_object(
    'id',l.id,'name',l.name,'kind',l.kind,
    'can_create_setlist',chordmaster_private.mcp_can_manage_library(l.id) and public.can_create_setlist(l.id),
    'can_create_project',chordmaster_private.mcp_can_manage_library(l.id) and public.can_create_setlist(l.id),
    'can_import_score',chordmaster_private.mcp_can_import_score(l.id)
  ) order by l.name,l.id),'[]'::jsonb))
  from public.libraries l join public.library_members m on m.library_id=l.id and m.user_id=auth.uid()
$$;

create function chordmaster_private.mcp_keys(obj jsonb, required text[], allowed text[]) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(obj)='object' and obj ?& required and obj - allowed = '{}'::jsonb,false)
$$;
create function chordmaster_private.mcp_text(v jsonb, max_chars int, allow_empty boolean default false)
returns boolean language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(v)='string' and length(v#>>'{}') <= max_chars
      and (allow_empty or btrim(v#>>'{}')<>''),false)
$$;
create function chordmaster_private.mcp_key(v jsonb) returns boolean language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(v)='string' and (v#>>'{}') in
     ('C','C#','Db','D','Eb','E','F','F#','Gb','G','G#','Ab','A','Bb','B'),false)
$$;
create function chordmaster_private.mcp_validate_score_source(s jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare kind text:=s->>'kind'; field text;
begin
  if kind='paper' and chordmaster_private.mcp_keys(s,array['kind'],array['kind']) then return; end if;
  if not coalesce(kind='audio' and chordmaster_private.mcp_keys(s,array['kind'],array['kind','start_seconds','end_seconds'])
    or kind='youtube' and chordmaster_private.mcp_keys(s,array['kind','youtube_video_id'],
      array['kind','youtube_video_id','start_seconds','end_seconds'])
      and jsonb_typeof(s->'youtube_video_id')='string' and (s->>'youtube_video_id') ~ '^[A-Za-z0-9_-]{11}$',false)
    then raise exception 'Invalid score source'; end if;
  foreach field in array array['start_seconds','end_seconds'] loop
    if s ? field then
      if jsonb_typeof(s->field) is distinct from 'number' or (s->>field) !~ '^[0-9]{1,6}$'
        then raise exception 'Invalid source timestamp'; end if;
      if (s->>field)::integer>604800 then raise exception 'Invalid source timestamp'; end if;
    end if;
  end loop;
  if s ? 'end_seconds' and (s->>'end_seconds')::integer<=coalesce((s->>'start_seconds')::integer,0)
    then raise exception 'Invalid source range'; end if;
end $$;
create function chordmaster_private.mcp_chords(v jsonb) returns boolean language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v)>32 then return false; end if;
  return not exists(select from jsonb_array_elements(v) t(c) where not chordmaster_private.mcp_text(c,32,true));
end $$;

-- This is a bounded, native Song subset. Extra fields (IDs, sharing metadata,
-- URLs, timestamps, etc.) never flow from AI input into a library row.
create function chordmaster_private.mcp_validate_score(s jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare sec jsonb; bar jsonb; field text; line jsonb; bar_count int:=0; has_content boolean:=false;
begin
  if not chordmaster_private.mcp_keys(s,
    array['title','originalKey','currentKey','timeSignature','sections'],
    array['title','originalKey','currentKey','timeSignature','sections','originalKeyUnspecified','timeSignatureUnspecified',
      'tempo','originalKeyMode','currentKeyMode','lyricsDoc']) or octet_length(s::text)>262144
    or not chordmaster_private.mcp_text(s->'title',160) or not chordmaster_private.mcp_key(s->'originalKey')
    or not chordmaster_private.mcp_key(s->'currentKey') or s->'currentKey'<>s->'originalKey' or not chordmaster_private.mcp_text(s->'timeSignature',8)
    or (s->>'timeSignature') !~ '^([1-9]|[12][0-9]|3[0-2])/(1|2|4|8|16|32)$' then raise exception 'Invalid score header'; end if;
  foreach field in array array['originalKeyMode','currentKeyMode'] loop
    if s ? field and (s->field) not in ('"major"'::jsonb,'"minor"'::jsonb) then raise exception 'Invalid key mode'; end if;
  end loop;
  foreach field in array array['originalKeyUnspecified','timeSignatureUnspecified'] loop
    if s ? field and jsonb_typeof(s->field)<>'boolean' then raise exception 'Invalid unspecified flag'; end if;
  end loop;
  if s->'originalKeyUnspecified'='true'::jsonb and s->>'originalKey'<>'C'
    or s->'timeSignatureUnspecified'='true'::jsonb and s->>'timeSignature'<>'4/4'
    then raise exception 'Invalid working key or meter'; end if;
  if s ? 'tempo' and (jsonb_typeof(s->'tempo')<>'number' or s->>'tempo' !~ '^[0-9]{1,3}$'
    or (s->>'tempo')::numeric not between 20 and 400) then raise exception 'Invalid tempo'; end if;
  if s ? 'lyricsDoc' then
    if not chordmaster_private.mcp_keys(s->'lyricsDoc',array['chinese'],array['chinese','english'])
      or not chordmaster_private.mcp_text(s#>'{lyricsDoc,chinese}',24000,true)
      or ((s->'lyricsDoc') ? 'english' and not chordmaster_private.mcp_text(s#>'{lyricsDoc,english}',24000,true))
      then raise exception 'Invalid lyrics'; end if;
    has_content:=btrim(coalesce(s#>>'{lyricsDoc,chinese}','')||coalesce(s#>>'{lyricsDoc,english}',''))<>'';
  end if;
  if jsonb_typeof(s->'sections')<>'array' or jsonb_array_length(s->'sections') not between 1 and 64 then raise exception 'Invalid sections'; end if;
  for sec in select value from jsonb_array_elements(s->'sections') loop
    if not chordmaster_private.mcp_keys(sec,array['title','bars'],array['title','bars'])
      or not chordmaster_private.mcp_text(sec->'title',160) or jsonb_typeof(sec->'bars') is distinct from 'array' then raise exception 'Invalid section'; end if;
    bar_count:=bar_count+jsonb_array_length(sec->'bars');
    if bar_count>512 then raise exception 'Too many bars'; end if;
    for bar in select value from jsonb_array_elements(sec->'bars') loop
      if not chordmaster_private.mcp_keys(bar,array['chords'],array['chords','chordTimingUnspecified','chordKeyUnspecified','unmeteredChordLines','annotation','repeatStart','repeatEnd','ending'])
        or not chordmaster_private.mcp_chords(bar->'chords') then raise exception 'Invalid bar'; end if;
      foreach field in array array['repeatStart','repeatEnd','chordTimingUnspecified','chordKeyUnspecified'] loop
        if bar ? field and jsonb_typeof(bar->field)<>'boolean' then raise exception 'Invalid bar flag'; end if;
      end loop;
      if bar ? 'annotation' and not chordmaster_private.mcp_text(bar->'annotation',320)
        or bar ? 'ending' and not chordmaster_private.mcp_text(bar->'ending',32) then raise exception 'Invalid bar annotation'; end if;
      has_content:=has_content or exists(select from jsonb_array_elements_text(bar->'chords') as t(c) where btrim(c)<>'');
      if bar ? 'unmeteredChordLines' then
        if jsonb_typeof(bar->'unmeteredChordLines')<>'array' or jsonb_array_length(bar->'unmeteredChordLines') not between 1 and 64
          then raise exception 'Invalid unmetered lines'; end if;
        for line in select value from jsonb_array_elements(bar->'unmeteredChordLines') loop
          if not chordmaster_private.mcp_chords(line) or jsonb_array_length(line)=0 then raise exception 'Invalid unmetered line'; end if;
          has_content:=has_content or exists(select from jsonb_array_elements_text(line) t(c) where btrim(c)<>'');
        end loop;
      end if;
    end loop;
  end loop;
  if not has_content then raise exception 'A score needs chords or lyrics'; end if;
end $$;

create function chordmaster_private.mcp_score_ids(s jsonb) returns jsonb language sql volatile set search_path='' as $$
  select s || jsonb_build_object('chordTimingVersion',2,'sections',jsonb_agg(sec || jsonb_build_object('id',gen_random_uuid(),
    'bars',(select coalesce(jsonb_agg(bar || jsonb_build_object('id',gen_random_uuid()) order by j),'[]'::jsonb)
      from jsonb_array_elements(sec->'bars') with ordinality b(bar,j))) order by i))
  from jsonb_array_elements(s->'sections') with ordinality t(sec,i)
$$;
create function chordmaster_private.mcp_digest(v jsonb) returns text language sql immutable strict set search_path='' as $$
  select encode(sha256(convert_to(v::text,'UTF8')),'hex')
$$;

create function chordmaster_private.mcp_requires_full_writer(p jsonb) returns boolean
language sql immutable set search_path='' as $$
  select p ? 'settings' or exists (select from jsonb_array_elements(p->'operations') t(o)
    where o->>'op' not in ('move','set_key'))
$$;

create function chordmaster_private.mcp_can_edit_setlist(target_setlist_id text, target_library_id text, full_writer boolean)
returns boolean language sql stable set search_path='' as $$
  select (chordmaster_private.mcp_can_manage_library(target_library_id) and public.can_write_setlist(target_setlist_id))
    or (not full_writer and chordmaster_private.mcp_is_pilot(auth.uid())
        and chordmaster_private.can_arrange_shared_setlist(target_setlist_id))
$$;

create function chordmaster_private.mcp_target(p_kind text,p jsonb) returns text language plpgsql stable set search_path='' as $$
declare lib text; list_archived boolean;
begin
  if auth.uid() is null then raise exception 'Access denied'; end if;
  if p_kind='edit_setlist' then
    if jsonb_typeof(p->'operations') is distinct from 'array' then raise exception 'Invalid setlist edit'; end if;
    select library_id,archived into lib,list_archived from public.setlists where id=p->>'setlist_id';
    if lib is null or not chordmaster_private.mcp_can_edit_setlist(p->>'setlist_id',lib,chordmaster_private.mcp_requires_full_writer(p))
      or (list_archived and (p#>'{settings,archived}' is distinct from 'false'::jsonb or jsonb_array_length(p->'operations')>0))
      then raise exception 'Access denied'; end if;
  elsif p_kind in ('create_setlist','create_project') then
    lib:=p->>'library_id';
    if not chordmaster_private.mcp_can_manage_library(lib) or not public.can_create_setlist(lib) then raise exception 'Access denied'; end if;
  elsif p_kind='edit_project' then
    select library_id into lib from public.projects where id=p->>'project_id';
    if not chordmaster_private.mcp_can_manage_library(lib) or not public.can_write_project(p->>'project_id') then raise exception 'Access denied'; end if;
  elsif p_kind='import_score' then
    lib:=p->>'library_id';
    if not chordmaster_private.mcp_can_import_score(lib) then raise exception 'Access denied'; end if;
  else raise exception 'Invalid proposal kind'; end if;
  return lib;
end $$;

create function chordmaster_private.mcp_preview_entries(entries jsonb) returns jsonb language sql immutable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('entry_id',e->'entry_id','title',e->'title',
    'key',coalesce(e->>'override_key',e->>'base_key'),'bpm',e->'bpm') order by i),'[]'::jsonb)
  from jsonb_array_elements(entries) with ordinality t(e,i)
$$;
create function chordmaster_private.mcp_entry_position(entries jsonb,ref jsonb) returns integer
language plpgsql immutable set search_path='' as $$
declare pos integer;
begin
  if ref='null'::jsonb then return jsonb_array_length(entries); end if;
  if not chordmaster_private.mcp_text(ref,256) then raise exception 'Invalid entry reference'; end if;
  select i-1 into pos from jsonb_array_elements(entries) with ordinality t(e,i) where e->'entry_id'=ref;
  if pos is null then raise exception 'Setlist entry not found'; end if;
  return pos;
end $$;

-- Called after a fresh permission check, under the user identity. Private
-- source row IDs and hashes are never included in public previews.
create function chordmaster_private.mcp_plan(p_kind text,p jsonb,proposal uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare lib text; label text; previous_label text; library_kind text; existing jsonb:='[]'; merged jsonb; ops jsonb; op jsonb; k text; idx int:=0;
  src public.songs; e jsonb; loc int; dest int; snap jsonb; duplicates jsonb; matched int;
  settings jsonb; was_archived boolean; archived boolean:=false; old_project_id text; new_project_id text;
  previous_project_name text; project_name text; project_snap jsonb; project_record public.projects;
begin
  if p is null or octet_length(p::text)>290000 then raise exception 'Invalid proposal size'; end if;
  lib:=chordmaster_private.mcp_target(p_kind,p);
  if p_kind='import_score' then
    if not chordmaster_private.mcp_keys(p,array['library_id','score'],array['library_id','score','questions','source'])
      then raise exception 'Invalid import'; end if;
    perform chordmaster_private.mcp_validate_score(p->'score');
    if p ? 'source' then perform chordmaster_private.mcp_validate_score_source(p->'source'); end if;
    if p ? 'questions' then
      if jsonb_typeof(p->'questions')<>'array' or jsonb_array_length(p->'questions')>64 or exists(
        select from jsonb_array_elements(p->'questions') q(t) where not chordmaster_private.mcp_text(t,320))
        then raise exception 'Invalid review questions'; end if;
    end if;
    select l.name,l.kind into label,library_kind from public.libraries l where l.id=lib;
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title) order by id),'[]'::jsonb) into duplicates
      from public.songs where library_id=lib and archived_at is null and lower(btrim(title))=lower(btrim(p#>>'{score,title}'));
    return jsonb_build_object('library_id',lib,'preview',jsonb_build_object('library_name',label,'library_kind',library_kind,
      'source',coalesce(p->'source','{"kind":"paper"}'::jsonb),'title',p#>>'{score,title}','duplicates',duplicates));
  elsif p_kind in ('create_project','edit_project') then
    if p_kind='create_project' then
      if not chordmaster_private.mcp_keys(p,array['library_id','name'],array['library_id','name'])
        or not chordmaster_private.mcp_text(p->'name',160) then raise exception 'Invalid new project'; end if;
      label:=btrim(p->>'name');
    else
      settings:=p->'settings';
      if not chordmaster_private.mcp_keys(p,array['project_id','settings'],array['project_id','settings'])
        or not chordmaster_private.mcp_keys(settings,array[]::text[],array['name','archived'])
        or settings='{}'::jsonb or (settings ? 'name' and not chordmaster_private.mcp_text(settings->'name',160))
        or (settings ? 'archived' and jsonb_typeof(settings->'archived')<>'boolean') then raise exception 'Invalid project edit'; end if;
      select * into project_record from public.projects where id=p->>'project_id' and library_id=lib;
      previous_label:=project_record.name;
      was_archived:=project_record.archived;
      label:=coalesce(btrim(settings->>'name'),previous_label);
      archived:=coalesce((settings->>'archived')::boolean,was_archived);
      snap:=jsonb_build_array(project_record.id,previous_label,was_archived,project_record.updated_at);
    end if;
    return jsonb_build_object('library_id',lib,'snapshot',snap,'preview',jsonb_build_object(
      'name',label,'before_name',previous_label,'archived',archived,'before_archived',was_archived,
      'library_name',(select name from public.libraries where id=lib)));
  elsif p_kind='edit_setlist' then
    if not chordmaster_private.mcp_keys(p,array['setlist_id','operations'],array['setlist_id','operations','settings'])
      or jsonb_typeof(p->'operations')<>'array' then raise exception 'Invalid setlist edit'; end if;
    settings:=p->'settings';
    if p ? 'settings' and (not chordmaster_private.mcp_keys(settings,array[]::text[],array['name','archived','project_id'])
      or settings='{}'::jsonb or (settings ? 'name' and not chordmaster_private.mcp_text(settings->'name',160))
      or (settings ? 'archived' and jsonb_typeof(settings->'archived')<>'boolean')
      or (settings ? 'project_id' and settings->'project_id'<>'null'::jsonb
        and not chordmaster_private.mcp_text(settings->'project_id',256))) then raise exception 'Invalid setlist settings'; end if;
    select sl.name,sl.archived,sl.project_id,jsonb_build_array(sl.id,sl.name,sl.project_id,sl.archived,sl.updated_at,sl.ai_revision)
      into previous_label,was_archived,old_project_id,snap from public.setlists sl where sl.id=p->>'setlist_id';
    label:=coalesce(btrim(settings->>'name'),previous_label);
    archived:=coalesce((settings->>'archived')::boolean,was_archived);
    new_project_id:=case when settings ? 'project_id' then settings->>'project_id' else old_project_id end;
    select count(*) into matched from public.setlist_songs where setlist_id=p->>'setlist_id';
    if matched>500 then raise exception 'This setlist exceeds the 500-entry review limit'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('entry_id',t.id,'song_id',t.song_id,'title',coalesce(data->>'title',s.title),
      'override_key',t.override_json->>'overrideKey','base_key',coalesce(data->>'currentKey',data->>'originalKey'),
      'bpm',case when jsonb_typeof(data->'tempo')='number' then data->'tempo' end,
      'signature',chordmaster_private.mcp_digest(jsonb_build_array(t.order_index,t.override_json,s.updated_at))) order by t.order_index,t.id),'[]'::jsonb)
      into existing from public.setlist_songs t join public.songs s on s.id=t.song_id
      cross join lateral (select coalesce(nullif(t.override_json->'songData','null'::jsonb),s.content_json) data) v
      where t.setlist_id=p->>'setlist_id';
    ops:=p->'operations';
  else
    if not chordmaster_private.mcp_keys(p,array['library_id','name','songs'],array['library_id','name','songs','project_id'])
      or not chordmaster_private.mcp_text(p->'name',160) or jsonb_typeof(p->'songs')<>'array'
      or (p ? 'project_id' and not chordmaster_private.mcp_text(p->'project_id',256)) then raise exception 'Invalid new setlist'; end if;
    label:=btrim(p->>'name');
    new_project_id:=p->>'project_id';
    if exists(select from jsonb_array_elements(p->'songs') t(v)
       where not chordmaster_private.mcp_keys(v,array['song_id'],array['song_id','key'])) then raise exception 'Invalid new setlist song'; end if;
    select coalesce(jsonb_agg(v || jsonb_build_object('op','add','before_entry_id',null) order by i),'[]') into ops
       from jsonb_array_elements(p->'songs') with ordinality t(v,i);
  end if;
  if jsonb_array_length(ops)>100 or (p_kind='edit_setlist' and jsonb_array_length(ops)=0 and settings is null)
    then raise exception 'Expected setlist changes (at most 100 operations)'; end if;
  if (select count(*) from jsonb_array_elements(ops) t(o) where o->>'op'='remove')>50
    then raise exception 'Expected at most 50 removals'; end if;
  if old_project_id is distinct from new_project_id then
    if old_project_id is not null and not public.can_write_project(old_project_id) then raise exception 'Access denied'; end if;
    if new_project_id is not null and not exists(select from public.projects p1
      where p1.id=new_project_id and p1.library_id=lib and not p1.archived and public.can_write_project(p1.id))
      then raise exception 'Access denied'; end if;
  end if;
  if public.can_read_library(lib) or public.has_project_membership(old_project_id) then
    select p1.name into previous_project_name from public.projects p1 where p1.id=old_project_id;
  end if;
  if public.can_read_library(lib) or public.has_project_membership(new_project_id) then
    select p1.name,jsonb_build_array(p1.id,p1.name,p1.archived,p1.updated_at) into project_name,project_snap
      from public.projects p1 where p1.id=new_project_id;
  end if;
  merged:=existing;
  for op in select value from jsonb_array_elements(ops) loop
    idx:=idx+1; k:=op->>'op';
    if k='set_key' then
      if not chordmaster_private.mcp_keys(op,array['op','entry_id','key'],array['op','entry_id','key'])
        or not chordmaster_private.mcp_text(op->'entry_id',256)
        or (op->'key'<>'null'::jsonb and not chordmaster_private.mcp_key(op->'key')) then raise exception 'Invalid performance key'; end if;
      loc:=chordmaster_private.mcp_entry_position(merged,op->'entry_id');
      merged:=jsonb_set(merged,array[loc::text,'override_key'],op->'key',false);
    elsif k='set_bpm' then
      if not chordmaster_private.mcp_keys(op,array['op','entry_id','bpm'],array['op','entry_id','bpm'])
        or not chordmaster_private.mcp_text(op->'entry_id',256)
        or (op->'bpm'<>'null'::jsonb and (jsonb_typeof(op->'bpm')<>'number' or (op->>'bpm') !~ '^[0-9]{1,3}$'
            or (op->>'bpm')::numeric not between 20 and 400)) then raise exception 'Invalid performance BPM'; end if;
      loc:=chordmaster_private.mcp_entry_position(merged,op->'entry_id');
      merged:=jsonb_set(merged,array[loc::text,'bpm'],op->'bpm',false);
    elsif k='move' then
      if not chordmaster_private.mcp_keys(op,array['op','entry_id','before_entry_id'],array['op','entry_id','before_entry_id'])
        or not chordmaster_private.mcp_text(op->'entry_id',256) then raise exception 'Invalid move'; end if;
      loc:=chordmaster_private.mcp_entry_position(merged,op->'entry_id');
      if op->'entry_id'=op->'before_entry_id' then continue; end if;
      e:=merged->loc; merged:=merged-loc;
      dest:=chordmaster_private.mcp_entry_position(merged,op->'before_entry_id');
      merged:=jsonb_insert(merged,array[dest::text],e);
    elsif k='remove' then
      if not chordmaster_private.mcp_keys(op,array['op','entry_id'],array['op','entry_id'])
        or not chordmaster_private.mcp_text(op->'entry_id',256) then raise exception 'Invalid entry removal'; end if;
      loc:=chordmaster_private.mcp_entry_position(merged,op->'entry_id');
      merged:=merged-loc;
    elsif k='add' then
      if not chordmaster_private.mcp_keys(op,array['op','song_id','before_entry_id'],array['op','song_id','key','before_entry_id'])
        or not chordmaster_private.mcp_text(op->'song_id',256) or (op ? 'key' and not chordmaster_private.mcp_key(op->'key'))
        then raise exception 'Invalid song addition'; end if;
      select * into src from public.songs where id=op->>'song_id' and library_id=lib and archived_at is null;
      if not found then raise exception 'Active song not found in this library'; end if;
      dest:=chordmaster_private.mcp_entry_position(merged,op->'before_entry_id');
      -- Stable server-created references allow exact previews to be recomputed at confirm.
      e:=jsonb_build_object('entry_id',md5(proposal::text||'/'||idx)::uuid,'song_id',src.id,'title',coalesce(src.content_json->>'title',src.title),
        'override_key',op->'key','base_key',coalesce(src.content_json->>'currentKey',src.content_json->>'originalKey'),
        'bpm',case when jsonb_typeof(src.content_json->'tempo')='number' then src.content_json->'tempo' end,
        'new',true,'signature',chordmaster_private.mcp_digest(jsonb_build_array(src.updated_at,src.content_json)));
      merged:=jsonb_insert(merged,array[dest::text],e);
    else raise exception 'Unknown setlist operation'; end if;
  end loop;
  if jsonb_array_length(merged)>500 then raise exception 'This setlist exceeds the 500-entry review limit'; end if;
  return jsonb_build_object('library_id',lib,'snapshot',snap,'entries',merged,'before',existing,
    'project_id',new_project_id,'project_snapshot',project_snap,
    'preview',jsonb_build_object('name',label,'before_name',previous_label,'project',project_name,'before_project',previous_project_name,
      'archived',archived,'before_archived',was_archived,'before',chordmaster_private.mcp_preview_entries(existing),
      'after',chordmaster_private.mcp_preview_entries(merged)));
end $$;

create function chordmaster_private.mcp_scope(k text) returns text language sql immutable set search_path='' as $$
  select case k
    when 'import_score' then 'chordmaster.score.draft'
    when 'create_setlist' then 'chordmaster.setlist.propose'
    when 'edit_setlist' then 'chordmaster.setlist.propose'
    when 'create_project' then 'chordmaster.project.propose'
    when 'edit_project' then 'chordmaster.project.propose'
  end
$$;
-- Retain review contents for at most the review window; the compact receipt
-- and request fingerprint cover replay for 30 days. A bounded maintenance
-- pass runs with normal activity; a NAS scheduler can run it even when idle.
create function chordmaster_private.mcp_prune_proposals(batch_size integer default 200)
returns integer language plpgsql set search_path='' as $$
declare expired_count integer; deleted_count integer;
begin
  if batch_size is null or batch_size not between 1 and 5000 then raise exception 'Invalid maintenance batch'; end if;
  update chordmaster_private.mcp_proposals d set status='expired',payload=null,plan=null
    where d.id in (select id from chordmaster_private.mcp_proposals where status='pending' and expires_at<=now()
      order by expires_at limit batch_size for update skip locked);
  get diagnostics expired_count=row_count;
  delete from chordmaster_private.mcp_proposals d where d.id in (
    select id from chordmaster_private.mcp_proposals where created_at<=now()-interval '30 days'
    order by created_at limit batch_size for update skip locked);
  get diagnostics deleted_count=row_count;
  return expired_count+deleted_count;
end $$;
-- Existing pg_cron installations handle idle periods. When pg_cron is not
-- installed, schedule this same SELECT hourly as the migration owner using
-- the NAS scheduler. No service-role token or new extension is needed.
do $maintenance$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    execute 'select cron.schedule($1,$2,$3)' using 'chordmaster-mcp-proposal-retention','13 * * * *',
      'select chordmaster_private.mcp_prune_proposals(5000)';
  end if;
end $maintenance$;
create function chordmaster_private.mcp_summary(d chordmaster_private.mcp_proposals) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',d.id,'kind',d.kind,'title',d.title,
    'status',case when d.status='pending' and d.expires_at<=now() then 'expired' else d.status end,
    'expires_at',d.expires_at,'created_at',d.created_at,'receipt',d.receipt)
$$;
create function chordmaster_private.mcp_envelope(d chordmaster_private.mcp_proposals) returns jsonb language sql stable set search_path='' as $$
  select chordmaster_private.mcp_summary(d) || jsonb_build_object('preview',case
    when d.status='pending' and d.expires_at>now() then
      (d.plan->'preview') || case when d.kind='import_score' then jsonb_build_object('score',d.payload->'score',
      'questions',coalesce(d.payload->'questions','[]'::jsonb)) else '{}'::jsonb end
    end)
$$;

create function public.mcp_propose(p_kind text,p_payload jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals; sid text:=auth.jwt()->>'session_id'; h text; new_id uuid:=gen_random_uuid(); new_plan jsonb;
begin
  if auth.uid() is null or sid is null or not chordmaster_private.mcp_can_apply_connection(auth.uid(),sid,chordmaster_private.mcp_scope(p_kind))
    then raise exception 'Access denied'; end if;
  if p_request_id is null or p_payload is null or octet_length(p_payload::text)>290000 then raise exception 'Invalid proposal'; end if;
  perform chordmaster_private.mcp_prune_proposals();
  h:=chordmaster_private.mcp_digest(jsonb_build_array(p_kind,p_payload));
  perform pg_advisory_xact_lock(hashtextextended('mcp-proposal:'||auth.uid()::text,0));
  select * into d from chordmaster_private.mcp_proposals where user_id=auth.uid() and request_id=p_request_id;
  if found then
    if d.request_hash<>h or d.creator_session<>sid then raise exception 'Request ID already used'; end if;
    if not chordmaster_private.mcp_may_read(d) then raise exception 'Proposal unavailable'; end if;
    return chordmaster_private.mcp_envelope(d);
  end if;
  -- Keep the inbox bounded without discarding receipts needed for replay.
  if (select count(*) from chordmaster_private.mcp_proposals where user_id=auth.uid() and created_at>now()-interval '1 day')>=100
    then raise exception 'Daily proposal limit reached'; end if;
  new_plan:=chordmaster_private.mcp_plan(p_kind,p_payload,new_id);
  insert into chordmaster_private.mcp_proposals(id,user_id,request_id,creator_session,kind,request_hash,payload,plan,
    title,library_id,setlist_id,project_id,requires_full_writer)
    values(new_id,auth.uid(),p_request_id,sid,p_kind,h,p_payload,new_plan,
      coalesce(new_plan#>>'{preview,title}',new_plan#>>'{preview,name}'),new_plan->>'library_id',p_payload->>'setlist_id',
      case when p_kind='edit_project' then p_payload->>'project_id' end,
      p_kind='edit_setlist' and chordmaster_private.mcp_requires_full_writer(p_payload)) returning * into d;
  return chordmaster_private.mcp_envelope(d);
end $$;

create function chordmaster_private.mcp_may_read(d chordmaster_private.mcp_proposals) returns boolean
language plpgsql stable set search_path='' as $$
declare sid text:=auth.jwt()->>'session_id';
begin
  if d.user_id is distinct from auth.uid() or sid is null then return false; end if;
  if chordmaster_private.mcp_is_connection_session(auth.uid(),sid) and
    (sid<>d.creator_session or not chordmaster_private.mcp_can_apply_connection(auth.uid(),sid,chordmaster_private.mcp_scope(d.kind)))
    then return false; end if;
  if d.kind='edit_setlist' then
    return chordmaster_private.mcp_can_edit_setlist(d.setlist_id,d.library_id,d.requires_full_writer);
  elsif d.kind in ('create_setlist','create_project') then
    return chordmaster_private.mcp_can_manage_library(d.library_id) and public.can_create_setlist(d.library_id);
  elsif d.kind='edit_project' then
    return chordmaster_private.mcp_can_manage_library(d.library_id) and public.can_write_project(d.project_id);
  elsif d.kind='import_score' then return chordmaster_private.mcp_can_import_score(d.library_id);
  end if;
  return false;
end $$;

create function public.mcp_get_proposal(p_id uuid) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals;
begin
  if auth.uid() is null then raise exception 'Access denied'; end if;
  perform chordmaster_private.mcp_prune_proposals();
  select * into d from chordmaster_private.mcp_proposals where id=p_id and user_id=auth.uid() and created_at>now()-interval '30 days';
  if not found or not chordmaster_private.mcp_may_read(d) then raise exception 'Proposal unavailable'; end if;
  return chordmaster_private.mcp_envelope(d);
end $$;
create function public.mcp_list_proposals() returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Access denied'; end if;
  perform chordmaster_private.mcp_prune_proposals();
  return (select coalesce(jsonb_agg(data order by c desc),'[]'::jsonb) from (
    select chordmaster_private.mcp_summary(d) as data,d.created_at as c from chordmaster_private.mcp_proposals d
    where user_id=auth.uid() and created_at>now()-interval '30 days'
      and chordmaster_private.mcp_may_read(d) order by created_at desc limit 20
  ) t);
end $$;

create function chordmaster_private.mcp_review(p_id uuid) returns chordmaster_private.mcp_proposals language plpgsql
set search_path='' as $$
declare d chordmaster_private.mcp_proposals; sid text:=auth.jwt()->>'session_id';
begin
  if auth.uid() is null or sid is null or chordmaster_private.mcp_is_connection_session(auth.uid(),sid)
    then raise exception 'Open ChordMaster to review this proposal'; end if;
  perform chordmaster_private.mcp_prune_proposals();
  select * into d from chordmaster_private.mcp_proposals where id=p_id and user_id=auth.uid() and created_at>now()-interval '30 days' for update;
  if not found or d.creator_session=sid or not chordmaster_private.mcp_may_read(d) then raise exception 'Proposal unavailable'; end if;
  return d;
end $$;
create function chordmaster_private.mcp_active(d chordmaster_private.mcp_proposals) returns void language plpgsql set search_path='' as $$
declare qualifying_team text;
begin
  if d.expires_at<=now() then raise exception 'Proposal expired'; end if;
  if d.status<>'pending' then raise exception 'Proposal no longer pending'; end if;
  -- A concurrent disconnect, pilot removal or role downgrade must serialize
  -- with this confirmation. Check again after acquiring the corresponding rows.
  perform 1 from chordmaster_private.mcp_connections where user_id=d.user_id and session_id=d.creator_session for share;
  perform 1 from chordmaster_private.mcp_write_users where user_id=d.user_id for share;
  if not found then
    select m.library_id into qualifying_team from public.library_members m join public.libraries l on l.id=m.library_id
      where m.user_id=d.user_id and l.kind='team'
        and (m.role='admin' or (m.role='owner' and l.owner_user_id=d.user_id))
      order by (m.library_id=d.library_id) desc,m.library_id limit 1;
    if qualifying_team is not null then
      -- Team member updates take the library lock before the member lock.
      perform 1 from public.libraries where id=qualifying_team for share;
      perform 1 from public.library_members where library_id=qualifying_team and user_id=d.user_id for share;
    end if;
    if qualifying_team is null or not chordmaster_private.mcp_has_team_access(d.user_id,qualifying_team)
      then raise exception 'Access denied: team administration changed'; end if;
  end if;
  if not chordmaster_private.mcp_can_apply_connection(d.user_id,d.creator_session,chordmaster_private.mcp_scope(d.kind))
    then raise exception 'Access denied: AI connection is no longer authorized'; end if;
end $$;

create function public.mcp_cancel(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals;
begin
  d:=chordmaster_private.mcp_review(p_id);
  if d.status='pending' and d.expires_at>now() then
    update chordmaster_private.mcp_proposals set status='cancelled',payload=null,plan=null where id=p_id returning * into d;
  end if;
  return chordmaster_private.mcp_envelope(d);
end $$;

create function public.mcp_revise_score(p_id uuid,p_score jsonb,p_expected_score jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals; p jsonb;
begin
  d:=chordmaster_private.mcp_review(p_id);
  perform chordmaster_private.mcp_active(d);
  if d.kind<>'import_score' or p_expected_score is distinct from d.payload->'score' then raise exception 'Proposal conflict: reopen this score'; end if;
  p:=jsonb_set(d.payload,'{score}',p_score);
  update chordmaster_private.mcp_proposals set payload=p,title=p_score->>'title',plan=chordmaster_private.mcp_plan(d.kind,p,d.id)
    where id=d.id returning * into d;
  return chordmaster_private.mcp_envelope(d);
end $$;

create function public.mcp_confirm(p_id uuid,p_score jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals; current_plan jsonb; lib text; target text; typ text; role_now text;
  e jsonb; pos int; override_data jsonb; src jsonb; saved_score jsonb; result jsonb;
  reviewed jsonb; next_project text; removed jsonb; before_bpm jsonb; tempo_changed boolean;
begin
  d:=chordmaster_private.mcp_review(p_id);
  if d.status='confirmed' then return chordmaster_private.mcp_envelope(d); end if;
  lib:=d.plan->>'library_id';
  -- Same graph lock as setlist_songs' statement trigger; take it before
  -- entry/source row locks. One lock order across browser and MCP writers.
  if d.kind<>'import_score' then perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0)); end if;
  if d.kind='import_score' then
    -- Serialize independent imports into the same library so a
    -- newly created same-title song forces the other draft back to review.
    perform 1 from public.libraries where id=lib for update;
  else
    perform 1 from public.libraries where id=lib for share;
  end if;
  select role into role_now from public.library_members where library_id=lib and user_id=auth.uid() for share;
  perform chordmaster_private.mcp_active(d);
  next_project:=d.plan->>'project_id';
  if d.kind in ('edit_setlist','create_setlist') then
    perform 1 from public.projects where library_id=lib and id in (next_project,
      (select project_id from public.setlists where id=d.setlist_id)) order by id for share;
  end if;
  if d.kind='edit_setlist' then
    target:=d.setlist_id;
    perform 1 from public.setlists where id=target and library_id=lib for update;
    if not found then raise exception 'Proposal conflict: setlist unavailable'; end if;
    perform 1 from public.setlist_editor_assignments where setlist_id=target and user_id=auth.uid() for share;
    perform 1 from public.user_setlist_memberships where setlist_id=target and user_id=auth.uid() for share;
    perform 1 from public.user_project_memberships where project_id=(select project_id from public.setlists where id=target) and user_id=auth.uid() for share;
    perform 1 from public.setlist_songs where setlist_id=target order by id for update;
  elsif d.kind='edit_project' then
    target:=d.project_id;
    perform 1 from public.projects where id=target and library_id=lib for update;
    if not found then raise exception 'Proposal conflict: project unavailable'; end if;
  else target:=gen_random_uuid()::text; end if;
  if d.kind in ('edit_setlist','create_setlist') then
    perform 1 from public.songs where library_id=lib and id in (
      select v->>'song_id' from jsonb_array_elements(d.plan->'entries') t(v)
      union select v->>'song_id' from jsonb_array_elements(d.plan->'before') t(v)
    ) order by id for share;
  end if;
  current_plan:=chordmaster_private.mcp_plan(d.kind,d.payload,d.id);
  if current_plan is distinct from d.plan then raise exception 'Proposal conflict: preview is out of date'; end if;
  reviewed:=d.plan->'preview';
  if d.kind<>'import_score' and p_score is not null then raise exception 'Unexpected score'; end if;
  if d.kind='import_score' then
    if p_score is distinct from d.payload->'score' then raise exception 'Proposal conflict: reopen the reviewed score'; end if;
    saved_score:=chordmaster_private.mcp_score_ids(p_score);
    if d.payload#>>'{source,kind}'='youtube' then
      saved_score:=saved_score || jsonb_build_object('references',jsonb_build_object('band',jsonb_build_object(
        'url','https://www.youtube.com/watch?v='||(d.payload#>>'{source,youtube_video_id}'))));
    end if;
    insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
      values(target,lib,saved_score->>'title',saved_score,auth.uid(),auth.uid());
    if (select content_json from public.songs where id=target and library_id=lib and archived_at is null) is distinct from saved_score
      then raise exception 'Score verification failed'; end if;
    typ:='song';
  elsif d.kind in ('create_project','edit_project') then
    typ:='project';
    if d.kind='create_project' then
      insert into public.projects(id,library_id,name,created_by,updated_by)
        values(target,lib,reviewed->>'name',auth.uid(),auth.uid());
    else
      update public.projects set name=reviewed->>'name',archived=(reviewed->>'archived')::boolean,updated_by=auth.uid()
        where id=target and library_id=lib;
    end if;
    if not exists(select from public.projects where id=target and library_id=lib
      and name=reviewed->>'name' and archived=(reviewed->>'archived')::boolean)
      then raise exception 'Project verification failed'; end if;
  else
    typ:='setlist';
    if d.kind='create_setlist' then
      insert into public.setlists(id,library_id,name,project_id,display_mode,created_by,updated_by)
        values(target,lib,reviewed->>'name',next_project,'chord-fixed-key',auth.uid(),auth.uid());
    else
      -- Use the workspace trash flow to preserve the removed entry and the members' Capos.
      select coalesce(jsonb_agg(jsonb_build_object('type','entry','id',b->>'entry_id','expected',
        jsonb_build_object('songId',b->>'song_id'))),'[]'::jsonb) into removed
      from jsonb_array_elements(d.plan->'before') t(b)
      where not exists(select from jsonb_array_elements(d.plan->'entries') a(e) where a.e->'entry_id'=b->'entry_id');
      if jsonb_array_length(removed)>0 then perform public.trash_workspace_resources(lib,removed); end if;
    end if;
    for e,pos in select v,i::int-1 from jsonb_array_elements(d.plan->'entries') with ordinality t(v,i) loop
      if e ? 'new' then
        -- Keep this performance copy consistent with the score visible during review.
        select content_json into strict src from public.songs where id=e->>'song_id' and library_id=lib and archived_at is null;
        override_data:=jsonb_build_object('songData',src,'sectionOrder',(
          select coalesce(jsonb_agg(s->'id' order by n) filter(where jsonb_typeof(s->'id')='string'),'[]'::jsonb)
          from jsonb_array_elements(coalesce(src->'sections','[]'::jsonb)) with ordinality t(s,n)
        ));
        insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json)
          values(e->>'entry_id',target,e->>'song_id',pos,override_data || jsonb_strip_nulls(jsonb_build_object(
            'overrideKey',e->'override_key','expectedTeamRole',role_now)));
      else
        select v->'bpm' into before_bpm from jsonb_array_elements(d.plan->'before') t(v) where v->'entry_id'=e->'entry_id';
        tempo_changed:=before_bpm is distinct from e->'bpm';
        override_data:='{}'::jsonb;
        if tempo_changed then
          select case when jsonb_typeof(t.override_json->'songData')='object' then t.override_json->'songData' else s.content_json end
            into strict src from public.setlist_songs t join public.songs s on s.id=t.song_id
            where t.setlist_id=target and t.id=e->>'entry_id';
          override_data:=jsonb_build_object('songData',chordmaster_private.apply_shared_setlist_song_settings(src,jsonb_build_object('tempo',e->'bpm')));
        end if;
        update public.setlist_songs set order_index=pos,
          override_json=(coalesce(override_json,'{}'::jsonb)-'overrideKey') || override_data || jsonb_strip_nulls(jsonb_build_object(
            'overrideKey',e->'override_key','expectedTeamRole',role_now))
          where setlist_id=target and id=e->>'entry_id' and (order_index is distinct from pos
            or (override_json->>'overrideKey') is distinct from (e->>'override_key') or tempo_changed);
      end if;
    end loop;
    if d.kind='edit_setlist' then
      update public.setlists set name=reviewed->>'name',archived=(reviewed->>'archived')::boolean,project_id=next_project,
        ai_revision=coalesce(ai_revision,0)+1,updated_at=clock_timestamp(),updated_by=auth.uid() where id=target and library_id=lib;
    end if;
    if not exists(select from public.setlists where id=target and library_id=lib and name=reviewed->>'name'
        and archived=(reviewed->>'archived')::boolean and project_id is not distinct from next_project)
      or (select coalesce(jsonb_agg(jsonb_build_array(t.id,t.order_index,t.override_json->>'overrideKey',
        case when jsonb_typeof(m.bpm)='number' then m.bpm end) order by t.order_index,t.id),'[]'::jsonb)
      from public.setlist_songs t join public.mcp_songs m on m.kind='entry' and m.id=t.id where t.setlist_id=target) is distinct from
      (select coalesce(jsonb_agg(jsonb_build_array(v->>'entry_id',i-1,v->>'override_key',v->'bpm') order by i),'[]'::jsonb)
      from jsonb_array_elements(d.plan->'entries') with ordinality t(v,i))
      then raise exception 'Setlist verification failed'; end if;
  end if;
  result:=jsonb_build_object('resource_type',typ,'resource_id',target,'library_id',case when role_now is not null then lib end);
  update chordmaster_private.mcp_proposals set status='confirmed',receipt=result,payload=null,plan=null where id=d.id returning * into d;
  return chordmaster_private.mcp_envelope(d);
end $$;

-- A joined manager's open page can predate a confirmed MCP BPM change.
-- Compare the effective tempo under the same graph/entry locks before the
-- existing field-scoped writer applies the new value.
create function public.save_shared_setlist_song_settings_checked(p_setlist_id text,p_entry_id text,
  p_settings jsonb,p_expected_tempo jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare entry_override jsonb; source_id text; score jsonb; actual_tempo jsonb;
begin
  if p_settings ? 'tempo' then
    if auth.uid() is null or not chordmaster_private.can_arrange_shared_setlist(p_setlist_id) then
      raise exception 'Access denied' using errcode='42501'; end if;
    perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0));
    perform 1 from public.setlists where id=p_setlist_id and not coalesce(archived,false) for update;
    if not found or not chordmaster_private.can_arrange_shared_setlist(p_setlist_id) then
      raise exception 'Access denied' using errcode='42501'; end if;
    select override_json,song_id into entry_override,source_id from public.setlist_songs
      where id=p_entry_id and setlist_id=p_setlist_id for update;
    if not found then raise exception 'Access denied' using errcode='42501'; end if;
    score:=entry_override->'songData';
    if jsonb_typeof(score) is distinct from 'object' then
      select content_json into score from public.songs where id=source_id for share;
    end if;
    actual_tempo:=case when jsonb_typeof(score->'tempo')='number' then score->'tempo' end;
    if actual_tempo is distinct from nullif(p_expected_tempo,'null'::jsonb) then
      raise exception '演出 BPM 已變更，請重新載入歌單。' using errcode='40001'; end if;
  end if;
  return public.save_shared_setlist_song_settings(p_setlist_id,p_entry_id,p_settings);
end $$;
revoke all on function public.save_shared_setlist_song_settings_checked(text,text,jsonb,jsonb) from public,anon;
grant execute on function public.save_shared_setlist_song_settings_checked(text,text,jsonb,jsonb) to authenticated;

-- Every RPC and helper starts private. Only the narrowly typed API above is callable.
do $privileges$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc
    where pronamespace='chordmaster_private'::regnamespace and proname in
      ('mcp_keys','mcp_text','mcp_key','mcp_can_import_score','mcp_validate_score_source','mcp_chords','mcp_validate_score','mcp_score_ids','mcp_digest','mcp_target',
       'mcp_can_manage_library','mcp_requires_full_writer','mcp_can_edit_setlist',
       'mcp_preview_entries','mcp_entry_position','mcp_plan','mcp_scope','mcp_prune_proposals','mcp_summary','mcp_envelope','mcp_may_read','mcp_review','mcp_active')
  loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop;
end $privileges$;
revoke all on function public.mcp_list_targets(), public.mcp_propose(text,jsonb,uuid), public.mcp_get_proposal(uuid),
  public.mcp_list_proposals(), public.mcp_cancel(uuid), public.mcp_revise_score(uuid,jsonb,jsonb), public.mcp_confirm(uuid,jsonb) from public,anon;
grant execute on function public.mcp_list_targets(), public.mcp_propose(text,jsonb,uuid), public.mcp_get_proposal(uuid),
  public.mcp_list_proposals(), public.mcp_cancel(uuid), public.mcp_revise_score(uuid,jsonb,jsonb), public.mcp_confirm(uuid,jsonb) to authenticated;

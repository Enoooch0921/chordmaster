-- Reviewed score edits, advanced transcription, performance copies and batches.
-- Read through the same RLS joins as mcp_songs. Never expose an entire override
-- (it can include sync baselines, role assertions and user-specific settings).
create view public.mcp_scores with (security_invoker=true) as
select r.*, encode(sha256(convert_to(jsonb_build_array(score,section_order,performance_key,capo)::text,'UTF8')),'hex') as version
from (
  select 'library'::text kind,s.id,l.id library_id,null::text setlist_id,s.content_json score,
    null::jsonb section_order,coalesce(s.content_json->>'currentKey',s.content_json->>'originalKey') performance_key,
    null::int capo,null::integer order_index
  from public.songs s join public.libraries l on l.id=s.library_id where s.archived_at is null
  union all
  select 'entry',e.id,l.id,sl.id,v.data,e.override_json->'sectionOrder',
    coalesce(e.override_json->>'overrideKey',v.data->>'currentKey',v.data->>'originalKey'),c.capo,e.order_index
  from public.setlist_songs e join public.setlists sl on sl.id=e.setlist_id
  left join public.libraries l on l.id=sl.library_id
  left join public.songs s on s.id=e.song_id
  left join public.user_setlist_capo_overrides c on c.setlist_song_id=e.id and c.user_id=auth.uid()
  cross join lateral (select coalesce(nullif(e.override_json->'songData','null'::jsonb),s.content_json,
    chordmaster_private.mcp_legacy_entry_score(e.id)) data) v
) r;
revoke all on public.mcp_scores from public,anon,authenticated;
grant select on public.mcp_scores to authenticated;

alter table chordmaster_private.mcp_proposals drop constraint mcp_proposals_kind_check;
alter table chordmaster_private.mcp_proposals add constraint mcp_proposals_kind_check check
  (kind in ('edit_setlist','create_setlist','edit_project','create_project','import_score','edit_score','import_batch'));

create function chordmaster_private.mcp_validate_events(v jsonb) returns void
language plpgsql immutable set search_path='' as $$
begin
  if (v ? 'tempo' and (jsonb_typeof(v->'tempo')<>'number' or v->>'tempo' !~ '^[0-9]{1,3}$'
      or (v->>'tempo')::numeric not between 20 and 400 or v->'resetTempo'='true'::jsonb))
    or (v ? 'resetTempo' and jsonb_typeof(v->'resetTempo')<>'boolean')
    or (v ? 'keyChangeTo' and not chordmaster_private.mcp_key(v->'keyChangeTo'))
    then raise exception 'Invalid tempo or key change'; end if;
end $$;

create function chordmaster_private.mcp_validate_map(v jsonb) returns void
language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v) not between 1 and 128 or exists(
    select from jsonb_array_elements(v) t(step) where
      not chordmaster_private.mcp_keys(step,array['label','repeats'],array['label','repeats'])
      or not chordmaster_private.mcp_text(step->'label',160) or jsonb_typeof(step->'repeats')<>'number'
      or step->>'repeats' !~ '^[1-9][0-9]?$')
    then raise exception 'Invalid song map'; end if;
end $$;

create function chordmaster_private.mcp_validate_bar(v jsonb, pickup boolean default false) returns boolean
language plpgsql immutable set search_path='' as $$
declare f text; lane text; line jsonb; voice jsonb; ids text[]; has_content boolean:=false;
begin
  if pickup then
    if not chordmaster_private.mcp_keys(v,array[]::text[],array['timeSignature','riff','riffLabel','rhythm','riffVoices'])
      then raise exception 'Invalid pickup'; end if;
  else
    if not chordmaster_private.mcp_keys(v,array['chords'],array[
        'chords','chordTimingUnspecified','chordKeyUnspecified','unmeteredChordLines','annotation','repeatStart','repeatEnd','ending',
        'tempo','resetTempo','keyChangeTo','timeSignature','partialMeasure','riff','rhythm','riffLabel','rhythmLabel',
        'riffVoices','rhythmVoices','leftMarker','rightMarker','doubleBar','finalBar'])
      or not chordmaster_private.mcp_chords(v->'chords') then raise exception 'Invalid bar'; end if;
    perform chordmaster_private.mcp_validate_events(v);
    foreach f in array array['repeatStart','repeatEnd','chordTimingUnspecified','chordKeyUnspecified','partialMeasure','doubleBar','finalBar'] loop
      if v ? f and jsonb_typeof(v->f)<>'boolean' then raise exception 'Invalid bar flag'; end if;
    end loop;
    if (v ? 'annotation' and not chordmaster_private.mcp_text(v->'annotation',320))
      or (v ? 'ending' and not chordmaster_private.mcp_text(v->'ending',32))
      then raise exception 'Invalid bar annotation'; end if;
    has_content:=exists(select from jsonb_array_elements_text(v->'chords') t(c) where btrim(c)<>'');
    if v ? 'unmeteredChordLines' then
      if jsonb_typeof(v->'unmeteredChordLines')<>'array' or jsonb_array_length(v->'unmeteredChordLines') not between 1 and 64
        then raise exception 'Invalid unmetered lines'; end if;
      for line in select value from jsonb_array_elements(v->'unmeteredChordLines') loop
        if not chordmaster_private.mcp_chords(line) or jsonb_array_length(line)=0 then raise exception 'Invalid unmetered line'; end if;
        has_content:=has_content or exists(select from jsonb_array_elements_text(line) t(c) where btrim(c)<>'');
      end loop;
    end if;
    foreach f in array array['leftMarker','rightMarker'] loop
      if v ? f and (not chordmaster_private.mcp_text(v->f,32) or v->>f not in
        ('segno','coda','ds','dc','fine','ds-al-coda','ds-al-fine','dc-al-fine')) then raise exception 'Invalid marker'; end if;
    end loop;
  end if;
  if (v->'partialMeasure'='true'::jsonb and not (v ? 'timeSignature')) or (v ? 'timeSignature' and
    (not chordmaster_private.mcp_text(v->'timeSignature',8) or v->>'timeSignature' !~ '^([1-9]|[12][0-9]|3[0-2])/(1|2|4|8|16|32)$'))
    then raise exception 'Invalid bar meter'; end if;
  foreach lane in array array['riff','rhythm'] loop
    f:=lane||'Label';
    if v ? f and not chordmaster_private.mcp_text(v->f,160) then raise exception 'Invalid voice label'; end if;
    if v ? lane then
      if not chordmaster_private.mcp_text(v->lane,2048) then raise exception 'Invalid voice'; end if;
      has_content:=true;
    end if;
    f:=lane||'Voices'; ids:='{}';
    if v ? f then
      if jsonb_typeof(v->f)<>'array' or jsonb_array_length(v->f)>8 then raise exception 'Invalid voices'; end if;
      for voice in select value from jsonb_array_elements(v->f) loop
        if not chordmaster_private.mcp_keys(voice,array['id','label',lane],array['id','label',lane])
          or not chordmaster_private.mcp_text(voice->'id',256) or voice->>'id'=any(ids)
          or not chordmaster_private.mcp_text(voice->'label',160) or not chordmaster_private.mcp_text(voice->lane,2048)
          then raise exception 'Invalid voice'; end if;
        ids:=array_append(ids,voice->>'id'); has_content:=true;
      end loop;
    end if;
  end loop;
  if pickup and not has_content then raise exception 'Empty pickup'; end if;
  return has_content;
end $$;

create or replace function chordmaster_private.mcp_validate_score(s jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare sec jsonb; bar jsonb; field text; bar_count int:=0; has_content boolean:=false;
begin
  if not chordmaster_private.mcp_keys(s,
    array['title','originalKey','currentKey','timeSignature','sections'],
    array['title','originalKey','currentKey','timeSignature','sections','originalKeyUnspecified','timeSignatureUnspecified',
      'tempo','originalKeyMode','currentKeyMode','lyricsDoc','composer','lyricist','translator','pickup','songMap']) or octet_length(s::text)>262144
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
  foreach field in array array['composer','lyricist','translator'] loop
    if s ? field and not chordmaster_private.mcp_text(s->field,160) then raise exception 'Invalid credit'; end if;
  end loop;
  if s ? 'songMap' then perform chordmaster_private.mcp_validate_map(s->'songMap'); end if;
  if s ? 'pickup' then has_content:=chordmaster_private.mcp_validate_bar(s->'pickup',true); end if;
  if jsonb_typeof(s->'sections')<>'array' or jsonb_array_length(s->'sections') not between 1 and 64 then raise exception 'Invalid sections'; end if;
  for sec in select value from jsonb_array_elements(s->'sections') loop
    if not chordmaster_private.mcp_keys(sec,array['title','bars'],array['title','bars','tempo','resetTempo','keyChangeTo'])
      or not chordmaster_private.mcp_text(sec->'title',160) or jsonb_typeof(sec->'bars') is distinct from 'array' then raise exception 'Invalid section'; end if;
    perform chordmaster_private.mcp_validate_events(sec);
    bar_count:=bar_count+jsonb_array_length(sec->'bars');
    if bar_count>512 then raise exception 'Too many bars'; end if;
    for bar in select value from jsonb_array_elements(sec->'bars') loop
      if chordmaster_private.mcp_validate_bar(bar) then has_content:=true; end if;
    end loop;
  end loop;
  if not has_content then raise exception 'A score needs chords, lyrics, melody or rhythm'; end if;
end $$;

create or replace function chordmaster_private.mcp_scope(k text) returns text language sql immutable set search_path='' as $$
  select case k
    when 'edit_score' then 'chordmaster.score.draft'
    when 'import_batch' then 'chordmaster.score.draft'
    when 'import_score' then 'chordmaster.score.draft'
    when 'create_setlist' then 'chordmaster.setlist.propose'
    when 'edit_setlist' then 'chordmaster.setlist.propose'
    when 'create_project' then 'chordmaster.project.propose'
    when 'edit_project' then 'chordmaster.project.propose'
  end
$$;

create or replace function chordmaster_private.mcp_may_read(d chordmaster_private.mcp_proposals) returns boolean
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
  elsif d.kind in ('import_score','import_batch','edit_score') then return chordmaster_private.mcp_can_import_score(d.library_id);
  end if;
  return false;
end $$;

create or replace function chordmaster_private.mcp_target(p_kind text,p jsonb) returns text language plpgsql stable set search_path='' as $$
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
  elsif p_kind in ('import_score','import_batch','edit_score') then
    lib:=p->>'library_id';
    if not chordmaster_private.mcp_can_import_score(lib) then raise exception 'Access denied'; end if;
  else raise exception 'Invalid proposal kind'; end if;
  return lib;
end $$;

-- A localized edit may only replace known bar fields. Validate the final
-- affected values without dropping unrelated layout/editing metadata.
create function chordmaster_private.mcp_patch(score jsonb,changes jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare change jsonb; pos text[]; old_bar jsonb; bar jsonb; field text; value_json jsonb; seen text[]:='{}';
  details jsonb:='[]'; before_fields jsonb; allowed text[]:=array[
    'chords','chordTimingUnspecified','chordKeyUnspecified','unmeteredChordLines','annotation','repeatStart','repeatEnd','ending',
    'tempo','resetTempo','keyChangeTo','timeSignature','partialMeasure','riff','rhythm','riffLabel','rhythmLabel',
    'riffVoices','rhythmVoices','leftMarker','rightMarker','doubleBar','finalBar'];
begin
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) not between 1 and 100
    then raise exception 'Invalid score changes'; end if;
  for change in select value from jsonb_array_elements(changes) loop
    if not chordmaster_private.mcp_keys(change,array['section_index','bar_index','fields'],array['section_index','bar_index','fields'])
      or jsonb_typeof(change->'section_index')<>'number' or change->>'section_index' !~ '^[0-9]{1,6}$'
      or jsonb_typeof(change->'bar_index')<>'number' or change->>'bar_index' !~ '^[0-9]{1,6}$'
      or not chordmaster_private.mcp_keys(change->'fields',array[]::text[],allowed) or change->'fields'='{}'
      then raise exception 'Invalid bar edit'; end if;
    pos:=array['sections',change->>'section_index','bars',change->>'bar_index'];
    old_bar:=score#>pos;
    if jsonb_typeof(old_bar) is distinct from 'object' or pos::text=any(seen)
      then raise exception 'Missing or repeated bar'; end if;
    seen:=array_append(seen,pos::text); bar:=old_bar; before_fields:='{}';
    for field,value_json in select * from jsonb_each(change->'fields') loop
      before_fields:=before_fields||jsonb_build_object(field,old_bar->field);
      if value_json='null'::jsonb then bar:=bar-field;
      else bar:=bar||jsonb_build_object(field,value_json); end if;
    end loop;
    if bar=old_bar then raise exception 'No bar changes'; end if;
    perform chordmaster_private.mcp_validate_bar((select jsonb_object_agg(key,value) from jsonb_each(bar) where key=any(allowed)));
    score:=jsonb_set(score,pos,bar,false);
    details:=details||jsonb_build_object('section',score#>>array['sections',pos[2],'title'],
      'section_index',pos[2]::int,'bar_index',pos[4]::int,'before',before_fields,'after',change->'fields');
  end loop;
  return jsonb_build_object('score',score,'details',details);
end $$;

-- Only the review page receives these labels. Writes use the original section IDs.
create function chordmaster_private.mcp_order_labels(score jsonb,refs jsonb) returns jsonb
language sql immutable set search_path='' as $$
  select coalesce(jsonb_agg(case when i is null then to_jsonb(ref) else jsonb_build_object(
      'position',i,'title',sec->>'title') end order by n),'[]'::jsonb)
  from jsonb_array_elements_text(case when jsonb_typeof(refs)='array' then refs else '[]' end)
       with ordinality t(ref,n)
  left join jsonb_array_elements(score->'sections') with ordinality s(sec,i)
    on coalesce(nullif(sec->>'id',''),'section-'||(i-1))=ref
$$;

create function chordmaster_private.mcp_performance(op jsonb, list_id text) returns jsonb
language plpgsql stable set search_path='' as $$
declare doc record; score jsonb; patch jsonb; prev jsonb; after_values jsonb;
begin
  if not chordmaster_private.mcp_keys(op,array['entry_id','op','version'],
      array['entry_id','op','version','section_order','song_map','capo','youtube_video_id','changes'])
    or not op ?| array['section_order','song_map','capo','youtube_video_id','changes']
    then raise exception 'Invalid performance'; end if;
  select * into doc from public.mcp_scores where id=op->>'entry_id' and kind='entry' and setlist_id=list_id;
  if not found or doc.version is distinct from op->>'version' then raise exception 'Proposal conflict: performance changed'; end if;
  score:=doc.score;
  prev:=jsonb_build_object('section_order',doc.section_order,'song_map',score->'setlistSongMap','capo',doc.capo,
    'reference',score#>'{references,band,url}');
  if op ? 'section_order' and (jsonb_typeof(op->'section_order')<>'array' or jsonb_array_length(op->'section_order')>256
    or exists(select from jsonb_array_elements(op->'section_order') t(ref)
       where not chordmaster_private.mcp_text(ref,256) or not exists(
         select from jsonb_array_elements(score->'sections') with ordinality u(sec,i)
         where coalesce(nullif(sec->>'id',''),'section-'||(i-1))=ref#>>'{}')))
    then raise exception 'Invalid performance order'; end if;
  if op ? 'song_map' then
    if op->'song_map'='null' then score:=score-'setlistSongMap';
    else
      perform chordmaster_private.mcp_validate_map(op->'song_map');
      score:=score||jsonb_build_object('setlistSongMap',op->'song_map');
    end if;
  end if;
  if op ? 'youtube_video_id' then
    if op->'youtube_video_id'='null' then score:=score#-'{references,band,url}';
    else
      if not chordmaster_private.mcp_text(op->'youtube_video_id',11) or op->>'youtube_video_id' !~ '^[a-zA-Z0-9_-]{11}$'
        then raise exception 'Invalid video'; end if;
      score:=score||jsonb_build_object('references',coalesce(score->'references','{}')||jsonb_build_object(
        'band',coalesce(score#>'{references,band}','{}')||jsonb_build_object('url','https://www.youtube.com/watch?v='||(op->>'youtube_video_id'))));
    end if;
  end if;
  if op ? 'capo' and op->'capo'<>'null' and (jsonb_typeof(op->'capo')<>'number' or op->>'capo' !~ '^([0-9]|1[0-2])$')
    then raise exception 'Invalid personal capo'; end if;
  if op ? 'changes' then
    patch:=chordmaster_private.mcp_patch(score,op->'changes'); score:=patch->'score';
  end if;
  after_values:=jsonb_build_object('section_order',coalesce(op->'section_order',doc.section_order),
    'song_map',score->'setlistSongMap','capo',coalesce(op->'capo',to_jsonb(doc.capo)),'reference',score#>'{references,band,url}');
  if prev=after_values and patch is null then raise exception 'No performance changes'; end if;
  prev:=jsonb_set(prev,'{section_order}',chordmaster_private.mcp_order_labels(score,doc.section_order));
  after_values:=jsonb_set(after_values,'{section_order}',chordmaster_private.mcp_order_labels(score,after_values->'section_order'));
  return jsonb_build_object('before',prev,'after',after_values,'order_ids',coalesce(op->'section_order',doc.section_order),'details',coalesce(patch->'details','[]'),
    'score',score,'version',doc.version,'set_capo',op ? 'capo');
end $$;

create or replace function chordmaster_private.mcp_preview_entries(entries jsonb) returns jsonb language sql immutable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('entry_id',e->'entry_id','title',e->'title',
    'key',coalesce(e->>'override_key',e->>'base_key'),'bpm',e->'bpm')
    || case when e ? 'performance' then jsonb_build_object('performance',(e->'performance')-array['score','version','set_capo','order_ids']) else '{}' end order by i),'[]'::jsonb)
  from jsonb_array_elements(entries) with ordinality t(e,i)
$$;

create or replace function chordmaster_private.mcp_plan(p_kind text,p jsonb,proposal uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare lib text; label text; previous_label text; library_kind text; existing jsonb:='[]'; merged jsonb; ops jsonb; op jsonb; k text; idx int:=0;
  src public.songs; e jsonb; loc int; dest int; snap jsonb; duplicates jsonb; matched int;
  item jsonb; batch jsonb:='[]'; patched jsonb; doc record; perf jsonb; copy_snapshot jsonb; copied public.setlists;
  settings jsonb; was_archived boolean; archived boolean:=false; old_project_id text; new_project_id text;
  previous_project_name text; project_name text; project_snap jsonb; project_record public.projects;
begin
  if p is null or octet_length(p::text)>290000 then raise exception 'Invalid proposal size'; end if;
  lib:=chordmaster_private.mcp_target(p_kind,p);
  if p_kind='edit_score' then
    if not chordmaster_private.mcp_keys(p,array['library_id','song_id','version','changes'],array['library_id','song_id','version','changes'])
      then raise exception 'Invalid score edit'; end if;
    select m.*,s.updated_at into doc from public.mcp_scores m join public.songs s on s.id=m.id
      where m.kind='library' and m.id=p->>'song_id' and m.library_id=lib;
    if not found or doc.version is distinct from p->>'version' then raise exception 'Proposal conflict: score changed'; end if;
    patched:=chordmaster_private.mcp_patch(doc.score,p->'changes');
    return jsonb_build_object('library_id',lib,'version',doc.version,'updated_at',doc.updated_at,
      'preview',jsonb_build_object('title',doc.score->>'title','song_id',doc.id,'details',patched->'details'));
  elsif p_kind='import_batch' then
    if not chordmaster_private.mcp_keys(p,array['library_id','items'],array['library_id','items'])
      or jsonb_typeof(p->'items')<>'array' or jsonb_array_length(p->'items') not between 1 and 12
      then raise exception 'Invalid score batch'; end if;
    for item in select value from jsonb_array_elements(p->'items') loop
      if not chordmaster_private.mcp_keys(item,array['score'],array['score','questions','source'])
        then raise exception 'Invalid batch item'; end if;
      e:=chordmaster_private.mcp_plan('import_score',item||jsonb_build_object('library_id',lib),proposal)->'preview';
      batch:=batch||jsonb_build_object('score',item->'score','questions',coalesce(item->'questions','[]'),
        'batch_duplicate',(select count(*)>1 from jsonb_array_elements(p->'items') t(v)
          where lower(btrim(v#>>'{score,title}'))=lower(btrim(item#>>'{score,title}'))),
        'source',e->'source','duplicates',e->'duplicates','title',e->'title');
    end loop;
    return jsonb_build_object('library_id',lib,'preview',jsonb_build_object('title',
      (batch#>>'{0,title}')||' · '||jsonb_array_length(batch),'items',batch));
  elsif p_kind='import_score' then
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
    if p ? 'source_setlist_id' then
      if not chordmaster_private.mcp_keys(p,array['library_id','name','source_setlist_id'],array['library_id','name','source_setlist_id','project_id'])
        or not chordmaster_private.mcp_text(p->'source_setlist_id',256) then raise exception 'Invalid copy request'; end if;
      select * into copied from public.setlists sl where sl.id=p->>'source_setlist_id' and sl.library_id=lib and not sl.archived;
      if not found or not public.can_write_setlist(copied.id) then raise exception 'Access denied'; end if;
      if (select count(*) from public.setlist_songs where setlist_id=copied.id)>500 then raise exception 'Setlist too large'; end if;
      copy_snapshot:=jsonb_build_array(copied.id,copied.updated_at,copied.ai_revision,copied.name,copied.display_mode);
      p:=(p-'source_setlist_id')||jsonb_build_object('songs','[]'::jsonb);
    end if;
    if not chordmaster_private.mcp_keys(p,array['library_id','name','songs'],array['library_id','name','songs','project_id'])
      or not chordmaster_private.mcp_text(p->'name',160) or jsonb_typeof(p->'songs')<>'array'
      or (p ? 'project_id' and not chordmaster_private.mcp_text(p->'project_id',256)) then raise exception 'Invalid new setlist'; end if;
    label:=btrim(p->>'name');
    new_project_id:=p->>'project_id';
    if exists(select from jsonb_array_elements(p->'songs') t(v)
       where not chordmaster_private.mcp_keys(v,array['song_id'],array['song_id','key','bpm'])) then raise exception 'Invalid new setlist song'; end if;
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
    elsif k='set_performance' then
      loc:=chordmaster_private.mcp_entry_position(merged,op->'entry_id');
      if not chordmaster_private.mcp_text(op->'entry_id',256) or (merged->loc) ? 'performance' then raise exception 'Invalid or repeated performance'; end if;
      perf:=chordmaster_private.mcp_performance(op,p->>'setlist_id');
      merged:=jsonb_set(merged,array[loc::text,'performance'],perf);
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
      if not chordmaster_private.mcp_keys(op,array['op','song_id','before_entry_id'],array['op','song_id','key','before_entry_id','bpm'])
        or not chordmaster_private.mcp_text(op->'song_id',256) or (op ? 'key' and not chordmaster_private.mcp_key(op->'key'))
        then raise exception 'Invalid song addition'; end if;
      if op ? 'bpm' and (jsonb_typeof(op->'bpm')<>'number' or op->>'bpm' !~ '^[0-9]{1,3}$' or (op->>'bpm')::numeric not between 20 and 400)
        then raise exception 'Invalid performance BPM'; end if;
      select * into src from public.songs where id=op->>'song_id' and library_id=lib and archived_at is null;
      if not found then raise exception 'Active song not found in this library'; end if;
      dest:=chordmaster_private.mcp_entry_position(merged,op->'before_entry_id');
      -- Stable server-created references allow exact previews to be recomputed at confirm.
      e:=jsonb_build_object('entry_id',md5(proposal::text||'/'||idx)::uuid,'song_id',src.id,'title',coalesce(src.content_json->>'title',src.title),
        'override_key',op->'key','base_key',coalesce(src.content_json->>'currentKey',src.content_json->>'originalKey'),
        'bpm',case when op ? 'bpm' then op->'bpm' when jsonb_typeof(src.content_json->'tempo')='number' then src.content_json->'tempo' end,
        'new',true,'signature',chordmaster_private.mcp_digest(jsonb_build_array(src.updated_at,src.content_json)));
      merged:=jsonb_insert(merged,array[dest::text],e);
    else raise exception 'Unknown setlist operation'; end if;
  end loop;
  if copied.id is not null then
    for doc in select t.id,t.song_id,t.override_json,s.updated_at,s.archived_at,s.library_id,s.title,
        coalesce(nullif(t.override_json->'songData','null'),s.content_json) data
      from public.setlist_songs t join public.songs s on s.id=t.song_id
      where t.setlist_id=copied.id order by t.order_index,t.id loop
      if doc.library_id is distinct from lib or doc.archived_at is not null then raise exception 'Unavailable source song'; end if;
      idx:=idx+1;
      merged:=merged||jsonb_build_object('entry_id',md5(proposal::text||'/'||idx)::uuid,'song_id',doc.song_id,
        'title',coalesce(doc.data->>'title',doc.title),'new',true,'override_key',doc.override_json->>'overrideKey',
        'base_key',coalesce(doc.data->>'currentKey',doc.data->>'originalKey'),
        'bpm',case when jsonb_typeof(doc.data->'tempo')='number' then doc.data->'tempo' end,
        'copy_entry',doc.id,'signature',chordmaster_private.mcp_digest(jsonb_build_array(doc.updated_at,doc.override_json,doc.data)));
    end loop;
  end if;
  if jsonb_array_length(merged)>500 then raise exception 'This setlist exceeds the 500-entry review limit'; end if;
  return (case when copied.id is not null then jsonb_build_object('copy_snapshot',copy_snapshot) else '{}'::jsonb end)
    || jsonb_build_object('library_id',lib,'snapshot',snap,'entries',merged,'before',existing,
    'project_id',new_project_id,'project_snapshot',project_snap,
    'preview',(case when copied.id is not null then jsonb_build_object('copied_from',copied.name) else '{}'::jsonb end)
      ||jsonb_build_object('name',label,'before_name',previous_label,'project',project_name,'before_project',previous_project_name,
      'archived',archived,'before_archived',was_archived,'before',chordmaster_private.mcp_preview_entries(existing),
      'after',chordmaster_private.mcp_preview_entries(merged)));
end $$;

create or replace function public.mcp_confirm(p_id uuid,p_score jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals; current_plan jsonb; lib text; target text; typ text; role_now text;
  e jsonb; pos int; override_data jsonb; src jsonb; saved_score jsonb; result jsonb;
  item jsonb; item_index int; ids jsonb:='[]'; perf jsonb; original jsonb; updated_score jsonb;
  reviewed jsonb; next_project text; removed jsonb; before_bpm jsonb; tempo_changed boolean;
begin
  d:=chordmaster_private.mcp_review(p_id);
  if d.status='confirmed' then return chordmaster_private.mcp_envelope(d); end if;
  lib:=d.plan->>'library_id';
  -- Same graph lock as setlist_songs' statement trigger; take it before
  -- entry/source row locks. One lock order across browser and MCP writers.
  if d.kind not in ('import_score','import_batch') then perform pg_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0)); end if;
  if d.kind in ('import_score','import_batch') then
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
  if d.kind='create_setlist' and d.payload ? 'source_setlist_id' then
    perform 1 from public.setlists where id=d.payload->>'source_setlist_id' and library_id=lib for share;
    perform 1 from public.setlist_songs where setlist_id=d.payload->>'source_setlist_id' order by id for share;
  end if;
  if d.kind='edit_score' then
    target:=d.payload->>'song_id';
    select content_json into strict original from public.songs where id=target and library_id=lib and archived_at is null for update;
  elsif d.kind='edit_setlist' then
    target:=d.setlist_id;
    perform 1 from public.setlists where id=target and library_id=lib for update;
    if not found then raise exception 'Proposal conflict: setlist unavailable'; end if;
    perform 1 from public.setlist_editor_assignments where setlist_id=target and user_id=auth.uid() for share;
    perform 1 from public.user_setlist_memberships where setlist_id=target and user_id=auth.uid() for share;
    perform 1 from public.user_project_memberships where project_id=(select project_id from public.setlists where id=target) and user_id=auth.uid() for share;
    perform 1 from public.setlist_songs where setlist_id=target order by id for update;
    perform 1 from public.user_setlist_capo_overrides where user_id=auth.uid()
      and setlist_song_id in (select id from public.setlist_songs where setlist_id=target) order by setlist_song_id for update;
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
  if d.kind not in ('import_score','import_batch') and p_score is not null then raise exception 'Unexpected score'; end if;
  if d.kind='edit_score' then
    typ:='song';
    updated_score:=chordmaster_private.mcp_patch(original,d.payload->'changes')->'score';
    update public.songs set content_json=updated_score,updated_by=auth.uid(),updated_at=clock_timestamp()
      where id=target and library_id=lib and archived_at is null and updated_at=(d.plan->>'updated_at')::timestamptz and content_json=original;
    if not found or (select content_json from public.songs where id=target and library_id=lib and archived_at is null) is distinct from updated_score
      then raise exception 'Proposal conflict: score verification failed'; end if;
  elsif d.kind='import_batch' then
    typ:='song';
    if jsonb_typeof(p_score) is distinct from 'array' or jsonb_array_length(p_score) not between 1 and jsonb_array_length(d.payload->'items')
      or exists(select from jsonb_array_elements(p_score) t(n) where jsonb_typeof(n)<>'number' or n::text !~ '^[0-9]{1,2}$')
      then raise exception 'Invalid batch selection'; end if;
    for item,item_index in select v,i::int-1 from jsonb_array_elements(d.payload->'items') with ordinality t(v,i) loop
      if not p_score @> jsonb_build_array(item_index) then continue; end if;
      target:=gen_random_uuid()::text;
      saved_score:=chordmaster_private.mcp_score_ids(item->'score');
      if item#>>'{source,kind}'='youtube' then
        saved_score:=saved_score||jsonb_build_object('references',jsonb_build_object('band',jsonb_build_object(
          'url','https://www.youtube.com/watch?v='||(item#>>'{source,youtube_video_id}'))));
      end if;
      insert into public.songs(id,library_id,title,content_json,created_by,updated_by)
        values(target,lib,saved_score->>'title',saved_score,auth.uid(),auth.uid());
      if (select content_json from public.songs where id=target and library_id=lib and archived_at is null) is distinct from saved_score
        then raise exception 'Score verification failed'; end if;
      ids:=ids||to_jsonb(target);
    end loop;
    if jsonb_array_length(ids)<>jsonb_array_length(p_score) then raise exception 'Invalid batch selection'; end if;
    target:=ids->>0;
  elsif d.kind='import_score' then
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
        values(target,lib,reviewed->>'name',next_project,coalesce(d.plan#>>'{copy_snapshot,4}','chord-fixed-key'),auth.uid(),auth.uid());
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
        if e ? 'copy_entry' then
          select jsonb_build_object('songData',coalesce(nullif(override_json->'songData','null'),src),
            'sectionOrder',coalesce(override_json->'sectionOrder',override_data->'sectionOrder'))
            into strict override_data from public.setlist_songs where id=e->>'copy_entry' and setlist_id=d.payload->>'source_setlist_id';
        elsif e->'bpm' is distinct from coalesce(src->'tempo','null') and e->'bpm'<>'null' then
          override_data:=jsonb_set(override_data,'{songData,tempo}',e->'bpm');
        end if;
        insert into public.setlist_songs(id,setlist_id,song_id,order_index,override_json)
          values(e->>'entry_id',target,e->>'song_id',pos,override_data || jsonb_strip_nulls(jsonb_build_object(
            'overrideKey',e->'override_key','expectedTeamRole',role_now)));
      else
        select v->'bpm' into before_bpm from jsonb_array_elements(d.plan->'before') t(v) where v->'entry_id'=e->'entry_id';
        tempo_changed:=before_bpm is distinct from e->'bpm';
        override_data:='{}'::jsonb;
        perf:=e->'performance';
        if perf is not null then
          src:=perf->'score';
          if tempo_changed then src:=chordmaster_private.apply_shared_setlist_song_settings(src,jsonb_build_object('tempo',e->'bpm')); end if;
          override_data:=jsonb_build_object('songData',src);
          if perf->'order_ids'<>'null' then
            override_data:=override_data||jsonb_build_object('sectionOrder',perf->'order_ids');
          end if;
          if perf->'set_capo'='true' then
            if perf#>'{after,capo}'='null' then
              delete from public.user_setlist_capo_overrides where user_id=auth.uid() and setlist_song_id=e->>'entry_id';
            else
              insert into public.user_setlist_capo_overrides(user_id,setlist_song_id,capo)
                values(auth.uid(),e->>'entry_id',(perf#>>'{after,capo}')::int)
                on conflict(user_id,setlist_song_id) do update set capo=excluded.capo,updated_at=clock_timestamp();
            end if;
          end if;
        elsif tempo_changed then
          select case when jsonb_typeof(t.override_json->'songData')='object' then t.override_json->'songData' else s.content_json end
            into strict src from public.setlist_songs t join public.songs s on s.id=t.song_id
            where t.setlist_id=target and t.id=e->>'entry_id';
          override_data:=jsonb_build_object('songData',chordmaster_private.apply_shared_setlist_song_settings(src,jsonb_build_object('tempo',e->'bpm')));
        end if;
        update public.setlist_songs set order_index=pos,
          override_json=(coalesce(override_json,'{}'::jsonb)-'overrideKey') || override_data || jsonb_strip_nulls(jsonb_build_object(
            'overrideKey',e->'override_key','expectedTeamRole',role_now))
          where setlist_id=target and id=e->>'entry_id' and (order_index is distinct from pos
            or (override_json->>'overrideKey') is distinct from (e->>'override_key') or tempo_changed or perf is not null);
        if perf is not null and not exists(select from public.mcp_scores m where m.kind='entry' and m.id=e->>'entry_id'
          and m.setlist_id=target and m.score=src and m.capo is not distinct from (perf#>>'{after,capo}')::int
          and coalesce(m.section_order,'null')=perf->'order_ids')
          then raise exception 'Performance verification failed'; end if;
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
  if d.kind='import_batch' then result:=result||jsonb_build_object('song_ids',ids); end if;
  update chordmaster_private.mcp_proposals set status='confirmed',receipt=result,payload=null,plan=null where id=d.id returning * into d;
  return chordmaster_private.mcp_envelope(d);
end $$;

revoke all on function chordmaster_private.mcp_validate_events(jsonb),chordmaster_private.mcp_validate_map(jsonb),
  chordmaster_private.mcp_validate_bar(jsonb,boolean),chordmaster_private.mcp_patch(jsonb,jsonb),
  chordmaster_private.mcp_order_labels(jsonb,jsonb),chordmaster_private.mcp_performance(jsonb,text) from public,anon,authenticated;

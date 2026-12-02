-- Direct guests already receive a referenced score via get_joined_setlists().
-- Resolve just one legacy entry when the ordinary songs SELECT does not see it.
-- The argument is an entry id, and an embedded arrangement always takes priority.
create function chordmaster_private.mcp_legacy_entry_score(entry_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select s.content_json from public.setlist_songs e
  join public.user_setlist_memberships m on m.setlist_id = e.setlist_id
  join public.songs s on s.id = e.song_id
  where e.id = entry_id and m.user_id = (select auth.uid())
    and nullif(e.override_json->'songData','null'::jsonb) is null
$$;
revoke all on function chordmaster_private.mcp_legacy_entry_score(text) from public, anon;
grant execute on function chordmaster_private.mcp_legacy_entry_score(text) to authenticated;

-- All joins evaluate the caller's existing RLS, including direct and project grants.
create view public.mcp_setlists with (security_invoker = true) as
select sl.id, sl.name, p.name as project, sl.archived, sl.updated_at, p.id as project_id
from public.setlists sl left join public.projects p on p.id = sl.project_id;

create view public.mcp_projects with (security_invoker = true) as
select p.id, p.name, p.archived, p.updated_at, l.id as library_id
from public.projects p left join public.libraries l on l.id = p.library_id;

-- A library song and each performance copy have distinct references. Even when
-- a shared entry references an original, its guest cannot browse the library.
create view public.mcp_songs with (security_invoker = true) as
select r.kind, r.id, r.setlist_id, r.setlist_name, r.order_index, r.archived,
  coalesce(r.score->>'title', r.title) as title,
  case when r.score->>'originalKeyUnspecified' is distinct from 'true'
    then r.score->>'originalKey' end as original_key,
  coalesce(r.override_key, r.score->>'currentKey', r.score->>'originalKey') as performance_key,
  r.score->>'currentKeyMode' as key_mode,
  r.score->'tempo' as bpm,
  case when r.score->>'timeSignatureUnspecified' is distinct from 'true'
    then r.score->>'timeSignature' end as time_signature,
  r.score->>'composer' as composer, r.score->>'lyricist' as lyricist,
  (with parts as (
     select coalesce(nullif(section->>'id',''), 'section-' || (ordinality-1)) as id,
       section->>'title' as title, ordinality as position
     from jsonb_array_elements(case when jsonb_typeof(r.score->'sections') = 'array'
       then r.score->'sections' else '[]'::jsonb end) with ordinality s(section, ordinality)
   )
   select case when jsonb_typeof(r.section_order) = 'array' and r.section_order <> '[]'::jsonb
     then (select coalesce(jsonb_agg(parts.title order by sequence.ordinality),'[]'::jsonb)
       from jsonb_array_elements_text(r.section_order) with ordinality sequence(id, ordinality)
       join parts on parts.id = sequence.id)
     else (select coalesce(jsonb_agg(title order by position),'[]'::jsonb) from parts)
   end) as sections
from (
  select 'library'::text as kind, s.id, null::text as setlist_id, null::text as setlist_name,
    null::integer as order_index, s.archived_at is not null as archived,
    s.content_json as score, s.title, null::text as override_key, null::jsonb as section_order
  from public.songs s join public.libraries l on l.id = s.library_id
  union all
  select 'entry', e.id, sl.id, sl.name, e.order_index, sl.archived,
    coalesce(nullif(e.override_json->'songData','null'::jsonb),s.content_json,
      chordmaster_private.mcp_legacy_entry_score(e.id)),
    s.title, e.override_json->>'overrideKey', e.override_json->'sectionOrder'
  from public.setlist_songs e join public.setlists sl on sl.id = e.setlist_id
  left join public.songs s on s.id = e.song_id
) r;

revoke all on public.mcp_setlists, public.mcp_projects, public.mcp_songs from public, anon, authenticated;
grant select on public.mcp_setlists, public.mcp_projects, public.mcp_songs to authenticated;

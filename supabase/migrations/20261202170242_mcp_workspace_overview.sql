-- One row per visible project or setlist so overview pages stay bounded.
-- The caller's policies also govern the joined library and project metadata.
create view public.mcp_workspace_overview with (security_invoker = true) as
select 'project'::text as kind, p.id, p.name, p.archived, p.updated_at,
  l.id as library_id, l.name as library_name, l.kind as library_kind,
  p.id as project_id, p.name as project_name, p.archived as project_archived,
  'assigned'::text as project_state
from public.projects p
left join public.libraries l on l.id=p.library_id
union all
select 'setlist'::text, sl.id, sl.name, sl.archived, sl.updated_at,
  l.id, l.name, l.kind, p.id, p.name, p.archived,
  case when sl.project_id is null then 'unassigned'
    when p.id is null then 'unavailable' else 'assigned' end
from public.setlists sl
left join public.projects p on p.id=sl.project_id and p.library_id=sl.library_id
left join public.libraries l on l.id=sl.library_id;

revoke all on public.mcp_workspace_overview from public, anon, authenticated;
grant select on public.mcp_workspace_overview to authenticated;

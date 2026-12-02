-- OAuth scopes authorize proposals. Ownership and team roles authorize each destination.
create or replace function chordmaster_private.mcp_write_enabled(p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select p_actor=auth.uid() and (
    chordmaster_private.mcp_is_pilot(p_actor) or exists (
      select from public.library_members m where m.user_id=p_actor and m.role in ('owner','admin')
        and chordmaster_private.mcp_can_manage_library(m.library_id)
    )
  )
$$;

create or replace function chordmaster_private.mcp_active(d chordmaster_private.mcp_proposals)
returns void language plpgsql set search_path='' as $$
begin
  if d.expires_at<=now() then raise exception 'Proposal expired'; end if;
  if d.status<>'pending' then raise exception 'Proposal no longer pending'; end if;

  -- Match the library-before-member lock order used by normal library role updates.
  perform 1 from public.libraries where id=d.library_id for share;
  perform 1 from public.library_members where library_id=d.library_id and user_id=d.user_id for share;
  perform 1 from chordmaster_private.mcp_connections where user_id=d.user_id and session_id=d.creator_session for share;
  perform 1 from chordmaster_private.mcp_write_users where user_id=d.user_id for share;

  if not chordmaster_private.mcp_can_apply_connection(d.user_id,d.creator_session,chordmaster_private.mcp_scope(d.kind))
    then raise exception 'Access denied: AI connection is no longer authorized'; end if;
  -- Recheck this destination after locking it. Roles in other libraries do not grant access here.
  if not chordmaster_private.mcp_may_read(d) then raise exception 'Proposal unavailable'; end if;
end $$;

-- An expected library is an assertion about the resolved destination. Keep it
-- in the request hash, while existing previews and confirms use the same payload.
create or replace function public.mcp_propose(p_kind text,p_payload jsonb,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d chordmaster_private.mcp_proposals; sid text:=auth.jwt()->>'session_id';
  h text; new_id uuid:=gen_random_uuid(); new_plan jsonb; payload jsonb:=p_payload;
  edit_existing boolean:=p_kind in ('edit_setlist','edit_project'); target_library text;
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
  if (select count(*) from chordmaster_private.mcp_proposals where user_id=auth.uid() and created_at>now()-interval '1 day')>=100
    then raise exception 'Daily proposal limit reached'; end if;

  if edit_existing then payload:=p_payload-'library_id'; end if;
  new_plan:=chordmaster_private.mcp_plan(p_kind,payload,new_id);
  target_library:=new_plan->>'library_id';
  if edit_existing then
    if p_payload ? 'library_id' then
      if not chordmaster_private.mcp_text(p_payload->'library_id',256)
        or (p_payload->>'library_id') is distinct from target_library
        then raise exception 'Proposal destination does not match the expected library'; end if;
    elsif chordmaster_private.mcp_has_team_access(auth.uid(),target_library) and exists (
      select from public.library_members m where m.user_id=auth.uid() and m.library_id<>target_library
        and m.role in ('owner','admin') and chordmaster_private.mcp_has_team_access(auth.uid(),m.library_id)
    ) then raise exception 'Proposal library required'; end if;
  end if;

  insert into chordmaster_private.mcp_proposals(id,user_id,request_id,creator_session,kind,request_hash,payload,plan,
    title,library_id,setlist_id,project_id,requires_full_writer)
    values(new_id,auth.uid(),p_request_id,sid,p_kind,h,payload,new_plan,
      coalesce(new_plan#>>'{preview,title}',new_plan#>>'{preview,name}'),target_library,payload->>'setlist_id',
      case when p_kind='edit_project' then payload->>'project_id' end,
      p_kind='edit_setlist' and chordmaster_private.mcp_requires_full_writer(payload)) returning * into d;
  return chordmaster_private.mcp_envelope(d);
end $$;

-- Resolve destination metadata from the current visible library, including for existing drafts.
create or replace function chordmaster_private.mcp_envelope(d chordmaster_private.mcp_proposals)
returns jsonb language sql stable set search_path='' as $$
  select chordmaster_private.mcp_summary(d) || jsonb_build_object('preview',case
    when d.status='pending' and d.expires_at>now() then
      ((d.plan->'preview') - array['library_id','library_kind','library_name'])
      || coalesce((select jsonb_build_object('library_id',l.id,'library_kind',l.kind,'library_name',l.name)
        from public.libraries l where l.id=d.library_id and public.can_read_library(l.id)), '{}'::jsonb)
      || case when d.kind='import_score' then jsonb_build_object('score',d.payload->'score',
        'questions',coalesce(d.payload->'questions','[]'::jsonb)) else '{}'::jsonb end
    end)
$$;

-- A direct setlist or project guest still sees the resources shared with them.
-- Use the joined library row so caller RLS also applies to its ID, name and kind.
create or replace view public.mcp_setlists with (security_invoker = true) as
select sl.id, sl.name, p.name as project, sl.archived, sl.updated_at, p.id as project_id,
  l.id as library_id, l.name as library_name, l.kind as library_kind
from public.setlists sl
left join public.projects p on p.id = sl.project_id
left join public.libraries l on l.id = sl.library_id;

create or replace view public.mcp_projects with (security_invoker = true) as
select p.id, p.name, p.archived, p.updated_at, l.id as library_id,
  l.name as library_name, l.kind as library_kind
from public.projects p left join public.libraries l on l.id = p.library_id;

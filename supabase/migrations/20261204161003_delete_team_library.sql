-- Snapshot and release are one transaction. Share links and invitations are
-- removed with the team, while per-account handwriting and other libraries
-- retain their own independent data. Receipts are accessible only to a DBA.
create table chordmaster_private.deleted_team_backups (
  receipt uuid primary key default gen_random_uuid(),
  library_id text not null, deleted_by uuid not null, snapshot jsonb not null,
  revision text not null, deleted_at timestamptz not null default now(), restored_at timestamptz,
  backend_pid integer not null default pg_backend_pid(), transaction_id bigint not null default txid_current()
);
create unique index deleted_team_live_receipt on chordmaster_private.deleted_team_backups(library_id) where restored_at is null;
alter table chordmaster_private.deleted_team_backups enable row level security;
revoke all on chordmaster_private.deleted_team_backups from public,anon,authenticated,service_role;

create or replace function chordmaster_private.confirmed_team_deletion(p_library_id text,p_owner uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select coalesce(p_owner=auth.uid(),false) and exists(select 1 from chordmaster_private.deleted_team_backups b
    where b.library_id=p_library_id and b.deleted_by=p_owner and b.restored_at is null
      and b.backend_pid=pg_backend_pid() and b.transaction_id=txid_current())
$$;

-- Reserve the old tenant ID. A browser retry cannot recreate a deleted team.
create function chordmaster_private.reserve_deleted_team_id() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from chordmaster_private.deleted_team_backups where library_id=new.id and restored_at is null) then
    raise exception 'This team identifier is reserved' using errcode='23505';
  end if;
  return new;
end $$;
revoke all on function chordmaster_private.reserve_deleted_team_id() from public,anon,authenticated;
create trigger reserve_deleted_team_id before insert on public.libraries for each row execute function chordmaster_private.reserve_deleted_team_id();

create function chordmaster_private.team_deletion_snapshot(p_library_id text)
returns jsonb language sql stable security invoker set search_path='' set timezone='UTC' as $$
  with lists as (select id from public.setlists where library_id=p_library_id),
    projects as (select id from public.projects where library_id=p_library_id),
    songs as (select id from public.songs where library_id=p_library_id),
    bundles as (select id from public.song_share_bundles where library_id=p_library_id),
    entries as (select id from public.setlist_songs where setlist_id in(select id from lists)),
    share_resources as (
      select 'setlist' kind,id from lists union all select 'project',id from projects
      union all select wt.resource_type,wt.resource_id from chordmaster_private.workspace_trash wt
      where wt.library_id=p_library_id and wt.resource_type in ('setlist','project')
      and not exists(select 1 from public.setlists s where wt.resource_type='setlist' and s.id=wt.resource_id and s.library_id<>p_library_id)
      and not exists(select 1 from public.projects p where wt.resource_type='project' and p.id=wt.resource_id and p.library_id<>p_library_id)
    )
  select jsonb_build_object(
    'libraries', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.libraries r where id=p_library_id),'[]'::jsonb),
    'library_members', coalesce((select jsonb_agg(to_jsonb(r) order by r.user_id)
      from public.library_members r where library_id=p_library_id),'[]'::jsonb),
    'projects', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.projects r where library_id=p_library_id),'[]'::jsonb),
    'songs', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.songs r where library_id=p_library_id),'[]'::jsonb),
    'setlists', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.setlists r where library_id=p_library_id),'[]'::jsonb),
    'setlist_songs', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.setlist_songs r where setlist_id in(select id from lists)),'[]'::jsonb),
    'user_project_memberships', coalesce((select jsonb_agg(to_jsonb(r) order by r.project_id,r.user_id)
      from public.user_project_memberships r where project_id in(select id from projects)),'[]'::jsonb),
    'user_setlist_memberships', coalesce((select jsonb_agg(to_jsonb(r) order by r.setlist_id,r.user_id)
      from public.user_setlist_memberships r where setlist_id in(select id from lists)),'[]'::jsonb),
    'user_setlist_capo_overrides', coalesce((select jsonb_agg(to_jsonb(r) order by r.setlist_song_id,r.user_id)
      from public.user_setlist_capo_overrides r where setlist_song_id in(select id from entries)),'[]'::jsonb),
    'team_invites', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.team_invites r where library_id=p_library_id),'[]'::jsonb),
    'song_share_bundles', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.song_share_bundles r where library_id=p_library_id),'[]'::jsonb),
    'song_share_bundle_items', coalesce((select jsonb_agg(to_jsonb(r) order by r.bundle_id,r.song_id)
      from public.song_share_bundle_items r where bundle_id in(select id from bundles)),'[]'::jsonb),
    'song_share_imports', coalesce((select jsonb_agg(to_jsonb(r) order by r.imported_song_id)
      from public.song_share_imports r where imported_song_id in(select id from songs)),'[]'::jsonb),
    'setlist_editor_assignments', coalesce((select jsonb_agg(to_jsonb(r) order by r.setlist_id,r.user_id)
      from public.setlist_editor_assignments r where library_id=p_library_id),'[]'::jsonb),
    'team_song_imports', coalesce((select jsonb_agg(to_jsonb(r) order by r.team_song_id,r.source_song_id)
      from public.team_song_imports r where team_library_id=p_library_id),'[]'::jsonb),
    'song_library_preferences', coalesce((select jsonb_agg(to_jsonb(r) order by r.user_id,r.song_id)
      from public.song_library_preferences r where library_id=p_library_id),'[]'::jsonb),
    'notifications', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.notifications r where (resource_type,resource_id) in(select kind,id from share_resources
      union all select 'team',id::text from public.team_invites where library_id=p_library_id union all select 'team',p_library_id)),'[]'::jsonb),
    'share_links', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.share_links r where (resource_type,resource_id) in(select kind,id from share_resources
      union all select 'song',id from songs union all select 'song_bundle',id from bundles)),'[]'::jsonb),
    'setlist_source_sync_history', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.setlist_source_sync_history r where library_id=p_library_id),'[]'::jsonb),
    'team_song_legacy_title_cleanup_log', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from public.team_song_legacy_title_cleanup_log r where library_id=p_library_id),'[]'::jsonb),
    'workspace_trash', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from chordmaster_private.workspace_trash r where library_id=p_library_id),'[]'::jsonb),
    'setlist_entry_performance', coalesce((select jsonb_agg(to_jsonb(r) order by r.entry_id)
      from chordmaster_private.setlist_entry_performance r where entry_id in(select id from entries)),'[]'::jsonb),
    'mcp_proposals', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from chordmaster_private.mcp_proposals r where library_id=p_library_id),'[]'::jsonb),
    'team_test_access_history', coalesce((select jsonb_agg(to_jsonb(r) order by r.id)
      from chordmaster_private.team_test_access_history r where library_id=p_library_id),'[]'::jsonb),
    'team_test_workspaces', coalesce((select jsonb_agg(to_jsonb(r) order by r.user_id)
      from chordmaster_private.team_test_workspaces r where library_id=p_library_id),'[]'::jsonb)
  )
$$;

-- A self-hosted installation can have additional extensions referencing core
-- tables. Inspect their actual FK rows and abort before a cascade/SET NULL can
-- touch an unbacked record. Composite FKs use their original key order.
create function chordmaster_private.additional_team_references()
returns table(child_table regclass,parent_table regclass,parent_key text,join_clause text)
language sql stable security invoker set search_path='' as $$
  with known_edges(child,columns,parent,target_columns) as (values
    ('public.library_members'::regclass,'library_id','public.libraries'::regclass,'id'),('public.songs','library_id','public.libraries','id'),('public.setlists','library_id','public.libraries','id'),
    ('public.setlists','project_id','public.projects','id'),('public.setlist_songs','setlist_id','public.setlists','id'),('public.setlist_songs','song_id','public.songs','id'),
    ('public.user_setlist_memberships','setlist_id','public.setlists','id'),('public.user_setlist_capo_overrides','setlist_song_id','public.setlist_songs','id'),
    ('public.team_invites','library_id','public.libraries','id'),('public.projects','library_id','public.libraries','id'),('public.user_project_memberships','project_id','public.projects','id'),
    ('public.song_share_bundles','library_id','public.libraries','id'),('public.song_share_bundle_items','bundle_id','public.song_share_bundles','id'),('public.song_share_bundle_items','song_id','public.songs','id'),
    ('public.song_share_imports','imported_song_id','public.songs','id'),('public.setlist_editor_assignments','library_id,user_id','public.library_members','library_id,user_id'),
    ('public.setlist_editor_assignments','setlist_id,library_id','public.setlists','id,library_id'),('public.team_song_imports','team_library_id','public.libraries','id'),
    ('public.team_song_imports','team_song_id','public.songs','id'),('public.setlist_source_sync_history','library_id','public.libraries','id'),
    ('chordmaster_private.workspace_trash','library_id','public.libraries','id'),('public.song_library_preferences','library_id','public.libraries','id'),
    ('public.song_library_preferences','song_id','public.songs','id'),('chordmaster_private.setlist_entry_performance','entry_id','public.setlist_songs','id'),
    ('chordmaster_private.team_test_access_history','library_id','public.libraries','id'),
    ('chordmaster_private.team_test_workspaces','library_id','public.libraries','id'),('chordmaster_private.team_test_workspaces','test_library_id','public.libraries','id')
  ), fks as (
    select fk.conrelid as child,fk.confrelid as parent,pc.relname,keys.columns,keys.target_columns,keys.join_clause
    from pg_constraint fk join pg_class pc on pc.oid=fk.confrelid
    cross join lateral (select string_agg(ca.attname,',' order by k.n) as columns,
      string_agg(pa.attname,',' order by k.n) as target_columns,
      string_agg(format('c.%I = p.%I',ca.attname,pa.attname),' and ' order by k.n) as join_clause
      from unnest(fk.conkey,fk.confkey) with ordinality k(cnum,pnum,n)
      join pg_attribute ca on ca.attrelid=fk.conrelid and ca.attnum=k.cnum
      join pg_attribute pa on pa.attrelid=fk.confrelid and pa.attnum=k.pnum) keys
    where fk.contype='f' and fk.confrelid=any(array[
      'public.libraries'::regclass,'public.library_members','public.songs','public.setlists','public.projects','public.setlist_songs',
      'public.user_project_memberships','public.user_setlist_memberships','public.user_setlist_capo_overrides','public.team_invites',
      'public.song_share_bundles','public.song_share_bundle_items','public.song_share_imports','public.setlist_editor_assignments',
      'public.team_song_imports','public.song_library_preferences','public.notifications','public.share_links','public.setlist_source_sync_history',
      'public.team_song_legacy_title_cleanup_log','chordmaster_private.workspace_trash','chordmaster_private.setlist_entry_performance',
      'chordmaster_private.mcp_proposals','chordmaster_private.team_test_workspaces','chordmaster_private.team_test_access_history'])
  ) select f.child::regclass,f.parent::regclass,f.relname::text,f.join_clause from fks f
    where not exists(select 1 from known_edges k where k.child=f.child and k.columns=f.columns and k.parent=f.parent and k.target_columns=f.target_columns)
$$;
create function chordmaster_private.has_additional_team_reference(p_snapshot jsonb)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare fk record; linked boolean;
begin
  for fk in select * from chordmaster_private.additional_team_references() loop
    if jsonb_array_length(p_snapshot->fk.parent_key)>0 then
      execute format('select exists(select 1 from %s c join jsonb_populate_recordset(null::%s,$1) p on %s)',
        fk.child_table,fk.parent_table,fk.join_clause) into linked using p_snapshot->fk.parent_key;
      if linked then return true; end if;
    end if;
  end loop;
  return false;
end $$;

create function chordmaster_private.team_deletion_blockers(p_library_id text,p_snapshot jsonb)
returns jsonb language sql stable security invoker set search_path='' as $$
  with songs as (select id from public.songs where library_id=p_library_id),
    projects as (select id from public.projects where library_id=p_library_id),
    entries as (select e.id from public.setlist_songs e join public.setlists s on s.id=e.setlist_id and s.library_id=p_library_id),
    issues as (
      select 'test_workspace' code where exists(select 1 from chordmaster_private.team_test_workspaces where test_library_id=p_library_id)
      union all select 'external_setlist' where exists(select 1 from public.setlist_songs e join public.setlists s on s.id=e.setlist_id
        where e.song_id in(select id from songs) and s.library_id<>p_library_id)
      union all select 'external_bundle' where exists(select 1 from public.song_share_bundle_items i join public.song_share_bundles b on b.id=i.bundle_id
        where i.song_id in(select id from songs) and b.library_id<>p_library_id)
      union all select 'external_import' where exists(select 1 from public.team_song_imports i where
        (i.source_library_id=p_library_id or i.source_song_id in(select id from songs) or i.team_song_id in(select id from songs)) and i.team_library_id<>p_library_id)
        or exists(select 1 from public.song_share_imports where source_song_id in(select id from songs) and imported_song_id not in(select id from songs))
      union all select 'external_project' where exists(select 1 from public.setlists s where s.project_id in(select id from projects) and s.library_id<>p_library_id)
      union all select 'external_reference' where chordmaster_private.has_additional_team_reference(p_snapshot) or exists(select 1 from public.song_library_preferences p where p.song_id in(select id from songs) and p.library_id<>p_library_id)
        or exists(select 1 from chordmaster_private.workspace_trash wt join public.share_links link
          on link.resource_type=wt.resource_type and link.resource_id=wt.resource_id
          where wt.library_id=p_library_id and (exists(select 1 from public.projects p where wt.resource_type='project' and p.id=wt.resource_id and p.library_id<>p_library_id)
             or exists(select 1 from public.setlists s where wt.resource_type='setlist' and s.id=wt.resource_id and s.library_id<>p_library_id)))
        or exists(select 1 from public.setlist_source_sync_history h where h.library_id<>p_library_id and
          (h.song_id in(select id from songs) or h.setlist_song_id in(select id from entries)))
    ) select coalesce(jsonb_agg(code order by code),'[]'::jsonb) from issues
$$;

create function chordmaster_private.team_deletion_revision(p_snapshot jsonb)
returns text language sql immutable security invoker set search_path='' return encode(sha256(convert_to(p_snapshot::text,'UTF8')),'hex');

create function chordmaster_private.get_team_deletion_preview(p_library_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare snap jsonb;
begin
  if not exists(select 1 from public.libraries l where l.id=p_library_id and l.kind='team' and public.is_library_owner(l.id)) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  snap:=chordmaster_private.team_deletion_snapshot(p_library_id);
  return jsonb_build_object('name',snap#>>'{libraries,0,name}','ownerUserId',snap#>>'{libraries,0,owner_user_id}',
    'revision',chordmaster_private.team_deletion_revision(snap),'songCount',jsonb_array_length(snap->'songs'),
    'projectCount',jsonb_array_length(snap->'projects'),'setlistCount',jsonb_array_length(snap->'setlists'),
    'memberCount',jsonb_array_length(snap->'library_members')-jsonb_array_length(snap->'team_test_workspaces'),
    'blockers',chordmaster_private.team_deletion_blockers(p_library_id,snap));
end $$;

-- During a rare permanent deletion, freeze the graph against both normal RPCs
-- and writes by old clients, including non-FK notification, share and import
-- tables. Readers continue. All approved statements recheck the same snapshot.
create function chordmaster_private.lock_team_deletion_graph()
returns void language plpgsql volatile security invoker set search_path='' as $$
declare extra regclass;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('chordmaster:song-reference-graph:v1',0)) then
    raise exception 'A workspace write is in progress; refresh the preview and retry' using errcode='40001';
  end if;
  lock table public.libraries,public.library_members,public.projects,public.songs,public.setlists,public.setlist_songs,
    public.user_project_memberships,public.user_setlist_memberships,public.user_setlist_capo_overrides,
    public.team_invites,public.song_share_bundles,public.song_share_bundle_items,public.song_share_imports,
    public.setlist_editor_assignments,public.team_song_imports,public.song_library_preferences,public.notifications,
    public.share_links,public.setlist_source_sync_history,public.team_song_legacy_title_cleanup_log,
    chordmaster_private.workspace_trash,chordmaster_private.setlist_entry_performance,chordmaster_private.mcp_proposals,
    chordmaster_private.team_test_workspaces,chordmaster_private.team_test_access_history in share row exclusive mode nowait;
  for extra in select distinct child_table from chordmaster_private.additional_team_references() order by child_table loop
    execute format('lock table %s in share row exclusive mode nowait',extra);
  end loop;
exception when lock_not_available then
  raise exception 'A workspace write is in progress; refresh the preview and retry' using errcode='40001';
end $$;

create function chordmaster_private.delete_team_library(p_library_id text,p_expected_owner_id uuid,p_confirmed_name text,p_expected_revision text)
returns uuid language plpgsql volatile security definer set search_path='' as $$
declare team public.libraries; snap jsonb; receipt_id uuid; issues jsonb;
begin
  -- Reject unprivileged requests before taking locks that pause library writes.
  if not exists(select 1 from public.libraries l where l.id=p_library_id and l.kind='team' and public.is_library_owner(l.id)) then
    raise exception 'Access denied' using errcode='42501';
  end if;
  select l.* into team from public.libraries l where l.id=p_library_id;
  if team.owner_user_id is distinct from p_expected_owner_id then raise exception 'Team owner changed' using errcode='40001'; end if;
  if p_confirmed_name is distinct from team.name or nullif(p_expected_revision,'') is null then
    raise exception 'The current full team name and a preview are required' using errcode='22023';
  end if;
  snap:=chordmaster_private.team_deletion_snapshot(p_library_id);
  issues:=chordmaster_private.team_deletion_blockers(p_library_id,snap);
  if issues<>'[]'::jsonb then raise exception 'Team deletion blocked' using errcode='P0001',detail=issues::text; end if;
  if chordmaster_private.team_deletion_revision(snap)<>p_expected_revision then raise exception 'Team has changed' using errcode='40001'; end if;

  perform chordmaster_private.lock_team_deletion_graph();
  team:=chordmaster_private.lock_owned_team(p_library_id);
  if team.owner_user_id is distinct from p_expected_owner_id then raise exception 'Team owner changed' using errcode='40001'; end if;
  if p_confirmed_name is distinct from team.name or nullif(p_expected_revision,'') is null then
    raise exception 'The current full team name and a preview are required' using errcode='22023';
  end if;
  snap:=chordmaster_private.team_deletion_snapshot(p_library_id);
  issues:=chordmaster_private.team_deletion_blockers(p_library_id,snap);
  if issues<>'[]'::jsonb then raise exception 'Team deletion blocked' using errcode='P0001',detail=issues::text; end if;
  if chordmaster_private.team_deletion_revision(snap)<>p_expected_revision then raise exception 'Team has changed' using errcode='40001'; end if;
  insert into chordmaster_private.deleted_team_backups(library_id,deleted_by,snapshot,revision)
    values(team.id,auth.uid(),snap,p_expected_revision) returning receipt into receipt_id;

  -- These relations store historical or polymorphic IDs without cascade FKs.
  delete from public.share_links where id in(select (r->>'id')::uuid from jsonb_array_elements(snap->'share_links') r);
  delete from public.notifications where id in(select (r->>'id')::uuid from jsonb_array_elements(snap->'notifications') r);
  delete from public.setlist_source_sync_history where library_id=team.id;
  delete from public.team_song_legacy_title_cleanup_log where library_id=team.id;
  delete from chordmaster_private.mcp_proposals where library_id=team.id;
  delete from public.libraries where id=team.id;
  return receipt_id;
end $$;
create function public.get_team_deletion_preview(p_library_id text)
returns jsonb language sql stable security invoker set search_path=''
return chordmaster_private.get_team_deletion_preview(p_library_id);
create function public.delete_team_library(p_library_id text,p_expected_owner_id uuid,p_confirmed_name text,p_expected_revision text)
returns uuid language sql volatile security invoker set search_path=''
return chordmaster_private.delete_team_library(p_library_id,p_expected_owner_id,p_confirmed_name,p_expected_revision);

revoke all on function chordmaster_private.additional_team_references(),chordmaster_private.has_additional_team_reference(jsonb),
 chordmaster_private.team_deletion_snapshot(text),chordmaster_private.team_deletion_blockers(text,jsonb),
 chordmaster_private.team_deletion_revision(jsonb),chordmaster_private.lock_team_deletion_graph() from public,anon,authenticated,service_role;
revoke all on function public.get_team_deletion_preview(text),chordmaster_private.get_team_deletion_preview(text),
 public.delete_team_library(text,uuid,text,text),chordmaster_private.delete_team_library(text,uuid,text,text) from public,anon;
grant execute on function public.get_team_deletion_preview(text),chordmaster_private.get_team_deletion_preview(text),
 public.delete_team_library(text,uuid,text,text),chordmaster_private.delete_team_library(text,uuid,text,text) to authenticated;
-- Recovery is an operator action, never a client RPC. Keep FK/check/unique
-- constraints active. Bypass only these computed INSERT fields while a verified
-- backup supplies the exact historical source baseline and score timestamps.
create function chordmaster_private.restore_deleted_team(p_receipt uuid)
returns void language plpgsql volatile security invoker set search_path='' set timezone='UTC' as $$
declare backup chordmaster_private.deleted_team_backups;
  expected jsonb; actual jsonb; row_data jsonb; restore_table regclass; table_key text;
  activated_at timestamptz:=now();
begin
  if auth.uid() is not null then raise exception 'A database operator session is required' using errcode='42501'; end if;
  perform chordmaster_private.lock_team_deletion_graph();
  select * into backup from chordmaster_private.deleted_team_backups where receipt=p_receipt and restored_at is null for update;
  if not found then raise exception 'Missing or previously restored receipt'; end if;
  if exists(select 1 from public.libraries where id=backup.library_id) then raise exception 'Team identity already in use'; end if;
  expected:=backup.snapshot;
  if chordmaster_private.team_deletion_revision(expected) is distinct from backup.revision then raise exception 'Inconsistent backup checksum'; end if;
  -- An explicit team recovery restores named members and appointments. Previously
  -- distributed invitation secrets stay invalid and must be reissued by the owner.
  expected:=jsonb_set(expected,'{share_links}',coalesce((select jsonb_agg(case when r->>'revoked_at' is null
    then jsonb_set(r,'{revoked_at}',to_jsonb(activated_at)) else r end order by r->>'id')
    from jsonb_array_elements(expected->'share_links') r),'[]'));
  expected:=jsonb_set(expected,'{team_invites}',coalesce((select jsonb_agg(case when r->>'accepted_at' is null and r->>'revoked_at' is null
    then jsonb_set(r,'{revoked_at}',to_jsonb(activated_at)) else r end order by r->>'id')
    from jsonb_array_elements(expected->'team_invites') r),'[]'));
  update chordmaster_private.deleted_team_backups set restored_at=activated_at where receipt=backup.receipt;

  -- An old invitation may belong to a resource already in workspace_trash.
  -- Every link above is revoked; preserve these historical records as well.
  alter table public.share_links disable trigger share_links_resource_exists;
  alter table public.setlist_songs disable trigger aa_capture_setlist_source_baseline;
  alter table public.setlist_songs disable trigger zz_capture_setlist_source_baseline;
  alter table public.setlist_songs disable trigger zzz_track_setlist_score_modified_time;

  foreach restore_table in array array[
    'public.libraries'::regclass,'public.library_members','public.projects','public.songs','public.setlists','public.setlist_songs',
    'public.user_project_memberships','public.user_setlist_memberships','public.user_setlist_capo_overrides','public.team_invites',
    'public.song_share_bundles','public.song_share_bundle_items','public.song_share_imports','public.setlist_editor_assignments',
    'public.team_song_imports','public.song_library_preferences','public.notifications','public.share_links','public.setlist_source_sync_history',
    'public.team_song_legacy_title_cleanup_log','chordmaster_private.workspace_trash','chordmaster_private.setlist_entry_performance',
    'chordmaster_private.mcp_proposals','chordmaster_private.team_test_access_history'
  ] loop
    select relname into table_key from pg_class where oid=restore_table;
    if jsonb_array_length(expected->table_key)>0 then
      execute format('insert into %s select * from jsonb_populate_recordset(null::%s,$1)',restore_table,restore_table) using expected->table_key;
    end if;
  end loop;
  alter table public.share_links enable trigger share_links_resource_exists;
  alter table public.setlist_songs enable trigger aa_capture_setlist_source_baseline;
  alter table public.setlist_songs enable trigger zz_capture_setlist_source_baseline;
  alter table public.setlist_songs enable trigger zzz_track_setlist_score_modified_time;
  for row_data in select value from jsonb_array_elements(expected->'team_test_workspaces') loop
    perform chordmaster_private.restore_team_test_designation(backup.library_id,(row_data->>'user_id')::uuid,
      row_data->>'test_library_id',(row_data->>'designated_at')::timestamptz);
  end loop;
  actual:=chordmaster_private.team_deletion_snapshot(backup.library_id);
  if actual is distinct from expected then
    raise exception 'Restored team did not match the backup; recovery rolled back';
  end if;
end $$;
revoke all on function chordmaster_private.restore_deleted_team(uuid) from public,anon,authenticated,service_role;

notify pgrst, 'reload schema';

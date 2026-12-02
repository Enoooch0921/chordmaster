-- Keep designated local/legacy pilot access separate from normal team roles.
create table chordmaster_private.mcp_write_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table chordmaster_private.mcp_service_config (
  singleton boolean primary key default true check (singleton),
  connection_key bytea not null check (octet_length(connection_key)=32)
);
create table chordmaster_private.mcp_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  client_id text not null,
  client_name text not null,
  scopes text[] not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique(user_id, session_id)
);
alter table chordmaster_private.mcp_connections enable row level security;
alter table chordmaster_private.mcp_write_users enable row level security;
alter table chordmaster_private.mcp_service_config enable row level security;
revoke all on chordmaster_private.mcp_connections, chordmaster_private.mcp_write_users,
  chordmaster_private.mcp_service_config from public, anon, authenticated, service_role;

create function chordmaster_private.mcp_is_pilot(p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select p_actor=auth.uid() and exists (
    select from chordmaster_private.mcp_write_users where user_id=p_actor
  )
$$;

create function chordmaster_private.mcp_has_team_access(p_actor uuid,p_library_id text)
returns boolean language sql stable set search_path='' as $$
  select p_actor=auth.uid() and exists (
    select from public.library_members m join public.libraries l on l.id=m.library_id
    where m.user_id=p_actor and l.id=p_library_id and l.kind='team'
      and (m.role='admin' or (m.role='owner' and l.owner_user_id=p_actor))
  )
$$;

create function chordmaster_private.mcp_write_enabled(p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select p_actor=auth.uid() and (
    chordmaster_private.mcp_is_pilot(p_actor) or exists (
      select from public.library_members m where m.user_id=p_actor and m.role in ('owner','admin')
        and chordmaster_private.mcp_has_team_access(p_actor,m.library_id)
    )
  )
$$;

-- pgcrypto is installed in public on some instances and extensions on others.
-- Resolve its installed schema once so the verifier keeps an empty search_path.
do $install$
declare extension_schema text;
begin
  select n.nspname into strict extension_schema from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid=e.extnamespace where e.extname='pgcrypto';
  execute format($definition$
    create function chordmaster_private.mcp_connection_mac(
      p_actor uuid,p_session text,p_client text,p_name text,p_scopes text[],p_issued_at bigint,p_key bytea
    ) returns bytea language sql immutable strict set search_path='' as $body$
      select %I.hmac(convert_to(concat_ws(':','chordmaster-connection-v1',p_actor::text,
        encode(convert_to(p_session,'UTF8'),'hex'),encode(convert_to(p_client,'UTF8'),'hex'),
        encode(convert_to(p_name,'UTF8'),'hex'),array_to_string(p_scopes,','),p_issued_at::text),'UTF8'),
        p_key,'sha256')
    $body$
  $definition$,extension_schema);
end $install$;

create function public.mcp_check_connection(
  p_client_id text,p_client_name text,p_connection_id text,p_scopes text[],p_issued_at bigint,p_mac text
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  session_key text := auth.jwt()->>'session_id';
  granted uuid;
  key bytea;
  scopes_now text[];
begin
  if actor is null or session_key is null or length(session_key) not between 1 and 128
    or p_connection_id is distinct from session_key or coalesce(length(p_client_id),0) not between 1 and 512
    or coalesce(length(p_client_name),0) not between 1 and 200
    or cardinality(p_scopes) is null or cardinality(p_scopes) not between 1 and 4
    or array_position(p_scopes,null) is not null
    or not ('chordmaster.read'=any(p_scopes))
    or not (p_scopes <@ array['chordmaster.read','chordmaster.score.draft','chordmaster.setlist.propose','chordmaster.project.propose'])
    or p_issued_at is null or abs(extract(epoch from clock_timestamp())-p_issued_at::numeric)>60
    or p_mac is null or p_mac !~ '^[0-9a-f]{64}$'
  then return null; end if;
  select array_agg(distinct scope collate "C" order by scope collate "C") into scopes_now from unnest(p_scopes) t(scope);
  if cardinality(scopes_now)<>cardinality(p_scopes) then return null; end if;
  select connection_key into key from chordmaster_private.mcp_service_config where singleton;
  if key is null or sha256(decode(p_mac,'hex'))<>sha256(chordmaster_private.mcp_connection_mac(
    actor,session_key,p_client_id,p_client_name,scopes_now,p_issued_at,key)) then return null; end if;

  insert into chordmaster_private.mcp_connections as saved (user_id, session_id, client_id, client_name, scopes)
    values (actor,session_key,p_client_id,left(coalesce(nullif(trim(p_client_name),''),'AI'),120),scopes_now)
    on conflict (user_id,session_id) do update set last_used_at=now()
    where saved.client_id=excluded.client_id and saved.revoked_at is null and excluded.scopes <@ saved.scopes
    returning id into granted;
  if granted is null then return null; end if;
  return jsonb_build_object('write_enabled',chordmaster_private.mcp_write_enabled(actor));
end $$;

create function chordmaster_private.mcp_can_apply_connection(p_user_id uuid, p_session_id text, p_scope text)
returns boolean language sql stable security definer set search_path='' as $$
  select p_user_id = auth.uid() and exists (
    select 1 from chordmaster_private.mcp_connections c
    where c.user_id=p_user_id and c.session_id=p_session_id and c.revoked_at is null and p_scope=any(c.scopes)
  ) and chordmaster_private.mcp_write_enabled(p_user_id)
$$;

create function public.mcp_list_connections()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'write_enabled', coalesce(chordmaster_private.mcp_write_enabled(auth.uid()),false),
    'connections', coalesce((select jsonb_agg(jsonb_build_object(
      'id',id, 'name',client_name, 'scopes',scopes, 'last_used_at',last_used_at
    ) order by last_used_at desc,id)
      from chordmaster_private.mcp_connections where user_id=auth.uid() and revoked_at is null),'[]'::jsonb)
  )
$$;
create function chordmaster_private.mcp_is_connection_session(p_user_id uuid,p_session_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (select from chordmaster_private.mcp_connections
    where user_id=p_user_id and session_id=p_session_id)
$$;
create function public.mcp_revoke_connection(p_id uuid)
returns void language sql security definer set search_path='' as $$
  update chordmaster_private.mcp_connections set revoked_at=now()
    where user_id=auth.uid() and id=p_id and revoked_at is null
$$;
revoke all on function chordmaster_private.mcp_can_apply_connection(uuid,text,text),
  chordmaster_private.mcp_is_connection_session(uuid,text), chordmaster_private.mcp_is_pilot(uuid),
  chordmaster_private.mcp_write_enabled(uuid), chordmaster_private.mcp_has_team_access(uuid,text),
  chordmaster_private.mcp_connection_mac(uuid,text,text,text,text[],bigint,bytea) from public, anon, authenticated, service_role;
revoke all on function public.mcp_check_connection(text,text,text,text[],bigint,text), public.mcp_list_connections(),
  public.mcp_revoke_connection(uuid) from public, anon;
grant execute on function public.mcp_check_connection(text,text,text,text[],bigint,text), public.mcp_list_connections(),
  public.mcp_revoke_connection(uuid) to authenticated;

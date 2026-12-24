#!/bin/sh
set -eu
umask 077

fail() { printf '%s\n' "$1" >&2; exit 1; }

read_setting() {
  awk -v key="$2" -F= '$1==key { sub(/^[^=]*=/, ""); sub(/\r$/, ""); value=$0; count++ }
    END { if (count!=1 || value !~ /^[!-~]+$/ || value ~ /^["\047]/) exit 1; print value }' "$1"
}

baseline_migrations='20261113095204_chordmaster_mcp_read
20261113154859_mcp_connections
20261113154906_guarded_setlist_save
20261113155016_mcp_reviewed_changes'
upgrade_migrations='20261202163453_mcp_personal_library_permissions
20261202170242_mcp_workspace_overview
20261224031500_mcp_score_workflows
20261224100000_setlist_source_sync_after_ai'
migrations="$baseline_migrations $upgrade_migrations"

mode=${MCP_DB_MODE:-preflight}
case "$mode" in preflight|apply) ;; *) fail 'MCP_DB_MODE must be preflight or apply.' ;; esac
if [ "$mode" = apply ]; then
  printf '%s\n' "${MCP_ORIGIN:-}" | grep -Eq '^https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?$' || fail 'Configure the public HTTPS MCP origin.'
  printf '%s\n' "${APP_PUBLIC_BASE_URL:-}" | grep -Eq '^https://[a-zA-Z0-9.-]+(:[0-9]{1,5})?(/[a-zA-Z0-9_./-]*)?$' || fail 'Configure the HTTPS app URL.'
  [ -f /output/.worker-origin-key ] || fail 'Provision the dedicated Worker ingress key in .worker-origin-key.'
  origin_key=$(cat /output/.worker-origin-key)
  printf '%s\n' "$origin_key" | grep -Eq '^[0-9a-f]{64}$' || fail 'The Worker ingress key must be a single 32-byte hex value.'
fi
for migration in $migrations; do
  [ -s "/deploy/migrations/$migration.sql" ] || fail "Missing migration $migration."
done

settings=/run/nas-supabase.env
[ -f "$settings" ] || fail 'NAS Supabase configuration file is unavailable.'
PGPASSWORD=$(read_setting "$settings" POSTGRES_PASSWORD) || fail 'NAS database password setting is unavailable.'
export PGPASSWORD PGHOST=db PGPORT=5432 PGUSER=postgres PGDATABASE=postgres PGCONNECT_TIMEOUT=8
db() { psql -X -v ON_ERROR_STOP=1 "$@"; }

db -q <<'SQL'
do $$begin
  if current_database()<>'postgres' or current_setting('server_version_num')::int<150000
    or to_regclass('public.libraries') is null
    or to_regclass('public.setlist_songs') is null
    or to_regnamespace('chordmaster_private') is null
    or to_regprocedure('public.save_shared_setlist_song_settings(text,text,jsonb)') is null
    or not exists(select from public.libraries where kind='team') then
    raise exception 'Target database does not match the expected ChordMaster NAS baseline';
  end if;
end $$;
SQL

if [ "$mode" = apply ]; then
  anon_key=$(read_setting "$settings" ANON_KEY) || fail 'NAS public API key setting is unavailable.'
  jwt_secret=$(read_setting "$settings" JWT_SECRET) || fail 'Existing JWT secret setting is unavailable.'
  jwt_keys=$(read_setting "$settings" JWT_KEYS) || fail 'Existing asymmetric JWT keys setting is unavailable.'
  google_client_id=$(read_setting "$settings" GOOGLE_CLIENT_ID) || fail 'Existing Google OAuth client setting is unavailable.'
  google_secret=$(read_setting "$settings" GOOGLE_SECRET) || fail 'Existing Google OAuth secret setting is unavailable.'
  auth_db_password=$(printf '%s' "$PGPASSWORD" | od -An -v -tx1 | awk '{for (i=1;i<=NF;i++) printf "%%%s", $i}')
  backup=/output/.nas-backups
  mkdir -p "$backup"
  chmod 700 "$backup"
  backup_file=$(mktemp "$backup/pre-mcp-schema.XXXXXX")
  pg_dump --schema-only --schema=public --schema=chordmaster_private --lock-wait-timeout=8s -Fc -f "$backup_file"
  pg_restore --list "$backup_file" >/dev/null
  printf '%s\n' 'Restricted NAS schema backup verified.'
fi

sql=$(mktemp /tmp/mcp-migrations.XXXXXX)
trap 'rm -f "$sql" ${pending_env:+"$pending_env"}' EXIT
cat > "$sql" <<'SQL'
begin;
set local lock_timeout='8s';
set local statement_timeout='60s';
select pg_advisory_xact_lock(hashtextextended('chordmaster:mcp:bootstrap:v1',0));
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
alter table supabase_migrations.schema_migrations add column if not exists statements text[];
alter table supabase_migrations.schema_migrations add column if not exists name text;
select count(*)=4 as installed, count(*)=0 as fresh from supabase_migrations.schema_migrations
  where version in ('20261113095204','20261113154859','20261113154906','20261113155016') \gset
\if :installed
do $$begin
  if to_regprocedure('public.mcp_check_connection(text,text,text,text[],bigint,text)') is null
    or to_regclass('chordmaster_private.mcp_service_config') is null
    or not exists(select from chordmaster_private.mcp_service_config where singleton)
    or chordmaster_private.mcp_scope('create_project') is distinct from 'chordmaster.project.propose'
  then raise exception 'MCP migration history does not match this release'; end if;
end $$;
SQL
for migration in $baseline_migrations; do
  hash=$(sha256sum "/deploy/migrations/$migration.sql" | cut -d ' ' -f1)
  cat >> "$sql" <<SQL
do \$\$begin
  if (select encode(sha256(convert_to(statements[1],'UTF8')),'hex')
    from supabase_migrations.schema_migrations where version='${migration%%_*}') is distinct from '$hash'
  then raise exception 'Recorded migration differs from the supplied release'; end if;
end \$\$;
SQL
done
cat >> "$sql" <<'SQL'
\elif :fresh
do $$begin
  if to_regclass('public.mcp_setlists') is not null
    or to_regclass('chordmaster_private.mcp_connections') is not null
    or to_regclass('chordmaster_private.mcp_proposals') is not null
    or exists(select from information_schema.columns where table_schema='public' and table_name='setlists' and column_name='ai_revision')
    then raise exception 'Partial MCP schema detected. Review recorded versions before deploying'; end if;
end $$;
SQL
for migration in $baseline_migrations; do
  path="/deploy/migrations/$migration.sql"
  printf '\\i %s\n' "$path" >> "$sql"
  content=$(base64 < "$path" | tr -d '\r\n')
  printf "insert into supabase_migrations.schema_migrations(version,name,statements) values('%s','%s',array[convert_from(decode('%s','base64'),'UTF8')]);\n" \
    "${migration%%_*}" "${migration#*_}" "$content" >> "$sql"
done
cat >> "$sql" <<'SQL'
do $$declare extension_schema text; begin
  select n.nspname into strict extension_schema from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='pgcrypto';
  execute format('insert into chordmaster_private.mcp_service_config(connection_key) values (%I.gen_random_bytes(32))',extension_schema);
end $$;
\else
do $$begin raise exception 'Some MCP migrations are already recorded. Review the deployment before continuing'; end $$;
\endif
SQL

# An existing deployment can upgrade after the four original migrations pass
# their checksums. A repeat verifies the exact SQL recorded on the NAS.
for migration in $upgrade_migrations; do
  path="/deploy/migrations/$migration.sql"
  version=${migration%%_*}
  hash=$(sha256sum "$path" | cut -d ' ' -f1)
  content=$(base64 < "$path" | tr -d '\r\n')
  cat >> "$sql" <<SQL
select exists(select from supabase_migrations.schema_migrations where version='$version') as upgrade_installed \gset
\if :upgrade_installed
do \$\$begin
  if (select encode(sha256(convert_to(statements[1],'UTF8')),'hex')
      from supabase_migrations.schema_migrations where version='$version') is distinct from '$hash'
  then raise exception 'Recorded MCP upgrade differs from the release'; end if;
end \$\$;
\else
\i $path
insert into supabase_migrations.schema_migrations(version,name,statements)
values('$version','${migration#*_}',array[convert_from(decode('$content','base64'),'UTF8')]);
\endif
SQL
done

if [ "$mode" = preflight ]; then
  printf '%s\n' 'rollback;' >> "$sql"
  db -q -f "$sql"
  printf '%s\n' 'MCP migrations passed the rollback preflight.'
  exit 0
fi

printf '%s\n' "notify pgrst, 'reload schema';" 'commit;' >> "$sql"
db -q -f "$sql"
connection_key=$(db -qAtc "select encode(connection_key,'hex') from chordmaster_private.mcp_service_config where singleton")
[ "${#connection_key}" -eq 64 ] || fail 'Database connection key could not be verified.'
write_env() {
  output=$1
  shift
  pending_env=$(mktemp /output/.mcp-env.XXXXXX)
  printf '%s\n' "$@" > "$pending_env"
  if [ -e "$output" ]; then
    cmp -s "$pending_env" "$output" || fail 'Existing deployment configuration differs. Review it on the NAS before retrying.'
  else
    ln "$pending_env" "$output" || fail 'Deployment configuration appeared during provisioning.'
  fi
  rm -f "$pending_env"
  pending_env=""
}
if [ -e /output/.env ]; then
  signing_key=$(read_setting /output/.env MCP_SIGNING_KEY) || fail 'Existing runtime signing key is unavailable.'
else
  signing_key=$(od -An -v -tx1 -N32 /dev/urandom | tr -d ' \n')
fi
[ "${#signing_key}" -eq 64 ] || fail 'Runtime signing key could not be verified.'
write_env /output/.env "MCP_ORIGIN=$MCP_ORIGIN" "APP_PUBLIC_BASE_URL=$APP_PUBLIC_BASE_URL" \
  'SUPABASE_URL=http://mcp-ingress:8081' "AUTH_PUBLIC_ORIGIN=$MCP_ORIGIN" 'MCP_INTERNAL_AUTH_URL=http://chordmaster-auth:9999' \
  "SUPABASE_ANON_KEY=$anon_key" "MCP_SIGNING_KEY=$signing_key" "MCP_CONNECTION_KEY=$connection_key"
write_env /output/.auth.env "API_EXTERNAL_URL=$MCP_ORIGIN/auth/v1" "GOTRUE_JWT_ISSUER=$MCP_ORIGIN/auth/v1" \
  "GOTRUE_SITE_URL=$MCP_ORIGIN" "GOTRUE_URI_ALLOW_LIST=$MCP_ORIGIN/auth/callback**,$MCP_ORIGIN/ai/callback**" \
  "GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI=$MCP_ORIGIN/auth/v1/callback" \
  "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:$auth_db_password@db:5432/postgres" \
  "GOTRUE_JWT_SECRET=$jwt_secret" "GOTRUE_JWT_KEYS=$jwt_keys" \
  "GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID=$google_client_id" "GOTRUE_EXTERNAL_GOOGLE_SECRET=$google_secret"
write_env /output/.ingress.env "MCP_PUBLIC_HOST=${MCP_ORIGIN#https://}" "MCP_INGRESS_ORIGIN_KEY=$origin_key"
printf '%s\n' 'MCP migrations committed and private NAS runtime configuration verified.'

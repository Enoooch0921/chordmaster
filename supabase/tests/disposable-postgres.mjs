import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** In-memory PostgreSQL with the same migrations, roles and RLS used by permission tests. */
export async function openDisposablePostgres(runtime, { throughMigration } = {}) {
  const { PGlite } = await import(pathToFileURL(join(resolve(runtime), 'dist/index.js')).href);
  const { pgcrypto } = await import(pathToFileURL(join(resolve(runtime), 'dist/contrib/pgcrypto.js')).href);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const db = new PGlite({ extensions: { pgcrypto } });
  // Minimal Supabase identity context, with real database roles, RLS, triggers,
  // SECURITY DEFINER execution, and PostgreSQL JSON behavior under test.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (
      id uuid primary key, email text, aud text, role text, encrypted_password text,
      email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb,
      created_at timestamptz, updated_at timestamptz
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
    $$;
    -- Realtime owns these objects in Supabase; provide the policy surface only.
    create schema realtime;
    create table realtime.messages (extension text);
    alter table realtime.messages enable row level security;
    create function realtime.topic() returns text language sql stable as $$
      select nullif(current_setting('realtime.topic',true),'')
    $$;
    grant usage on schema realtime to anon,authenticated,service_role;
    grant select,insert on realtime.messages to authenticated,service_role;
    grant usage on schema public,auth to anon,authenticated,service_role;
    alter default privileges in schema public grant all on tables to authenticated,service_role;
    alter default privileges in schema public grant usage,select on sequences to authenticated,service_role;
  `);
  const migrations = (await readdir(join(root, 'supabase/migrations'))).filter((name) => name.endsWith('.sql')).sort();
  // These historic filenames predate the current naming convention. Respect
  // their actual dependencies without changing production migration history.
  const first = ['20260415_auth_sync_share.sql', '202604151710_library_bootstrap_rls_fix.sql'];
  migrations.splice(migrations.indexOf('20260530_projects.sql'), 1);
  migrations.splice(migrations.indexOf('20260530_project_sharing.sql'), 0, '20260530_projects.sql');
  const ordered = [...first, ...migrations.filter((item) => !first.includes(item))];
  if (throughMigration && !ordered.includes(throughMigration)) {
    await db.close();
    throw new Error(`Unknown migration cutoff: ${throughMigration}`);
  }
  const selected = throughMigration ? ordered.slice(0, ordered.indexOf(throughMigration) + 1) : ordered;
  for (const name of selected) {
    await db.exec(await readFile(join(root, 'supabase/migrations', name), 'utf8'));
  }
  console.log(`Applied ${selected.length} migrations through ${selected.at(-1)} to disposable PostgreSQL.`);
  return db;
}

/**
 * Run the SQL permission suites in disposable PostgreSQL (PGlite).
 * The runtime is installed outside the repository; no application dependency or
 * connection to Supabase Cloud/NAS is needed. See docs/team-administrators.md.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openDisposablePostgres } from './disposable-postgres.mjs';

if (!process.argv[2]) {
  throw new Error('Usage: node supabase/tests/run-permission-tests.mjs /absolute/path/to/@electric-sql/pglite [test.sql ...]');
}
const runtime = resolve(process.argv[2]);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tests = process.argv.slice(3);
if (tests.some((name) => !/^[a-z_]+\.sql$/.test(name))) throw new Error('Use SQL test filenames from supabase/tests.');

const historicalCutoffs = new Map([
  ['team_library_additive_compatibility.sql', '20260801090000_team_library_permissions.sql'],
  ['team_library_cleanup_migration.sql', '20260801090000_team_library_permissions.sql'],
  ['team_administrators.sql', '20261204152103_team_admin_shared_resources.sql'],
  ['team_member_scopes.sql', '20261204152103_team_admin_shared_resources.sql'],
  ['team_library_permissions.sql', '20261204152103_team_admin_shared_resources.sql'],
  ['developer_admin_directory_upgrade.sql', '20261204183833_promote_team_tester_to_admin.sql'],
  ['independent_team_roles_upgrade.sql', '20261204152103_team_admin_shared_resources.sql'],
]);
if (!tests.length) tests.push(...historicalCutoffs.keys(), 'team_invite_inbox.sql', 'shared_setlist_roles.sql',
  'scoped_share_rosters.sql', 'song_share_imports.sql', 'independent_team_roles.sql', 'scoped_setlist_content.sql',
  'private_team_test_workspaces.sql', 'team_identity_and_deletion.sql', 'authorized_tester_directory.sql', 'promote_team_tester.sql', 'developer_admin_directory.sql');

// A migration test may seed records, then apply a migration as a psql include
// before checking the transformed rows. Keep that order inside its transaction.
async function readSuite(name) {
  const sql = await readFile(join(root, 'tests', name), 'utf8');
  const lines = [];
  for (const line of sql.split('\n')) {
    if (!line.startsWith('\\')) lines.push(line);
    else if (/^\\(?:set ON_ERROR_STOP on|echo .*)$/.test(line)) continue;
    else {
      if (line === '\\ir ../maintenance/restore_independent_team_role_grants.sql') {
        lines.push(await readFile(join(root, 'maintenance', 'restore_independent_team_role_grants.sql'), 'utf8'));
        continue;
      }
      const include = /^\\ir \.\.\/migrations\/([a-z0-9_]+\.sql)$/.exec(line);
      if (!include) throw new Error(`Unsupported psql command in ${name}: ${line}`);
      lines.push(await readFile(join(root, 'migrations', include[1]), 'utf8'));
    }
  }
  return lines.join('\n');
}

const stages = new Map();
for (const test of tests) {
  const cutoff = historicalCutoffs.get(test);
  if (!stages.has(cutoff)) stages.set(cutoff, []);
  stages.get(cutoff).push(test);
}
for (const [throughMigration, suites] of stages) {
  const db = await openDisposablePostgres(runtime, { throughMigration });
  try {
    for (const name of suites) {
      try {
        const results = await db.exec(await readSuite(name));
        console.log(`PASS ${name}: ${results.length} SQL statements`);
      } catch (error) {
        throw new Error(`${name}: ${error.message}`, { cause: error });
      }
    }
  } finally {
    await db.close();
  }
}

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
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const tests = process.argv.slice(3);
if (tests.some((name) => !/^[a-z_]+\.sql$/.test(name))) throw new Error('Use SQL test filenames from supabase/tests.');
if (!tests.length) tests.push('team_administrators.sql', 'team_member_scopes.sql', 'team_library_permissions.sql', 'team_invite_inbox.sql', 'shared_setlist_roles.sql', 'scoped_share_rosters.sql', 'song_share_imports.sql');
const db = await openDisposablePostgres(runtime);
try {
  for (const name of tests) {
    const sql = (await readFile(join(root, 'supabase/tests', name), 'utf8')).replace(/^\\.*$/gm, '');
    try {
      const results = await db.exec(sql);
      console.log(`PASS ${name}: ${results.length} SQL statements`);
    } catch (error) {
      throw new Error(`${name}: ${error.message}`, { cause: error });
    }
  }
} finally {
  await db.close();
}

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../../../', import.meta.url));

test('the neutral review build uses the gateway key and excludes private deployment inputs', async () => {
  const output = await mkdtemp(join(tmpdir(), 'chordmaster-review-build-'));
  try {
    execFileSync(process.execPath, [join(workspace, 'node_modules/vite/bin/vite.js'), 'build', '--config',
      'services/chordmaster-mcp/gateway/vite.config.ts', '--outDir', output], {
      cwd: workspace,
      env: { ...process.env, VITE_SUPABASE_URL: 'https://private-review-upstream.example.invalid',
        VITE_SUPABASE_ANON_KEY: 'private-review-key-canary', VITE_CHORDMASTER_MCP_URL: 'https://private-review-mcp.example.invalid/mcp',
        VITE_PUBLIC_APP_URL: 'https://private-review-app.example.invalid' },
    });
    const files = await readdir(output, { recursive: true, withFileTypes: true });
    const bundle = await Promise.all(files.filter(file => file.isFile()).map(file => {
      assert.match(file.name, /\.(?:html|css|js)$/);
      return readFile(join(file.parentPath, file.name), 'utf8');
    }));
    const source = bundle.join('\n');
    assert.doesNotMatch(source, /familyds\.com|private-review-|serviceWorker\.register/i);
    assert.match(source, /sb_publishable_chordmaster_gateway/);
    assert.match(source, /\/ai\/callback/);
    assert.match(source, /no-referrer/);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

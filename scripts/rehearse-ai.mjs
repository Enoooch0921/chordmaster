// Development-only Vite entry point. The production app never reads /demo/session.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = 'http://127.0.0.1:3417';
const backend = 'http://localhost:54329';
Object.assign(process.env, {
  VITE_SUPABASE_URL: backend,
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_chordmaster_local_demo',
  VITE_CHORDMASTER_MCP_URL: 'http://localhost:3109/mcp',
  VITE_PUBLIC_APP_URL: base
});
const startPage = await readFile(new URL('../services/chordmaster-mcp/demo/start.html', import.meta.url));
const sample = await readFile(new URL('../services/chordmaster-mcp/demo/morning-rehearsal.pdf', import.meta.url));
const server = await createServer({
  root, envFile: false,
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port:3417, strictPort:true },
  plugins: [{
    name:'local-ai-rehearsal',
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        if (!['127.0.0.1:3417', 'localhost:3417'].includes(req.headers.host)) {
          res.writeHead(403).end(); return;
        }
        const path = new URL(req.url, base).pathname;
        if (path !== '/try' && path !== '/try/score.pdf') { next(); return; }
        res.setHeader('Cache-Control','no-store');
        res.setHeader('Content-Type', path === '/try' ? 'text/html; charset=utf-8' : 'application/pdf');
        res.end(path === '/try' ? startPage : sample);
      });
    }
  }]
});
await server.listen();
console.log(`ChordMaster 本機試用  ${base}/try`);

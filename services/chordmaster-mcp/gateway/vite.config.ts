import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const workspace = fileURLToPath(new URL('../../../', import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('./review', import.meta.url)),
  base: '/',
  publicDir: false,
  envDir: false,
  envPrefix: [],
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': workspace } },
  define: {
    'import.meta.env.VITE_CHORDMASTER_REVIEW_GATEWAY': JSON.stringify('true'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('sb_publishable_chordmaster_gateway'),
  },
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    sourcemap: false,
  },
});

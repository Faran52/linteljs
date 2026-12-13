import { crx } from '@crxjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    react({ compiler: process.env.VITEST === undefined }),
    crx({ manifest }),
    tailwindcss(),
  ],
  // crx reads its inputs from the manifest, which cannot name the devtools panel.
  build: { rolldownOptions: { input: { panel: 'panel.html' } } },
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

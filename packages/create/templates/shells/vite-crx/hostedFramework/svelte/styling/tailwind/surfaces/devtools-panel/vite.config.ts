import { svelte } from '@sveltejs/vite-plugin-svelte';

import { crx } from '@crxjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    svelte(),
    crx({ manifest }),
    tailwindcss(),
  ],
  // crx reads its inputs from the manifest, which cannot name the devtools panel.
  build: { rolldownOptions: { input: { panel: 'panel.html' } } },
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

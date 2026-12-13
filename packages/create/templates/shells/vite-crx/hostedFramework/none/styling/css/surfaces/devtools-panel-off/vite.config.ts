import { crx } from '@crxjs/vite-plugin';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    crx({ manifest }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

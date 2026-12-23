import solid from '@solidjs/vite-plugin';

import { crx } from '@crxjs/vite-plugin';
import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [
    stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } }),
    solid({
      refresh: process.env.VITEST === undefined,
      // happy-dom reads the compiler's unquoted `<a href=/>` as an empty href.
      solid: { omitQuotes: process.env.VITEST === undefined },
    }),
    crx({ manifest }),
  ],
  // crx reads its inputs from the manifest, which cannot name the devtools panel.
  build: { rolldownOptions: { input: { panel: 'panel.html' } } },
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

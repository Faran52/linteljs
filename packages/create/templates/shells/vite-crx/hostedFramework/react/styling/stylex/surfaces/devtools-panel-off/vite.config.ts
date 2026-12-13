import { crx } from '@crxjs/vite-plugin';
import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import react from '@vitejs/plugin-react';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [
    stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } }),
    react({ compiler: process.env.VITEST === undefined }),
    crx({ manifest }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

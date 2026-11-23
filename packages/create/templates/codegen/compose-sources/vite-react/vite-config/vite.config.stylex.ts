import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

import { pluginsAfter } from './router';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: pluginsAfter(stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })),
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

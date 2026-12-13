import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

import { pluginsAfter } from './hostedFramework';
import { input } from './surfaces';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: pluginsAfter(stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })),
  ...input(),
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

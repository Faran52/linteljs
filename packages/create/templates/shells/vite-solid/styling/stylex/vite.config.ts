import solid from '@solidjs/vite-plugin';

import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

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
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

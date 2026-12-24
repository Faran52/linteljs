import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';

import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [
    stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } }),
    sveltekit({
      adapter: adapter(),
      compilerOptions: {
        runes: ({ filename }) => {
          const parts = filename.split(/[/\\]/u);

          return parts.includes('node_modules') ? undefined : true;
        },
      },
    }),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './.svelte-kit/paraglide',
      strategy: ['baseLocale'],
      emitTsDeclarations: true,
    }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000, fs: { allow: ['__mocks__'] } },
});

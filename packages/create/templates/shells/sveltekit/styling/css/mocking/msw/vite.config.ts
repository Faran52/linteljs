import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';

import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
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

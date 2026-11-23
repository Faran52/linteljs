import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import { tanstackRouter, tanstackRouterGenerator } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [
    stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } }),
    // The full plugin adds HMR code to each route file, which no test reaches.
    process.env.VITEST === undefined
      ? tanstackRouter({ target: 'react' })
      : tanstackRouterGenerator({ target: 'react' }),
    react({ compiler: process.env.VITEST === undefined }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

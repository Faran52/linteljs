import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import vue from '@vitejs/plugin-vue';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [
    stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } }),
    vue(),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

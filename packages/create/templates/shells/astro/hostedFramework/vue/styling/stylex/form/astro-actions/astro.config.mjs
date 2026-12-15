import node from '@astrojs/node';
import vue from '@astrojs/vue';
import stylex from '@stylexjs/unplugin/vite';
import { defineConfig } from 'astro/config';

const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  integrations: [vue()],
  // StyleX ships no Astro integration.
  vite: { plugins: [stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })] },
});

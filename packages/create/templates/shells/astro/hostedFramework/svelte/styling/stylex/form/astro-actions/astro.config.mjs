import node from '@astrojs/node';
import svelte from '@astrojs/svelte';
import stylex from '@stylexjs/unplugin/vite';
import { defineConfig } from 'astro/config';

const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  integrations: [svelte()],
  // StyleX ships no Astro integration.
  vite: { plugins: [stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })] },
});

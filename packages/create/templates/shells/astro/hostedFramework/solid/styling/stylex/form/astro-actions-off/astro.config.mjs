import solid from '@astrojs/solid-js';
import stylex from '@stylexjs/unplugin/vite';
import { defineConfig } from 'astro/config';

const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  integrations: [solid()],
  // StyleX ships no Astro integration.
  vite: { plugins: [stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })] },
});

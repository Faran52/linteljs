import node from '@astrojs/node';
import react from '@astrojs/react';
import stylex from '@stylexjs/unplugin/vite';
import { defineConfig } from 'astro/config';

const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  // The guard keeps its memo cache out of coverage.
  integrations: [react({ compiler: process.env.VITEST === undefined })],
  // StyleX ships no Astro integration.
  vite: { plugins: [stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })] },
});

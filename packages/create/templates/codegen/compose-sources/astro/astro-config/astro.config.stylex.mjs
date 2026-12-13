import stylex from '@stylexjs/unplugin/vite';
import { defineConfig } from 'astro/config';

import { integrations } from './hostedFramework';

const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  ...integrations(),
  // StyleX ships no Astro integration.
  vite: { plugins: [stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } })] },
});

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import { integrations } from './hostedFramework';

export default defineConfig({
  ...integrations(),
  // `@astrojs/tailwind` is for Tailwind 3.
  vite: { plugins: [tailwindcss()] },
});

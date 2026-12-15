import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

import { server } from './form';
import { integrations } from './hostedFramework';

export default defineConfig({
  ...server(),
  ...integrations(),
  // `@astrojs/tailwind` is for Tailwind 3.
  vite: { plugins: [tailwindcss()] },
});

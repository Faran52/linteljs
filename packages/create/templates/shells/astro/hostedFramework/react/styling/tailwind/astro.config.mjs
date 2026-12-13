import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // The guard keeps its memo cache out of coverage.
  integrations: [react({ compiler: process.env.VITEST === undefined })],
  // `@astrojs/tailwind` is for Tailwind 3.
  vite: { plugins: [tailwindcss()] },
});

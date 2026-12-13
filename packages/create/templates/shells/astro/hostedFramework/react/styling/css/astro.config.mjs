import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // The guard keeps its memo cache out of coverage.
  integrations: [react({ compiler: process.env.VITEST === undefined })],
});

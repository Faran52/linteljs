import node from '@astrojs/node';
import svelte from '@astrojs/svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  adapter: node({ mode: 'standalone' }),
  integrations: [svelte()],
  // `@astrojs/tailwind` is for Tailwind 3.
  vite: { plugins: [tailwindcss()] },
});

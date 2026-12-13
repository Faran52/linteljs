import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // `@astrojs/tailwind` is for Tailwind 3.
  vite: { plugins: [tailwindcss()] },
});

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter, tanstackRouterGenerator } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    // The full plugin adds HMR code to each route file, which no test reaches.
    process.env.VITEST === undefined
      ? tanstackRouter({ target: 'react' })
      : tanstackRouterGenerator({ target: 'react' }),
    react({ compiler: process.env.VITEST === undefined }),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

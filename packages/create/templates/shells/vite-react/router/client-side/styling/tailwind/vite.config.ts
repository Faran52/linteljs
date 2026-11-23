import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react({ compiler: process.env.VITEST === undefined }),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

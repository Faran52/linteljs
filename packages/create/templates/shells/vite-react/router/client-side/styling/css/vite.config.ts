import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react({ compiler: process.env.VITEST === undefined }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

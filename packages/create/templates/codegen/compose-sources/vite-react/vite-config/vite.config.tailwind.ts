import { defineConfig } from 'vite';

import { tailwindPlugins } from './router';

export default defineConfig({
  plugins: tailwindPlugins(),
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

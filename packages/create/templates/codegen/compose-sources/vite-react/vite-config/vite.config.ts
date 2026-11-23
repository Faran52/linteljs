import { defineConfig } from 'vite';

import { routerPlugins } from './router';

export default defineConfig({
  plugins: routerPlugins(),
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

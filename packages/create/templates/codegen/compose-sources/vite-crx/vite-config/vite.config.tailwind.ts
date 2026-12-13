import { defineConfig } from 'vite';

import { tailwindPlugins } from './hostedFramework';
import { input } from './surfaces';

export default defineConfig({
  plugins: tailwindPlugins(),
  ...input(),
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

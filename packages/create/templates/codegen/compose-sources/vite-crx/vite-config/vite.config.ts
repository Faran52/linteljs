import { defineConfig } from 'vite';

import { hostedPlugins } from './hostedFramework';
import { input } from './surfaces';

export default defineConfig({
  plugins: hostedPlugins(),
  ...input(),
  resolve: { tsconfigPaths: true },
  server: { port: 3000, ws: { port: 3000 } },
});

import solid from '@solidjs/vite-plugin';

import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    solid({
      refresh: process.env.VITEST === undefined,
      // happy-dom reads the compiler's unquoted `<a href=/>` as an empty href.
      solid: { omitQuotes: process.env.VITEST === undefined },
    }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

import solid from '@solidjs/vite-plugin';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    solid({
      refresh: process.env.VITEST === undefined,
      // happy-dom reads the compiler's unquoted `<a href=/>` as an empty href.
      solid: { omitQuotes: process.env.VITEST === undefined },
    }),
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

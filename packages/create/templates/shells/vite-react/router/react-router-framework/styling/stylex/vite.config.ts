import { reactRouter } from '@react-router/dev/vite';

import { type UserOptions } from '@stylexjs/unplugin';
import stylexVite from '@stylexjs/unplugin/vite';
import react from '@vitejs/plugin-react';
import { type VitePlugin } from 'unplugin';
import { defineConfig } from 'vite';

const stylex: (options: Partial<UserOptions>) => VitePlugin = stylexVite;
const stylexAliases = { '@styles/*': [`${import.meta.dirname}/src/styles/*`] };

export default defineConfig({
  plugins: [
    stylex({ aliases: stylexAliases, useCSSLayers: { before: ['base'] } }),
    {
      // Chrome DevTools asks for `/.well-known/` files, and React Router logs each miss as an error.
      name: 'well-known-404',
      configureServer: (server) => {
        server.middlewares
          .use((request, response, next) => {
            if (request.url?.startsWith('/.well-known/') === true) {
              response.statusCode = 404;
              response.end();

              return;
            }

            next();
          });
      },
    },
    ...(process.env.VITEST === undefined ? [reactRouter()] : [react()]),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

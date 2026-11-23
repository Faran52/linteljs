import { reactRouter } from '@react-router/dev/vite';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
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
    tailwindcss(),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 3000 },
});

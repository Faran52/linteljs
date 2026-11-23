import type { Plugin } from 'vite';

export const notFoundPlugin: Plugin = {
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
};

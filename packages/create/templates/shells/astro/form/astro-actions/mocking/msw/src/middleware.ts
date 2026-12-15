import type { MiddlewareHandler } from 'astro';

// The contact action posts from the server, where the browser worker cannot answer it.
if (import.meta.env.DEV) {
  const { server } = await import('@mocks/msw/node');

  server.listen({ onUnhandledFrame: 'bypass' });
}

// Astro loads this module before the first page it renders, and requires the handler.
export const onRequest: MiddlewareHandler = async (_context, next) => {
  return await next();
};

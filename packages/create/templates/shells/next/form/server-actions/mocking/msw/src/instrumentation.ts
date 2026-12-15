// The contact action posts from the server, where the browser worker cannot answer it.
export const register = async (): Promise<void> => {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'development') {
    const { server } = await import('@mocks/msw/node');

    server.listen({ onUnhandledFrame: 'bypass' });
  }
};

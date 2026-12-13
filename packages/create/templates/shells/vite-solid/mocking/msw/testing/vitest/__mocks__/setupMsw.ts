const { server } = await import('./msw/node');

// `onUnhandledFrame: 'error'`: a request with no handler is a test reaching the network.
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});

// Between tests, so a handler one test overrode does not leak into the next.
afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

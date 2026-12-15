if (process.env.NODE_ENV === 'development') {
  import('@mocks/msw/browser')
    .then(async ({ worker }) => {
      await worker.start({ onUnhandledFrame: 'bypass' });
    })
    .catch((err: unknown) => {
      console.error(err);
    });
}

export const mockingStart = (): void => {
  if (import.meta.env.DEV && !import.meta.env.SSR) {
    import('@mocks/msw/browser')
      .then(async ({ worker }) => {
        await worker.start({ onUnhandledFrame: 'bypass' });
      })
      .catch((err: unknown) => {
        console.error(err);
      });
  }
};

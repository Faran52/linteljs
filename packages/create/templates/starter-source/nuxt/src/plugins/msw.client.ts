export default defineNuxtPlugin(async () => {
  if (!import.meta.dev) {
    return;
  }

  try {
    const { worker } = await import('@mocks/msw/browser');

    await worker.start({ onUnhandledFrame: 'bypass' });
  }
  catch (err) {
    console.error(err);
  }
});

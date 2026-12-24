// In a hook, as `setupI18n.ts` does it. The Nuxt plugin installs the store on the Nuxt app, which a mount is not under.
beforeAll(async () => {
  const { config } = await import('@vue/test-utils');
  const { storeProvider } = await import('@lib/providers/store/storeProvider');

  config.global.plugins.push(storeProvider);
});

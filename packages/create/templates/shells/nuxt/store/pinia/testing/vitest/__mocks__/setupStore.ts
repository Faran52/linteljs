// In a hook, as `setupI18n.ts` does it. `@pinia/nuxt` installs Pinia on the Nuxt app, which a mount is not under.
beforeAll(async () => {
  const { config } = await import('@vue/test-utils');
  const { createPinia } = await import('pinia');
  const pinia = createPinia();

  config.global.plugins.push(pinia);
});

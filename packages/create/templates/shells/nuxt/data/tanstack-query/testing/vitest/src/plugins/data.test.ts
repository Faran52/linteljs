import { useNuxtApp } from 'nuxt/app';

import { installProviders } from '@lib/providers/installProviders';

import plugin from './data';

vi.mock('@lib/providers/installProviders', () => {
  const providers = { installProviders: vi.fn() };

  return providers;
});

describe('the data plugin', () => {
  it('installs the providers on the Nuxt app', async () => {
    const nuxtApp = useNuxtApp();

    await plugin(nuxtApp);

    expect(installProviders).toHaveBeenCalledWith(nuxtApp.vueApp);
  });
});

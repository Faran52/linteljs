import { createApp, inject } from 'vue';
import { useNuxtApp } from 'nuxt/app';

import { counterKey } from '@lib/providers/store/storeProvider';

import plugin from './counter';

describe('the counter plugin', () => {
  it('installs the store on the Nuxt app', async () => {
    const vueApp = createApp({});
    const nuxtApp = {
      ...useNuxtApp(),
      vueApp,
    };

    await plugin(nuxtApp);

    const count = vueApp
      .runWithContext(() => {
        const store = inject(counterKey, null);

        return store?.state.count;
      });
    expect(count).toBe(0);
  });
});

import {
  type App,
  createApp,
  defineComponent,
  inject,
} from 'vue';

import { counterKey, storeProvider } from './storeProvider';

const Root = defineComponent({
  render: () => {
    return null;
  },
});

const countIn = (app: App): number | undefined => {
  return app
    .runWithContext(() => {
      const store = inject(counterKey, null);

      return store?.state.count;
    });
};

describe('storeProvider', () => {
  it('gives the app a store that starts at zero', () => {
    const app = createApp(Root);

    app.use(storeProvider);

    const count = countIn(app);
    expect(count).toBe(0);
  });

  it('gives nothing to an app it is not installed on', () => {
    const installed = createApp(Root);
    const bare = createApp(Root);

    installed.use(storeProvider);

    const count = countIn(bare);
    expect(count).toBeUndefined();
  });
});

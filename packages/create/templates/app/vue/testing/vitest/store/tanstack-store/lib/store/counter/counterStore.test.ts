import {
  createApp,
  defineComponent,
  h,
  nextTick,
} from 'vue';

import { storeProvider } from '@lib/providers/store/storeProvider';

import { useCounter } from './counterStore';

const Probe = defineComponent({
  setup: () => {
    const one = useCounter();
    const two = useCounter();

    return () => {
      return h('div', [
        h('button', {
          type: 'button',
          onClick: one.add,
        }, one.count.value),
        h('output', two.count.value),
      ]);
    };
  },
});

// An app of its own rather than a wrapper, so a setup file that installs the store on every mount has no part in it.
const drawnApp = (): HTMLElement => {
  const host = document.createElement('div');

  createApp(Probe)
    .use(storeProvider)
    .mount(host);

  return host;
};

const pressed = async (host: HTMLElement): Promise<void> => {
  host
    .querySelector('button')
    ?.click();

  await nextTick();
};

describe('useCounter', () => {
  it('counts up, and every reader in the app sees the same count', async () => {
    const host = drawnApp();

    expect(host.textContent).toBe('00');

    await pressed(host);

    expect(host.textContent).toBe('11');
  });

  it('keeps one count per app', async () => {
    const first = drawnApp();
    const second = drawnApp();

    await pressed(first);

    expect(first.textContent).toBe('11');
    expect(second.textContent).toBe('00');
  });

  it('refuses an app without the store', () => {
    const app = createApp(Probe);

    expect(() => {
      app.runWithContext(useCounter);
    }).toThrow('useCounter needs storeProvider installed on the app');
  });
});

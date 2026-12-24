import { Store } from '@tanstack/vue-store';

import type { App, InjectionKey } from 'vue';

export interface CounterState {
  count: number;
}

export const counterKey: InjectionKey<Store<CounterState>> = Symbol('counter');

// One store per app: a server makes an app for each request, and a store in a module would be shared by them all.
export const storeProvider = (app: App): void => {
  const store = new Store<CounterState>({ count: 0 });

  app.provide(counterKey, store);
};

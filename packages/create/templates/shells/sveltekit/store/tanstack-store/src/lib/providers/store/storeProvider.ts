import { createContext } from 'svelte';

import { Store } from '@tanstack/svelte-store';

export interface CounterState {
  count: number;
}

export const [getCounterStore, setCounterStore] = createContext<Store<CounterState>>();

// One store per rendered app: a server renders it for each request, and a store in a module would be shared by all.
export const storeProvider = (): void => {
  const store = new Store<CounterState>({ count: 0 });

  setCounterStore(store);
};

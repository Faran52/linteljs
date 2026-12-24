import { createContext, use } from 'react';

import {
  createStore,
  type StoreApi,
  useStore,
} from 'zustand';

export interface Counter {
  count: number;
  add: () => void;
}

export const makeStore = (): StoreApi<Counter> => {
  return createStore<Counter>((set) => {
    const counter = {
      count: 0,
      add: () => {
        set((state) => {
          const next = { count: state.count + 1 };

          return next;
        });
      },
    };

    return counter;
  });
};

export const StoreContext = createContext<StoreApi<Counter> | null>(null);

export const useCounter = (): Counter => {
  const store = use(StoreContext);

  if (store === null) {
    throw new Error('useCounter needs a StoreProvider above it');
  }

  return useStore(store);
};

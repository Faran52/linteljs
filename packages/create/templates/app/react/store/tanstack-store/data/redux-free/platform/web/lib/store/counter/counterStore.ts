import { createContext, use } from 'react';

import { Store, useSelector } from '@tanstack/react-store';

export interface CounterState {
  count: number;
}

export interface Counter {
  count: number;
  add: () => void;
}

export const makeStore = (): Store<CounterState> => {
  return new Store<CounterState>({ count: 0 });
};

export const StoreContext = createContext<Store<CounterState> | null>(null);

export const useCounter = (): Counter => {
  const store = use(StoreContext);

  if (store === null) {
    throw new Error('useCounter needs a StoreProvider above it');
  }

  const count = useSelector(store, (state) => {
    return state.count;
  });

  const counter = {
    count,
    add: () => {
      store
        .setState((state) => {
          const next = { count: state.count + 1 };

          return next;
        });
    },
  };

  return counter;
};

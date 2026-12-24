import { useSelector } from '@tanstack/svelte-store';

import { getCounterStore } from '@lib/providers/store/storeProvider.ts';

export interface Counter {
  readonly count: number;
  add: () => void;
}

// The count is a getter, so reading it in a template is what subscribes to it.
export const useCounter = (): Counter => {
  const store = getCounterStore();
  const selected = useSelector(store, (state) => {
    return state.count;
  });

  const counter = {
    get count() {
      return selected.current;
    },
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

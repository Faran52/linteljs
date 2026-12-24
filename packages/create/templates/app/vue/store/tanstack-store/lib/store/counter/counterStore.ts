import { inject, type Ref } from 'vue';

import { useSelector } from '@tanstack/vue-store';

import { counterKey } from '@lib/providers/store/storeProvider';

export interface Counter {
  count: Readonly<Ref<number>>;
  add: () => void;
}

export const useCounter = (): Counter => {
  const store = inject(counterKey, null);

  if (store === null) {
    throw new Error('useCounter needs storeProvider installed on the app');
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

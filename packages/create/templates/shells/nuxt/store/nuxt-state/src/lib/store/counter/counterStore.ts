import type { Ref } from 'vue';

export interface Counter {
  count: Readonly<Ref<number>>;
  add: () => void;
}

export const useCounter = (): Counter => {
  const count = useState('counter', () => {
    return 0;
  });

  const counter = {
    count,
    add: () => {
      count.value += 1;
    },
  };

  return counter;
};

import { atom } from 'nanostores';

export const $count = atom(0);

export const addOne = (): void => {
  const count = $count.get();

  $count.set(count + 1);
};

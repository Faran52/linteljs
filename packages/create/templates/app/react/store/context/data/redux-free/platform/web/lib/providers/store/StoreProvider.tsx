import {
  type FC,
  type ReactNode,
  useState,
} from 'react';

import { makeStore, StoreContext } from '@lib/store/counter/counterStore';

export interface StoreProviderProps {
  readonly children: ReactNode;
}

// One store per mounted app: a server renders one for each request, and every visitor would share a store in a module.
export const StoreProvider: FC<StoreProviderProps> = ({ children }) => {
  const [store] = useState(makeStore);

  return <StoreContext value={store}>{children}</StoreContext>;
};

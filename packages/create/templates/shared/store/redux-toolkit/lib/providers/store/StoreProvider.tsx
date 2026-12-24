import {
  type FC,
  type ReactNode,
  useState,
} from 'react';
import { Provider } from 'react-redux';

import { makeStore } from '@lib/store/counter/counterStore';

export interface StoreProviderProps {
  readonly children: ReactNode;
}

// One store per mounted app: a server renders one for each request, and every visitor would share a store in a module.
export const StoreProvider: FC<StoreProviderProps> = ({ children }) => {
  const [store] = useState(makeStore);

  return <Provider store={store}>{children}</Provider>;
};

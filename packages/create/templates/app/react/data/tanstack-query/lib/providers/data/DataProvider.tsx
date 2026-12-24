import {
  environmentManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import type { FC, ReactNode } from 'react';

export interface DataProviderProps {
  readonly children: ReactNode;
}

// The browser keeps one client. A server is shared by every visitor, so each render there gets its own.
export const browserClient = new QueryClient();

const clientNow = (): QueryClient => {
  return environmentManager.isServer() ? new QueryClient() : browserClient;
};

export const DataProvider: FC<DataProviderProps> = ({ children }) => {
  const client = clientNow();

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

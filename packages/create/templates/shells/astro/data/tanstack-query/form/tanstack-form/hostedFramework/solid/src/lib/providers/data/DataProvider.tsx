import {
  environmentManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/solid-query';

import type { JSX } from '@solidjs/web';

export interface DataProviderProps {
  readonly children: JSX.Element;
}

// The browser keeps one client. A server is shared by every visitor, so each render there gets its own.
const browserClient = new QueryClient();

const clientNow = (): QueryClient => {
  return environmentManager.isServer() ? new QueryClient() : browserClient;
};

export const DataProvider = (props: DataProviderProps): JSX.Element => {
  const client = clientNow();

  return <QueryClientProvider client={client}>{props.children}</QueryClientProvider>;
};

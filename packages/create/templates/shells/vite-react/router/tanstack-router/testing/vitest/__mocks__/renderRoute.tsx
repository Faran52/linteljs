import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from '@testing-library/react';

import { DataProvider } from '@lib/providers/data/DataProvider';
import { StoreProvider } from '@lib/providers/store/StoreProvider';

import { routeTree } from '../src/routeTree.gen';

export const renderRoute = (path: string): void => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  render(
    <StoreProvider>
      <DataProvider>
        <RouterProvider router={router} />
      </DataProvider>
    </StoreProvider>,
  );
};

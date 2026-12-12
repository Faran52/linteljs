import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from '@testing-library/react';

import { AppProviders } from '@lib/providers/AppProviders';

import { routeTree } from '../src/routeTree.gen';

export const renderRoute = (path: string): void => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
};

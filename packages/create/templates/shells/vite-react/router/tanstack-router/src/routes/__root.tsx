import {
  createRootRoute,
  type ErrorComponentProps,
  Outlet,
} from '@tanstack/react-router';

import { NAME } from '@config/linteljs';
import { STATUSES } from '@config/statuses';

import { AppHeader } from '@features/app-header/AppHeader';
import { RouteError } from '@features/route-error/RouteError';
import { StatusPage } from '@features/status-page/StatusPage';

import type { FC, ReactNode } from 'react';

interface ShellProps {
  readonly children: ReactNode;
}

const Shell: FC<ShellProps> = ({ children }) => {
  return (
    <>
      <AppHeader name={NAME} />
      {children}
    </>
  );
};

const Root: FC = () => {
  return <Shell><Outlet /></Shell>;
};

const NotFound: FC = () => {
  return <StatusPage {...STATUSES.notFound} />;
};

// The error replaces the whole root, so the fallback brings its own header.
const RootError: FC<ErrorComponentProps> = (props) => {
  return <Shell><RouteError {...props} /></Shell>;
};

export const Route = createRootRoute({
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

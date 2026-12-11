import { Errored } from 'solid-js';

import { STATUSES } from '@config/statuses';

import { ForbiddenError } from '@utils/statusUtils';

import { StatusPage } from '../status-page/StatusPage';

import type { JSX } from '@solidjs/web';

export interface ErrorBoundaryProps {
  readonly children: JSX.Element;
}

export const ErrorBoundary = (props: ErrorBoundaryProps): JSX.Element => {
  return (
    <Errored fallback={(error, reset) => {
      // Trying again cannot grant access.
      if (error() instanceof ForbiddenError) {
        return <StatusPage {...STATUSES.forbidden} />;
      }

      return <StatusPage {...STATUSES.serverError} onRetry={reset} />;
    }}
    >
      {props.children}
    </Errored>
  );
};

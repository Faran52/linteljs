import { AppProviders } from '@lib/providers/AppProviders';

import type { FC, ReactNode } from 'react';

export interface WithProvidersProps {
  readonly children: ReactNode;
}

export const WithProviders: FC<WithProvidersProps> = ({ children }) => {
  return (
    <AppProviders>
      {children}
    </AppProviders>
  );
};

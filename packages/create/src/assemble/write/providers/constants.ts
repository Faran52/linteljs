export interface Flavor {
  typeImport: string;
  childrenType: string;
  signature: string;
  children: string;
  empty: string;
}

export const SOLID: Flavor = {
  typeImport: "import type { JSX } from '@solidjs/web';",
  childrenType: 'JSX.Element',
  signature: 'export const AppProviders = (props: AppProvidersProps): JSX.Element => {',
  children: '{props.children}',
  empty: '<>{props.children}</>',
};

export const REACT: Flavor = {
  typeImport: "import type { FC, ReactNode } from 'react';",
  childrenType: 'ReactNode',
  signature: 'export const AppProviders: FC<AppProvidersProps> = ({ children }) => {',
  children: '{children}',
  empty: 'children',
};

// Next renders the root layout on the server, so the providers become the client boundary.
export const CLIENT_DIRECTIVE = ["'use client';", ''];

export const VUE_PATH = 'src/lib/providers/installProviders.ts';

export const ANGULAR_PATH = 'src/app/app.providers.ts';

export const JSX_PATH = 'src/lib/providers/AppProviders.tsx';

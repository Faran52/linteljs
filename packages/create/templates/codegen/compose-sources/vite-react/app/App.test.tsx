import {
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import { AppProviders } from '@lib/providers/AppProviders';

import { App } from './App';
import { routerCases } from './router';

import type { ReactNode } from 'react';

const wrapped = (ui: ReactNode): ReactNode => {
  return (
    <AppProviders>{ui}</AppProviders>
  );
};

describe('App', () => {
  routerCases(wrapped);
});

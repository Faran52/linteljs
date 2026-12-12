import { render, screen } from '@testing-library/react';

import { NAME } from '@config/linteljs';

import { AppProviders } from '@lib/providers/AppProviders';

import Home from './HomeRoute';

describe('Home route', () => {
  it('renders the home page under the project name', () => {
    render(
      <AppProviders>
        <Home />
      </AppProviders>,
    );

    const element = screen.getByRole('heading', { name: NAME });
    expect(element).toBeTruthy();
  });
});

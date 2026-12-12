import { render, screen } from '@testing-library/react';

import { AppProviders } from './AppProviders';

describe('AppProviders', () => {
  it('renders what sits under it', () => {
    render(
      <AppProviders>
        <p>under the providers</p>
      </AppProviders>,
    );

    const element = screen.getByText('under the providers');
    expect(element).toBeTruthy();
  });
});

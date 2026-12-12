import { render, screen } from '@solidjs/testing-library';

import { AppProviders } from './AppProviders';

describe('AppProviders', () => {
  it('renders what sits under it', () => {
    render(() => {
      return (
        <AppProviders>
          <p>under the providers</p>
        </AppProviders>
      );
    });

    const element = screen.getByText('under the providers');
    expect(element).toBeTruthy();
  });
});

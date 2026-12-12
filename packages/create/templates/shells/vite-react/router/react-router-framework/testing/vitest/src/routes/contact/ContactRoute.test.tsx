import { render, screen } from '@testing-library/react';

import { AppProviders } from '@lib/providers/AppProviders';

import Contact from './ContactRoute';

describe('Contact route', () => {
  it('renders the contact page', () => {
    render(
      <AppProviders>
        <Contact />
      </AppProviders>,
    );

    const element = screen.getByRole('heading', { name: 'Contact' });
    expect(element).toBeTruthy();
  });
});

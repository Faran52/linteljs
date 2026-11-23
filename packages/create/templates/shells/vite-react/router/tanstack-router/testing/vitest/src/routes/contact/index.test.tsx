import { screen } from '@testing-library/react';

import { renderRoute } from '@mocks/renderRoute';

describe('contact route', () => {
  it('renders the contact page', async () => {
    renderRoute('/contact');

    const element = await screen.findByRole('heading', { name: 'Contact' });
    expect(element).toBeTruthy();
  });
});

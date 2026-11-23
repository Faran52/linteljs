import { screen } from '@testing-library/react';

import { renderRoute } from '@mocks/renderRoute';

describe('about route', () => {
  it('renders the about page', async () => {
    renderRoute('/about');

    const element = await screen.findByRole('heading', { name: 'About' });
    expect(element).toBeTruthy();
  });
});

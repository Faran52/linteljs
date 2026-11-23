import { screen } from '@testing-library/react';

import { renderRoute } from '@mocks/renderRoute';

describe('home route', () => {
  it('renders the home page', async () => {
    renderRoute('/');

    const element = await screen.findByRole('img', { name: 'linteljs' });
    expect(element).toBeTruthy();
  });
});

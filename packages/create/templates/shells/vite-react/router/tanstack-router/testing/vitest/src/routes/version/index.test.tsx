import { screen } from '@testing-library/react';

import { renderRoute } from '@mocks/renderRoute';

describe('version route', () => {
  it('renders the version page', async () => {
    renderRoute('/version');

    const element = await screen.findByRole('heading', { name: 'Version' });
    expect(element).toBeTruthy();
  });
});

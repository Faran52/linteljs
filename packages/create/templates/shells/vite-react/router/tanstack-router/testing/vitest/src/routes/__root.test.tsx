import { screen } from '@testing-library/react';

import { renderRoute } from '@mocks/renderRoute';

const page = vi.hoisted(() => {
  const state = { crashes: false };

  return state;
});

vi.mock('@pages/about/AboutPage', () => {
  const AboutPage = (): string => {
    if (page.crashes) {
      throw new Error('render failed');
    }

    return 'the about page';
  };

  const pageModule = { AboutPage };

  return pageModule;
});

describe('root route', () => {
  beforeEach(() => {
    page.crashes = false;
  });

  it('renders the page under the header', async () => {
    renderRoute('/about');

    const element = await screen.findByText('the about page');
    expect(element).toBeTruthy();
    const header = screen.getByText('LintelJS Starter');
    expect(header).toBeTruthy();
  });

  it('shows the 404 page, under the header, for a path no route matches', async () => {
    renderRoute('/missing');

    const element = await screen.findByRole('heading', { name: '404' });
    expect(element).toBeTruthy();
    const header = screen.getByText('LintelJS Starter');
    expect(header).toBeTruthy();
  });

  it('shows the 500 page, under the header, for a page that throws', async () => {
    // React reports every caught render error, which is the case under test.
    vi.spyOn(console, 'error')
      .mockReturnValue(undefined);

    page.crashes = true;
    renderRoute('/about');

    const element = await screen.findByRole('heading', { name: '500' });
    expect(element).toBeTruthy();
    const header = screen.getByText('LintelJS Starter');
    expect(header).toBeTruthy();
  });
});

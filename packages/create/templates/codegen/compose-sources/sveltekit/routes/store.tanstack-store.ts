import { fireEvent, render, screen } from '@testing-library/svelte';

import WithStore from '@mocks/WithStore.svelte';

import Page from './+page.svelte';

export const renderPage = (): void => {
  render(WithStore, { component: Page });
};

export const storeCases = (): void => {
  it('counts up from the store behind it', async () => {
    renderPage();

    const element = screen.getByText('0');
    expect(element).toBeTruthy();

    await fireEvent.click(screen.getByRole('button', { name: 'Add one' }));

    const element2 = screen.getByText('1');
    expect(element2).toBeTruthy();
  });
};

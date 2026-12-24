import { render, screen } from '@testing-library/svelte';

import LayoutProbe from '@mocks/LayoutProbe.svelte';

import Layout from './+layout.svelte';

export const storeCases = (): void => {
  it('gives what it routes a store', () => {
    render(LayoutProbe, { layout: Layout });

    const element = screen.getByRole('button', { name: 'one 0' });
    expect(element).toBeTruthy();
  });
};

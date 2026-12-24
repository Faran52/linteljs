import { render } from '@testing-library/svelte';

import Page from './+page.svelte';

export const renderPage = (): void => {
  render(Page);
};

export const storeCases = (): void => {};

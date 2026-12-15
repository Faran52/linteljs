import { mount } from '@vue/test-utils';

import { installProviders } from '@lib/providers/installProviders';

import Page from './contact.vue';

describe('contact route', () => {
  it('renders the ContactView', () => {
    const rendered = mount(Page, { global: { plugins: [installProviders] } })
      .findComponent({ name: 'ContactView' })
      .exists();

    expect(rendered).toBe(true);
  });
});

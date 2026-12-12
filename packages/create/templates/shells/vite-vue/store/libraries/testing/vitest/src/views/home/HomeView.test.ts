import { mount } from '@vue/test-utils';

import { NAME } from '@config/linteljs';

import { installProviders } from '@lib/providers/installProviders';

import HomeView from './HomeView.vue';

describe('HomeView', () => {
  it('carries the project name as its heading', () => {
    const title = mount(HomeView, { global: { plugins: [installProviders] } })
      .find('h1')
      .text();

    expect(title).toBe(NAME);
  });

  it('adds one to the stored count on each press', async () => {
    const home = mount(HomeView, { global: { plugins: [installProviders] } });
    const count = home.find('[aria-live]');
    const before = Number(count.text());

    await home
      .find('button')
      .trigger('click');

    const after = Number(count.text());
    expect(after).toBe(before + 1);
  });
});

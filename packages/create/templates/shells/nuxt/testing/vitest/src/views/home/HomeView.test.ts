import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';

import { CHECK, NAME } from '@config/linteljs';

import { languages, resources } from '@i18n/config';
import { applyLanguage } from '@i18n/i18n';

import HomeView from './HomeView.vue';

const last = languages.at(-1)?.id ?? 'en';

describe('HomeView', () => {
  afterEach(() => {
    applyLanguage('en');
  });

  it('carries the project name as its heading', () => {
    const title = mount(HomeView)
      .find('h1')
      .text();

    expect(title).toBe(NAME);
  });

  it('draws the mark', () => {
    const drawn = mount(HomeView)
      .find('svg[role="img"]')
      .exists();

    expect(drawn).toBe(true);
  });

  it('names the one command that runs the whole gate', () => {
    const command = mount(HomeView)
      .find('code')
      .text();

    expect(command).toBe(CHECK);
  });

  it('adds one to the stored count on each press', async () => {
    const home = mount(HomeView);
    const count = home.find('[aria-live]');
    const before = Number(count.text());

    await home
      .find('button')
      .trigger('click');

    const after = Number(count.text());
    expect(after).toBe(before + 1);
  });

  it('speaks the language chosen', async () => {
    const view = mount(HomeView);

    applyLanguage(last);
    await nextTick();

    const lede = view
      .find('main h1 + p')
      .text();
    expect(lede).toBe(resources[last].common.homeLedeNuxt);
  });
});

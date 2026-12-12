import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';

import { installProviders } from './installProviders';

const Probe = defineComponent({
  render: () => {
    return h('p', 'under the providers');
  },
});

describe('installProviders', () => {
  it('renders what sits under it', () => {
    const app = mount(Probe, { global: { plugins: [installProviders] } });

    const actual = app.text();
    expect(actual).toBe('under the providers');
  });
});

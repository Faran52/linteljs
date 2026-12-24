import {
  defineComponent,
  h,
  unref,
} from 'vue';
import { mount } from '@vue/test-utils';

import { useCounter } from './counterStore';

const Probe = defineComponent({
  setup: () => {
    const one = useCounter();
    const two = useCounter();

    return () => {
      const oneCount = unref(one.count);
      const twoCount = unref(two.count);

      return h('div', [
        h('button', {
          type: 'button',
          onClick: one.add,
        }, oneCount),
        h('output', twoCount),
      ]);
    };
  },
});

describe('useCounter', () => {
  it('counts up, and every reader sees the same count', async () => {
    const app = mount(Probe);

    const before = app.text();
    expect(before).toBe('00');

    await app
      .find('button')
      .trigger('click');

    const after = app.text();
    expect(after).toBe('11');
  });
});

import {
  fireEvent,
  render,
  within,
} from '@testing-library/svelte';

import CounterProbe from '@mocks/CounterProbe.svelte';
import WithStore from '@mocks/WithStore.svelte';

describe('storeProvider', () => {
  it('gives each rendered app a store of its own', async () => {
    const one = render(WithStore, { component: CounterProbe });
    const other = render(WithStore, { component: CounterProbe });
    const clicked = within(one.container).getByRole('button');
    const untouched = within(other.container).getByRole('button');

    await fireEvent.click(clicked);

    const counted = clicked.textContent;
    const kept = untouched.textContent;

    expect(counted).toBe('one 1');
    expect(kept).toBe('one 0');
  });
});

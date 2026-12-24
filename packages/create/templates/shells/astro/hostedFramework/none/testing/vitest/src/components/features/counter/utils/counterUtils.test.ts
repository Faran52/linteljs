import { $count } from '@store/counter/counterStore';

import { startCounter } from './counterUtils';

describe('startCounter', () => {
  afterEach(() => {
    document.body.replaceChildren();
    $count.set(0);
  });

  it('shows the count wherever it is marked, and adds one on each press', () => {
    document.body.innerHTML = '<b data-count></b><i data-count></i><button data-add></button>';

    startCounter();

    expect(document.body.textContent).toBe('00');

    const button = document.querySelector<HTMLElement>('[data-add]');

    button?.click();
    button?.click();

    expect(document.body.textContent).toBe('22');
  });
});

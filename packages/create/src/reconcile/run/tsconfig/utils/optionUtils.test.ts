import { expect, it } from 'vitest';

import { optionOf } from './optionUtils';

it.each([
  [
    'a name in any case',
    'ESNext',
    'esnext',
  ],
  [
    'a value that is no text',
    false,
    'false',
  ],
  [
    'none for one that is unset',
    null,
    undefined,
  ],
])('reads %s', (_, module, expected) => {
  const option = optionOf({ module }, 'module');

  expect(option).toBe(expected);
});

it('reads none for one that is not there', () => {
  const option = optionOf({}, 'module');

  expect(option).toBeUndefined();
});

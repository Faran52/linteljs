import { expect, it } from 'vitest';

import { type Share } from '@assemble/utils/shareUtils';

import { isInteropOff, optionOf } from './optionUtils';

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

it.each<[string, Share, boolean]>([
  [
    'off by itself',
    {},
    true,
  ],
  [
    'off under a module that sets none',
    { module: 'ESNext' },
    true,
  ],
  [
    'set by the project',
    { esModuleInterop: false },
    false,
  ],
  [
    'on under Node.js',
    { module: 'Node16' },
    false,
  ],
  [
    'on under a module that keeps each import',
    { module: 'Preserve' },
    false,
  ],
])('reads the interop as %s', (_, options, expected) => {
  const isOff = isInteropOff(options);

  expect(isOff).toBe(expected);
});

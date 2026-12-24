import { expect, it } from 'vitest';

import { textOf } from './contentUtils';

it('reads the text a file holds, and none in bytes or where there is no file', () => {
  const text = textOf('text\n');
  const none = textOf(new Uint8Array([0x89, 0x50]));
  const absent = textOf(null);

  expect(text).toBe('text\n');
  expect(none).toBe('');
  expect(absent).toBe('');
});

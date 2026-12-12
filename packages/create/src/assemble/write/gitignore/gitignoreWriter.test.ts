import { expect, it } from 'vitest';

import { gitignoreWriter } from './gitignoreWriter';

it('writes one line per entry, in the order given', () => {
  const text = gitignoreWriter({ gitignore: [
    'node_modules/',
    '.env',
    '!.env.example',
  ] });

  expect(text).toBe('node_modules/\n.env\n!.env.example\n');
});

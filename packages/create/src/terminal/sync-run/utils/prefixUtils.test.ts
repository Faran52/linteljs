import { expect, it } from 'vitest';

import { prefixOf } from './prefixUtils';

it('prefixes a project\'s lines with its dir, and the root\'s with nothing', () => {
  const web = prefixOf('apps/web');
  const root = prefixOf('.');

  expect(web).toBe('apps/web: ');
  expect(root).toBe('');
});

import { expect, it } from 'vitest';

import { pnpmWorkspaceWriter } from './pnpmWorkspaceWriter';

it('allows each build sorted, every name quoted', () => {
  const text = pnpmWorkspaceWriter({ allowBuilds: [
    'unrs-resolver',
    'msw',
    '@swc/core',
  ] });

  expect(text).toBe("allowBuilds:\n  '@swc/core': true\n  'msw': true\n  'unrs-resolver': true\n");
});

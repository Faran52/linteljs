import { expect, it } from 'vitest';

import { pnpmWorkspaceAdditionMerge } from './pnpmWorkspaceAdditionMerge';

it('keeps every catalog version the workspace has, and adds the ones it lacks', () => {
  const world = [
    'packages:',
    "  - 'apps/*'",
    '',
    'catalog:',
    '  # held back until the forms move',
    '  react: ^18.3.0',
    '  zod: ^3.0.0',
    '',
  ].join('\n');
  const tree = [
    'packages:',
    "  - 'apps/*'",
    '',
    'catalog:',
    "  'expo': '~58.1.4'",
    "  'react': '^19.3.1'",
    "  'zod': '^4.6.7'",
    '',
  ].join('\n');
  const merged = pnpmWorkspaceAdditionMerge(world, tree, 'pnpm-workspace.yaml');

  expect(merged).toContain('  react: ^18.3.0\n');
  expect(merged).toContain('  zod: ^3.0.0\n');
  expect(merged).toContain("  'expo': '~58.1.4'\n");
  expect(merged).not.toContain('19.3.1');
  expect(merged).not.toContain('4.6.7');
});

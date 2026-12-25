import { expect, it } from 'vitest';

import { type Change, type World } from '@reconcile/types';

import { droppedPackageNoticesOf } from './droppedPackageUtils';

const OURS = JSON.stringify({
  dependencies: { react: '^19.3.0' },
  devDependencies: { eslint: '^10.0.0' },
});

const updateTo = (path: string, content: string): Change => {
  const change: Change = {
    kind: 'update',
    path,
    content,
    needsApproval: false,
  };

  return change;
};

it('names each package taken out of a package.json, with the version it had', () => {
  const root = JSON.stringify({
    dependencies: {
      'eslint-config-next': '^15.5.0',
      'react': '^19.0.0',
    },
    devDependencies: {
      eslint: '^9.0.0',
      prettier: '^3.0.0',
    },
  });
  const web = JSON.stringify({ devDependencies: { globals: '^16.5.0' } });
  const world: World = new Map([['package.json', root], ['apps/web/package.json', web]]);
  const notices = droppedPackageNoticesOf(world, [
    updateTo('package.json', OURS),
    updateTo('apps/web/package.json', OURS),
  ]);

  expect(notices).toStrictEqual([
    'package.json packages removed, which the linteljs setup replaces. Put back any your code uses:\n'
    + '    prettier: ^3.0.0\n    eslint-config-next: ^15.5.0',
    'apps/web/package.json packages removed, which the linteljs setup replaces. Put back any your code uses:\n'
    + '    globals: ^16.5.0',
  ]);
});

it('says nothing where every package stays, or for a file that is no package.json or is new', () => {
  const world: World = new Map([
    ['package.json', '{ "devDependencies": { "eslint": "^9.0.0" } }'],
    ['tsconfig.json', '{ "devDependencies": { "globals": "^16.5.0" } }'],
  ]);
  const created: Change = {
    kind: 'create',
    path: 'apps/web/package.json',
    content: OURS,
    needsApproval: false,
  };
  const notices = droppedPackageNoticesOf(world, [
    updateTo('package.json', OURS),
    updateTo('tsconfig.json', '{}'),
    created,
  ]);

  expect(notices).toStrictEqual([]);
});

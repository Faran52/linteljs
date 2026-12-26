import { expect, it } from 'vitest';

import { type World } from '@reconcile/types';

import { type Tree } from '../../verify/constants';

import { missingNoticesOf } from './missingNoticeUtils';

const TREE: Tree = {
  writes: [],
  projects: [
    {
      dir: 'apps/web',
      shares: [],
    },
    {
      dir: 'packages/ui',
      shares: [],
    },
  ],
};

it('names a missing project, its folder, and both ways on', () => {
  const world: World = new Map([['apps/web/package.json', '{}']]);
  const notices = missingNoticesOf(TREE, world);

  expect(notices).toStrictEqual([
    'packages/ui has no package.json, and linteljs.config.json records it, so nothing was written there. '
    + 'If you removed the project, take "ui" out of "projects" in linteljs.config.json. If not, restore its folder. '
    + 'Then run sync again.',
  ]);
});

it('says nothing of the project an --add writes', () => {
  const world: World = new Map([['apps/web/package.json', '{}']]);
  const notices = missingNoticesOf(TREE, world, 'packages/ui');

  expect(notices).toStrictEqual([]);
});

import { expect, it } from 'vitest';

import { type Tree, type TreeProject } from '../../../verify/constants';

import {
  dirsOf,
  manifestIn,
  manifestPathsOf,
} from './manifestUtils';

const treeOf = (dirs: readonly string[]): Tree => {
  const projects = dirs
    .map((dir) => {
      const project: TreeProject = {
        dir,
        shares: [],
      };

      return project;
    });
  const tree: Tree = {
    writes: [],
    projects,
  };

  return tree;
};

it('names each project in config order and the root last, once', () => {
  const mono = treeOf(['apps/web', 'packages/core']);
  const single = treeOf(['.']);
  const dirs = dirsOf(mono);
  const paths = manifestPathsOf(mono);
  const alone = dirsOf(single);

  expect(dirs).toStrictEqual([
    'apps/web',
    'packages/core',
    '.',
  ]);

  expect(paths).toStrictEqual([
    'apps/web/package.json',
    'packages/core/package.json',
    'package.json',
  ]);

  expect(alone).toStrictEqual(['.']);
});

it('reads the package.json of a project, and none as empty', () => {
  const world = new Map([['package.json', '{ "name": "mine" }']]);
  const found = manifestIn(world, 'package.json');
  const none = manifestIn(world, 'apps/web/package.json');

  expect(found).toStrictEqual({ name: 'mine' });
  expect(none).toStrictEqual({});
});

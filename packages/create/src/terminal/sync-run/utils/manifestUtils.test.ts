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

it('names each project in config order and the root last', () => {
  const tree = treeOf(['apps/web', 'packages/core']);
  const dirs = dirsOf(tree);
  const paths = manifestPathsOf(tree);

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
});

it('names a project at the root once', () => {
  const tree = treeOf(['.']);
  const paths = manifestPathsOf(tree);

  expect(paths).toStrictEqual(['package.json']);
});

it('reads the package.json of a project, and none as empty', () => {
  const world = new Map([['package.json', '{ "name": "mine" }']]);
  const found = manifestIn(world, 'package.json');
  const none = manifestIn(world, 'apps/web/package.json');

  expect(found).toStrictEqual({ name: 'mine' });
  expect(none).toStrictEqual({});
});

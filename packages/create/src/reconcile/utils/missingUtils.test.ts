import {
  describe,
  expect,
  it,
} from 'vitest';

import { type Tree } from '../../verify/constants';
import { type Change, type World } from '../types';

import { changesOutside, missingDirsOf } from './missingUtils';

const projectAt = (dir: string): Tree['projects'][number] => {
  const project: Tree['projects'][number] = {
    dir,
    shares: [],
  };

  return project;
};

const removalAt = (path: string): Change => {
  const removal: Change = {
    kind: 'remove',
    path,
    needsApproval: false,
  };

  return removal;
};

describe('missingDirsOf', () => {
  const TREE: Tree = {
    writes: [],
    projects: [
      'apps/web',
      'packages/ui',
      'packages/core',
    ].map(projectAt),
  };

  const WORLD: World = new Map([
    ['apps/web/package.json', ''],
    ['packages/ui/package.json', null],
    ['packages/ui/AGENTS.md', 'ours\n'],
  ]);

  it('names each project with no package.json', () => {
    const missing = missingDirsOf(TREE, WORLD);

    expect(missing).toStrictEqual(['packages/ui', 'packages/core']);
  });

  it('leaves out the project the run adds', () => {
    const missing = missingDirsOf(TREE, WORLD, 'packages/ui');

    expect(missing).toStrictEqual(['packages/core']);
  });
});

describe('changesOutside', () => {
  it('drops every change in the dirs, and none in a dir one of them starts the name of', () => {
    const changes = [
      'packages/ui/AGENTS.md',
      'packages/ui-kit/AGENTS.md',
      'AGENTS.md',
    ].map(removalAt);
    const outside = changesOutside(changes, ['packages/core', 'packages/ui']);

    expect(outside).toStrictEqual(changes.slice(1));
  });
});

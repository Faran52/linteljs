import { expect, it } from 'vitest';

import { type Change, type World } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';

import { setupNoticesOf } from './setupUtils';

const SETUP = '__mocks__/setupTests.ts';

const TREE: Tree = {
  writes: [
    {
      path: 'package.json',
      content: '{}',
      source: 'common',
    },
    {
      path: SETUP,
      content: 'export {};\n',
      source: 'assemble/write/setup-tests',
    },
  ],
  projects: [],
};

const createdAt = (path: string, content = `setupFiles: ['./${SETUP}']`): Change => {
  const change: Change = {
    kind: 'create',
    path,
    content,
    needsApproval: false,
  };

  return change;
};

const CONFLICT: Change = {
  kind: 'conflict',
  path: 'vitest.config.ts',
  content: `setupFiles: ['./${SETUP}']`,
  needsApproval: true,
};

const noticesOf = (change: Change, current: string | null = null): string[] => {
  const world: World = new Map([[SETUP, current]]);

  return setupNoticesOf(TREE, world, [change]);
};

it.each(['vitest.config.ts', 'jest.config.js'])('names the setup file a new %s runs and the project lacks', (path) => {
  const change = createdAt(path);
  const notices = noticesOf(change);

  expect(notices).toStrictEqual([
    `${path} runs ${SETUP} before every suite, and there is none, so tests fail: add it with what your suites share, `
    + 'such as the mocks and the cleanup, or take its line out.',
  ]);
});

it('says nothing where the setup file is there', () => {
  const change = createdAt('vitest.config.ts');
  const notices = noticesOf(change, 'mine\n');

  expect(notices).toStrictEqual([]);
});

it.each([
  ['a config that names none', createdAt('vitest.config.ts', 'export default {};')],
  ['another file that names it', createdAt('README.md')],
  ['a config that moves aside for ours', CONFLICT],
])('says nothing for %s', (_name, change) => {
  const notices = noticesOf(change);

  expect(notices).toStrictEqual([]);
});

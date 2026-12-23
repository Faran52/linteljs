import { expect, it } from 'vitest';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { type World } from '../../types';

import { agentFilesRun } from './agentFilesRun';

const KEPT = [
  'AGENTS.md',
  'CLAUDE.md',
  'apps/web/AGENTS.md',
  '.cursor/rules/linteljs-testing.mdc',
];

const LEFT = [
  'apps/web/src/main.ts',
  'apps/web/package.json',
  'eslint.config.ts',
  'linteljs.config.json',
  'package.json',
  'tsconfig.json',
];

const REFERENCE = 'plugins/linteljs/skills/linteljs/references/gone.md';

const writeOf = (path: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content: 'new\n',
    source: 'shells/next/base',
  };

  return write;
};

it('keeps the changes to the agent files, removals included, and no other', () => {
  const tree: Tree = {
    writes: [...KEPT, ...LEFT].map(writeOf),
    projects: [],
  };
  const world: World = new Map([
    ['apps/web/package.json', 'not JSON\n'],
    ['eslint.config.ts', 'edited\n'],
    [REFERENCE, 'ours\n'],
  ]);

  const changes = agentFilesRun(tree, world);
  const paths = changes
    .map(({ path }) => {
      return path;
    });

  expect(paths).toStrictEqual([...KEPT, REFERENCE]);
});

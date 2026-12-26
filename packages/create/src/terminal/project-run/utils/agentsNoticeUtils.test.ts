import { expect, it } from 'vitest';

import { type World } from '@reconcile/types';

import { type Tree, type TreeWrite } from '../../../verify/constants';

import { agentsImportNoticesOf } from './agentsNoticeUtils';

const writeOf = (path: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content: '@AGENTS.md\n',
    source: 'agents',
  };

  return write;
};

const TREE: Tree = {
  writes: [
    writeOf('CLAUDE.md'),
    writeOf('apps/web/CLAUDE.md'),
    writeOf('AGENTS.md'),
  ],
  projects: [],
};

it('names each CLAUDE.md that does not import the AGENTS.md beside it, and no other file', () => {
  const world: World = new Map([
    ['CLAUDE.md', '# Mine\n'],
    ['apps/web/CLAUDE.md', 'See AGENTS.md, or me@AGENTS.md\n'],
    ['AGENTS.md', '# Mine\n'],
  ]);
  const notices = agentsImportNoticesOf(TREE, world);

  expect(notices).toStrictEqual([
    'CLAUDE.md is yours and stays as it is, so Claude Code does not read the AGENTS.md beside it. '
    + 'Add the line @AGENTS.md to it.',
    'apps/web/CLAUDE.md is yours and stays as it is, so Claude Code does not read the AGENTS.md beside it. '
    + 'Add the line @AGENTS.md to it.',
  ]);
});

it.each([
  ['imports it on a line of its own', '# Mine\n\n@AGENTS.md\n'],
  ['opens with it', '@AGENTS.md\n\n# Mine\n'],
  ['imports it inside a line', 'Read @./AGENTS.md first.\n'],
  ['is absent', null],
])('says nothing of one that %s', (_title, content) => {
  const world: World = new Map([['CLAUDE.md', content]]);
  const notices = agentsImportNoticesOf(TREE, world);

  expect(notices).toStrictEqual([]);
});

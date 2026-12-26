import { posix } from 'node:path';

import { textOf } from '@utils/contentUtils';

import { AGENTS_IMPORT } from '@assemble/write/claude-md/constants';
import { type World } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';

const IMPORTS_AGENTS = /(?:^|\s)@(?:\.\/)?AGENTS\.md\b/u;

// Each CLAUDE.md the directory had that Claude Code reads without the AGENTS.md beside it.
export const agentsImportNoticesOf = ({ writes }: Tree, world: World): string[] => {
  return writes
    .filter(({ path }) => {
      const current = world.get(path) ?? null;
      const text = textOf(current);

      return posix.basename(path) === 'CLAUDE.md' && current !== null && !IMPORTS_AGENTS.test(text);
    })
    .map(({ path }) => {
      return `${path} is yours and stays as it is, so Claude Code does not read the AGENTS.md beside it. `
        + `Add the line ${AGENTS_IMPORT} to it.`;
    });
};

import { posix } from 'node:path';

import { uniq } from 'es-toolkit';

import { projectsWith, type RuleProject } from '../utils/ruleGroupUtils';

import { AGENTS_IMPORT } from './constants';

export interface ClaudeMd {
  path: string;
  content: string;
}

// Each imports the AGENTS.md beside it, so the instructions are written once.
export const claudeMdWriter = (projects: readonly RuleProject[]): ClaudeMd[] => {
  const dirs = projectsWith(projects, 'claude-code')
    .flatMap(({ dir }) => {
      const rootAndOwn = ['.', dir];

      return rootAndOwn;
    });

  return uniq(dirs)
    .map((dir) => {
      const file: ClaudeMd = {
        path: posix.join(dir, 'CLAUDE.md'),
        content: `${AGENTS_IMPORT}\n`,
      };

      return file;
    });
};

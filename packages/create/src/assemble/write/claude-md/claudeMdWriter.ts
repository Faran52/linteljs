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
  const paths = projectsWith(projects, 'claude-code')
    .flatMap(({ dir }) => {
      const rootAndOwn = ['CLAUDE.md', posix.join(dir, 'CLAUDE.md')];

      return rootAndOwn;
    });

  return uniq(paths)
    .map((path) => {
      const file: ClaudeMd = {
        path,
        content: `${AGENTS_IMPORT}\n`,
      };

      return file;
    });
};

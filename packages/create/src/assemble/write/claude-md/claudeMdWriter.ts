import { posix } from 'node:path';

import { uniq } from 'es-toolkit';

import { picksOf, type RuleProject } from '../utils/ruleGroupUtils';

export interface ClaudeMd {
  path: string;
  content: string;
}

// Each imports the AGENTS.md beside it, so the instructions are written once.
export const claudeMdWriter = (projects: readonly RuleProject[]): ClaudeMd[] => {
  const dirs = projects
    .filter(({ answers }) => {
      return picksOf(answers, 'agents').includes('claude-code');
    })
    .flatMap(({ dir }) => {
      const rootAndOwn = ['.', dir];

      return rootAndOwn;
    });

  return uniq(dirs)
    .map((dir) => {
      const file: ClaudeMd = {
        path: posix.join(dir, 'CLAUDE.md'),
        content: '@AGENTS.md\n',
      };

      return file;
    });
};

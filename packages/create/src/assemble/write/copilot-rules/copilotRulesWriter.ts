import { posix } from 'node:path';

import {
  projectsWith,
  ruleGroupsOf,
  type RuleProject,
} from '../utils/ruleGroupUtils';
import {
  bodyOf,
  globsOf,
  type RuleFile,
} from '../utils/ruleTextUtils';

// The whole rule, since Copilot documents no way for an instructions file to bring in another.
export const copilotRulesWriter = (
  projects: readonly RuleProject[],
  fragments: ReadonlyMap<string, string>,
): RuleFile[] => {
  const groups = ruleGroupsOf(projectsWith(projects, 'copilot'));

  return groups
    .map((group) => {
      const name = posix.basename(group.name, '.md');
      const globs = globsOf(group, fragments);
      const applyTo = globs === '' ? '**' : globs;
      const body = bodyOf(group, fragments);
      const file: RuleFile = {
        path: `.github/instructions/linteljs-${name}.instructions.md`,
        content: `---\napplyTo: "${applyTo}"\n---\n\n${body}`,
      };

      return file;
    });
};

import { posix } from 'node:path';

import { REFERENCES_DIR } from '../rule-references/constants';
import {
  projectsWith,
  ruleGroupsOf,
  type RuleProject,
} from '../utils/ruleGroupUtils';
import {
  globsOf,
  type RuleFile,
  titleOf,
} from '../utils/ruleTextUtils';

// Cursor's agent opens a file a rule mentions, so each rule names its reference. Globs stand unquoted, as its docs do.
export const cursorRulesWriter = (
  projects: readonly RuleProject[],
  fragments: ReadonlyMap<string, string>,
): RuleFile[] => {
  const groups = ruleGroupsOf(projectsWith(projects, 'cursor'));

  return groups
    .map((group) => {
      const name = posix.basename(group.name, '.md');
      const title = titleOf(group, fragments);
      const globs = globsOf(group, fragments);
      const scope = globs === '' ? 'alwaysApply: true' : `globs: ${globs}\nalwaysApply: false`;
      const reference = posix.join(REFERENCES_DIR, group.name);
      const file: RuleFile = {
        path: `.cursor/rules/linteljs-${name}.mdc`,
        content: `---\ndescription: ${title}\n${scope}\n---\n\nRead \`@${reference}\` before editing, and follow it.\n`,
      };

      return file;
    });
};

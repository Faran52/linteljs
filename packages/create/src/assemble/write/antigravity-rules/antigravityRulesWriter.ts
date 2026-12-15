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

// Antigravity drops a rule without a `trigger`, and reads an unquoted leading `*` as a YAML alias.
export const antigravityRulesWriter = (
  projects: readonly RuleProject[],
  fragments: ReadonlyMap<string, string>,
): RuleFile[] => {
  const groups = ruleGroupsOf(projectsWith(projects, 'antigravity'));

  return groups
    .map((group) => {
      const globs = globsOf(group, fragments);
      const trigger = globs === '' ? 'trigger: always_on' : `trigger: glob\nglobs: "${globs}"`;
      const body = bodyOf(group, fragments);
      const file: RuleFile = {
        path: `.agents/rules/linteljs-${group.name}`,
        content: `---\n${trigger}\n---\n\n${body}`,
      };

      return file;
    });
};

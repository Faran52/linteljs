import { posix } from 'node:path';

import { ruleGroupsOf, type RuleProject } from '../utils/ruleGroupUtils';
import { bodyOf, type RuleFile } from '../utils/ruleTextUtils';

import { REFERENCES_DIR } from './constants';

export const ruleReferencesWriter = (
  projects: readonly RuleProject[],
  fragments: ReadonlyMap<string, string>,
): RuleFile[] => {
  return ruleGroupsOf(projects)
    .map((group) => {
      const reference: RuleFile = {
        path: posix.join(REFERENCES_DIR, group.name),
        content: bodyOf(group, fragments),
      };

      return reference;
    });
};

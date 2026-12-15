import { posix } from 'node:path';

import { ruleGroupsOf, type RuleProject } from '../utils/ruleGroupUtils';

import { REFERENCES_DIR } from './constants';
import { forProjects } from './utils/conditionUtils';

export interface RuleReference {
  path: string;
  content: string;
}

const PATHS = /^---\npaths:\n(?: {2}- .+\n)+---\n/u;

// A run the answers dropped leaves the blank lines that stood on both sides of it.
const BLANK_LINES = /\n{3,}/gu;

// The skill names each file for a kind of change, so the `paths:` list a path-scoped tool reads is left out.
export const ruleReferencesWriter = (
  projects: readonly RuleProject[],
  fragments: ReadonlyMap<string, string>,
): RuleReference[] => {
  return ruleGroupsOf(projects)
    .map((group) => {
      const body = group.fragments
        .map((fragment) => {
          const source = fragments.get(fragment);

          if (source === undefined) {
            throw new Error(`no rule fragment is named ${fragment}`);
          }

          const unscoped = source.replace(PATHS, '');

          return forProjects(unscoped, group.projects).trim();
        })
        .join('\n\n')
        .replaceAll(BLANK_LINES, '\n\n');
      const reference: RuleReference = {
        path: posix.join(REFERENCES_DIR, group.name),
        content: `${body}\n`,
      };

      return reference;
    });
};

import { posix } from 'node:path';

import {
  BLANK_LINES,
  HEADING,
  PATHS,
  QUOTED,
} from '../constants';

import { forProjects } from './conditionUtils';
import { type RuleGroup } from './ruleGroupUtils';

export interface RuleFile {
  path: string;
  content: string;
}

const sourcesOf = (group: RuleGroup, fragments: ReadonlyMap<string, string>): string[] => {
  return group.fragments
    .map((fragment) => {
      const source = fragments.get(fragment);

      if (source === undefined) {
        throw new Error(`no rule fragment is named ${fragment}`);
      }

      return source;
    });
};

// Without the fragment's `paths:` list, which each tool spells its own way.
export const bodyOf = (group: RuleGroup, fragments: ReadonlyMap<string, string>): string => {
  const body = sourcesOf(group, fragments)
    .map((source) => {
      const unscoped = source.replace(PATHS, '');

      return forProjects(unscoped, group.projects).trim();
    })
    .join('\n\n')
    .replaceAll(BLANK_LINES, '\n\n');

  return `${body}\n`;
};

export const titleOf = (group: RuleGroup, fragments: ReadonlyMap<string, string>): string => {
  const body = bodyOf(group, fragments);
  const title = HEADING.exec(body)?.[1];

  if (title === undefined) {
    throw new Error(`the rule ${group.name} has no heading`);
  }

  return title;
};

// The tools split their globs on commas, so a brace group's own comma would cut a glob in half.
const expandedOf = (glob: string): string[] => {
  const group = /\{([^{}]+)\}/u.exec(glob);

  if (group?.[1] === undefined) {
    const plain = [glob];

    return plain;
  }

  const before = glob.slice(0, group.index);
  const after = glob.slice(group.index + group[0].length);

  return group[1]
    .split(',')
    .flatMap((alternative) => {
      return expandedOf(`${before}${alternative}${after}`);
    });
};

// Comma-separated and read from the workspace root; empty where the rule holds for every file.
export const globsOf = (group: RuleGroup, fragments: ReadonlyMap<string, string>): string => {
  return sourcesOf(group, fragments)
    .flatMap((source) => {
      const listed = PATHS.exec(source)?.[1];
      const quoted = listed === undefined ? [] : [...listed.matchAll(QUOTED)];

      return quoted
        .flatMap(([glob]) => {
          return expandedOf(glob);
        });
    })
    .flatMap((glob) => {
      return group.projects
        .map(({ dir }) => {
          return posix.join(dir, glob);
        });
    })
    .join(',');
};

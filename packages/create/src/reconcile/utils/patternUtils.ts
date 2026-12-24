import {
  PROJECT_DIR,
  REMOVABLE,
  STRIPPED,
} from '../constants';

// `/**` ends a pattern for a whole folder; `*` stands once, in the last segment, and stays inside it.
export const matches = (path: string, pattern: string): boolean => {
  if (pattern.endsWith('/**')) {
    const folder = pattern.slice(0, pattern.indexOf('**'));

    return path.startsWith(folder);
  }

  const star = pattern.indexOf('*');

  if (star === -1) {
    return path === pattern;
  }

  const start = pattern.slice(0, star);
  const end = pattern.slice(star + 1);
  const rest = path.slice(star);

  return path.startsWith(start) && rest.endsWith(end) && !rest.includes('/');
};

export const isOneOf = (path: string, patterns: readonly string[]): boolean => {
  return patterns
    .some((pattern) => {
      return matches(path, pattern);
    });
};

export const isRemovable = (path: string): boolean => {
  return isOneOf(path, REMOVABLE);
};

// The files linteljs keeps up to date for the agents, at the root or in a project's dir.
export const isAgentFile = (path: string): boolean => {
  const local = path.replace(PROJECT_DIR, '');
  const isMerged = STRIPPED
    .some((stripped) => {
      return stripped.path === local;
    });

  return isMerged || local === 'CLAUDE.md' || isRemovable(path);
};

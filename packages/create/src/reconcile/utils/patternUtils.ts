import {
  PROJECT_DIR,
  REMOVABLE,
  STRIPPED,
} from '../constants';

// `/**` ends a pattern for a whole folder; `*` stays inside one segment.
export const matches = (path: string, pattern: string): boolean => {
  if (pattern.endsWith('/**')) {
    const prefix = pattern.replace(/\*\*$/u, '');

    return path.startsWith(prefix);
  }

  const source = pattern
    .split('*')
    .map((part) => {
      return RegExp.escape(part);
    })
    .join('[^/]*');
  const glob = new RegExp(`^${source}$`, 'u');

  return glob.test(path);
};

export const isRemovable = (path: string): boolean => {
  return REMOVABLE
    .some((pattern) => {
      return matches(path, pattern);
    });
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

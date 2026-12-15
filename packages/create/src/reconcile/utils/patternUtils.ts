import { REMOVABLE } from '../constants';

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

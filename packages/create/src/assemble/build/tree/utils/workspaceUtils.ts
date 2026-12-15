import { type TreeWrite } from '../../../../verify/constants';

const pathsOf = (writes: readonly TreeWrite[]): Set<string> => {
  const paths = writes
    .map(({ path }) => {
      return path;
    });

  return new Set(paths);
};

// Each override takes the place of the write at its path.
export const overriddenBy = (writes: readonly TreeWrite[], overrides: readonly TreeWrite[]): TreeWrite[] => {
  const overridden = pathsOf(overrides);
  const kept = writes
    .filter(({ path }) => {
      return !overridden.has(path);
    });

  const replaced = [...kept, ...overrides];

  return replaced;
};

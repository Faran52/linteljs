import { isNil } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Change, type World } from '@reconcile/types';
import { matches } from '@reconcile/utils/patternUtils';

import { type Tree } from '../../../verify/constants';

const RUNNER_CONFIGS = ['vitest.config.*', 'jest.config.*'];

const SETUP = '__mocks__/setupTests.*';

const isRunnerConfig = (path: string): boolean => {
  return RUNNER_CONFIGS
    .some((pattern) => {
      return matches(path, pattern);
    });
};

// A test config this run writes names a setup file, which is the project's to write, since ours imports our starter.
export const setupNoticesOf = (tree: Tree, world: World, changes: readonly Change[]): string[] => {
  const missing = tree.writes
    .filter(({ path }) => {
      const current = world.get(path);

      return matches(path, SETUP) && isNil(current);
    });

  return changes
    .flatMap((change) => {
      if (change.kind !== 'create' || !isRunnerConfig(change.path)) {
        return [];
      }

      return missing
        .filter(({ path }) => {
          return textOf(change.content).includes(path);
        })
        .map(({ path }) => {
          return `${change.path} runs ${path} before every suite, and there is none, so tests fail: add it with `
            + 'what your suites share, such as the mocks and the cleanup, or take its line out.';
        });
    });
};

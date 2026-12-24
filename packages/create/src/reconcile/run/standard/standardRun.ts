import { isNil } from 'es-toolkit';

import { type Tree } from '../../../verify/constants';
import { REFRESHED, STANDARD } from '../../constants';
import {
  type Change,
  type LintConfig,
  type World,
} from '../../types';
import { isAgentFile, matches } from '../../utils/patternUtils';
import { changesRun } from '../changes/changesRun';
import { lintConfigRun } from '../lint-config/lintConfigRun';

const LINT_CONFIG = 'eslint.config.ts';

const isStandard = (path: string, world: World): boolean => {
  const isListed = isAgentFile(path) || STANDARD
    .some((pattern) => {
      return matches(path, pattern);
    });
  const current = world.get(path);
  const isRefreshed = !isNil(current) && REFRESHED.includes(path);

  return isListed || isRefreshed;
};

// What a project that already has its source takes: the tooling, and never a starter file. ESLint loads one config, so
// one in another spelling moves aside for ours.
export const standardRun = (tree: Tree, world: World, lintConfigs: readonly LintConfig[]): Change[] => {
  const writes = tree.writes
    .filter(({ path }) => {
      return isStandard(path, world);
    });
  const lintChanges = tree.writes
    .filter(({ path }) => {
      return path === LINT_CONFIG;
    })
    .flatMap((write) => {
      return lintConfigRun(write, lintConfigs);
    });
  const standard = changesRun({
    ...tree,
    writes,
  }, world);

  const changes = [...lintChanges, ...standard];

  return changes;
};

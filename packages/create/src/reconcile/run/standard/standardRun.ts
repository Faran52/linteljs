import { type Tree } from '../../../verify/constants';
import { EXISTING_POLICY, STANDARD } from '../../constants';
import {
  type Change,
  type LintConfig,
  type World,
} from '../../types';
import { isAgentFile, matches } from '../../utils/patternUtils';
import { changesRun } from '../changes/changesRun';
import { lintConfigRun } from '../lint-config/lintConfigRun';

const LINT_CONFIG = 'eslint.config.ts';

const isStandard = (path: string): boolean => {
  return isAgentFile(path) || STANDARD
    .some((pattern) => {
      return matches(path, pattern);
    });
};

// What a project that already has its source takes: the tooling, and never a starter file. ESLint loads one config, so
// one in another spelling moves aside for ours.
export const standardRun = (tree: Tree, world: World, lintConfigs: readonly LintConfig[]): Change[] => {
  const writes = tree.writes
    .filter(({ path }) => {
      return isStandard(path);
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
  }, world, EXISTING_POLICY);

  const changes = [...lintChanges, ...standard];

  return changes;
};

import {
  isNil,
  isString,
  partition,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Answered } from '@choices/read/manifest/manifestReader';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { REFRESHED, STANDARD } from '../../constants';
import {
  type Change,
  type LintConfig,
  type World,
} from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import {
  isAgentFile,
  isOneOf,
  matches,
} from '../../utils/patternUtils';
import { changesRun, isBirthOnly } from '../changes/changesRun';
import { lintConfigRun } from '../lint-config/lintConfigRun';
import { SOURCE } from '../tsconfig/constants';

import {
  LINT_CONFIG,
  MANIFEST,
  PACK_CONFIG,
  SETUP,
} from './constants';
import { type StandardFiles, standardManifestOf } from './utils/manifestUtils';
import { namedPackagesOf } from './utils/namedUtils';

const isPackedElsewhere = (world: World): boolean => {
  const text = world.get(MANIFEST);
  const manifest = isString(text) ? jsonObjectOf(text, MANIFEST) : {};
  const { build } = objectAt(manifest, 'scripts', MANIFEST);

  return isString(build) && !build.includes('tsdown');
};

const isStandard = ({ path, source }: TreeWrite, world: World): boolean => {
  if (path === PACK_CONFIG && isPackedElsewhere(world)) {
    return false;
  }

  const isListed = isAgentFile(path) || isOneOf(path, STANDARD) || source === SOURCE;
  const current = world.get(path);
  const isRefreshed = !isNil(current) && isOneOf(path, REFRESHED);

  return isListed || isRefreshed;
};

// A test config names its setup file, which the project writes itself, so what the setup imports is needed too.
const setupsNamedIn = (tree: Tree, written: readonly TreeWrite[]): TreeWrite[] => {
  return tree.writes
    .filter(({ path }) => {
      return matches(path, SETUP) && written
        .some(({ content }) => {
          return textOf(content).includes(path);
        });
    });
};

const filesOf = (
  tree: Tree,
  standard: readonly TreeWrite[],
  world: World,
  answered: Answered,
  isMoved: StandardFiles['isMoved'],
  builds: StandardFiles['builds'],
  imported: readonly string[],
): StandardFiles => {
  const written = standard
    .filter(({ path, content }) => {
      const current = world.get(path);

      return isNil(current) || current === content || !isBirthOnly(path);
    });
  const own = standard
    .flatMap((write) => {
      const content = world.get(write.path);
      const kept: TreeWrite[] = isNil(content) || written.includes(write)
        ? []
        : [{
            ...write,
            content,
          }];

      return kept;
    });
  const missing = tree.writes
    .filter((write) => {
      const current = world.get(write.path);

      return !standard.includes(write) && isNil(current);
    })
    .map(({ path }) => {
      return path;
    });
  const setups = setupsNamedIn(tree, written);
  const files: StandardFiles = {
    written: [...written, ...setups],
    own,
    missing,
    named: namedPackagesOf(tree, answered),
    imported,
    isMoved,
    builds,
  };

  return files;
};

// What a project that already has its source takes: the tooling and the packages it needs, and never a starter file.
// ESLint loads one config, so one in another spelling moves aside for ours.
export const standardRun = (
  tree: Tree,
  world: World,
  lintConfigs: readonly LintConfig[],
  named: Answered,
  isMoved: StandardFiles['isMoved'],
  builds: StandardFiles['builds'],
  imported: readonly string[],
): Change[] => {
  const [lintWrites, others] = partition(tree.writes, ({ path }) => {
    return path === LINT_CONFIG;
  });
  const standard = others
    .filter((write) => {
      return isStandard(write, world);
    });
  const compared = [...lintWrites, ...standard];
  const files = filesOf(tree, compared, world, named, isMoved, builds, imported);
  const writes = standard
    .map((write) => {
      const current = world.get(MANIFEST);
      const own = isString(current) ? current : null;

      return write.path === MANIFEST ? standardManifestOf(write, own, files) : write;
    });
  const lintChanges = lintWrites
    .flatMap((write) => {
      return lintConfigRun(write, lintConfigs);
    });
  const standardChanges = changesRun({
    ...tree,
    writes,
  }, world);
  const changes = [...lintChanges, ...standardChanges];

  return changes;
};

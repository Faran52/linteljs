import { posix } from 'node:path';

import {
  isEqual,
  isString,
  union,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tree } from '../../../../verify/constants';
import { type Tsconfigs, type World } from '../../../types';
import { objectAt } from '../../../utils/jsonUtils';
import { referencedOf, tsconfigOf } from '../../../utils/tsconfigUtils';
import {
  BUILD_TSCONFIG,
  CONFIG_DIR,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from '../constants';

import {
  type BuildNames,
  isRootProject,
  projectsOf,
} from './buildScriptUtils';
import {
  type Configs,
  isSolution,
  nearestOf,
} from './inputUtils';
import { type Naming, namingOf } from './namingUtils';

interface SplitInput {
  readonly tree: Tree;
  readonly world: World;
  readonly tsconfigs: Tsconfigs;
  readonly configs: Configs;
  readonly root: Share;
  // The TypeScript no config takes in.
  readonly outside: readonly string[];
  // Whether the root holds our own files already.
  readonly isToolingHeld: boolean;
}

interface Split {
  readonly naming: Naming;
  // The scripts that build a root which then cannot reference more.
  readonly builders: readonly string[];
  readonly covered: readonly string[];
  // Whether the root needs no config of ours beside it.
  readonly isHeld: boolean;
  // The config for the build, null where it needs none.
  readonly split: Share | null;
}

const locationOf = (configs: Configs, name: string): string | undefined => {
  return nearestOf(configs, TSCONFIG, (config, from) => {
    const { [name]: value } = objectAt(config, 'compilerOptions', from);

    if (!isString(value)) {
      return undefined;
    }

    const folder = posix.dirname(from);
    const local = value.replace(CONFIG_DIR, '');

    return posix.join(folder, local);
  });
};

// Where `tsc -b` keeps the record of the root's last build, undefined where a config that extends the root keeps its
// own there too. TypeScript names it for the config.
const recordOf = (configs: Configs): string | undefined => {
  const inherited = locationOf(configs, 'tsBuildInfoFile') ?? locationOf(configs, 'outFile');

  if (inherited !== undefined) {
    return undefined;
  }

  const name = TSCONFIG.replace('.json', '.tsbuildinfo');
  const outDir = locationOf(configs, 'outDir');
  const rootDir = locationOf(configs, 'rootDir') ?? '';
  const relative = posix.relative(rootDir, name);
  const record = outDir === undefined ? name : posix.join(outDir, relative);

  return `./${record}`;
};

// Extends the root for its files and options. References are not inherited.
const buildConfigOf = (configs: Configs, root: Share): Share => {
  const tsBuildInfoFile = recordOf(configs);
  const { references = [] } = root;
  const listed = Array.isArray(references) ? references : [];
  const own = listed
    .filter((reference) => {
      return !isEqual(reference, { path: `./${TOOLING_TSCONFIG}` });
    });
  const build: Share = {
    extends: `./${TSCONFIG}`,
    ...(tsBuildInfoFile === undefined ? {} : { compilerOptions: { tsBuildInfoFile } }),
    ...(own.length === 0 ? {} : { references: own }),
  };

  return build;
};

const namesOf = (root: Share, build: string | null): BuildNames => {
  if (isSolution(root)) {
    const names: BuildNames = {
      projects: projectsOf(root),
      isApart: (path) => {
        return !isRootProject(path);
      },
    };

    return names;
  }

  const text = textOf(build);
  const own = tsconfigOf(text) ?? {};
  const isLeading = referencedOf(BUILD_TSCONFIG, own)
    .includes(TSCONFIG);
  const names: BuildNames = {
    projects: [BUILD_TSCONFIG],
    isApart: (path) => {
      return posix.normalize(path) === BUILD_TSCONFIG && !isLeading;
    },
  };

  return names;
};

// TypeScript builds every config a root with files references, and refuses source that another one holds, so a build of
// that root gets a config of its own. Where one of the scripts cannot name it, none does.
export const splitOf = ({
  tree,
  world,
  tsconfigs: { build, listed },
  configs,
  root,
  outside,
  isToolingHeld,
}: SplitInput): Split => {
  const isBuilt = isSolution(root);
  const names = namesOf(root, build);
  const naming = namingOf(tree, world, names, isBuilt);
  const { named, left } = naming;
  const config = buildConfigOf(configs, root);
  const isFree = build === null || isEqual(tsconfigOf(build), config);
  const isBlocked = !isBuilt && (left.length > 0 || (named.length > 0 && !isFree));
  const builders = isBlocked ? union([...left], [...named]) : [];
  const covered = listed === null || isBlocked ? [] : outside;
  const isHeld = covered.length === 0 && isToolingHeld;
  const isWhole = !isBuilt && (isBlocked || isHeld);
  const split: Split = {
    naming: isWhole ? namingOf(tree, world, null) : naming,
    builders,
    covered,
    isHeld,
    split: isBuilt || isWhole || named.length === 0 ? null : config,
  };

  return split;
};

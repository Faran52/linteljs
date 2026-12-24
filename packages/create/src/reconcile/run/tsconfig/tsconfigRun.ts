import {
  isEqual,
  isNil,
  omit,
  union,
} from 'es-toolkit';

import { type Content, textOf } from '@utils/contentUtils';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { STANDARD } from '../../constants';
import { type Tsconfigs, type World } from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import { isOneOf } from '../../utils/patternUtils';
import {
  isCommented,
  referencedOf,
  tsconfigOf,
} from '../../utils/tsconfigUtils';
import { isBirthOnly } from '../changes/changesRun';

import {
  LINT_CONFIG,
  ROOT_CONFIGS,
  SOURCE,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from './constants';
import { aliasesFor } from './utils/aliasUtils';
import {
  type Configs,
  isInput,
  isSolution,
  pathsAt,
} from './utils/inputUtils';
import {
  changedOptionsOf,
  extendsRoot,
  strictOf,
  toolingOf,
  withTooling,
} from './utils/mergeUtils';

export interface TsconfigOutline {
  // Ours, with each tsconfig as it would stand in this project.
  readonly tree: Tree;
  // The project's text of each of its configs.
  readonly found: World;
  // What a config gains, by its path.
  readonly notices: ReadonlyMap<string, string>;
}

const serializedOf = (config: Share): string => {
  return `${JSON.stringify(config, null, 2)}\n`;
};

const writeOf = (path: string, content: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: SOURCE,
  };

  return write;
};

// The TypeScript this run puts at the root and in scripts/, a build config only while it is ours.
const oursOf = (tree: Tree, world: World, excluded: readonly string[]): string[] => {
  return tree.writes
    .filter(({ path, content }) => {
      const current = world.get(path);
      const isConfig = isOneOf(path, ROOT_CONFIGS) && isOneOf(path, STANDARD);
      const isNew = isNil(current) || (current === content && excluded.includes(path));

      return path === LINT_CONFIG || /^scripts\/.*\.ts$/u.test(path) || (isConfig && isNew);
    })
    .map(({ path }) => {
      return path;
    });
};

const configsOf = ({ texts }: Tsconfigs): Configs => {
  const configs = new Map<string, Share>();

  for (const [path, text] of texts) {
    const config = tsconfigOf(text);

    if (config !== null) {
      configs.set(path, config);
    }
  }

  return configs;
};

const noticeOf = (path: string, text: string, before: Share, after: Share): string => {
  const options = changedOptionsOf(before, after);
  const gained = options.length === 0 ? [] : [`gains ${options.join(', ')}`];
  const left = isEqual(before['exclude'], after['exclude']) ? [] : ['leaves out linteljs\'s own files'];
  const linked = isEqual(before['references'], after['references'])
    ? []
    : [`references ${TOOLING_TSCONFIG}, where ESLint finds linteljs's own files`];
  const parts = [
    ...gained,
    ...left,
    ...linked,
  ];
  const lost = isCommented(text) ? ' Its comments are in the .bak alone.' : '';

  return `${path} keeps your build settings, and ${parts.join('; ')}.${lost}`;
};

// `tsc` alone checks nothing in a config that only references others.
const builtScripts = (content: Content): string => {
  const text = textOf(content);

  return text.replaceAll('tsc --noEmit', 'tsc -b --noEmit');
};

const withWrites = (tree: Tree, writes: readonly TreeWrite[], isBuilt: boolean): Tree => {
  const paths = writes
    .map(({ path }) => {
      return path;
    });
  const others = tree.writes
    .filter(({ path }) => {
      return !paths.includes(path);
    })
    .map((write) => {
      const { path, content } = write;
      const isManifest = isBuilt && path === 'package.json';
      const adapted: TreeWrite = {
        ...write,
        content: isManifest ? builtScripts(content) : content,
      };

      return adapted;
    });
  const whole: Tree = {
    ...tree,
    writes: [...others, ...writes],
  };

  return whole;
};

// No config to keep: ours whole, less the aliases that lead nowhere here.
const freshOf = (tree: Tree, base: Share, aliases: Share): TsconfigOutline => {
  const options = objectAt(base, 'compilerOptions', TSCONFIG);
  const compilerOptions = isEqual(aliases, {})
    ? omit(options, ['paths'])
    : {
        ...options,
        paths: aliases,
      };
  const fresh: Share = {
    ...base,
    compilerOptions,
  };
  const write = writeOf(TSCONFIG, serializedOf(fresh));
  const outline: TsconfigOutline = {
    tree: withWrites(tree, [write], false),
    found: new Map(),
    notices: new Map(),
  };

  return outline;
};

// The configs that name the files a build reads: the root one, or those it hands them to.
const ownersOf = (configs: Configs, root: Share): string[] => {
  const referenced = referencedOf(TSCONFIG, root)
    .filter((path) => {
      return configs.has(path) && path !== TOOLING_TSCONFIG && !isBirthOnly(path);
    });

  const whole = [TSCONFIG];

  return isSolution(root) ? referenced : whole;
};

// Whether the root config already holds our files, and may import a `.ts` by its name as our scripts do.
const isToolingHeld = (configs: Configs, root: Share, ours: readonly string[]): boolean => {
  const { allowImportingTsExtensions, rewriteRelativeImportExtensions } = objectAt(root, 'compilerOptions', TSCONFIG);
  const isImporting = allowImportingTsExtensions === true || rewriteRelativeImportExtensions === true;

  return isImporting && ours
    .every((path) => {
      return isInput(configs, TSCONFIG, path);
    });
};

// What the root's own options reach: its files, or those of a config that extends it.
const isRootOwner = (configs: Configs, owners: readonly string[]): boolean => {
  const entries = [...configs];

  return entries
    .some(([path, config]) => {
      const isRoot = path === TSCONFIG || extendsRoot(path, config);

      return isRoot && owners.includes(path);
    });
};

const mergedOf = (tree: Tree, world: World, tsconfigs: Tsconfigs, root: Share, base: Share): TsconfigOutline => {
  const configs = configsOf(tsconfigs);
  const owners = ownersOf(configs, root);
  const excluded = owners
    .flatMap((path) => {
      return pathsAt(configs, path, 'exclude') ?? [];
    });
  const ours = oursOf(tree, world, excluded);
  const isHeld = isToolingHeld(configs, root, ours);
  const moved = isHeld ? [] : ours;
  const aliases = aliasesFor(base, tree, world, tsconfigs);
  const strictPaths = isRootOwner(configs, owners) ? union([TSCONFIG], owners) : owners;

  const mergeOf = (path: string, config: Share): Share => {
    const isStrict = strictPaths.includes(path);
    const strictness = extendsRoot(path, config) ? {} : base;
    const strict = isStrict ? strictOf(configs, path, config, strictness, moved, aliases) : config;

    return path === TSCONFIG && !isHeld ? withTooling(strict) : strict;
  };

  const notices = new Map<string, string>();
  const writes: TreeWrite[] = [];
  const paths = union([TSCONFIG], owners);

  for (const [path, text] of tsconfigs.texts) {
    const config = configs.get(path);

    if (config === undefined || !paths.includes(path)) {
      continue;
    }

    const merged = mergeOf(path, config);
    const isChanged = !isEqual(config, merged);
    const content = isChanged ? serializedOf(merged) : text;
    const write = writeOf(path, content);

    writes.push(write);

    if (isChanged) {
      const notice = noticeOf(path, text, config, merged);

      notices.set(path, notice);
    }
  }

  const tooling = toolingOf(base, ours, owners, configs);
  const toolingText = serializedOf(tooling);
  const toolingWrite = writeOf(TOOLING_TSCONFIG, toolingText);
  const written = isHeld ? writes : [...writes, toolingWrite];
  const isBuilt = isSolution(root);
  const outline: TsconfigOutline = {
    tree: withWrites(tree, written, isBuilt),
    found: tsconfigs.texts,
    notices,
  };

  return outline;
};

// The project's tsconfig decides what it builds, so it stays: our strictness goes over it, and our own files into a
// config of their own. One that TypeScript could not read either is replaced.
export const tsconfigRun = (tree: Tree, world: World, tsconfigs: Tsconfigs): TsconfigOutline => {
  const write = tree.writes
    .find(({ path }) => {
      return path === TSCONFIG;
    });
  const untouched: TsconfigOutline = {
    tree,
    found: new Map(),
    notices: new Map(),
  };

  if (write === undefined) {
    return untouched;
  }

  const base = jsonObjectOf(textOf(write.content), TSCONFIG);
  const root = configsOf(tsconfigs)
    .get(TSCONFIG);
  const aliases = aliasesFor(base, tree, world, tsconfigs);

  return root === undefined ? freshOf(tree, base, aliases) : mergedOf(tree, world, tsconfigs, root, base);
};

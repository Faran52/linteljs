import {
  isEqual,
  isNil,
  maxBy,
  omit,
  union,
} from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import {
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { STANDARD } from '../../constants';
import {
  type Compiled,
  type Tsconfigs,
  type World,
} from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import { isOneOf } from '../../utils/patternUtils';
import {
  isCommented,
  referencedOf,
  tsconfigOf,
} from '../../utils/tsconfigUtils';
import { isBirthOnly } from '../changes/changesRun';

import {
  BUILD_TSCONFIG,
  DECLARATION,
  GLOBAL_TYPES,
  LINT_CONFIG,
  OLDEST_TARGET,
  ROOT_CONFIGS,
  SOURCE,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from './constants';
import { aliasesFor } from './utils/aliasUtils';
import { type BuildScripts } from './utils/buildScriptUtils';
import { type Defaults, defaultsOf } from './utils/defaultUtils';
import { ignoringOf, withIgnoring } from './utils/deprecatedUtils';
import {
  type Configs,
  isInput,
  isRootWide,
  isSolution,
  pathsAt,
} from './utils/inputUtils';
import {
  changedOptionsOf,
  coveringOf,
  extendsRoot,
  strictOf,
  toolingOf,
  withTooling,
} from './utils/mergeUtils';
import {
  builtScripts,
  namingOf,
  packageJsonOf,
} from './utils/namingUtils';
import { outsideOf } from './utils/outsideUtils';
import { refusedOf } from './utils/refusedUtils';
import { splitOf } from './utils/splitUtils';

export interface TsconfigOutline {
  // Ours, with each tsconfig as it would stand in this project.
  readonly tree: Tree;
  // The project's text of each of its configs.
  readonly found: World;
  // The project's TypeScript the linter finds no types for, and why.
  readonly uncovered: readonly string[];
  // What a config gains, by its path.
  readonly notices: ReadonlyMap<string, string>;
  // The project's scripts that change to build what they did, by name.
  readonly builds: BuildScripts['rewritten'];
  // The project's builds that still run a script of the gate, and what that means.
  readonly calling: readonly string[];
  // What of the project's TypeScript 6 or 7 refuses, or this run could not read.
  readonly refused: readonly string[];
}

interface Kept extends Defaults {
  // The configs TypeScript 6 asks more of, by path.
  readonly changed: readonly string[];
  // The project's text of each config this run may write.
  readonly texts: Tsconfigs['texts'];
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

const leftNoticeOf = (scripts: readonly string[], covered: readonly string[]): string => {
  const checked = ["linteljs's own files", ...covered].join(', ');
  const notice = ` The \`tsc -b\` in your ${scripts.join(', ')} script stays as it is: where it builds ${TSCONFIG}, it `
    + `now checks ${checked} too, and a type error there stops it. Name the configs it should build.`;

  return scripts.length === 0 ? '' : notice;
};

const keptNoticeOf = (kept: Share): string => {
  const values = Object.entries(kept)
    .map(([name, value]) => {
      return `${name} ${JSON.stringify(value)}`;
    });
  const isOldest = kept['target'] === OLDEST_TARGET;
  const oldest = isOldest ? ` It took ES5 as the target, and ${OLDEST_TARGET} is the oldest 6 takes.` : '';

  return values.length === 0
    ? ''
    : ` TypeScript 5 took these by itself and 6 does not, so it now sets them: ${values.join(', ')}.${oldest}`;
};

const noticeOf = (
  path: string,
  text: string,
  before: Share,
  after: Share,
  covered: readonly string[],
  scripts: readonly string[],
  kept: Share,
): string => {
  const options = changedOptionsOf(before, after);
  const gained = options.length === 0 ? [] : [`gains ${options.join(', ')}`];
  const left = isEqual(before['exclude'], after['exclude']) ? [] : ['leaves out linteljs\'s own files'];
  const found = ["linteljs's own files", ...covered].join(', ');
  const linked = isEqual(before['references'], after['references'])
    ? []
    : [`references ${TOOLING_TSCONFIG}, where ESLint finds ${found}`];
  const parts = [
    ...gained,
    ...left,
    ...linked,
  ];
  const unnamed = path === TSCONFIG ? leftNoticeOf(scripts, covered) : '';
  const ignoring = options.includes('ignoreDeprecations')
    ? ' `ignoreDeprecations` has TypeScript 6 take the options it deprecates, and 7 will not.'
    : '';
  const lost = isCommented(text) ? ' Its comments are in the .bak alone.' : '';
  const held = keptNoticeOf(kept);

  return `${path} keeps your build settings, and ${parts.join('; ')}.${held}${ignoring}${unnamed}${lost}`;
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

// Whether the root's own options reach another config.
const isRootExtended = (configs: Configs): boolean => {
  const entries = [...configs];

  return entries
    .some(([path, config]) => {
      return extendsRoot(path, config);
    });
};

// No config to keep: ours whole, less the aliases that lead nowhere here.
const freshOf = (tree: Tree, world: World, base: Share, aliases: Share): TsconfigOutline => {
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
  const { rewritten, calling } = namingOf(tree, world, null);
  const outline: TsconfigOutline = {
    tree: withWrites(tree, [write], false),
    found: new Map(),
    uncovered: [],
    notices: new Map(),
    builds: rewritten,
    calling,
    refused: [],
  };

  return outline;
};

const globalsOf = (world: World): string[] => {
  const manifest = packageJsonOf(world);
  const packages = stringRecordOf(manifest, 'devDependencies');

  return GLOBAL_TYPES
    .filter((name) => {
      return Object.hasOwn(packages, `@types/${name}`);
    });
};

const outsideIn = (
  tree: Tree,
  configs: Configs,
  owners: readonly string[],
  ours: readonly string[],
  tracked: readonly string[],
  { listed }: Tsconfigs,
): string[] => {
  const written = tree.writes
    .map(({ path }) => {
      return path;
    })
    .filter((path) => {
      return isOneOf(path, STANDARD);
    });
  const isWide = owners
    .some((path) => {
      return isRootWide(configs, path);
    });

  const referenced = [...configs]
    .flatMap(([path, config]) => {
      return referencedOf(path, config);
    })
    .filter((path) => {
      return configs.has(path) && path !== TOOLING_TSCONFIG;
    });

  return outsideOf({
    configs,
    holders: union([...owners], referenced),
    listed,
    tracked,
    written,
    isOurs: (path) => {
      return ours.includes(path) || (!isWide && isOneOf(path, ROOT_CONFIGS));
    },
  });
};

// The one that takes in the most, whose options the rest was written under.
const mainOwnerOf = (configs: Configs, owners: readonly string[], tracked: readonly string[]): string => {
  const main = maxBy([...owners], (owner) => {
    return tracked
      .filter((path) => {
        return isInput(configs, owner, path);
      })
      .length;
  });

  return main ?? TSCONFIG;
};

// The declarations beside the source, such as a `vite-env.d.ts`: a test that imports the source needs them too, and no
// import leads there.
const declaredIn = (configs: Configs, owner: string, tracked: readonly string[]): string[] => {
  return tracked
    .filter((path) => {
      return DECLARATION.test(path) && isInput(configs, owner, path);
    });
};

const uncoveredOf = (outside: readonly string[], builders: readonly string[], isListed: boolean): string[] => {
  if (outside.length === 0) {
    return [];
  }

  if (!isListed) {
    const unlisted = [`TypeScript could not list what ${TSCONFIG} takes in, so lint may fail on a file outside it. `
      + 'Once your packages are installed, run this again.'];

    return unlisted;
  }

  const unbuilt = [`${outside.join(', ')}: no ${TSCONFIG} takes these in, so lint finds no types for them and fails. `
    + `Your ${builders.join(', ')} script builds every config ${TSCONFIG} references, which could not hold them: give `
    + `them a ${TSCONFIG} of their own.`];

  return builders.length === 0 ? [] : unbuilt;
};

const SPLIT_NOTICE = `${BUILD_TSCONFIG} is what your build reads now, with the files and options of ${TSCONFIG}. That `
  + 'one serves lint and your editor, and leads them to the files your build leaves out.';

const splitWritesOf = (split: Share): TreeWrite[] => {
  const text = serializedOf(split);
  const writes = [writeOf(BUILD_TSCONFIG, text)];

  return writes;
};

// The project's configs as they read once TypeScript moves, where it does.
const keptOf = (
  { texts }: Tsconfigs,
  compiled: Compiled | null,
  own: Configs,
  world: World,
  tracked: readonly string[],
  strict: readonly string[],
): Kept => {
  if (compiled === null) {
    const none: Kept = {
      configs: own,
      kept: new Map(),
      changed: [],
      texts,
    };

    return none;
  }

  const found = [...compiled.configs];
  const others = found
    .map(([path, { config }]) => {
      const entry: [string, Share] = [path, config];

      return entry;
    });
  const defaults = defaultsOf({
    compiled,
    configs: new Map([...others, ...own]),
    world,
    tracked,
    strict,
  });
  const ignoring = ignoringOf(compiled.configs);
  const changed = union([...defaults.kept.keys()], ignoring);
  const written = found
    .filter(([path]) => {
      return changed.includes(path);
    })
    .map(([path, { text }]) => {
      const entry: [string, string] = [path, text];

      return entry;
    });
  const configs = [...withIgnoring(defaults.configs, ignoring)]
    .filter(([path]) => {
      return own.has(path) || changed.includes(path);
    });
  const kept: Kept = {
    ...defaults,
    changed,
    configs: new Map(configs),
    texts: new Map([...texts, ...written]),
  };

  return kept;
};

const mergedOf = (
  tree: Tree,
  world: World,
  tsconfigs: Tsconfigs,
  tracked: readonly string[],
  root: Share,
  base: Share,
  compiled: Compiled | null,
): TsconfigOutline => {
  const before = configsOf(tsconfigs);
  const owners = ownersOf(before, root);
  const strictPaths = isRootExtended(before) ? union([TSCONFIG], owners) : owners;
  const {
    configs,
    kept,
    changed,
    texts,
  } = keptOf(tsconfigs, compiled, before, world, tracked, strictPaths);
  const excluded = owners
    .flatMap((path) => {
      return pathsAt(configs, path, 'exclude') ?? [];
    });
  const ours = oursOf(tree, world, excluded);
  const outside = outsideIn(tree, configs, owners, ours, tracked, tsconfigs);
  const isBuilt = isSolution(root);
  const {
    builders,
    isHeld,
    covered,
    split,
    naming: {
      rewritten,
      left,
      calling,
    },
  } = splitOf({
    tree,
    world,
    tsconfigs,
    configs,
    root,
    outside,
    isToolingHeld: isToolingHeld(configs, root, ours),
  });
  const isListed = tsconfigs.listed !== null;
  const moved = isHeld ? [] : ours;
  const aliases = aliasesFor(base, tree, world, tsconfigs);

  const mergeOf = (path: string, config: Share): Share => {
    const isStrict = strictPaths.includes(path);
    const strictness = extendsRoot(path, config) ? {} : base;
    const strict = isStrict ? strictOf(configs, path, config, strictness, moved, aliases) : config;

    return path === TSCONFIG && !isHeld ? withTooling(strict) : strict;
  };

  const notices = new Map<string, string>();
  const writes: TreeWrite[] = [];
  const paths = union([TSCONFIG, ...owners], changed);

  for (const [path, text] of texts) {
    const config = configs.get(path);
    const own = tsconfigOf(text);

    if (config === undefined || own === null || !paths.includes(path)) {
      continue;
    }

    const merged = mergeOf(path, config);
    const isChanged = !isEqual(own, merged);
    const content = isChanged ? serializedOf(merged) : text;
    const write = writeOf(path, content);

    writes.push(write);

    if (isChanged) {
      const notice = noticeOf(path, text, own, merged, covered, left, kept.get(path) ?? {});

      notices.set(path, notice);
    }
  }

  const tooling = toolingOf(base, ours, owners, configs);
  const mainOwner = mainOwnerOf(configs, owners, tracked);
  const declared = declaredIn(configs, mainOwner, tracked);
  const covering = covered.length === 0
    ? tooling
    : coveringOf(tooling, [...declared, ...covered], mainOwner, configs, globalsOf(world));
  const toolingText = serializedOf(covering);
  const toolingWrite = writeOf(TOOLING_TSCONFIG, toolingText);
  const splitWrites = split === null ? [] : splitWritesOf(split);
  const toolingWrites = isHeld ? [] : [toolingWrite];
  const written = [
    ...writes,
    ...toolingWrites,
    ...splitWrites,
  ];
  const { build } = tsconfigs;
  const outline: TsconfigOutline = {
    tree: withWrites(tree, written, isBuilt),
    found: build === null ? texts : new Map([...texts, [BUILD_TSCONFIG, build]]),
    uncovered: uncoveredOf(outside, builders, isListed),
    notices,
    builds: rewritten,
    calling: split === null ? calling : [...calling, SPLIT_NOTICE],
    refused: compiled === null ? [] : refusedOf(compiled),
  };

  return outline;
};

// The project's tsconfig decides what it builds, so it stays: our strictness goes over it, and our own files into a
// config of their own. One that TypeScript could not read either is replaced.
export const tsconfigRun = (
  tree: Tree,
  world: World,
  tsconfigs: Tsconfigs,
  tracked: readonly string[],
  compiled: Compiled | null = null,
): TsconfigOutline => {
  const write = tree.writes
    .find(({ path }) => {
      return path === TSCONFIG;
    });
  const untouched: TsconfigOutline = {
    tree,
    found: new Map(),
    uncovered: [],
    notices: new Map(),
    builds: {},
    calling: [],
    refused: [],
  };

  if (write === undefined) {
    return untouched;
  }

  const base = jsonObjectOf(textOf(write.content), TSCONFIG);
  const root = configsOf(tsconfigs)
    .get(TSCONFIG);
  const aliases = aliasesFor(base, tree, world, tsconfigs);

  return root === undefined
    ? freshOf(tree, world, base, aliases)
    : mergedOf(tree, world, tsconfigs, tracked, root, base, compiled);
};

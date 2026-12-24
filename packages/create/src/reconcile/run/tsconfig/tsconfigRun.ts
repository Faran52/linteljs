import {
  isEqual,
  isNil,
  maxBy,
  omit,
  union,
} from 'es-toolkit';

import { type Content, textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { CONFIG_PATH } from '@answers/constants';
import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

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
import { MANIFEST } from '../standard/constants';

import {
  BUILDS_REFERENCES,
  GLOBAL_TYPES,
  LINT_CONFIG,
  ROOT_CONFIGS,
  SOURCE,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from './constants';
import { aliasesFor } from './utils/aliasUtils';
import {
  type BuildScripts,
  buildScriptsOf,
  type GateCall,
  projectsOf,
} from './utils/buildScriptUtils';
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
import { outsideOf } from './utils/outsideUtils';

interface Naming {
  readonly rewritten: BuildScripts['rewritten'];
  readonly left: BuildScripts['left'];
  // What the run says of a build that still runs a script of the gate.
  readonly calling: readonly string[];
}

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

const noticeOf = (
  path: string,
  text: string,
  before: Share,
  after: Share,
  covered: readonly string[],
  scripts: readonly string[],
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
  const lost = isCommented(text) ? ' Its comments are in the .bak alone.' : '';

  return `${path} keeps your build settings, and ${parts.join('; ')}.${unnamed}${lost}`;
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

const packageJsonOf = (world: World): Share => {
  const text = textOf(world.get(MANIFEST));

  return parsedAs(text, isShare) ?? {};
};

// Ours takes the place of a `typecheck`.
const buildersOf = (world: World): string[] => {
  const manifest = packageJsonOf(world);
  const scripts = stringRecordOf(manifest, 'scripts');

  return Object.entries(scripts)
    .filter(([name, command]) => {
      return name !== 'typecheck' && BUILDS_REFERENCES.test(command);
    })
    .map(([name]) => {
      return name;
    });
};

const callNoticeOf = ({ name, gate }: GateCall, own = ''): string => {
  const effect = gate === 'check'
    ? 'runs your build in turn, so the two never end'
    : 'may check more, such as your tests, so a type error there stops it';

  return `Your ${name} script runs ${gate}, which is linteljs's now and ${effect}. It ran `
    + `\`${own}\` before: put that in the place of the call.`;
};

// None in a project a run has been through, whose scripts of those names are ours.
const gateScriptsOf = (tree: Tree, world: World, isBuilt: boolean): Record<string, string> => {
  const record = world.get(CONFIG_PATH);
  const write = tree.writes
    .find(({ path }) => {
      return path === MANIFEST;
    });

  if (!isNil(record) || write === undefined) {
    return {};
  }

  const content = isBuilt ? builtScripts(write.content) : write.content;
  const ours: World = new Map([[MANIFEST, content]]);
  const manifest = packageJsonOf(ours);

  return stringRecordOf(manifest, 'scripts');
};

const namingOf = (tree: Tree, world: World, root: Share): Naming => {
  const manifest = packageJsonOf(world);
  const scripts = stringRecordOf(manifest, 'scripts');
  const isBuilt = isSolution(root);
  const projects = isBuilt ? projectsOf(root) : null;
  const ours = gateScriptsOf(tree, world, isBuilt);
  const {
    rewritten,
    left,
    calls,
  } = buildScriptsOf(scripts, projects, ours);
  const naming: Naming = {
    rewritten,
    left,
    calling: calls
      .map((call) => {
        return callNoticeOf(call, scripts[call.gate]);
      }),
  };

  return naming;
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
  const { rewritten, calling } = namingOf(tree, world, {});
  const outline: TsconfigOutline = {
    tree: withWrites(tree, [write], false),
    found: new Map(),
    uncovered: [],
    notices: new Map(),
    builds: rewritten,
    calling,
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

const mergedOf = (
  tree: Tree,
  world: World,
  tsconfigs: Tsconfigs,
  tracked: readonly string[],
  root: Share,
  base: Share,
): TsconfigOutline => {
  const configs = configsOf(tsconfigs);
  const owners = ownersOf(configs, root);
  const excluded = owners
    .flatMap((path) => {
      return pathsAt(configs, path, 'exclude') ?? [];
    });
  const ours = oursOf(tree, world, excluded);
  const outside = outsideIn(tree, configs, owners, ours, tracked, tsconfigs);
  const isBuilt = isSolution(root);
  // TypeScript builds every config a root with files references, and refuses source that another one holds.
  const builders = isBuilt || outside.length === 0 ? [] : buildersOf(world);
  const isListed = tsconfigs.listed !== null;
  const covered = isListed && builders.length === 0 ? outside : [];
  const isHeld = covered.length === 0 && isToolingHeld(configs, root, ours);
  const moved = isHeld ? [] : ours;
  const aliases = aliasesFor(base, tree, world, tsconfigs);
  const strictPaths = isRootExtended(configs) ? union([TSCONFIG], owners) : owners;

  const mergeOf = (path: string, config: Share): Share => {
    const isStrict = strictPaths.includes(path);
    const strictness = extendsRoot(path, config) ? {} : base;
    const strict = isStrict ? strictOf(configs, path, config, strictness, moved, aliases) : config;

    return path === TSCONFIG && !isHeld ? withTooling(strict) : strict;
  };

  const {
    rewritten,
    left,
    calling,
  } = namingOf(tree, world, root);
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
      const notice = noticeOf(path, text, config, merged, covered, left);

      notices.set(path, notice);
    }
  }

  const tooling = toolingOf(base, ours, owners, configs);
  const mainOwner = mainOwnerOf(configs, owners, tracked);
  const covering = covered.length === 0
    ? tooling
    : coveringOf(tooling, covered, mainOwner, configs, globalsOf(world));
  const toolingText = serializedOf(covering);
  const toolingWrite = writeOf(TOOLING_TSCONFIG, toolingText);
  const written = isHeld ? writes : [...writes, toolingWrite];
  const outline: TsconfigOutline = {
    tree: withWrites(tree, written, isBuilt),
    found: tsconfigs.texts,
    uncovered: uncoveredOf(outside, builders, isListed),
    notices,
    builds: rewritten,
    calling,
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
    : mergedOf(tree, world, tsconfigs, tracked, root, base);
};

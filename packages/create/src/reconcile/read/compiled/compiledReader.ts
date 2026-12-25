import { join, posix } from 'node:path';

import { isNil, isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';
import { entryExists, readIfPresent } from '@disk';

import { MANIFEST } from '../../run/standard/constants';
import {
  CHANGED_DEFAULTS,
  COMPILED_CONFIG,
  COMPILED_SOURCE,
  CONFIG_DIR,
  TOOLING_TSCONFIG,
  UNLINTED,
} from '../../run/tsconfig/constants';
import { typescriptPinIn } from '../../run/typescript-pins/typescriptPinsRun';
import {
  isBelow,
  isOpenTypescript,
  isUnjudgedTypescript,
  listedTypescriptIn,
} from '../../run/utils/moveUtils';
import {
  type Compiled,
  type CompiledConfig,
  type World,
} from '../../types';
import {
  catalogsIn,
  heldRangeOf,
} from '../../utils/catalogUtils';
import { objectAt } from '../../utils/jsonUtils';
import { tsconfigOf } from '../../utils/tsconfigUtils';

export interface CompiledRead {
  // Null where the project is on no TypeScript whose defaults changed since.
  readonly compiled: Compiled | null;
  // The configs of a project that nothing says the TypeScript of.
  readonly unjudged: readonly string[];
}

type Inherited = Pick<CompiledConfig, 'isWhole' | 'options'>;

// A config as it reads, by its path from the project root.
interface Base {
  readonly path: string;
  readonly config: Share;
}

const NOTHING: Inherited = {
  options: {},
  isWhole: false,
};

// The files TypeScript tries for what `extends` names, from the project root.
const candidatesOf = (from: string, base: string): string[] => {
  const folder = posix.dirname(from);
  const path = base.startsWith('.') ? posix.join(folder, base) : posix.join('node_modules', base);
  const candidates = [
    path,
    `${path}.json`,
    `${path}/tsconfig.json`,
  ];

  return candidates
    .filter((candidate) => {
      return candidate.endsWith('.json');
    });
};

// `${configDir}` in one that others extend is the folder of the config read, `reader`.
const optionsAt = (path: string, config: Share, reader: string): Share => {
  const options = objectAt(config, 'compilerOptions', path);
  const { outDir } = options;

  if (!isString(outDir)) {
    return options;
  }

  const from = CONFIG_DIR.test(outDir) ? reader : path;
  const folder = posix.dirname(from);
  const local = outDir.replace(CONFIG_DIR, '');
  const located: Share = {
    ...options,
    outDir: posix.join(folder, local),
  };

  return located;
};

const baseOf = async (root: string, from: string, named: string): Promise<Base | null> => {
  for (const path of candidatesOf(from, named)) {
    const text = await readIfPresent(join(root, path));

    if (text === null) {
      continue;
    }

    const config = tsconfigOf(text);

    if (config === null) {
      return null;
    }

    const base: Base = {
      path,
      config,
    };

    return base;
  }

  return null;
};

// `seen` holds the configs that led here, the one read last, since configs may extend each other.
const inheritedBy = async (root: string, { path, config }: Base, ...seen: string[]): Promise<Inherited> => {
  const { extends: named } = config;
  const bases = [named]
    .flat()
    .filter(isString);
  const reader = seen.at(-1) ?? path;
  let options: Share = {};
  let isWhole = true;

  for (const base of bases) {
    const found = await baseOf(root, path, base);
    const isRead = found !== null && !seen.includes(found.path);
    const inherited = isRead ? await inheritedBy(root, found, path, ...seen) : NOTHING;

    isWhole &&= inherited.isWhole;

    options = {
      ...options,
      ...inherited.options,
    };
  }

  const all: Inherited = {
    options: {
      ...options,
      ...optionsAt(path, config, reader),
    },
    isWhole,
  };

  return all;
};

// A folder with a package.json of its own is a package of its own.
const ownOf = (tracked: readonly string[]): string[] => {
  const packages = tracked
    .filter((path) => {
      return path.endsWith(`/${MANIFEST}`);
    })
    .map((path) => {
      return `${posix.dirname(path)}/`;
    });

  return tracked
    .filter((path) => {
      const isNested = packages
        .some((folder) => {
          return path.startsWith(folder);
        });

      return !isNested && !UNLINTED.test(path);
    });
};

// An open range says no version, so what is installed does, and else its lower bound or what an alias names.
const saidBy = async (range: string, folders: readonly string[]): Promise<string> => {
  if (!isOpenTypescript('typescript', range)) {
    return range;
  }

  for (const folder of folders) {
    const text = await readIfPresent(join(folder, 'node_modules/typescript', MANIFEST));
    const { version } = parsedAs(text, isShare) ?? {};

    if (isString(version)) {
      return version;
    }
  }

  return range.slice(range.lastIndexOf('@') + 1);
};

// `workspace` is where a manager may install what the packages of a monorepo share.
export const compiledReader = async (
  root: string,
  world: World,
  tracked: readonly string[],
  workspace = root,
): Promise<CompiledRead> => {
  const manifestText = textOf(world.get(MANIFEST));
  const manifest = parsedAs(manifestText, isShare) ?? {};
  const packages = {
    ...stringRecordOf(manifest, 'dependencies'),
    ...stringRecordOf(manifest, 'devDependencies'),
  };
  const range = typescriptPinIn(world) ?? listedTypescriptIn(manifest);
  const catalogs = catalogsIn(world);
  // The run leaves one its catalog holds where it is.
  const isShared = heldRangeOf(catalogs, 'typescript', range) !== undefined;

  if (isNil(range) || isShared) {
    const none: CompiledRead = {
      compiled: null,
      unjudged: [],
    };

    return none;
  }

  const paths = ownOf(tracked)
    .filter((path) => {
      return COMPILED_CONFIG.test(path) || COMPILED_SOURCE.test(path);
    })
    .filter((path) => {
      return path !== TOOLING_TSCONFIG;
    });
  const said = await saidBy(range, [root, workspace]);

  if (!isBelow(said, CHANGED_DEFAULTS)) {
    const own = paths
      .filter((path) => {
        return COMPILED_CONFIG.test(path);
      });
    const newer: CompiledRead = {
      compiled: null,
      unjudged: isUnjudgedTypescript('typescript', said) ? own : [],
    };

    return newer;
  }

  const configs = new Map<string, CompiledConfig>();
  const sources = new Map<string, string>();

  for (const path of paths) {
    const text = await readIfPresent(join(root, path));

    if (text === null) {
      continue;
    }

    if (!COMPILED_CONFIG.test(path)) {
      sources.set(path, text);
      continue;
    }

    const config = tsconfigOf(text);

    if (config !== null) {
      const inherited = await inheritedBy(root, {
        path,
        config,
      });

      configs.set(path, {
        ...inherited,
        text,
        config,
      });
    }
  }

  const isTyped = Object.keys(packages)
    .some((name) => {
      return name.startsWith('@types/');
    });
  const hasTypes = isTyped || await entryExists(join(root, 'node_modules/@types'));
  const compiled: Compiled = {
    configs,
    sources,
    hasTypes,
  };
  const older: CompiledRead = {
    compiled,
    unjudged: [],
  };

  return older;
};

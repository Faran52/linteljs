import { posix } from 'node:path';

import {
  isEqual,
  isString,
  omit,
  pick,
  pickBy,
  union,
} from 'es-toolkit';

import { type Share, type ShareValue } from '@assemble/utils/shareUtils';

import { filledWith, objectAt } from '../../../utils/jsonUtils';
import { isOneOf } from '../../../utils/patternUtils';
import { basesOf, locatedAt } from '../../../utils/tsconfigUtils';
import {
  DOM_LIBS,
  EMITTING_OPTIONS,
  PLUGIN_FILE,
  PLUGIN_FOLDER,
  ROOT_CONFIGS,
  SOURCE_FILE,
  STARTER_OPTIONS,
  STRICTNESS,
  TOOLING_OUTPUT,
  TOOLING_TSCONFIG,
  TSCONFIG,
} from '../constants';

import {
  type Configs,
  isInput,
  isRootWide,
  listAt,
  nearestOf,
  pathsAt,
} from './inputUtils';

const optionsOf = (config: Share, path: string): Share => {
  return objectAt(config, 'compilerOptions', path);
};

// Written out, a list takes the place of TypeScript's own.
const excludedBy = (configs: Configs, path: string, config: Share): string[] => {
  const inherited = pathsAt(configs, path, 'exclude');

  if (inherited !== undefined) {
    return inherited;
  }

  const { outDir, declarationDir } = optionsOf(config, path);
  const outputs = [outDir, declarationDir]
    .filter(isString)
    .map((output) => {
      return locatedAt(path, path, output);
    });

  const excluded = ['node_modules', ...outputs];

  return excluded;
};

const withAliases = (options: Share, config: Share, path: string, aliases: Share): Share => {
  const own = objectAt(options, 'paths', path);
  const { baseUrl = '.' } = options;
  const isInherited = config['extends'] !== undefined && options['paths'] === undefined;
  const isAtRoot = isString(baseUrl) && posix.normalize(`${locatedAt(path, path, baseUrl)}/`) === './';
  const isRooted = posix.dirname(path) === '.' && isAtRoot;
  const isAliased = options['noEmit'] === true && !isInherited && isRooted && !isEqual(aliases, {});
  const aliased: Share = {
    ...options,
    paths: filledWith(own, aliases),
  };

  return isAliased ? aliased : options;
};

// The project's config with our strictness over it, and without the files of `ours`, which its build never asked for.
export const strictOf = (
  configs: Configs,
  path: string,
  config: Share,
  base: Share,
  ours: readonly string[],
  aliases: Share,
): Share => {
  const strictness = pick(optionsOf(base, TSCONFIG), [...STRICTNESS]);
  const isSource = isInput(configs, path, SOURCE_FILE);
  const own = optionsOf(config, path);
  const options = isSource ? withAliases(own, config, path, aliases) : own;
  const compilerOptions: Share = {
    ...options,
    ...strictness,
  };
  const plugin = isInput(configs, path, PLUGIN_FILE) ? [PLUGIN_FOLDER] : [];
  const taken = ours
    .filter((file) => {
      return isInput(configs, path, file);
    });
  const added = [...taken, ...plugin];
  const folder = posix.dirname(path);
  const exclude = [...excludedBy(configs, path, config), ...added]
    .map((excluded) => {
      return posix.relative(folder, excluded);
    });
  const strict: Share = {
    ...config,
    ...(isEqual(compilerOptions, {}) ? {} : { compilerOptions }),
    ...(added.length === 0 ? {} : { exclude }),
  };

  return strict;
};

export const extendsRoot = (path: string, config: Share): boolean => {
  return basesOf(path, config)
    .includes(TSCONFIG);
};

export const withTooling = (config: Share): Share => {
  const { references = [] } = config;
  const reference: ShareValue = { path: `./${TOOLING_TSCONFIG}` };
  const listed = Array.isArray(references) ? references : [];
  const isListed = listed
    .some((entry) => {
      return isEqual(entry, reference);
    });
  const linked: Share = {
    ...config,
    references: [...listed, reference],
  };

  return isListed ? config : linked;
};

// Never a file another config holds: TypeScript would look for its declarations.
export const toolingOf = (base: Share, ours: readonly string[], owners: readonly string[], configs: Configs): Share => {
  const emission = owners.includes(TSCONFIG) ? EMITTING_OPTIONS : { noEmit: true };
  const options = omit(optionsOf(base, TSCONFIG), [...STARTER_OPTIONS]);
  const isWide = owners
    .some((path) => {
      return isRootWide(configs, path);
    });
  const named = owners
    .flatMap((path) => {
      const files = listAt(configs, path, 'files');
      const include = listAt(configs, path, 'include');
      const listed = [...files, ...include];

      return listed;
    })
    .filter((path) => {
      return /^[^/*]+\.config\.m?ts$/u.test(path);
    });
  const scripts = ours
    .filter((path) => {
      return !isOneOf(path, ROOT_CONFIGS);
    });
  const tooling: Share = {
    compilerOptions: {
      ...options,
      ...emission,
      types: ['node'],
    },
    include: isWide ? [...ours] : [...ROOT_CONFIGS, ...scripts],
    ...(named.length === 0 ? {} : { exclude: named }),
  };

  return tooling;
};

const optionList = (configs: Configs, path: string, name: string): string[] | undefined => {
  return nearestOf(configs, path, (config, from) => {
    const { [name]: list } = optionsOf(config, from);

    return Array.isArray(list) ? list.filter(isString) : undefined;
  });
};

// `tooling` with the project's own files that its configs leave out, read under the options of the one beside them.
export const coveringOf = (
  tooling: Share,
  outside: readonly string[],
  owner: string,
  configs: Configs,
  globals: readonly string[],
): Share => {
  const { include, exclude = [] } = tooling;
  const options = optionsOf(tooling, TOOLING_TSCONFIG);
  const {
    lib,
    noEmit = false,
    composite = false,
    emitDeclarationOnly = false,
  } = options;
  const ownLib = optionList(configs, owner, 'lib') ?? DOM_LIBS;
  const ownTypes = optionList(configs, owner, 'types') ?? globals;
  const ourLib = Array.isArray(lib) ? lib : [];
  const listed = Array.isArray(include) ? include : [];
  // The files it covers import the project's source, which has to read a package as the build does.
  const read = omit(options, ['esModuleInterop']);
  const covering: Share = {
    extends: `./${owner}`,
    compilerOptions: {
      ...read,
      ...TOOLING_OUTPUT,
      noEmit,
      composite,
      emitDeclarationOnly,
      lib: union(ourLib, [...ownLib]),
      types: union(['node'], [...ownTypes]),
    },
    files: [],
    include: [...listed, ...outside],
    exclude,
  };

  return covering;
};

export const changedOptionsOf = (before: Share, after: Share): string[] => {
  const held = optionsOf(before, TSCONFIG);
  const changed = pickBy(optionsOf(after, TSCONFIG), (value, name) => {
    return !isEqual(value, held[name]);
  });

  return Object.keys(changed);
};

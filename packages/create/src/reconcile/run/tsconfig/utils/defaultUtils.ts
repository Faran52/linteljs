import { posix } from 'node:path';

import { isEqual, isString } from 'es-toolkit';

import {
  type Share,
  type ShareValue,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

import { type Compiled, type World } from '../../../types';
import { objectAt } from '../../../utils/jsonUtils';
import { basesOf, referencedOf } from '../../../utils/tsconfigUtils';
import {
  BUILDS_REFERENCES,
  MODULE_TARGETS,
  OLDEST_TARGET,
  TSCONFIG,
} from '../constants';

import {
  callersOf,
  isUndeclared,
  sourceRootOf,
} from './importUtils';
import { type Configs, isSolution } from './inputUtils';
import { packageJsonOf } from './namingUtils';
import { isInteropOff, optionOf } from './optionUtils';

export interface DefaultsInput {
  readonly compiled: Compiled;
  // Every config of the project's, whatever its name.
  readonly configs: Configs;
  readonly world: World;
  readonly tracked: readonly string[];
  // The configs that take our strictness.
  readonly strict: readonly string[];
}

export interface Defaults {
  readonly configs: Configs;
  // What each config now says that TypeScript 5 took by itself.
  readonly kept: ReadonlyMap<string, Share>;
  // The same with what it takes from the configs it extends.
  readonly taken: ReadonlyMap<string, Share>;
}

const LOCATIONS: readonly string[] = ['rootDir', 'tsBuildInfoFile'];

const targetOf = (options: Share): string => {
  const module = optionOf(options, 'module') ?? '';

  return MODULE_TARGETS.get(module) ?? OLDEST_TARGET;
};

const isReplacing = (world: World): boolean => {
  const manifest = packageJsonOf(world);
  const packages = {
    ...stringRecordOf(manifest, 'dependencies'),
    ...stringRecordOf(manifest, 'devDependencies'),
  };

  return Object.keys(packages)
    .some((name) => {
      return name.startsWith('@typescript/lib-');
    });
};

// Each default 6 changed that the project shows a difference by, less those the config sets.
const plainOf = (path: string, options: Share, isStrict: boolean, input: DefaultsInput): Share => {
  const {
    compiled: { sources, hasTypes },
    configs,
    world,
  } = input;
  const isTyped = hasTypes || options['typeRoots'] !== undefined;
  const isTargeted = optionOf(options, 'target') !== undefined;
  const isCalling = isInteropOff(options) && callersOf(sources).length > 0;
  const defaults: Share = {
    target: targetOf(options),
    ...(isTargeted ? {} : { module: 'commonjs' }),
    ...(isStrict ? {} : { strict: false }),
    ...(isTyped ? { types: ['*'] } : {}),
    ...(isUndeclared(configs, path, options, sources) ? { noUncheckedSideEffectImports: false } : {}),
    ...(isReplacing(world) ? { libReplacement: true } : {}),
    ...(isCalling ? { esModuleInterop: false } : {}),
  };
  const missing = Object.entries(defaults)
    .filter(([name]) => {
      return optionOf(options, name) === undefined;
    });

  return Object.fromEntries(missing);
};

// Whether TypeScript 5 laid the output out by the folder that holds all of its source.
const hasLayout = ({
  noEmit,
  composite,
  outDir,
  declaration,
  declarationDir,
}: Share): boolean => {
  const isSet = noEmit === true || composite === true;
  const isDeclared = declaration === true && isString(declarationDir);

  return !isSet && (isString(outDir) || isDeclared);
};

const isBuilt = (world: World): boolean => {
  const scripts = stringRecordOf(packageJsonOf(world), 'scripts');

  return Object.values(scripts)
    .some((script) => {
      return BUILDS_REFERENCES.test(script);
    });
};

// That folder, and the record of the last build, which TypeScript puts by it. From the project root.
const locationsOf = (path: string, options: Share, isInherited: boolean, input: DefaultsInput): Share => {
  const {
    outDir,
    outFile,
    rootDir,
    tsBuildInfoFile,
    incremental,
  } = options;
  const { world } = input;
  const root = sourceRootOf(path, options, input);
  const isMoved = hasLayout(options) && root !== posix.dirname(path);

  if (isString(rootDir) || root === undefined || (!isMoved && !isInherited)) {
    return {};
  }

  const isNamed = isString(outFile) || isString(tsBuildInfoFile);
  const isRecorded = !isNamed && (incremental === true || isBuilt(world));
  const name = `${posix.basename(path, '.json')}.tsbuildinfo`;
  const record = isRecorded && isString(outDir) ? { tsBuildInfoFile: posix.join(outDir, name) } : {};
  const locations: Share = {
    rootDir: root,
    ...record,
  };

  return locations;
};

const relativeTo = (path: string, options: Share): Share => {
  const folder = posix.dirname(path);
  const entries = Object.entries(options)
    .map(([name, value]) => {
      const isLocation = isString(value) && LOCATIONS.includes(name);
      const written = isLocation ? `./${posix.relative(folder, value)}` : value;
      const entry: [string, ShareValue] = [name, written];

      return entry;
    });

  return Object.fromEntries(entries);
};

// One that others extend and nothing reads by itself: they get their own.
const isBaseAlone = (path: string, configs: Configs, world: World): boolean => {
  const scripts = stringRecordOf(packageJsonOf(world), 'scripts');
  const entries = [...configs];
  const isExtended = entries
    .some(([from, config]) => {
      return basesOf(from, config)
        .includes(path);
    });
  const isReferenced = entries
    .some(([from, config]) => {
      return referencedOf(from, config)
        .includes(path);
    });
  const isNamed = Object.values(scripts)
    .some((script) => {
      return script.includes(path);
    });
  const isRead = isReferenced || isNamed || posix.basename(path) === TSCONFIG;

  return isExtended && !isRead;
};

// Each config with the values TypeScript 5 took by itself, so the project builds what it did.
export const defaultsOf = (input: DefaultsInput): Defaults => {
  const {
    compiled,
    configs,
    world,
    strict,
  } = input;
  const kept = new Map<string, Share>();
  const settled = new Map<string, Share>();

  // What a config takes from this run, by itself or from one it extends.
  const settle = (path: string): Share => {
    const known = settled.get(path) ?? {};
    const found = compiled.configs.get(path);

    if (settled.has(path) || found === undefined) {
      return known;
    }

    const {
      config,
      options,
      isWhole,
    } = found;

    settled.set(path, {});

    const entries = basesOf(path, config)
      .flatMap((base) => {
        const given = settle(base);

        return Object.entries(given);
      });
    const inherited: Share = Object.fromEntries(entries);
    const isStrict = strict.includes(path) || inherited['strict'] === true;
    const isLeft = !isWhole || isSolution(config) || isBaseAlone(path, configs, world);
    const wanted: Share = isLeft
      ? {}
      : {
          ...plainOf(path, options, isStrict, input),
          ...locationsOf(path, options, inherited['rootDir'] !== undefined, input),
        };
    const missing = Object.entries(wanted)
      .filter(([name, value]) => {
        return !isEqual(value, inherited[name]);
      });
    const own: Share = Object.fromEntries(missing);

    const taken: Share = {
      ...inherited,
      ...own,
      ...(isStrict ? { strict: true } : {}),
    };

    settled.set(path, taken);

    if (missing.length > 0) {
      const written = relativeTo(path, own);

      kept.set(path, written);
    }

    return taken;
  };

  for (const path of compiled.configs.keys()) {
    settle(path);
  }

  const entries = [...configs]
    .map(([path, config]) => {
      const added = kept.get(path);
      const compilerOptions: Share = {
        ...objectAt(config, 'compilerOptions', path),
        ...added,
      };
      const whole: Share = {
        ...config,
        compilerOptions,
      };
      const entry: [string, Share] = [path, added === undefined ? config : whole];

      return entry;
    });
  const defaults: Defaults = {
    configs: new Map(entries),
    kept,
    taken: settled,
  };

  return defaults;
};

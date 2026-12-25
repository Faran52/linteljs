import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tsconfigs } from '../../../types';
import { basesOf, tsconfigOf } from '../../../utils/tsconfigUtils';
import {
  CONFIG_DIR,
  GLOB,
  SEGMENTS,
} from '../constants';

export type Configs = ReadonlyMap<string, Share>;

// A config as the project has it.
interface ReadConfig {
  readonly path: string;
  readonly text: string;
  readonly own: Share;
}

// Those of the texts that can be read.
export const readIn = (texts: Tsconfigs['texts']): ReadConfig[] => {
  const entries = [...texts];

  return entries
    .flatMap(([path, text]) => {
      const own = tsconfigOf(text);

      if (own === null) {
        return [];
      }

      const read: ReadConfig = {
        path,
        text,
        own,
      };

      return read;
    });
};

export const configsOf = (texts: Tsconfigs['texts']): Configs => {
  const entries = readIn(texts)
    .map(({ path, own }) => {
      const entry: [string, Share] = [path, own];

      return entry;
    });

  return new Map(entries);
};

const sourceOf = (pattern: string): string => {
  return pattern
    .replaceAll(GLOB, (part) => {
      return SEGMENTS.get(part) ?? `\\${part}`;
    });
};

// `src` and `src/**` both stand for everything under it.
const isMatch = (path: string, pattern: string): boolean => {
  const matcher = new RegExp(`^${sourceOf(pattern)}(?:/|$)`, 'u');

  return pattern === '.' || matcher.test(path);
};

const isAnyMatch = (path: string, patterns: readonly string[]): boolean => {
  return patterns
    .some((pattern) => {
      return isMatch(path, pattern);
    });
};

// What a config says itself, else what the nearest one it extends does.
export const nearestOf = <T>(
  configs: Configs,
  path: string,
  read: (config: Share, path: string) => T | undefined,
): T | undefined => {
  const config = configs.get(path);

  if (config === undefined) {
    return undefined;
  }

  const own = read(config, path);

  if (own !== undefined) {
    return own;
  }

  const rest = new Map(configs);

  rest.delete(path);

  return basesOf(path, config)
    .toReversed()
    .map((base) => {
      return nearestOf(rest, base, read);
    })
    .find((found) => {
      return found !== undefined;
    });
};

// Relative to the project root.
export const pathsAt = (configs: Configs, path: string, key: string): string[] | undefined => {
  return nearestOf(configs, path, (config, from) => {
    const { [key]: own } = config;

    if (!Array.isArray(own)) {
      return undefined;
    }

    return own
      .filter(isString)
      .map((pattern) => {
        const folder = posix.dirname(from);
        const relative = pattern.replace(CONFIG_DIR, '');

        return posix.join(folder, relative);
      });
  });
};

// The same, empty where none has the list.
export const listAt = (configs: Configs, path: string, key: string): string[] => {
  return pathsAt(configs, path, key) ?? [];
};

const isIncluded = (configs: Configs, path: string, file: string): boolean => {
  const files = pathsAt(configs, path, 'files');
  const include = pathsAt(configs, path, 'include');

  return include === undefined ? files === undefined : isAnyMatch(file, include);
};

export const isInput = (configs: Configs, path: string, file: string): boolean => {
  const isListed = listAt(configs, path, 'files')
    .includes(file);
  const exclude = listAt(configs, path, 'exclude');
  const isExcluded = isAnyMatch(file, exclude);

  return isListed || (!isExcluded && isIncluded(configs, path, file));
};

// Takes any config at the project root, by a wildcard and not by name.
export const isRootWide = (configs: Configs, path: string): boolean => {
  return isIncluded(configs, path, 'any-name.config.ts');
};

// Lists no file of its own, and leaves that to the configs it references.
export const isSolution = (config: Share): boolean => {
  const {
    files,
    include = [],
    references,
  } = config;
  const hasNone = Array.isArray(files) && files.length === 0 && Array.isArray(include) && include.length === 0;

  return hasNone && Array.isArray(references) && references.length > 0;
};

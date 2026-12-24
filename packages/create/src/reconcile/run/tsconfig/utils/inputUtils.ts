import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { type Share } from '@assemble/utils/shareUtils';

import { basesOf } from '../../../utils/tsconfigUtils';
import {
  CONFIG_DIR,
  GLOB,
  SEGMENTS,
} from '../constants';

export type Configs = ReadonlyMap<string, Share>;

const sourceOf = (pattern: string): string => {
  return pattern
    .replaceAll(GLOB, (part) => {
      return SEGMENTS.get(part) ?? `\\${part}`;
    });
};

// `src` and `src/**` both stand for everything under it.
const isMatch = (path: string, pattern: string): boolean => {
  const folder = pattern
    .replace(/(?:^|\/)\*\*$/u, '')
    .replace(/^\.$/u, '');
  const matcher = new RegExp(`^${sourceOf(folder)}(?:/|$)`, 'u');

  return folder === '' || matcher.test(path);
};

const isAnyMatch = (path: string, patterns: readonly string[]): boolean => {
  return patterns
    .some((pattern) => {
      return isMatch(path, pattern);
    });
};

// Relative to the project root, from the config itself or the nearest one it extends.
export const pathsAt = (configs: Configs, path: string, key: string): string[] | undefined => {
  const config = configs.get(path);

  if (config === undefined) {
    return undefined;
  }

  const { [key]: own } = config;

  if (Array.isArray(own)) {
    return own
      .filter(isString)
      .map((pattern) => {
        const folder = posix.dirname(path);
        const relative = pattern.replace(CONFIG_DIR, '');

        return posix.join(folder, relative);
      });
  }

  const rest = new Map(configs);

  rest.delete(path);

  return basesOf(path, config)
    .toReversed()
    .map((base) => {
      return pathsAt(rest, base, key);
    })
    .find((found) => {
      return found !== undefined;
    });
};

const isIncluded = (configs: Configs, path: string, file: string): boolean => {
  const files = pathsAt(configs, path, 'files');
  const include = pathsAt(configs, path, 'include');

  return include === undefined ? files === undefined : isAnyMatch(file, include);
};

export const isInput = (configs: Configs, path: string, file: string): boolean => {
  const isListed = pathsAt(configs, path, 'files')
    ?.includes(file) === true;
  const exclude = pathsAt(configs, path, 'exclude') ?? [];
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

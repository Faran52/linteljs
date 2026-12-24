import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  shareOf,
  stringsOf,
} from '@assemble/utils/shareUtils';

import { type Files } from './fileUtils';

interface Found {
  directory: string;
  json: Share;
}

type Jsons = ReadonlyMap<string, Share>;

export interface Configs {
  tsconfigs: Jsons;
  manifests: Jsons;
}

// Every `name` in the tree that parses, by its directory.
const jsonsOf = (files: Files, name: string): Jsons => {
  const jsons = new Map<string, Share>();

  for (const [path, text] of files) {
    const json = posix.basename(path) === name ? parsedAs(text, isShare) : null;

    if (json !== null) {
      const directory = posix.dirname(path);

      jsons.set(directory, json);
    }
  }

  return jsons;
};

// The closest one at or above the directory.
export const nearestJson = (jsons: Jsons, directory: string): Found | undefined => {
  const json = jsons.get(directory);

  if (json !== undefined) {
    const found: Found = {
      directory,
      json,
    };

    return found;
  }

  const parent = posix.dirname(directory);

  return directory === '.' ? undefined : nearestJson(jsons, parent);
};

// What the `*` stands for, empty for a pattern that has none and is the specifier.
export const patternMatch = (pattern: string, specifier: string): string | undefined => {
  const star = pattern.indexOf('*');

  if (star === -1) {
    return pattern === specifier ? '' : undefined;
  }

  const prefix = pattern.slice(0, star);
  const suffix = pattern.slice(star + 1);
  const end = specifier.length - suffix.length;
  const isMatch = end >= star && specifier.startsWith(prefix) && specifier.endsWith(suffix);

  return isMatch ? specifier.slice(star, end) : undefined;
};

export const configsOf = (files: Files): Configs => {
  const configs: Configs = {
    tsconfigs: jsonsOf(files, 'tsconfig.json'),
    manifests: jsonsOf(files, 'package.json'),
  };

  return configs;
};

const aliasTargetsOf = (tsconfigs: Jsons, directory: string, specifier: string): string[] => {
  const tsconfig = nearestJson(tsconfigs, directory);

  if (tsconfig === undefined) {
    return [];
  }

  const compilerOptions = shareOf(tsconfig.json, 'compilerOptions');
  const paths = shareOf(compilerOptions, 'paths');

  return Object.keys(paths)
    .flatMap((pattern) => {
      const middle = patternMatch(pattern, specifier);

      if (middle === undefined) {
        const none: string[] = [];

        return none;
      }

      return stringsOf(paths, pattern)
        .map((target) => {
          const filled = target.replace('*', middle);

          return posix.join(tsconfig.directory, filled);
        });
    });
};

// The paths a relative, rooted or aliased specifier can stand for, none for a package.
export const targetsOf = ({ tsconfigs }: Configs, path: string, specifier: string): string[] => {
  const directory = posix.dirname(path);

  if (specifier.startsWith('.')) {
    const targets = [posix.join(directory, specifier)];

    return targets;
  }

  if (specifier.startsWith('/')) {
    const targets = [specifier.slice(1)];

    return targets;
  }

  return aliasTargetsOf(tsconfigs, directory, specifier);
};

// The paths a `#` specifier stands for in the nearest package.json.
export const importsTargetsOf = ({ manifests }: Configs, path: string, specifier: string): string[] => {
  const directory = posix.dirname(path);
  const manifest = nearestJson(manifests, directory);

  if (manifest === undefined || !specifier.startsWith('#')) {
    return [];
  }

  const imports = shareOf(manifest.json, 'imports');

  return Object.entries(imports)
    .flatMap(([pattern, target]) => {
      const middle = patternMatch(pattern, specifier);

      if (middle === undefined || !isString(target)) {
        return [];
      }

      const filled = target.replace('*', middle);
      const targets = [posix.join(manifest.directory, filled)];

      return targets;
    });
};

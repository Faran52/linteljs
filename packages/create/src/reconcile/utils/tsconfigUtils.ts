import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import { isShare, type Share } from '@assemble/utils/shareUtils';

import { CONFIG_DIR } from '../run/tsconfig/constants';

const COMMENT = /(?<text>"(?:\\.|[^"\\\n])*")|\/\/[^\n]*|\/\*[^]*?\*\//gu;

const TRAILING_COMMA = /(?<text>"(?:\\.|[^"\\\n])*")|,(?=\s*[\]}])/gu;

const uncommentedOf = (text: string): string => {
  return text
    .replace(/^\uFEFF/u, '')
    .replaceAll(COMMENT, '$<text>');
};

// As TypeScript reads one: comments and trailing commas are no error.
export const tsconfigOf = (text: string): Share | null => {
  const plain = uncommentedOf(text)
    .replaceAll(TRAILING_COMMA, '$<text>');

  return parsedAs(plain, isShare);
};

export const serializedTsconfig = (config: Share): string => {
  return `${JSON.stringify(config, null, 2)}\n`;
};

export const isCommented = (text: string): boolean => {
  return uncommentedOf(text) !== text.replace(/^\uFEFF/u, '');
};

// Relative to the project root, and none for a path outside the project.
const localOf = (from: string, path: string): string[] => {
  const folder = posix.dirname(from);
  const local = posix.join(folder, path);
  const isLocal = !posix.isAbsolute(path) && !local.startsWith('../');

  const found = isLocal ? [local] : [];

  return found;
};

// What `from` says, relative to the project root. `${configDir}` is the folder of the config read, `reader`, however
// many that it extends lie between.
export const locatedAt = (reader: string, from: string, path: string): string => {
  const base = CONFIG_DIR.test(path) ? reader : from;
  const folder = posix.dirname(base);
  const local = path.replace(CONFIG_DIR, '');

  return posix.join(folder, local);
};

export const basesOf = (from: string, { extends: bases }: Share): string[] => {
  const listed = [bases];

  return listed
    .flat()
    .filter(isString)
    // Any other names a package.
    .filter((base) => {
      return base.startsWith('.');
    })
    .flatMap((base) => {
      const path = base.endsWith('.json') ? base : `${base}.json`;

      return localOf(from, path);
    });
};

export const referencedOf = (from: string, { references }: Share): string[] => {
  const listed = [references];

  return listed
    .flat()
    .filter(isShare)
    .map(({ path }) => {
      return path;
    })
    .filter(isString)
    .flatMap((named) => {
      const path = named.endsWith('.json') ? named : `${named}/tsconfig.json`;

      return localOf(from, path);
    });
};

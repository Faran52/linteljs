import { posix } from 'node:path';

import { isString } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import { isShare, type Share } from '@assemble/utils/shareUtils';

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

// Relative to the project root, and none for a package or a path outside the project.
const localOf = (from: string, path: string, suffix: string): string[] => {
  const folder = posix.dirname(from);
  const named = path.endsWith('.json') ? path : posix.join(path, suffix);
  const local = posix.join(folder, named);
  const isLocal = path.startsWith('.') && !local.startsWith('../');

  const found = isLocal ? [local] : [];

  return found;
};

export const basesOf = (from: string, { extends: bases = [] }: Share): string[] => {
  const listed = [bases].flat();

  return listed
    .filter(isString)
    .flatMap((base) => {
      const path = base.endsWith('.json') ? base : `${base}.json`;

      return localOf(from, path, '');
    });
};

export const referencedOf = (from: string, { references }: Share): string[] => {
  const listed = Array.isArray(references) ? references : [];

  return listed
    .flatMap((reference) => {
      const path = isShare(reference) ? reference['path'] : undefined;

      return isString(path) ? localOf(from, path, 'tsconfig.json') : [];
    });
};

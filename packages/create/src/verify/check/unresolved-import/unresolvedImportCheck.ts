import { builtinModules } from 'node:module';
import { posix } from 'node:path';

import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  shareOf,
  stringsOf,
} from '@assemble/utils/shareUtils';

import {
  type Finding,
  type Tree,
} from '../../constants';

import {
  CODE_FILE,
  DEPENDENCY_KEYS,
  EXTENSIONS,
  HOST_MODULES,
  SPECIFIER,
} from './constants';

type Files = ReadonlyMap<string, string>;

interface Found {
  directory: string;
  json: Share;
}

// The closest `name` at or above the directory, parsed.
const nearestJson = (files: Files, directory: string, name: string): Found | undefined => {
  const text = files.get(posix.join(directory, name));
  const json = text === undefined ? null : parsedAs(text, isShare);

  if (json !== null) {
    const found: Found = {
      directory,
      json,
    };

    return found;
  }

  const parent = posix.dirname(directory);

  return directory === '.' ? undefined : nearestJson(files, parent, name);
};

// TypeScript's lookup: the path, an added extension, an index file, and a `.js` spelling of a TypeScript source.
const isFile = (files: Files, base: string): boolean => {
  const stem = base.replace(/\.[cm]?jsx?$/u, '');
  const spellings = EXTENSIONS
    .flatMap((extension) => {
      const spelled = [
        `${base}${extension}`,
        `${base}/index${extension}`,
        `${stem}${extension}`,
      ];

      return spelled;
    });
  const candidates = [base, ...spellings];

  return candidates
    .some((candidate) => {
      const normalized = posix.normalize(candidate);

      return files.has(normalized);
    });
};

const patternMatch = (pattern: string, specifier: string): string | undefined => {
  const star = pattern.indexOf('*');

  if (star === -1) {
    const exact = pattern === specifier ? '' : undefined;

    return exact;
  }

  const prefix = pattern.slice(0, star);
  const suffix = pattern.slice(star + 1);
  const fits = specifier.startsWith(prefix) && specifier.endsWith(suffix) && specifier.length >= pattern.length - 1;
  const middle = specifier.slice(prefix.length, specifier.length - suffix.length);

  return fits ? middle : undefined;
};

// `true` resolved, `false` an alias matched and named no file, `undefined` no alias matched.
const throughAlias = (files: Files, path: string, specifier: string): boolean | undefined => {
  const directory = posix.dirname(path);
  const tsconfig = nearestJson(files, directory, 'tsconfig.json');

  if (tsconfig === undefined) {
    return undefined;
  }

  const compilerOptions = shareOf(tsconfig.json, 'compilerOptions');
  const paths = shareOf(compilerOptions, 'paths');
  const targets = Object.keys(paths)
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

  if (targets.length === 0) {
    return undefined;
  }

  return targets
    .some((target) => {
      return isFile(files, target);
    });
};

const packageNameOf = (specifier: string): string => {
  const segments = specifier.startsWith('@') ? 2 : 1;

  return specifier
    .split('/', segments)
    .join('/');
};

const isDeclared = (files: Files, path: string, specifier: string): boolean => {
  const directory = posix.dirname(path);
  const manifest = nearestJson(files, directory, 'package.json');

  if (manifest === undefined) {
    return false;
  }

  if (specifier.startsWith('#')) {
    const imports = shareOf(manifest.json, 'imports');

    return Object.keys(imports)
      .some((pattern) => {
        return patternMatch(pattern, specifier) !== undefined;
      });
  }

  const name = packageNameOf(specifier);
  const typesName = `@types/${name
    .replace(/^@/u, '')
    .replace('/', '__')}`;
  const dependencies = DEPENDENCY_KEYS
    .flatMap((key) => {
      const declared = shareOf(manifest.json, key);

      return Object.keys(declared);
    });

  return manifest.json['name'] === name || dependencies.includes(name) || dependencies.includes(typesName);
};

const resolves = (files: Files, path: string, specifier: string): boolean => {
  const directory = posix.dirname(path);

  if (specifier.startsWith('.')) {
    const relative = posix.join(directory, specifier);

    return isFile(files, relative);
  }

  if (specifier.startsWith('/')) {
    const rooted = specifier.slice(1);

    return isFile(files, rooted);
  }

  const name = packageNameOf(specifier);

  if (specifier.startsWith('node:') || builtinModules.includes(name) || HOST_MODULES.includes(name)) {
    return true;
  }

  const aliased = throughAlias(files, path, specifier);

  return aliased ?? isDeclared(files, path, specifier);
};

// Resolves every import of every placed code file against the tree, the dependencies it declares and the virtual
// module prefixes a share declares.
export const unresolvedImportCheck = (tree: Tree): Finding[] => {
  const virtualPrefixes = tree.shares
    .flatMap(({ share }) => {
      return stringsOf(share, 'virtualModules');
    });
  const entries = tree.writes
    .map((write) => {
      const entry: [string, string] = [write.path, write.content];

      return entry;
    });
  const files: Files = new Map(entries);
  const code = [...files];

  return code
    .filter(([path]) => {
      return CODE_FILE.test(path);
    })
    .flatMap(([path, content]) => {
      const matches = [...content.matchAll(SPECIFIER)];

      return matches
        .map((match) => {
          return match[0];
        })
        .filter((specifier) => {
          const isVirtual = virtualPrefixes
            .some((prefix) => {
              return specifier.startsWith(prefix);
            });

          return !isVirtual && !resolves(files, path, specifier);
        })
        .map((specifier) => {
          const finding: Finding = {
            check: 'unresolved-import',
            path,
            detail: `${specifier} resolves to no placed file and no declared dependency`,
          };

          return finding;
        });
    });
};

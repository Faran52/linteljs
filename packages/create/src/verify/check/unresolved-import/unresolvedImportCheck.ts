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
  type Files,
  filesOf,
  isFile,
} from '../utils/fileUtils';

import {
  CODE_FILE,
  DEPENDENCY_KEYS,
  HOST_MODULES,
  SPECIFIER,
} from './constants';

interface Found {
  directory: string;
  json: Share;
}

type Jsons = ReadonlyMap<string, Share>;

interface Configs {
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
const nearestJson = (jsons: Jsons, directory: string): Found | undefined => {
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
const patternMatch = (pattern: string, specifier: string): string | undefined => {
  const star = pattern.indexOf('*');
  const suffixLength = pattern.length - star - 1;
  const middle = specifier.slice(star, specifier.length - suffixLength);
  const filled = pattern
    .replace('*', () => {
      return middle;
    });

  return filled === specifier ? middle : undefined;
};

// `true` resolved, `false` an alias matched and named no file, `undefined` no alias matched.
const throughAlias = (files: Files, tsconfigs: Jsons, path: string, specifier: string): boolean | undefined => {
  const directory = posix.dirname(path);
  const tsconfig = nearestJson(tsconfigs, directory);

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

const isDeclared = (manifests: Jsons, path: string, specifier: string): boolean => {
  const directory = posix.dirname(path);
  const manifest = nearestJson(manifests, directory);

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
    .replace('@', '')
    .replace('/', '__')}`;
  const dependencies = DEPENDENCY_KEYS
    .flatMap((key) => {
      const declared = shareOf(manifest.json, key);

      return Object.keys(declared);
    });

  return manifest.json['name'] === name || dependencies.includes(name) || dependencies.includes(typesName);
};

const resolves = (files: Files, { tsconfigs, manifests }: Configs, path: string, specifier: string): boolean => {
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

  const aliased = throughAlias(files, tsconfigs, path, specifier);

  return aliased ?? isDeclared(manifests, path, specifier);
};

const isUnder = (dir: string, path: string): boolean => {
  return dir === '.' || path.startsWith(`${dir}/`);
};

// The virtual module prefixes of the project that holds the file; another project's bundler does not serve them.
const virtualPrefixesOf = (tree: Tree, path: string): string[] => {
  return tree.projects
    .filter(({ dir }) => {
      return isUnder(dir, path);
    })
    .flatMap(({ shares }) => {
      return shares;
    })
    .flatMap(({ share }) => {
      return stringsOf(share, 'virtualModules');
    });
};

// Resolves every import of every placed code file against the tree, the dependencies it declares, and the virtual
// module prefixes and generated files its project's shares declare.
export const unresolvedImportCheck = (tree: Tree): Finding[] => {
  const files = filesOf(tree);
  const code = [...files];
  const configs: Configs = {
    tsconfigs: jsonsOf(files, 'tsconfig.json'),
    manifests: jsonsOf(files, 'package.json'),
  };

  return code
    .filter(([path]) => {
      return CODE_FILE.test(path);
    })
    .flatMap(([path, content]) => {
      const matches = [...content.matchAll(SPECIFIER)];
      const virtualPrefixes = virtualPrefixesOf(tree, path);

      return matches
        .map((match) => {
          return match[0];
        })
        .filter((specifier) => {
          const isVirtual = virtualPrefixes
            .some((prefix) => {
              return specifier.startsWith(prefix);
            });

          return !isVirtual && !resolves(files, configs, path, specifier);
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

import { builtinModules } from 'node:module';
import { posix } from 'node:path';

import {
  shareOf,
  stringsOf,
} from '@assemble/utils/shareUtils';

import {
  CODE_FILE,
  type Finding,
  type Tree,
} from '../../constants';
import {
  type Files,
  filesOf,
  isFile,
} from '../utils/fileUtils';
import {
  type Configs,
  configsOf,
  nearestJson,
  patternMatch,
  targetsOf,
} from '../utils/moduleUtils';

import {
  DEPENDENCY_KEYS,
  HOST_MODULES,
  SPECIFIER,
} from './constants';

const packageNameOf = (specifier: string): string => {
  const segments = specifier.startsWith('@') ? 2 : 1;

  return specifier
    .split('/', segments)
    .join('/');
};

const isDeclared = (manifests: Configs['manifests'], path: string, specifier: string): boolean => {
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

const resolves = (files: Files, configs: Configs, path: string, specifier: string): boolean => {
  const name = packageNameOf(specifier);

  if (specifier.startsWith('node:') || builtinModules.includes(name) || HOST_MODULES.includes(name)) {
    return true;
  }

  const targets = targetsOf(configs, path, specifier);

  if (targets.length === 0) {
    return isDeclared(configs.manifests, path, specifier);
  }

  return targets
    .some((target) => {
      return isFile(files, target);
    });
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
  const configs = configsOf(files);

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

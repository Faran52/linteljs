import { posix } from 'node:path';

import { isNil, isString } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Share } from '@assemble/utils/shareUtils';

import { type Tree } from '../../../../verify/constants';
import { type Tsconfigs, type World } from '../../../types';
import { jsonObjectOf, objectAt } from '../../../utils/jsonUtils';
import { TSCONFIG } from '../constants';

const RESOLVES_PATHS = /tsconfig-?paths/iu;

// `./src/lib/*` reads `src/lib`.
const folderOf = (target: string): string => {
  const folder = target.replace(/\/\*$/u, '');

  return posix.normalize(folder);
};

const aliasesOf = (ours: Share): [string, string[]][] => {
  const options = objectAt(ours, 'compilerOptions', TSCONFIG);
  const paths = objectAt(options, 'paths', TSCONFIG);

  return Object.entries(paths)
    .map(([alias, targets]) => {
      const folders = Array.isArray(targets) ? targets.filter(isString) : [];
      const entry: [string, string[]] = [alias, folders];

      return entry;
    });
};

export const aliasFoldersOf = (tree: Tree): string[] => {
  return tree.writes
    .filter(({ path }) => {
      return path === TSCONFIG;
    })
    .flatMap(({ content }) => {
      const ours = jsonObjectOf(textOf(content), TSCONFIG);

      return aliasesOf(ours);
    })
    .flatMap(([, targets]) => {
      return targets.map(folderOf);
    });
};

// A build or test config of the project's own that ours would have taught the aliases, and that does not know them.
const isAliasBlind = (tree: Tree, world: World): boolean => {
  return tree.writes
    .some(({ path, content }) => {
      const current = world.get(path);
      const isOwn = path.includes('.config.') && !isNil(current);
      const ours = textOf(content);
      const theirs = textOf(current);

      return isOwn && RESOLVES_PATHS.test(ours) && !RESOLVES_PATHS.test(theirs);
    });
};

// Ours for the folders the project has, and none its bundler could not follow: the linter rewrites imports to them.
export const aliasesFor = (ours: Share, tree: Tree, world: World, { folders }: Tsconfigs): Share => {
  if (isAliasBlind(tree, world)) {
    return {};
  }

  const kept = aliasesOf(ours)
    .filter(([, targets]) => {
      return targets
        .some((target) => {
          const folder = folderOf(target);

          return folders.has(folder);
        });
    });

  return Object.fromEntries(kept);
};

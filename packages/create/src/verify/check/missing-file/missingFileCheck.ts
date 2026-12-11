import {
  shareOf,
  stringsOf,
} from '@assemble/utils/shareUtils';

import {
  type Finding,
  type Tree,
  type TreeShare,
} from '../../constants';

interface Named {
  path: string;
  by: string;
}

// A `setupFiles` entry names a file under `__mocks__/`; a tsconfig `paths` target names a file, or with `*` a
// directory that must hold one.
const namedBy = ({ source, share }: TreeShare): Named[] => {
  const setupFiles = stringsOf(share, 'setupFiles')
    .map((file) => {
      const named: Named = {
        path: `__mocks__/${file}`,
        by: `${source} setupFiles`,
      };

      return named;
    });
  const compilerOptions = shareOf(shareOf(share, 'tsconfig'), 'compilerOptions');
  const paths = shareOf(compilerOptions, 'paths');
  const aliasTargets = Object.keys(paths)
    .flatMap((alias) => {
      return stringsOf(paths, alias)
        .map((target) => {
          const named: Named = {
            path: target.replace(/^\.\//u, ''),
            by: `${source} tsconfig paths ${alias}`,
          };

          return named;
        });
    });

  const everyNamed = [...setupFiles, ...aliasTargets];

  return everyNamed;
};

const isPlaced = (placed: readonly string[], path: string): boolean => {
  if (!path.endsWith('*')) {
    return placed.includes(path);
  }

  const directory = path.slice(0, -1);

  return placed
    .some((placedPath) => {
      return placedPath.startsWith(directory);
    });
};

export const missingFileCheck = (tree: Tree): Finding[] => {
  const placed = tree.writes
    .map((write) => {
      return write.path;
    });

  return tree.shares
    .flatMap(namedBy)
    .filter((named) => {
      return !isPlaced(placed, named.path);
    })
    .map((named) => {
      const finding: Finding = {
        check: 'missing-file',
        path: named.path,
        detail: `named by ${named.by}, absent from the tree`,
      };

      return finding;
    });
};

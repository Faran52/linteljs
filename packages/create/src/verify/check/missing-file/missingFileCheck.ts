import { pascalCase } from 'es-toolkit';

import {
  type Share,
  shareMergeOf,
  shareOf,
  stringRecordOf,
  stringsOf,
} from '@assemble/utils/shareUtils';
import { setupFilesOf } from '@assemble/write/setup-tests/setupTestsWriter';

import {
  type Finding,
  type Tree,
  type TreeShare,
} from '../../constants';

interface Named {
  path: string;
  by: string;
}

// The `place` keys that name no directory.
const PLACE_SETTINGS = new Set([
  'naming',
  'tests',
  'pages',
]);

// A `setupFiles` entry names a file under `__mocks__/`; a tsconfig `paths` target names a file, or with `*` a
// directory that must hold one; a `place` root and a `pages` entry each name a directory that must hold one.
const namedBy = ({ source, share }: TreeShare): Named[] => {
  const setupFiles = setupFilesOf(share)
    .map(({ file }) => {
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

  const place = stringRecordOf(share, 'place');
  const placeRoots = Object.entries(place)
    .filter(([root]) => {
      return !PLACE_SETTINGS.has(root);
    })
    .map(([root, directory]) => {
      const named: Named = {
        path: `${directory}/*`,
        by: `${source} place ${root}`,
      };

      return named;
    });
  const pages = stringRecordOf(share, 'pages');
  const pageDirectories = Object.entries(pages)
    .map(([page, directory]) => {
      const named: Named = {
        path: `${directory}/*`,
        by: `${source} pages ${page}`,
      };

      return named;
    });

  const everyNamed = [
    ...setupFiles,
    ...aliasTargets,
    ...placeRoots,
    ...pageDirectories,
  ];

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

// The composed `place.pages` template, filled for each page of the composed `pages` map, names a page file of any
// extension. A `surface:` entry is no page a layer places through it.
const pageFilesOf = (composed: Share): Named[] => {
  const template = shareOf(composed, 'place')['pages'];

  if (typeof template !== 'string') {
    const none: Named[] = [];

    return none;
  }

  const pages = stringRecordOf(composed, 'pages');

  return Object.entries(pages)
    .filter(([page]) => {
      return !page.startsWith('surface:');
    })
    .map(([page, directory]) => {
      const stem = template
        .replaceAll('{dir}', directory)
        .replaceAll('{page}', page)
        .replaceAll('{Page}', pascalCase(page));
      const named: Named = {
        path: `${stem}.*`,
        by: `place pages for ${page}`,
      };

      return named;
    });
};

// A command runs a tree file only as the first operand of `node` or `tsx`; build outputs, globs and bin names elsewhere
// in a command are not checked.
const RUNNERS = new Set([
  'node',
  'tsx',
]);

const scriptFilesOf = (composed: Share): Named[] => {
  const scripts = shareOf(composed, 'scripts');

  return Object.entries(scripts)
    .flatMap(([script, value]) => {
      const commands = typeof value === 'string' ? [value] : stringsOf(scripts, script);

      return commands
        .flatMap((command) => {
          return command.split(/&&|;/u);
        })
        .flatMap((segment) => {
          const tokens = segment
            .trim()
            .split(/\s+/u);

          return tokens
            .flatMap((token, index) => {
              if (!RUNNERS.has(token)) {
                const none: Named[] = [];

                return none;
              }

              const file = tokens
                .slice(index + 1)
                .find((operand) => {
                  return !operand.startsWith('-');
                });

              if (file === undefined) {
                const none: Named[] = [];

                return none;
              }

              const named: Named[] = [
                {
                  path: file.replace(/^\.\//u, ''),
                  by: `script ${script}`,
                },
              ];

              return named;
            });
        });
    });
};

export const missingFileCheck = (tree: Tree): Finding[] => {
  const placed = tree.writes
    .map((write) => {
      return write.path;
    });

  const named = tree.shares.flatMap(namedBy);
  const composed = tree.shares
    .reduce<Share>((merged, { share }) => {
      return shareMergeOf(merged, share).merged;
    }, {});
  const everyNamed = [
    ...named,
    ...pageFilesOf(composed),
    ...scriptFilesOf(composed),
  ];

  return everyNamed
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

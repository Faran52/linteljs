import { posix } from 'node:path';

import { pascalCase } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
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
import {
  type Files,
  isFile,
} from '../utils/fileUtils';

import { ENTRY_POINT } from './constants';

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

// From the project's dir, a `setupFiles` entry names a file under `__mocks__/`; a `place` root and a `pages` entry each
// name a directory that must hold one.
const namedBy = (dir: string, { source, share }: TreeShare): Named[] => {
  const setupFiles = setupFilesOf(share)
    .map(({ file }) => {
      const named: Named = {
        path: posix.join(dir, `__mocks__/${file}`),
        by: `${source} setupFiles`,
      };

      return named;
    });
  const place = stringRecordOf(share, 'place');
  const placeRoots = Object.entries(place)
    .filter(([root]) => {
      return !PLACE_SETTINGS.has(root);
    })
    .map(([root, directory]) => {
      const named: Named = {
        path: posix.join(dir, `${directory}/*`),
        by: `${source} place ${root}`,
      };

      return named;
    });
  const pages = stringRecordOf(share, 'pages');
  const pageDirectories = Object.entries(pages)
    .map(([page, directory]) => {
      const named: Named = {
        path: posix.join(dir, `${directory}/*`),
        by: `${source} pages ${page}`,
      };

      return named;
    });

  const everyNamed = [
    ...setupFiles,
    ...placeRoots,
    ...pageDirectories,
  ];

  return everyNamed;
};

const writtenAs = (files: Files, name: string): [string, string][] => {
  const written = [...files];

  return written
    .filter(([path]) => {
      return posix.basename(path) === name;
    });
};

// A written tsconfig.json's `paths` target, from its own directory, names a file, or with `*` a directory that must
// hold one.
const aliasTargetsOf = (files: Files): Named[] => {
  return writtenAs(files, 'tsconfig.json')
    .flatMap(([path, text]) => {
      const tsconfig = parsedAs(text, isShare);

      if (tsconfig === null) {
        const none: Named[] = [];

        return none;
      }

      const paths = shareOf(shareOf(tsconfig, 'compilerOptions'), 'paths');
      const directory = posix.dirname(path);

      return Object.keys(paths)
        .flatMap((alias) => {
          return stringsOf(paths, alias)
            .map((target) => {
              const named: Named = {
                path: posix.join(directory, target),
                by: `${path} paths ${alias}`,
              };

              return named;
            });
        });
    });
};

// The tailwind entryPoint a written eslint.config.ts passes, from its own directory.
const entryPointsOf = (files: Files): Named[] => {
  return writtenAs(files, 'eslint.config.ts')
    .flatMap(([path, text]) => {
      const directory = posix.dirname(path);
      const entryPoints = [...text.matchAll(ENTRY_POINT)];

      return entryPoints
        .map(([entryPoint]) => {
          const named: Named = {
            path: posix.join(directory, entryPoint),
            by: `${path} tailwind entryPoint`,
          };

          return named;
        });
    });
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

// Pages sharing one directory are file routes there, and home is its index (Expo Router).
const routeOf = (pages: Record<string, string>, page: string): string => {
  const isShared = Object.entries(pages)
    .some(([other, directory]) => {
      return other !== page && directory === pages[page];
    });

  return page === 'home' && isShared ? 'index' : page;
};

// The composed `place.pages` template, filled for each page of the composed `pages` map, names a page file of any
// extension under the project's dir. A `surface:` entry is no page a layer places through it.
const pageFilesOf = (dir: string, composed: Share): Named[] => {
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
      const route = routeOf(pages, page);
      const stem = template
        .replaceAll('{dir}', directory)
        .replaceAll('{page}', route)
        .replaceAll('{Page}', pascalCase(page));
      const named: Named = {
        path: posix.join(dir, `${stem}.*`),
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
  const entries = tree.writes
    .map((write) => {
      const entry: [string, string] = [write.path, write.content];

      return entry;
    });
  const files: Files = new Map(entries);
  const placed = [...files.keys()];
  const named = tree.shares
    .flatMap((each) => {
      return namedBy(tree.dir, each);
    });
  const composed = tree.shares
    .reduce<Share>((merged, { share }) => {
      return shareMergeOf(merged, share).merged;
    }, {});
  const everyNamed = [
    ...named,
    ...pageFilesOf(tree.dir, composed),
    ...scriptFilesOf(composed),
    ...entryPointsOf(files),
  ];
  const missingNamed = everyNamed
    .filter((each) => {
      return !isPlaced(placed, each.path);
    });
  const missingTargets = aliasTargetsOf(files)
    .filter((target) => {
      return target.path.endsWith('*') ? !isPlaced(placed, target.path) : !isFile(files, target.path);
    });
  const missing = [...missingNamed, ...missingTargets];

  return missing
    .map((each) => {
      const finding: Finding = {
        check: 'missing-file',
        path: each.path,
        detail: `named by ${each.by}, absent from the tree`,
      };

      return finding;
    });
};

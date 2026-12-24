import { posix } from 'node:path';

import { pascalCase } from 'es-toolkit';

import { type DrawnFile } from '../../read/drawer/drawerReader';
import {
  type Share,
  shareOf,
  stringOf,
  stringRecordOf,
  stringsOf,
} from '../../utils/shareUtils';

import {
  ALIAS_SPECIFIER,
  CORE_ALIASES,
  PROJECT_ROOT,
  RELATIVE_SPECIFIER,
} from './constants';

export interface TextFile extends DrawnFile {
  text: string;
}

// `text` only where a specifier changed, so an untouched file still copies byte for byte.
export interface PlacedFile extends DrawnFile {
  text?: string;
}

interface Placement {
  roots: Record<string, string>;
  dirs: Record<string, string>;
  kebab: boolean;
  tests: string;
}

interface Placed {
  to: string;
  // The path the root mapping alone gives, where a tsconfig alias resolves; a page has none.
  rooted?: string;
}

interface Move extends TextFile, Placed {}

const NAMINGS = new Set(['camel', 'kebab']);

const headOf = (path: string): [string, string] => {
  const slash = path.indexOf('/');

  if (slash === -1) {
    throw new Error(`${path} is not under a place root`);
  }

  const split: [string, string] = [path.slice(0, slash), path.slice(slash + 1)];

  return split;
};

// The name splits at its first dot, so `Button.styles.ts` keeps `.styles.ts` whole.
const stemOf = (name: string): [string, string] => {
  const dot = name.includes('.') ? name.indexOf('.') : name.length;

  const split: [string, string] = [name.slice(0, dot), name.slice(dot)];

  return split;
};

const placementOf = (share: Share): Placement => {
  const roots = stringRecordOf(share, 'place');
  const naming = stringOf(roots, 'naming');

  if (!NAMINGS.has(naming)) {
    throw new Error(`place naming ${naming} is not camel or kebab`);
  }

  const placement: Placement = {
    roots: {
      ...roots,
      [PROJECT_ROOT]: '.',
    },
    dirs: stringRecordOf(share, 'pages'),
    kebab: naming === 'kebab',
    tests: stringOf(roots, 'tests'),
  };

  return placement;
};

const placedPathOf = (path: string, {
  roots,
  dirs,
  kebab,
  tests,
}: Placement): Placed => {
  const [root, rest] = headOf(path);
  const target = root === 'naming' || root === 'tests' ? undefined : roots[root];

  if (target === undefined) {
    throw new Error(`${path} starts with no place root`);
  }

  const [stem, extension] = stemOf(posix.basename(rest));
  const suffixed = extension.replace('.test.', `${tests}.`);
  const named = kebab
    ? stem
        .replaceAll(/([\da-z])([A-Z])/g, '$1-$2')
        .toLowerCase()
    : stem;

  if (root === 'pages') {
    const [page, file] = headOf(rest);
    const nested = file.includes('/');

    // The template replaces a page file's stem, so a second stem would land on the same name.
    if (!nested && stem !== page) {
      throw new Error(`${path} is not named for its page ${page}`);
    }

    const template = target
      .replaceAll('{dir}', () => {
        const dir = dirs[page];

        if (dir === undefined) {
          throw new Error(`${path} is a page the shell's pages map lacks`);
        }

        return dir;
      })
      .replaceAll('{page}', page)
      .replaceAll('{Page}', pascalCase(page));
    // A file below the page keeps its own name in the page's placed directory.
    const to = nested
      ? posix.join(posix.dirname(template), posix.dirname(file), `${named}${suffixed}`)
      : `${template}${suffixed}`;
    const placed: Placed = { to };

    return placed;
  }

  const to = posix.join(target, posix.dirname(rest), `${named}${suffixed}`);
  const placed: Placed = {
    to,
    rooted: posix.join(target, rest),
  };

  return placed;
};

const withoutExtension = (path: string): string => {
  return path.slice(0, path.length - posix.extname(path).length);
};

const withoutStar = (pattern: string): string => {
  return pattern.slice(0, -1);
};

// Each file's path, its path without its extension, and an index file's directory, to its placed form.
const specifierTargetsOf = (
  moves: readonly Move[],
  from: (move: Move) => string | undefined,
): Map<string, string> => {
  const targets = new Map<string, string>();

  for (const move of moves) {
    const path = from(move);

    if (path !== undefined) {
      targets.set(path, move.to);
      targets.set(withoutExtension(path), withoutExtension(move.to));

      if (posix.basename(path).startsWith('index.')) {
        targets.set(posix.dirname(path), posix.dirname(move.to));
      }
    }
  }

  return targets;
};

// The unit's composed `tsconfig.compilerOptions.paths`, the one alias source.
const aliasPathsOf = (share: Share): Share => {
  const tsconfig = shareOf(share, 'tsconfig');
  const compilerOptions = shareOf(tsconfig, 'compilerOptions');

  return shareOf(compilerOptions, 'paths');
};

// Of the `@ui/*` keys that match, the longest, as tsc picks.
const wildcardOf = (specifier: string, paths: Share): string | undefined => {
  return Object.keys(paths)
    .filter((key) => {
      const prefix = withoutStar(key);

      return key.endsWith('*') && specifier.startsWith(prefix);
    })
    .toSorted((left, right) => {
      return right.length - left.length;
    })
    .at(0);
};

// Resolves the specifier through its alias's directories and spells the placed file it lands on.
const aliasRewriteOf = (
  path: string,
  specifier: string,
  paths: Share,
  targets: Map<string, string>,
): string => {
  const isExact = Object.hasOwn(paths, specifier);
  const wildcard = wildcardOf(specifier, paths);
  const name = specifier.replace(/\/.*/u, '');

  if ((isExact || wildcard !== undefined) && !CORE_ALIASES.includes(name)) {
    throw new Error(`${path} imports ${specifier} through ${name}, which is not a core alias`);
  }

  // An exact key names one file and wins over a wildcard.
  if (isExact || wildcard === undefined) {
    return specifier;
  }

  const prefix = withoutStar(wildcard);
  const rest = specifier.slice(prefix.length);

  for (const directory of stringsOf(paths, wildcard)) {
    const normalized = posix.normalize(directory);
    const root = withoutStar(normalized);
    const target = targets.get(`${root}${rest}`);

    if (target !== undefined) {
      return `${prefix}${target.slice(root.length)}`;
    }
  }

  return specifier;
};

const aliasesRewritten = (text: string, path: string, paths: Share, targets: Map<string, string>): string => {
  return text
    .replaceAll(ALIAS_SPECIFIER, (_match: string, quote: string, specifier: string) => {
      return `${quote}${aliasRewriteOf(path, specifier, paths, targets)}${quote}`;
    });
};

const relativesRewritten = (text: string, path: string, to: string, targets: Map<string, string>): string => {
  return text
    .replaceAll(RELATIVE_SPECIFIER, (match: string, quote: string, specifier: string) => {
      const resolved = posix.join(posix.dirname(path), specifier);
      const target = targets.get(resolved);

      if (target === undefined) {
        return match;
      }

      const relative = posix.relative(posix.dirname(to), target);
      const dotted = relative.startsWith('.') ? relative : `./${relative}`;

      return `${quote}${dotted}${quote}`;
    });
};

// Places each logical path through the share's `place` table and points relative specifiers, and alias ones
// resolved through the unit's tsconfig paths, at the placed files.
export const filesPlace = (files: readonly TextFile[], share: Share): PlacedFile[] => {
  const placement = placementOf(share);
  const paths = aliasPathsOf(share);
  const moves = files
    .map((file) => {
      const move: Move = {
        ...file,
        ...placedPathOf(file.path, placement),
      };

      return move;
    });
  const targets = specifierTargetsOf(moves, ({ path }) => {
    return path;
  });
  const aliasTargets = specifierTargetsOf(moves, ({ rooted }) => {
    return rooted;
  });

  return moves
    .map(({
      path,
      source,
      text,
      to,
    }) => {
      const relative = relativesRewritten(text, path, to, targets);
      const rewritten = aliasesRewritten(relative, path, paths, aliasTargets);
      const file: PlacedFile = {
        path: to,
        source,
        ...rewritten === text ? {} : { text: rewritten },
      };

      return file;
    });
};

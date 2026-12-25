import { isString } from 'es-toolkit';

import { rankOf } from '@utils/versionUtils';

import {
  type Share,
  type ShareValue,
  stringRecordOf,
} from '@assemble/utils/shareUtils';

import { type DependencyMoves, type RangeMove } from '../../types';
import {
  CONFIG_LOADER,
  ESLINT_CONFIG_PEERS,
  LINTELJS_SCOPE,
} from '../dependencies/constants';
import { TYPESCRIPT_FLOOR, TYPESCRIPT_REFUSED } from '../standard/constants';

export type Ranges = ReadonlyMap<string, string>;

// What a move from the project's range to ours is: `major` crosses to another major, `down` goes to an older version.
export type RangeStep = 'none' | 'up' | 'major' | 'down';

export const versionOf = (range: string): string => {
  return range
    .replace(/^[\s<=>^v~]+/u, '')
    .replaceAll(/\.[*x]/giu, '');
};

// NaN for a range that is not a version, which is then never behind: a `workspace:`, `catalog:`, `link:` or `file:`
// range, a tag and a URL all start with a letter.
const rankOfRange = (range: string): number => {
  const version = versionOf(range);

  return rankOf(version);
};

// Any but a caret range stops short of a version something here refuses.
export const isCapped = (range: string): boolean => {
  return /^[~\d]/u.test(range);
};

export const isBehind = (range: string, than: string): boolean => {
  return rankOfRange(range) < rankOfRange(than);
};

// Whether a range takes no version from `than` on.
export const isBelow = (range: string, than: string): boolean => {
  const isCeiling = range.startsWith('<');

  return isBehind(range, than) || (isCeiling && rankOfRange(range) === rankOfRange(than));
};

// The TypeScript a package.json lists. One in both fields is on the older where the setup refuses that.
export const listedTypescriptIn = (manifest: Share): string | undefined => {
  const { typescript: runtime } = stringRecordOf(manifest, 'dependencies');
  const { typescript: development } = stringRecordOf(manifest, 'devDependencies');
  const isOlder = development !== undefined && isBelow(development, TYPESCRIPT_FLOOR);

  return isOlder ? development : runtime ?? development;
};

// Whether any alternative of a range takes a version from `than` on.
const isReaching = (range: string, than: string): boolean => {
  return range
    .split('||')
    .some((alternative) => {
      // `<=` and a hyphen range take the version they stop at.
      const comparators = alternative
        .slice(alternative.lastIndexOf(' - ') + 1)
        .replaceAll(/<=|(?<=[<>=]) +/gu, '')
        .split(' ');

      return !comparators
        .some((comparator) => {
          return !comparator.startsWith('>') && isBelow(comparator, than);
        });
    });
};

export const isDefaultCatalog = (range: ShareValue | undefined): boolean => {
  return range === 'catalog:' || range === 'catalog:default';
};

// A tag, an alias, a catalog with no such entry or a ceiling alone may stand for any TypeScript. Where a catalog has
// the entry, its range is judged instead.
export const isUnjudgedTypescript = (name: string, range: string): boolean => {
  const rank = rankOfRange(range);
  const isOpen = range.startsWith('<') || Number.isNaN(rank);

  return name === 'typescript' && isOpen && !isDefaultCatalog(range);
};

// Whether nothing holds a range to a TypeScript the setup takes, a range that may stand for any included.
export const isOpenTypescript = (name: string, range: string): boolean => {
  const isOpen = isUnjudgedTypescript(name, range) || isReaching(range, TYPESCRIPT_REFUSED);

  return name === 'typescript' && isOpen && !isDefaultCatalog(range);
};

// Under 1.0 each minor may break what the one before it ran.
export const breakingOf = (range: string): string => {
  const version = versionOf(range);
  const size = version.startsWith('0.') ? 2 : 1;

  return version
    .split('.')
    .slice(0, size)
    .join('.');
};

const minorOf = (range: string): number => {
  const minor = versionOf(range)
    .split('.')
    .slice(0, 2)
    .join('.');

  return rankOf(minor);
};

// By their text, since two prereleases of one version rank alike.
const isPastPin = (held: string, pin: string): boolean => {
  const version = versionOf(held);

  return version.localeCompare(pin, 'en', { numeric: true }) > 0;
};

export const stepOf = (held: string, range: string): RangeStep => {
  const rank = rankOfRange(held);

  if (Number.isNaN(rank)) {
    return 'none';
  }

  if (isBehind(held, range)) {
    return breakingOf(held) === breakingOf(range) ? 'up' : 'major';
  }

  if (!isCapped(range)) {
    return 'none';
  }

  const isPast = range.startsWith('~') ? minorOf(held) > minorOf(range) : isPastPin(held, range);
  const isLevel = !isBehind(range, held);

  if (isPast) {
    return 'down';
  }

  return isLevel ? 'up' : 'none';
};

// One the user answers for: it may break the project, or takes a version away.
export const isAskedStep = (held: string, range: string): boolean => {
  const step = stepOf(held, range);

  return step === 'major' || step === 'down';
};

export const rangesOf = (field: Share): Ranges => {
  const entries = Object.entries(field)
    .filter((entry): entry is [string, string] => {
      return isString(entry[1]);
    });

  return new Map(entries);
};

// Those the project lacks or is behind on, of what a sync moves.
export const dependencyMovesOf = (moves: readonly RangeMove[]): DependencyMoves => {
  const due = moves
    .filter(({
      name,
      from,
      to,
    }) => {
      return from === undefined || isBehind(from, to) || isOpenTypescript(name, from);
    });
  const found: DependencyMoves = {
    upgrades: due
      .filter(({ name }) => {
        return name.startsWith(LINTELJS_SCOPE);
      }),
    peers: due
      .filter(({ name }) => {
        return ESLINT_CONFIG_PEERS.includes(name) || name === CONFIG_LOADER;
      }),
  };

  return found;
};

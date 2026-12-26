import { isString } from 'es-toolkit';

import { rankOf } from '@utils/versionUtils';

import { type Share } from '@assemble/utils/shareUtils';

import { type DependencyMoves, type RangeMove } from '../../types';
import {
  CONFIG_LOADER,
  ESLINT_CONFIG_PEERS,
  LINTELJS_SCOPE,
} from '../dependencies/constants';
import {
  TYPESCRIPT_CEILING,
  TYPESCRIPT_FLOOR,
  TYPESCRIPT_REFUSED,
} from '../typescript-pins/constants';

export type Ranges = ReadonlyMap<string, string>;

// NaN for a range that is not a version, which is then never behind: a `workspace:`, `catalog:`, `link:` or `file:`
// range, a tag and a URL all start with a letter.
const rankOfRange = (range: string): number => {
  const version = range
    .replace(/^[\s<=>^v~]+/u, '')
    .replaceAll(/\.[*x]/giu, '');

  return rankOf(version);
};

const isBehind = (range: string, than: string): boolean => {
  return rankOfRange(range) < rankOfRange(than);
};

// Whether a range takes no version from `than` on.
export const isBelow = (range: string, than: string): boolean => {
  const isCeiling = range.startsWith('<');

  return isBehind(range, than) || (isCeiling && rankOfRange(range) === rankOfRange(than));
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

// A tag, an alias, a catalog with no such entry or a ceiling alone may stand for any TypeScript.
export const isRefusedTypescript = (range: string): boolean => {
  const isUnheld = range.startsWith('<') || !isBehind(range, TYPESCRIPT_CEILING);

  return isUnheld || isBehind(range, TYPESCRIPT_FLOOR) || isReaching(range, TYPESCRIPT_REFUSED);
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
    .filter(({ from, to }) => {
      return from === undefined || isBehind(from, to);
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

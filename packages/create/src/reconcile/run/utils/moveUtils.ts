import { isString } from 'es-toolkit';

import { rankOf } from '@utils/versionUtils';

import { type Share } from '@assemble/utils/shareUtils';

import { type DependencyMoves, type RangeMove } from '../../types';
import {
  CONFIG_LOADER,
  ESLINT_CONFIG_PEERS,
  LINTELJS_SCOPE,
} from '../dependencies/constants';

export type Ranges = ReadonlyMap<string, string>;

// NaN for a range that is not a version, which is then never behind: a `workspace:`, `catalog:`, `link:` or `file:`
// range, a tag and a URL all start with a letter.
const rankOfRange = (range: string): number => {
  const version = range.replace(/^[\s<=>^v~]+/u, '');

  return rankOf(version);
};

export const isVersion = (range: string): boolean => {
  const rank = rankOfRange(range);

  return !Number.isNaN(rank);
};

// Any but a caret range stops short of a version something here refuses.
export const isCapped = (range: string): boolean => {
  return /^[~\d]/u.test(range);
};

export const isBehind = (range: string, than: string): boolean => {
  return rankOfRange(range) < rankOfRange(than);
};

export const rangesOf = (field: Share): Ranges => {
  const entries = Object.entries(field)
    .filter((entry): entry is [string, string] => {
      return isString(entry[1]);
    });

  return new Map(entries);
};

// The planned ranges the project lacks or is behind on.
export const movesOf = (planned: Ranges, installed: Ranges): DependencyMoves => {
  const moves = [...planned]
    .map(([name, to]) => {
      const from = installed.get(name);
      const move: RangeMove = {
        name,
        ...(from === undefined ? {} : { from }),
        to,
      };

      return move;
    })
    .filter(({ from, to }) => {
      return from === undefined || isBehind(from, to);
    });
  const found: DependencyMoves = {
    upgrades: moves
      .filter(({ name }) => {
        return name.startsWith(LINTELJS_SCOPE);
      }),
    peers: moves
      .filter(({ name }) => {
        return ESLINT_CONFIG_PEERS.includes(name) || name === CONFIG_LOADER;
      }),
  };

  return found;
};

// A name the project's catalog lacks is left out: a manifest that needs it takes the version itself.
export const catalogMovesOf = (planned: Ranges, installed: Ranges): DependencyMoves => {
  const shared = [...planned]
    .filter(([name]) => {
      return installed.has(name);
    });

  const offered = new Map(shared);

  return movesOf(offered, installed);
};

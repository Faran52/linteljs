import { isString } from 'es-toolkit';

import { rankOf } from '@utils/versionUtils';

import { type Share, type ShareValue } from '@assemble/utils/shareUtils';

import { type DependencyMoves, type RangeMove } from '../../types';
import {
  CONFIG_LOADER,
  ESLINT_CONFIG_PEERS,
  LINTELJS_SCOPE,
} from '../dependencies/constants';

export type Ranges = ReadonlyMap<string, string>;

// What a move from the project's range to ours is: `major` crosses to another major, `down` goes to an older version.
export type RangeStep = 'none' | 'up' | 'major' | 'down';

export const versionOf = (range: string): string => {
  return range
    .replace(/^[\s<=>^v~]+/u, '')
    .replaceAll(/\.[*x]/giu, '.0');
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

export const isDefaultCatalog = (range: ShareValue): boolean => {
  return range === 'catalog:' || range === 'catalog:default';
};

// A tag, an alias, a named catalog or a ceiling alone may stand for any TypeScript. The default catalog is read as the
// range it holds.
export const isUnjudgedTypescript = (name: string, range: string): boolean => {
  const rank = rankOfRange(range);
  const isOpen = range.startsWith('<') || Number.isNaN(rank);

  return name === 'typescript' && isOpen && !isDefaultCatalog(range);
};

// Under 1.0 each minor may break what the one before it ran.
export const breakingOf = (range: string): string => {
  const [major = '', minor = ''] = versionOf(range)
    .split('.');

  return major === '0' ? `0.${minor}` : major;
};

const minorOf = (range: string): number => {
  const [major = '', minor = '0'] = versionOf(range)
    .split('.');

  return rankOf(`${major}.${minor}`);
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
    .filter(({
      name,
      from,
      to,
    }) => {
      return from === undefined || isBehind(from, to) || isUnjudgedTypescript(name, from);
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

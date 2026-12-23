import { isString } from 'es-toolkit';

import { rankOf } from '@utils/versionUtils';

import { VERSIONS } from '@assemble/build/tree/constants';

import { type RangeMove } from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';

import {
  CONFIG_LOADER,
  ESLINT_CONFIG_PEERS,
  LINTELJS_SCOPE,
} from './constants';

export interface DependencyMoves {
  readonly upgrades: readonly RangeMove[];
  readonly peers: readonly RangeMove[];
}

// A `workspace:`, `catalog:`, `link:` or `file:` range, a tag and a URL all start with a letter.
const VERSION_RANGE = /^[\s<=>^v~]*(?<version>\d.*)$/u;

const rangesIn = (text: string, path: string): Map<string, string> => {
  const manifest = jsonObjectOf(text, path);
  const fields = {
    ...objectAt(manifest, 'devDependencies', path),
    ...objectAt(manifest, 'dependencies', path),
  };
  const entries = Object.entries(fields)
    .filter((entry): entry is [string, string] => {
      return isString(entry[1]);
    });

  return new Map(entries);
};

// NaN for a range that is not a version, which is then never behind.
const rankOfRange = (range: string): number => {
  const version = VERSION_RANGE.exec(range)?.groups?.['version'];

  return version === undefined ? Number.NaN : rankOf(version);
};

// What a sync may change in a package.json: linteljs's own packages, and the peers its lint config needs.
export const dependenciesRun = (planned: string, current: string, path: string): DependencyMoves => {
  const installed = rangesIn(current, path);
  const moves = [...rangesIn(planned, path)]
    .map(([name, range]) => {
      const { [name]: version = range } = VERSIONS;
      const from = installed.get(name);
      const move: RangeMove = {
        name,
        ...(from === undefined ? {} : { from }),
        // The project's own catalog may lack the name, and `catalog:` would then stop the install.
        to: range === 'catalog:' ? version : range,
      };

      return move;
    })
    .filter(({ from, to }) => {
      return from === undefined || rankOfRange(from) < rankOfRange(to);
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

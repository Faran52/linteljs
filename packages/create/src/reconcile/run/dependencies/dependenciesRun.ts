import { VERSIONS } from '@assemble/build/tree/constants';

import { type DependencyMoves, type RangeMove } from '../../types';
import { type CatalogEntry, heldRangeOf } from '../../utils/catalogUtils';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import {
  dependencyMovesOf,
  type Ranges,
  rangesOf,
} from '../utils/moveUtils';

const rangesIn = (text: string, path: string): Ranges => {
  const manifest = jsonObjectOf(text, path);

  return rangesOf({
    ...objectAt(manifest, 'devDependencies', path),
    ...objectAt(manifest, 'dependencies', path),
  });
};

// The ranges a planned package.json asks for, each `catalog:` as the version it stands for.
export const plannedRangesIn = (text: string, path: string): Ranges => {
  const versioned = [...rangesIn(text, path)]
    .map(([name, range]) => {
      const { [name]: version = range } = VERSIONS;
      // The project's own catalog may lack the name, and `catalog:` would then stop the install.
      const entry: [string, string] = [name, range === 'catalog:' ? version : range];

      return entry;
    });

  return new Map(versioned);
};

export const dependenciesRun = (
  planned: string,
  current: string,
  path: string,
  catalogs: readonly CatalogEntry[],
): DependencyMoves => {
  const installed = rangesIn(current, path);
  const moves = [...plannedRangesIn(planned, path)]
    .map(([name, to]) => {
      const from = installed.get(name);
      const move: RangeMove = {
        name,
        ...(from === undefined ? {} : { from }),
        to,
      };

      return move;
    })
    // A range a catalog holds moves there.
    .filter(({ name, from }) => {
      return heldRangeOf(catalogs, name, from) === undefined;
    });

  return dependencyMovesOf(moves);
};

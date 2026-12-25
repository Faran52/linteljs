import { type DependencyMoves, type RangeMove } from '../../types';
import { type CatalogEntry } from '../../utils/catalogUtils';
import { dependencyMovesOf, type Ranges } from '../utils/moveUtils';

// What moves of the catalogs, to the ranges `offered`. A name they lack is left out: a manifest that needs it takes the
// version itself. An entry of a named catalog moves only where a manifest takes the package from it.
export const catalogRun = (
  offered: Ranges,
  entries: readonly CatalogEntry[],
  isTaken: (name: string, catalog: string) => boolean,
): DependencyMoves => {
  const moves = entries
    .flatMap(({
      name,
      catalog,
      range,
    }) => {
      const to = offered.get(name);
      const isOffered = catalog === 'default' || isTaken(name, catalog);
      const move: RangeMove[] = to === undefined || !isOffered
        ? []
        : [{
            name,
            at: catalog,
            from: range,
            to,
          }];

      return move;
    });

  return dependencyMovesOf(moves);
};

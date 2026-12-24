import { type DependencyMoves } from '../../types';
import { catalogLinesOf } from '../../utils/catalogUtils';
import { unquoted } from '../../utils/listUtils';
import { catalogMovesOf, type Ranges } from '../utils/moveUtils';

export const pnpmCatalogIn = (text: string): Ranges => {
  const entries = catalogLinesOf(text)
    .map(({ name, range }) => {
      const entry: [string, string] = [name, unquoted(range)];

      return entry;
    });

  return new Map(entries);
};

export const pnpmCatalogRun = (planned: string, current: string): DependencyMoves => {
  const offered = pnpmCatalogIn(planned);
  const installed = pnpmCatalogIn(current);

  return catalogMovesOf(offered, installed);
};

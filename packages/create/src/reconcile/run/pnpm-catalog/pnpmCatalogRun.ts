import { type DependencyMoves } from '../../types';
import { pnpmCatalogIn } from '../../utils/workspaceCatalogUtils';
import { catalogMovesOf } from '../utils/moveUtils';

export const pnpmCatalogRun = (planned: string, current: string): DependencyMoves => {
  const offered = pnpmCatalogIn(planned);
  const installed = pnpmCatalogIn(current);

  return catalogMovesOf(offered, installed);
};

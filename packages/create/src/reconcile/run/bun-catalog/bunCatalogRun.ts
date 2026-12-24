import { type DependencyMoves } from '../../types';
import { bunCatalogIn } from '../../utils/workspaceCatalogUtils';
import { catalogMovesOf } from '../utils/moveUtils';

export const bunCatalogRun = (planned: string, current: string, path: string): DependencyMoves => {
  const offered = bunCatalogIn(planned, path);
  const installed = bunCatalogIn(current, path);

  return catalogMovesOf(offered, installed);
};

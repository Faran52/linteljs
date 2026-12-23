import { isShare } from '@assemble/utils/shareUtils';

import { type DependencyMoves } from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import {
  catalogMovesOf,
  type Ranges,
  rangesOf,
} from '../utils/moveUtils';

const catalogIn = (text: string, path: string): Ranges => {
  const { workspaces } = jsonObjectOf(text, path);

  // A list of globs holds no catalog.
  const catalog = isShare(workspaces) ? objectAt(workspaces, 'catalog', path) : {};

  return rangesOf(catalog);
};

export const bunCatalogRun = (planned: string, current: string, path: string): DependencyMoves => {
  const offered = catalogIn(planned, path);
  const installed = catalogIn(current, path);

  return catalogMovesOf(offered, installed);
};

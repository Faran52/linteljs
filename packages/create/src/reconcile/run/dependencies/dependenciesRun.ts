import { VERSIONS } from '@assemble/build/tree/constants';

import { type DependencyMoves } from '../../types';
import { jsonObjectOf, objectAt } from '../../utils/jsonUtils';
import {
  movesOf,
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

export const dependenciesRun = (planned: string, current: string, path: string): DependencyMoves => {
  const versioned = [...rangesIn(planned, path)]
    .map(([name, range]) => {
      const { [name]: version = range } = VERSIONS;
      // The project's own catalog may lack the name, and `catalog:` would then stop the install.
      const entry: [string, string] = [name, range === 'catalog:' ? version : range];

      return entry;
    });

  const offered = new Map(versioned);
  const installed = rangesIn(current, path);

  return movesOf(offered, installed);
};

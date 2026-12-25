import { isString } from 'es-toolkit';

import { isShare } from '@assemble/utils/shareUtils';

import { type Ranges, rangesOf } from '../run/utils/moveUtils';
import { type World } from '../types';

import { catalogLinesOf } from './catalogUtils';
import { jsonObjectOf, objectAt } from './jsonUtils';
import { unquoted } from './listUtils';

export const pnpmCatalogIn = (text: string): Ranges => {
  const entries = catalogLinesOf(text)
    .map(({ name, range }) => {
      const entry: [string, string] = [name, unquoted(range)];

      return entry;
    });

  return new Map(entries);
};

export const bunCatalogIn = (text: string, path: string): Ranges => {
  const { workspaces } = jsonObjectOf(text, path);

  // A list of globs holds no catalog.
  const catalog = isShare(workspaces) ? objectAt(workspaces, 'catalog', path) : {};

  return rangesOf(catalog);
};

// The versions the workspace's own catalog holds, whichever manager reads it. A package.json may still hold one for Bun
// that pnpm and Yarn never read.
export const catalogRangesIn = (world: World): Ranges => {
  const settings = world.get('pnpm-workspace.yaml');
  const yarnrc = world.get('.yarnrc.yml');
  const manifest = world.get('package.json');
  const pnpm = isString(settings) ? pnpmCatalogIn(settings) : [];
  const yarn = isString(yarnrc) ? pnpmCatalogIn(yarnrc) : [];
  const bun = isString(manifest) ? bunCatalogIn(manifest, 'package.json') : [];

  return new Map([
    ...bun,
    ...pnpm,
    ...yarn,
  ]);
};

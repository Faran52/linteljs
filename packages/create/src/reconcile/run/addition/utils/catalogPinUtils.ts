import {
  isNil,
  isString,
  mapValues,
} from 'es-toolkit';

import { VERSIONS } from '@assemble/build/tree/constants';
import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import { type Share } from '@assemble/utils/shareUtils';

import { type World } from '../../../types';
import { jsonObjectOf, objectAt } from '../../../utils/jsonUtils';
import { bunCatalogIn } from '../../bun-catalog/bunCatalogRun';
import { pnpmCatalogIn } from '../../pnpm-catalog/pnpmCatalogRun';
import { isCapped, type Ranges } from '../../utils/moveUtils';

const SECTIONS = ['dependencies', 'devDependencies'];

// The versions the workspace's own catalog holds, whichever manager reads it.
export const catalogRangesIn = (world: World): Ranges => {
  const settings = world.get('pnpm-workspace.yaml');
  const manifest = world.get('package.json');
  const pnpm = isNil(settings) ? [] : pnpmCatalogIn(settings);
  const bun = isNil(manifest) ? [] : bunCatalogIn(manifest, 'package.json');

  return new Map([...pnpm, ...bun]);
};

// The new project's package.json, saying itself each version that must be ours where the catalog holds another.
export const pinnedOver = (content: string, path: string, catalog: Ranges): string => {
  const manifest = jsonObjectOf(content, path);
  const pinned = SECTIONS
    .filter((section) => {
      return Object.hasOwn(manifest, section);
    })
    .map((section) => {
      const listed = objectAt(manifest, section, path);
      const settled = mapValues(listed, (range, name) => {
        const held = catalog.get(name);
        const { [name]: version } = VERSIONS;
        const isContradicted = range === 'catalog:' && held !== undefined && held !== version;

        return isContradicted && isString(version) && isCapped(version) ? version : range;
      });
      const entry: [string, Share] = [section, settled];

      return entry;
    });

  return serializedPackageJson({
    ...manifest,
    ...Object.fromEntries(pinned),
  });
};

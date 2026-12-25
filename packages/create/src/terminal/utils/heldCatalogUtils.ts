import { mapValues } from 'es-toolkit';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import { isShare, type ShareValue } from '@assemble/utils/shareUtils';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { type World } from '@reconcile/types';
import { pnpmCatalogIn } from '@reconcile/utils/workspaceCatalogUtils';

import { TYPESCRIPT } from '../constants';

import { manifestAfter } from './manifestUtils';
import { isRefusedTypescript } from './requiredVersionUtils';

const FIELDS: readonly string[] = ['dependencies', 'devDependencies'];

const DEFAULT_CATALOG: readonly string[] = ['catalog:', 'catalog:default'];

export const isDefaultCatalog = (range: ShareValue): boolean => {
  return DEFAULT_CATALOG
    .some((shared) => {
      return shared === range;
    });
};

// `catalog:` hides which TypeScript a project is on. One the setup cannot take is read as the project's own range, so
// it moves as that would. The settings are what pnpm-workspace.yaml holds, whichever manager runs create.
export const uncataloguedOf = (world: World, settings: string | null): World => {
  const range = pnpmCatalogIn(settings ?? '')
    .get(TYPESCRIPT);

  if (range === undefined || !isRefusedTypescript(range)) {
    return world;
  }

  const manifest = manifestAfter(world, []);
  const read = mapValues(manifest, (value, key) => {
    if (!isShare(value) || !FIELDS.includes(key)) {
      return value;
    }

    return mapValues(value, (held, name) => {
      const isShared = name === TYPESCRIPT && isDefaultCatalog(held);

      return isShared ? range : held;
    });
  });

  return new Map([...world, [MANIFEST, serializedPackageJson(read)]]);
};

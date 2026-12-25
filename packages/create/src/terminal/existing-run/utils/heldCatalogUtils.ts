import { mapValues } from 'es-toolkit';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import { isShare } from '@assemble/utils/shareUtils';
import { type World } from '@reconcile/types';
import { pnpmCatalogIn } from '@reconcile/utils/workspaceCatalogUtils';

import { TYPESCRIPT } from '../constants';

import { isRefusedTypescript, manifestAfter } from './keptVersionUtils';
import { MANIFEST } from './manifestNoticeUtils';

const FIELDS: readonly string[] = ['dependencies', 'devDependencies'];

const DEFAULT_CATALOG: readonly string[] = ['catalog:', 'catalog:default'];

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
      const isShared = name === TYPESCRIPT && DEFAULT_CATALOG
        .some((shared) => {
          return shared === held;
        });

      return isShared ? range : held;
    });
  });

  return new Map([...world, [MANIFEST, serializedPackageJson(read)]]);
};

import { mapValues } from 'es-toolkit';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import { isShare } from '@assemble/utils/shareUtils';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { isDefaultCatalog } from '@reconcile/run/utils/moveUtils';
import { type World } from '@reconcile/types';

import { TYPESCRIPT } from '../constants';

import { manifestAfter } from './manifestUtils';
import { isRefusedTypescript } from './requiredVersionUtils';

const FIELDS: readonly string[] = ['dependencies', 'devDependencies'];

// `catalog:` hides which TypeScript a project is on. One the setup cannot take is read as the project's own range, so
// it moves as that would.
export const uncataloguedOf = (world: World, range: string | undefined): World => {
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

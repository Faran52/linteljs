import { isEqual, mapValues } from 'es-toolkit';

import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import { isShare } from '@assemble/utils/shareUtils';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { type World } from '@reconcile/types';
import { type CatalogEntry, heldRangeOf } from '@reconcile/utils/catalogUtils';

import { TYPESCRIPT } from '../constants';

import { manifestIn } from './manifestUtils';
import { isRefusedTypescript } from './requiredVersionUtils';

const FIELDS: readonly string[] = ['dependencies', 'devDependencies'];

// `catalog:` hides which TypeScript a project is on. One the setup cannot take is read as the project's own range, so
// it moves as that would.
export const uncataloguedOf = (world: World, catalogs: readonly CatalogEntry[]): World => {
  const manifest = manifestIn(world);
  const read = mapValues(manifest, (value, key) => {
    if (!isShare(value) || !FIELDS.includes(key)) {
      return value;
    }

    return mapValues(value, (held, name) => {
      const range = name === TYPESCRIPT ? heldRangeOf(catalogs, name, held) : undefined;

      return range !== undefined && isRefusedTypescript(range) ? range : held;
    });
  });

  return isEqual(read, manifest) ? world : new Map([...world, [MANIFEST, serializedPackageJson(read)]]);
};

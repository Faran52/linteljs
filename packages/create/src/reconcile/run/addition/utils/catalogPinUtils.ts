import {
  isString,
  mapValues,
} from 'es-toolkit';

import { VERSIONS } from '@assemble/build/tree/constants';
import { serializedPackageJson } from '@assemble/utils/packageJsonUtils';
import { type Share } from '@assemble/utils/shareUtils';

import { jsonObjectOf, objectAt } from '../../../utils/jsonUtils';
import { type Pins } from '../../../utils/pinUtils';
import { type Ranges } from '../../utils/moveUtils';

const SECTIONS = ['dependencies', 'devDependencies'];

// Any but a caret range stops short of a version something here refuses.
const isCapped = (range: string): boolean => {
  return /^[~\d]/u.test(range);
};

// The new project's package.json, on the versions another project `held` pins, and saying itself each version that must
// be ours where the catalog holds another.
export const pinnedOver = (content: string, path: string, catalog: Ranges, held: Pins): string => {
  const manifest = jsonObjectOf(content, path);
  const pinned = SECTIONS
    .filter((section) => {
      return Object.hasOwn(manifest, section);
    })
    .map((section) => {
      const listed = objectAt(manifest, section, path);
      const settled = mapValues(listed, (range, name) => {
        const shared = catalog.get(name);
        const { [name]: version } = VERSIONS;
        const { [name]: pinnedRange } = held;
        const isContradicted = range === 'catalog:' && shared !== undefined && shared !== version;
        const settledRange = isContradicted && isString(version) && isCapped(version) ? version : range;

        return pinnedRange ?? settledRange;
      });
      const entry: [string, Share] = [section, settled];

      return entry;
    });

  return serializedPackageJson({
    ...manifest,
    ...Object.fromEntries(pinned),
  });
};

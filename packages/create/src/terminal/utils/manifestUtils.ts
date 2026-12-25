import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';
import { MANIFEST } from '@reconcile/run/standard/constants';
import {
  type Change,
  type World,
  type WrittenChange,
} from '@reconcile/types';
import { jsonObjectOf } from '@reconcile/utils/jsonUtils';

import { type Tree } from '../../verify/constants';

export type Strings = Record<string, string>;

export const packagesIn = (manifest: Share): Strings => {
  const packages: Strings = {
    ...stringRecordOf(manifest, 'devDependencies'),
    ...stringRecordOf(manifest, 'dependencies'),
  };

  return packages;
};

export const manifestAfter = (world: World, changes: readonly Change[]): Share => {
  const written = changes
    .find((change): change is WrittenChange => {
      return change.kind !== 'remove' && change.path === MANIFEST;
    });
  const text = textOf(written?.content ?? world.get(MANIFEST));

  return parsedAs(text, isShare) ?? {};
};

export const offeredBy = ({ writes }: Tree): Strings => {
  const manifest = writes
    .find(({ path }) => {
      return path === MANIFEST;
    });
  const text = textOf(manifest?.content);
  const parsed = jsonObjectOf(text, MANIFEST);

  return packagesIn(parsed);
};

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import {
  isShare,
  type Share,
  stringRecordOf,
} from '@assemble/utils/shareUtils';
import { MANIFEST } from '@reconcile/run/standard/constants';
import { type Change, type World } from '@reconcile/types';
import { contentAfter } from '@reconcile/utils/worldUtils';

import { type Tree } from '../../verify/constants';

export type Strings = Record<string, string>;

export const packagesIn = (manifest: Share): Strings => {
  const packages: Strings = {
    ...stringRecordOf(manifest, 'devDependencies'),
    ...stringRecordOf(manifest, 'dependencies'),
  };

  return packages;
};

export const manifestIn = (world: World, path = MANIFEST): Share => {
  const text = textOf(world.get(path));

  return parsedAs(text, isShare) ?? {};
};

export const manifestAfter = (world: World, changes: readonly Change[]): Share => {
  const text = contentAfter(world, changes, MANIFEST);

  return parsedAs(text, isShare) ?? {};
};

// The files the setup plans, as a project that holds them.
export const plannedWorldOf = ({ writes }: Tree): World => {
  const entries = writes
    .map(({ path, content }) => {
      const entry: [string, typeof content] = [path, content];

      return entry;
    });

  return new Map(entries);
};

export const offeredBy = (tree: Tree): Strings => {
  const manifest = manifestIn(plannedWorldOf(tree));

  return packagesIn(manifest);
};

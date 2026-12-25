import { textOf } from '@utils/contentUtils';

import {
  type Change,
  type World,
  type WrittenChange,
} from '../types';

// The text a run leaves at a path: what it writes there, and else what the project has.
export const contentAfter = (world: World, changes: readonly Change[], path: string): string => {
  const written = changes
    .find((change): change is WrittenChange => {
      return change.kind !== 'remove' && change.path === path;
    });

  return textOf(written?.content ?? world.get(path));
};

// The project as a run leaves it.
export const worldAfter = (world: World, changes: readonly Change[]): World => {
  const written = changes
    .map(({ path }) => {
      const entry: [string, string] = [path, contentAfter(world, changes, path)];

      return entry;
    });

  return new Map([...world, ...written]);
};

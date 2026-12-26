import { posix } from 'node:path';

import { isNil } from 'es-toolkit';

import { type Tree } from '../../verify/constants';
import { type Change, type World } from '../types';

// The recorded projects with no package.json on disk: each was deleted or moved, save the one an --add writes.
export const missingDirsOf = ({ projects }: Tree, world: World, added?: string): string[] => {
  return projects
    .map(({ dir }) => {
      return dir;
    })
    .filter((dir) => {
      const manifest = world.get(posix.join(dir, 'package.json'));

      return dir !== added && isNil(manifest);
    });
};

export const changesOutside = (changes: readonly Change[], dirs: readonly string[]): Change[] => {
  return changes
    .filter(({ path }) => {
      return !dirs
        .some((dir) => {
          return path.startsWith(`${dir}/`);
        });
    });
};

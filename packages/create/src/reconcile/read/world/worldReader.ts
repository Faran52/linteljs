import {
  join,
  posix,
  sep,
} from 'node:path';

import { uniq, zip } from 'es-toolkit';

import { type TextReader } from '@assemble/build/tree/treeBuild';
import { filesUnder, readIfPresent } from '@disk';

import { type Tree } from '../../../verify/constants';
import { REMOVABLE } from '../../constants';
import { type World } from '../../types';
import { isRemovable } from '../../utils/patternUtils';

// What an earlier run wrote under our names, which this Tree may no longer hold.
const removableIn = async (root: string): Promise<string[]> => {
  const folders = uniq(REMOVABLE
    .map((pattern) => {
      return posix.dirname(pattern);
    }));
  const listed = folders
    .map(async (folder) => {
      const files = await filesUnder(join(root, folder));

      return files
        .map((file) => {
          const segments = file.split(sep);

          return posix.join(folder, ...segments);
        });
    });
  const perFolder = await Promise.all(listed);

  return perFolder
    .flat()
    .filter(isRemovable);
};

export const worldReader = async (tree: Tree, root: string, read: TextReader = readIfPresent): Promise<World> => {
  const written = tree.writes
    .map((write) => {
      return write.path;
    });
  const removable = await removableIn(root);
  const paths = uniq([...written, ...removable]);
  const texts = await Promise.all(paths
    .map(async (path) => {
      const full = join(root, path);

      return read(full);
    }));

  const entries = zip(paths, texts);

  return new Map(entries);
};

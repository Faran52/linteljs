import {
  join,
  posix,
  sep,
} from 'node:path';

import { uniq, zip } from 'es-toolkit';

import { type ContentReader } from '@assemble/build/tree/treeBuild';
import {
  contentIfPresent,
  directoriesIn,
  entryExists,
  filesUnder,
} from '@disk';

import { type Tree } from '../../../verify/constants';
import { REMOVABLE, STRIPPED } from '../../constants';
import { type World } from '../../types';
import { isRemovable } from '../../utils/patternUtils';

const PROJECT_PARENTS = ['apps', 'packages'];

const MEMBER_FILES = ['AGENTS.md', 'CLAUDE.md'];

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

// The merged files an earlier run may have left entries in, and each CLAUDE.md that may import one of them.
const strippedIn = async (root: string): Promise<string[]> => {
  const parents = PROJECT_PARENTS
    .map(async (parent) => {
      const names = await directoriesIn(join(root, parent));

      return names
        .flatMap((name) => {
          return MEMBER_FILES
            .map((file) => {
              return posix.join(parent, name, file);
            });
        });
    });
  const perParent = await Promise.all(parents);
  const shared = STRIPPED
    .map(({ path }) => {
      return path;
    });
  const paths = [
    ...shared,
    'CLAUDE.md',
    ...perParent.flat(),
  ];
  const lookups = paths
    .map(async (path) => {
      return await entryExists(join(root, path));
    });
  const present = await Promise.all(lookups);

  return paths
    .filter((_path, index) => {
      return present[index];
    });
};

export const worldReader = async (tree: Tree, root: string, read: ContentReader = contentIfPresent): Promise<World> => {
  const written = tree.writes
    .map((write) => {
      return write.path;
    });
  const removable = await removableIn(root);
  const stripped = await strippedIn(root);
  const paths = uniq([
    ...written,
    ...removable,
    ...stripped,
  ]);
  const contents = await Promise.all(paths
    .map(async (path) => {
      const full = join(root, path);

      return read(full);
    }));

  const entries = zip(paths, contents);

  return new Map(entries);
};

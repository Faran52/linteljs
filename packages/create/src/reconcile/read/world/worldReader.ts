import { zip } from 'es-toolkit';

import { type TextReader } from '@assemble/build/tree/treeBuild';
import { readIfPresent } from '@disk';

import { type Tree } from '../../../verify/constants';
import { type World } from '../../types';

export const worldReader = async (tree: Tree, read: TextReader = readIfPresent): Promise<World> => {
  const written = tree.writes
    .map((write) => {
      return write.path;
    });
  const paths = [...new Set(written)];
  const texts = await Promise.all(paths
    .map(async (path) => {
      return read(path);
    }));

  const entries = zip(paths, texts);

  return new Map(entries);
};

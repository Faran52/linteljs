import { posix } from 'node:path';

import { textOf } from '@utils/contentUtils';
import { parsedAs } from '@utils/objectUtils';

import { isShare, type Share } from '@assemble/utils/shareUtils';
import { type World } from '@reconcile/types';

import { type Tree } from '../../../verify/constants';

export const dirsOf = ({ projects }: Tree): string[] => {
  const projectDirs = projects
    .map(({ dir }) => {
      return dir;
    });

  const dirs = [...projectDirs, '.'];

  return dirs;
};

export const manifestPathsOf = (tree: Tree): string[] => {
  return dirsOf(tree)
    .map((dir) => {
      return posix.join(dir, 'package.json');
    });
};

export const manifestIn = (world: World, path: string): Share => {
  const text = textOf(world.get(path));

  return parsedAs(text, isShare) ?? {};
};

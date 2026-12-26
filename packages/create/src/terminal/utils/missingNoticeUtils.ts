import { posix } from 'node:path';

import { CONFIG_PATH } from '@answers/constants';
import { type World } from '@reconcile/types';
import { missingDirsOf } from '@reconcile/utils/missingUtils';

import { type Tree } from '../../verify/constants';

// Each recorded project the run left alone because its folder is gone.
export const missingNoticesOf = (tree: Tree, world: World, added?: string): string[] => {
  return missingDirsOf(tree, world, added)
    .map((dir) => {
      const name = posix.basename(dir);

      return `${dir} has no package.json, and ${CONFIG_PATH} records it, so nothing was written there. `
        + `If you removed the project, take "${name}" out of "projects" in ${CONFIG_PATH}. If not, restore its folder. `
        + 'Then run sync again.';
    });
};

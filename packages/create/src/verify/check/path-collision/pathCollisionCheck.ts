import { groupBy } from 'es-toolkit';

import {
  type Finding,
  type Tree,
  type TreeWrite,
} from '../../constants';

// Every path is written once: a second writer fails even with the same bytes.
export const pathCollisionCheck = (tree: Tree): Finding[] => {
  const writesByPath = groupBy(tree.writes, (write) => {
    return write.path;
  });

  return Object.entries(writesByPath)
    .filter(([, writes]) => {
      return writes.length > 1;
    })
    .map(([path, writes]) => {
      const sources = writes
        .map((write: TreeWrite) => {
          return write.source;
        });

      const finding: Finding = {
        check: 'path-collision',
        path,
        detail: `written by ${sources.join(', ')}`,
      };

      return finding;
    });
};

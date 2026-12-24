import { type Tree, type TreeWrite } from '../../../verify/constants';
import { ADDITION_POLICY, UNIONS } from '../../constants';
import { type Change, type World } from '../../types';
import { isAgentFile } from '../../utils/patternUtils';
import { changesRun } from '../changes/changesRun';

import { catalogRangesIn, pinnedOver } from './utils/catalogPinUtils';

// The Tree holds every project, so no other project's rules go. Of its files, only what the project in `dir` brings is
// compared: its own, the root files that hold every project's entries, and the agent files.
export const additionRun = (tree: Tree, world: World, dir: string): Change[] => {
  const manifest = `${dir}/package.json`;
  const catalog = catalogRangesIn(world);
  const writes = tree.writes
    .filter(({ path }) => {
      return path.startsWith(`${dir}/`) || UNIONS.includes(path) || isAgentFile(path);
    })
    .map((write) => {
      const { path, content } = write;
      const pinned: TreeWrite = {
        ...write,
        content: path === manifest ? pinnedOver(content, path, catalog) : content,
      };

      return pinned;
    });

  return changesRun({
    ...tree,
    writes,
  }, world, ADDITION_POLICY);
};

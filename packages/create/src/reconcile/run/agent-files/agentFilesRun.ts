import { type Tree } from '../../../verify/constants';
import { type Change, type World } from '../../types';
import { isAgentFile } from '../../utils/patternUtils';
import { changesRun } from '../changes/changesRun';

// The plugin and the agent files alone: every other path of the Tree is the project's once written.
export const agentFilesRun = (tree: Tree, world: World): Change[] => {
  const writes = tree.writes
    .filter(({ path }) => {
      return isAgentFile(path);
    });

  return changesRun({
    ...tree,
    writes,
  }, world);
};

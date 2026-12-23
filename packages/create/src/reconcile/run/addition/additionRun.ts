import { type Tree } from '../../../verify/constants';
import {
  PROJECT_DIR,
  STRIPPED,
  UNIONS,
} from '../../constants';
import { type Change, type World } from '../../types';
import { isRemovable } from '../../utils/patternUtils';
import { changesRun } from '../changes/changesRun';

const isAgentFile = (path: string): boolean => {
  const local = path.replace(PROJECT_DIR, '');
  const isMerged = STRIPPED
    .some((stripped) => {
      return stripped.path === local;
    });

  return isMerged || local === 'CLAUDE.md' || isRemovable(path);
};

// The Tree holds every project, so no other project's rules go. Of its files, only what the project in `dir` brings is
// compared: its own, the root files that hold every project's entries, and the agent files.
export const additionRun = (tree: Tree, world: World, dir: string): Change[] => {
  const writes = tree.writes
    .filter(({ path }) => {
      return path.startsWith(`${dir}/`) || UNIONS.includes(path) || isAgentFile(path);
    });

  return changesRun({
    ...tree,
    writes,
  }, world);
};

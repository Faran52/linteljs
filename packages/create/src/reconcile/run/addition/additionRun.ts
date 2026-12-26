import { isEmptyObject } from 'es-toolkit';

import { textOf } from '@utils/contentUtils';

import { type Tree, type TreeWrite } from '../../../verify/constants';
import { ADDITION_POLICY, UNIONS } from '../../constants';
import { type Change, type World } from '../../types';
import { catalogsIn, defaultRangesOf } from '../../utils/catalogUtils';
import { changesOutside, missingDirsOf } from '../../utils/missingUtils';
import { isAgentFile } from '../../utils/patternUtils';
import { heldPinsOf, pinsOf } from '../../utils/pinUtils';
import { changesRun } from '../changes/changesRun';

import { pinnedOver } from './utils/catalogPinUtils';

// The Tree holds every project, so no other project's rules go. Of its files, only what the project in `dir` brings is
// compared: its own, the root files that hold every project's entries, and the agent files.
export const additionRun = (tree: Tree, world: World, dir: string): Change[] => {
  const manifest = `${dir}/package.json`;
  const catalog = defaultRangesOf(catalogsIn(world));
  const added = tree.projects
    .find((project) => {
      return project.dir === dir;
    });
  const pins = added === undefined ? {} : pinsOf(added);
  // A project that pins its own needs those, and no older ones.
  const held = isEmptyObject(pins) ? heldPinsOf(tree, world, dir) : {};
  const writes = tree.writes
    .filter(({ path }) => {
      return path.startsWith(`${dir}/`) || UNIONS.includes(path) || isAgentFile(path);
    })
    .map((write) => {
      const { path, content } = write;
      const text = textOf(content);
      const pinned: TreeWrite = {
        ...write,
        content: path === manifest ? pinnedOver(text, path, catalog, held) : content,
      };

      return pinned;
    });

  const changes = changesRun({
    ...tree,
    writes,
  }, world, ADDITION_POLICY);
  const missing = missingDirsOf(tree, world, dir);

  return changesOutside(changes, missing);
};

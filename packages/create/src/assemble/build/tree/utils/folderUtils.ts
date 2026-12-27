import { posix } from 'node:path';

import { pick } from 'es-toolkit';

import { type Host } from '@config/types';

import { type PlannedWorkspace } from '@resolve/types';

import {
  type DiskPort,
  type Drawn,
  type DrawnFile,
} from '../../../read/drawer/drawerReader';
import { type Given, layerReader } from '../../../read/layer/layerReader';
import { mergedShare, type Share } from '../../../utils/shareUtils';
import { WORKSPACE_ROOT } from '../constants';

export const filesOf = (drawn: readonly Drawn[]): DrawnFile[] => {
  return drawn
    .flatMap(({ files }) => {
      return files;
    });
};

export const managerGivenOf = ({ packageManager }: Host): Given => {
  const given: Given = { packageManager: [packageManager] };

  return given;
};

// A folder and the value folders `given` picks read as one drawer: its files, and its share over theirs.
export const managedRead = async (root: string, folder: string, given: Given, disk: DiskPort): Promise<Drawn> => {
  const drawn = await layerReader(root, folder, given, disk);
  const share = drawn
    .map(({ share: folderShare }) => {
      return folderShare;
    })
    .reduce(mergedShare, {});
  const managed: Drawn = {
    name: folder,
    files: filesOf(drawn),
    share,
  };

  return managed;
};

// A single repo's root is its project, whose share already holds `common`; a monorepo's takes the ignores alone.
export const rootRead = async (
  root: string,
  host: PlannedWorkspace,
  common: Share,
  projectShares: readonly Share[],
  disk: DiskPort,
): Promise<Drawn> => {
  const folder = posix.join(WORKSPACE_ROOT, 'root');

  if (!host.isMonorepo) {
    const drawn: Drawn = {
      name: folder,
      files: [],
      share: projectShares.reduce(mergedShare, {}),
    };

    return drawn;
  }

  const given = managerGivenOf(host);
  const managed = await managedRead(root, folder, given, disk);
  const share = mergedShare(pick(common, ['gitignore']), managed.share);
  const ignored: Drawn = {
    ...managed,
    share,
  };

  return ignored;
};

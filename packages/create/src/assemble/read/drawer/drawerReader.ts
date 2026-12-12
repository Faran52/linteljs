import { basename, join } from 'node:path';

import { omit } from 'es-toolkit';

import { parsedAs } from '@utils/objectUtils';

import {
  directoriesIn,
  filesUnder,
  readIfPresent,
} from '@disk';

import { isShare, type Share } from '../../utils/shareUtils';

export interface DrawnFile {
  path: string;
  source: string;
}

export interface Drawn {
  name: string;
  files: DrawnFile[];
  share: Share;
}

// The disk reads a selection makes, so a caller can serve them from memory.
export interface DiskPort {
  directoriesIn: (path: string) => Promise<string[]>;
  filesUnder: (path: string) => Promise<string[]>;
  readIfPresent: (path: string) => Promise<string | null>;
}

export const DISK: DiskPort = {
  directoriesIn,
  filesUnder,
  readIfPresent,
};

const SHARE_FILE = 'share.json';

// `drawer` is a path under `root`; a drawer may hold files only, a share only, or both.
export const drawerReader = async (
  root: string,
  drawer: string,
  withTests: boolean,
  disk: DiskPort = DISK,
): Promise<Drawn> => {
  const directory = join(root, drawer);
  const paths = await disk.filesUnder(directory);
  const text = await disk.readIfPresent(join(directory, SHARE_FILE));
  const parsed = text === null ? {} : parsedAs(text, isShare);

  if (parsed === null) {
    throw new Error(`${drawer}/${SHARE_FILE} is not an object`);
  }

  // `$schema` is for the editor; relative to its file, it differs per depth and would clash on merge.
  const share = omit(parsed, ['$schema']);

  const files = paths
    .filter((path) => {
      return path !== SHARE_FILE && (withTests || !basename(path).includes('.test.'));
    })
    .map((path) => {
      const file: DrawnFile = {
        path,
        source: join(directory, path),
      };

      return file;
    });

  const drawn: Drawn = {
    name: drawer,
    files,
    share,
  };

  return drawn;
};

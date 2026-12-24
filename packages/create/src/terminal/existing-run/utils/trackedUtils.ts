import { filesUnder } from '@disk';
import { gitSpawn } from '@spawns';

const LISTING = [
  'ls-files',
  '-z',
  '--cached',
  '--others',
  '--exclude-standard',
];

// What git tracks or would, so nothing .gitignore names; every file on disk where there is no repository.
export const trackedPaths = async (root: string): Promise<string[]> => {
  const listed = gitSpawn(LISTING, { cwd: root });

  if (listed.status !== 0) {
    return await filesUnder(root);
  }

  return listed.stdout
    .split('\0')
    .filter((path) => {
      return path !== '';
    });
};

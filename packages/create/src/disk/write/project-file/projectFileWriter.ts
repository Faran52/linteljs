import { constants } from 'node:fs';
import {
  lstat,
  mkdir,
  open,
} from 'node:fs/promises';
import { dirname } from 'node:path';

import { type Content } from '@utils/contentUtils';

import { entryExists, hasCode } from '../../utils/fsUtils';
import { safeProjectPath } from '../../utils/pathUtils';

// Read and write for all, less the umask, as `writeFile` creates it.
const NEW_FILE_MODE = 0o666;

const linkRefusal = (target: string): Error => {
  return new Error(`Refusing to write ${target}: target is a symbolic link`);
};

// Windows has no flag for `open` to refuse a link by, and would write what it points at.
const isFollowedLink = async (path: string): Promise<boolean> => {
  const isPresent = await entryExists(path);

  if (!isPresent || Object.hasOwn(constants, 'O_NOFOLLOW')) {
    return false;
  }

  const entry = await lstat(path);

  return entry.isSymbolicLink();
};

export const projectFileWriter = async (cwd: string, target: string, content: Content): Promise<void> => {
  const path = await safeProjectPath(cwd, target);

  await mkdir(dirname(path), { recursive: true });
  // Walked again: the first walk stopped at the first missing parent.
  await safeProjectPath(cwd, target);

  const isFollowed = await isFollowedLink(path);

  if (isFollowed) {
    throw linkRefusal(target);
  }

  try {
    // Never a symbolic link and whatever it points at.
    const file = await open(
      path,
      constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW,
      NEW_FILE_MODE,
    );

    try {
      await file.writeFile(content);
    }
    finally {
      await file.close();
    }
  }
  catch (error) {
    if (hasCode(error, 'ELOOP')) {
      throw linkRefusal(target);
    }

    throw error;
  }
};

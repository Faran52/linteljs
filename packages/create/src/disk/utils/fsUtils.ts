import {
  accessSync,
  constants,
  statSync,
} from 'node:fs';
import {
  access,
  chmod,
  lstat,
  readdir,
  readFile,
  rename,
  rmdir,
  unlink,
} from 'node:fs/promises';
import { join, relative } from 'node:path';

interface CodedError extends Error {
  code: string;
}

// Sync because its answer feeds a `spawnSync`: `spawns/` resolves a binary with no asynchronous point to wait at.
export const isExecutableFile = (path: string): boolean => {
  try {
    accessSync(path, constants.X_OK);

    return statSync(path).isFile();
  }
  catch {
    return false;
  }
};

// By code: `ENOENT` for absence, so a permission error stays an error.
export const hasCode = (error: unknown, code: string): error is CodedError => {
  return error instanceof Error && 'code' in error && error.code === code;
};

// An unreachable path reads as absent, since nothing here decides what to overwrite.
export const exists = async (path: string): Promise<boolean> => {
  try {
    await access(path);

    return true;
  }
  catch {
    return false;
  }
};

// Including a dangling symbolic link.
export const entryExists = async (path: string): Promise<boolean> => {
  try {
    await lstat(path);

    return true;
  }
  catch (error) {
    if (hasCode(error, 'ENOENT')) {
      return false;
    }

    throw error;
  }
};

export const readIfPresent = async (path: string): Promise<string | null> => {
  try {
    return await readFile(path, 'utf8');
  }
  catch (error) {
    if (hasCode(error, 'ENOENT')) {
      return null;
    }

    throw error;
  }
};

// A missing directory holds nothing, so a framework without a styling's drawers reads as none.
export const directoriesIn = async (path: string): Promise<string[]> => {
  const present = await exists(path);

  if (!present) {
    return [];
  }

  const entries = await readdir(path, { withFileTypes: true });

  return entries
    .filter((entry) => {
      return entry.isDirectory();
    })
    .map((entry) => {
      return entry.name;
    })
    .toSorted((left, right) => {
      return left.localeCompare(right);
    });
};

// `globSync` skips dotfiles, which drawers hold; a missing directory holds none.
export const filesUnder = async (path: string): Promise<string[]> => {
  const present = await exists(path);

  if (!present) {
    return [];
  }

  const entries = await readdir(path, {
    withFileTypes: true,
    recursive: true,
  });

  return entries
    .filter((entry) => {
      return entry.isFile();
    })
    .map((entry) => {
      const absolute = join(entry.parentPath, entry.name);

      return relative(path, absolute);
    })
    .toSorted((left, right) => {
      return left.localeCompare(right);
    });
};

// Never over an earlier backup: `.bak`, then `.bak.1`, `.bak.2` and so on.
export const freeBackup = async (root: string, path: string, index = 0): Promise<string> => {
  const backup = index === 0 ? `${path}.bak` : `${path}.bak.${String(index)}`;
  const isTaken = await entryExists(join(root, backup));

  return isTaken ? await freeBackup(root, path, index + 1) : backup;
};

export const fileRename = async (from: string, to: string): Promise<void> => {
  await rename(from, to);
};

export const fileRemove = async (path: string): Promise<void> => {
  await unlink(path);
};

// False where the folder still holds something, which stays.
export const emptyFolderRemove = async (path: string): Promise<boolean> => {
  try {
    await rmdir(path);

    return true;
  }
  catch (error) {
    if (hasCode(error, 'ENOTEMPTY')) {
      return false;
    }

    throw error;
  }
};

export const fileModeSet = async (path: string, mode: number): Promise<void> => {
  await chmod(path, mode);
};

import { isUtf8 } from 'node:buffer';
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
import {
  dirname,
  join,
  relative,
  sep,
} from 'node:path';

import { type Content } from '@utils/contentUtils';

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

const bytesIfPresent = async (path: string): Promise<Buffer | null> => {
  try {
    return await readFile(path);
  }
  catch (error) {
    if (hasCode(error, 'ENOENT')) {
      return null;
    }

    throw error;
  }
};

export const readIfPresent = async (path: string): Promise<string | null> => {
  const bytes = await bytesIfPresent(path);

  return bytes === null ? null : bytes.toString('utf8');
};

// For what is written back or compared: decoding a file that is not UTF-8 loses bytes.
export const contentIfPresent = async (path: string): Promise<Content | null> => {
  const bytes = await bytesIfPresent(path);

  return bytes !== null && isUtf8(bytes) ? bytes.toString('utf8') : bytes;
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

// With `/` on every platform, as the Tree names its files. `globSync` skips dotfiles, which drawers hold; a missing
// directory holds none.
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

      return relative(path, absolute)
        .split(sep)
        .join('/');
    })
    .toSorted((left, right) => {
      return left.localeCompare(right);
    });
};

// Never over an earlier backup: `.bak`, then `.bak.1`, `.bak.2` and so on. One more name than the folder holds
// entries, so one of them is free.
export const freeBackup = async (root: string, path: string): Promise<string> => {
  const folder = dirname(path);
  const entries = await readdir(join(root, folder));
  const numbered = entries
    .map((_entry, index) => {
      return `${path}.bak.${String(index + 1)}`;
    });
  const backups = [`${path}.bak`, ...numbered];
  const taken = await Promise.all(backups
    .map(async (backup) => {
      return await entryExists(join(root, backup));
    }));

  return backups
    .reduceRight((free, backup, index) => {
      return taken[index] === true ? free : backup;
    });
};

export const fileRename = async (from: string, to: string): Promise<void> => {
  await rename(from, to);
};

export const fileRemove = async (path: string): Promise<void> => {
  await unlink(path);
};

// A folder that still holds something stays.
export const emptyFolderRemove = async (path: string): Promise<void> => {
  try {
    await rmdir(path);
  }
  catch (error) {
    if (!hasCode(error, 'ENOTEMPTY')) {
      throw error;
    }
  }
};

export const fileModeSet = async (path: string, mode: number): Promise<void> => {
  await chmod(path, mode);
};

import { existsSync } from 'node:fs';
import { lstat } from 'node:fs/promises';
import {
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path';
import { fileURLToPath } from 'node:url';

import { hasCode } from './fsUtils';

// Walks up to `templates/`: this module sits under `src/disk/` in the workspace and at `dist/` once published.
const templatesRootFrom = (dir: string): string => {
  const parent = dirname(dir);

  const templates = join(dir, 'templates');

  return existsSync(templates) || parent === dir ? templates : templatesRootFrom(parent);
};

const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));

export const TEMPLATES_ROOT = templatesRootFrom(MODULE_DIRECTORY);

// A target outside the project, or reached through a symbolic link, is refused.
export const safeProjectPath = async (cwd: string, target: string): Promise<string> => {
  const root = resolve(cwd);
  const path = resolve(root, target);
  const relativePath = relative(root, path);

  if (
    isAbsolute(target)
    || relativePath === ''
    || relativePath === '..'
    || relativePath.startsWith(`..${sep}`)
  ) {
    throw new Error(`Refusing to use ${target}: target must be a relative path inside the project`);
  }

  let parent = root;

  for (const segment of dirname(relativePath).split(sep)) {
    if (segment === '.') {
      continue;
    }

    parent = join(parent, segment);

    try {
      const parentEntry = await lstat(parent);

      if (parentEntry.isSymbolicLink()) {
        throw new Error(`Refusing to use ${target}: a parent directory is a symbolic link`);
      }
    }
    catch (error) {
      if (hasCode(error, 'ENOENT')) {
        break;
      }

      throw error;
    }
  }

  return path;
};

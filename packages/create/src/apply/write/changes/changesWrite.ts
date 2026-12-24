import { posix } from 'node:path';

import { PLUGIN_DIR } from '@assemble/write/constants';
import {
  emptyFolderRemove,
  fileModeSet,
  fileRemove,
  fileRename,
  freeBackup,
  projectFileWriter,
  safeProjectPath,
} from '@disk';
import { type Change } from '@reconcile/types';

import { HUSKY_HOOK } from '../../constants';

// The plugin's folders a removal leaves empty, innermost first; no other folder is ours to delete.
const emptiedRemove = async (root: string, removed: string): Promise<void> => {
  const folder = posix.dirname(removed);

  if (!`${folder}/`.startsWith(`${PLUGIN_DIR}/`)) {
    return;
  }

  const path = await safeProjectPath(root, folder);

  await emptyFolderRemove(path);
  await emptiedRemove(root, folder);
};

// In order, one at a time: a declined conflict stays as it is and the rest still land.
export const changesWrite = async (
  changes: readonly Change[],
  root: string,
  approved: (path: string) => boolean,
  onNotice: (message: string) => void,
  // Off where a question named each file and its backup.
  isMoveSaid: boolean,
): Promise<void> => {
  for (const change of changes) {
    const path = await safeProjectPath(root, change.path);

    if (change.kind === 'remove') {
      await fileRemove(path);
      await emptiedRemove(root, change.path);
      onNotice(`Removed ${change.path}: linteljs no longer writes it`);
      continue;
    }

    if (change.kind === 'conflict') {
      const { replaces = change.path } = change;

      if (!approved(change.path)) {
        onNotice(`Kept ${replaces} as it is: replacing it was declined`);
        continue;
      }

      const replacedPath = await safeProjectPath(root, replaces);
      const backup = await freeBackup(root, replaces);
      const backupPath = await safeProjectPath(root, backup);

      await fileRename(replacedPath, backupPath);

      if (isMoveSaid) {
        onNotice(`Moved ${replaces} to ${backup}`);
      }
    }

    await projectFileWriter(root, change.path, change.content);

    if (HUSKY_HOOK.pattern.test(change.path)) {
      // Git runs hooks directly, so each needs the executable bit.
      await fileModeSet(path, HUSKY_HOOK.mode);
    }
  }
};

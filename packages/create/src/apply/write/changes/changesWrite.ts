import {
  fileModeSet,
  fileRemove,
  fileRename,
  freeBackup,
  projectFileWriter,
  safeProjectPath,
} from '@disk';
import { type Change } from '@reconcile/types';

import { HUSKY_HOOK } from '../../constants';

// In order, one at a time: a declined conflict stays as it is and the rest still land.
export const changesWrite = async (
  changes: readonly Change[],
  root: string,
  approved: (path: string) => boolean,
  onNotice: (message: string) => void,
): Promise<void> => {
  for (const change of changes) {
    const path = await safeProjectPath(root, change.path);

    if (change.kind === 'remove') {
      await fileRemove(path);
      onNotice(`Removed ${change.path}: linteljs no longer writes it`);
      continue;
    }

    if (change.kind === 'conflict') {
      if (!approved(change.path)) {
        onNotice(`Kept ${change.path} as it is: replacing it was declined`);
        continue;
      }

      const { replaces = change.path } = change;
      const replacedPath = await safeProjectPath(root, replaces);
      const backup = await freeBackup(root, replaces);
      const backupPath = await safeProjectPath(root, backup);

      await fileRename(replacedPath, backupPath);
    }

    await projectFileWriter(root, change.path, change.content);

    if (HUSKY_HOOK.pattern.test(change.path)) {
      // Git runs hooks directly, so each needs the executable bit.
      await fileModeSet(path, HUSKY_HOOK.mode);
    }
  }
};

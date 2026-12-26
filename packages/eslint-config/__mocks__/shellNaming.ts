import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { NamingMap } from '../src/types';

interface ShellEslint {
  folderNaming: NamingMap;
}

interface ShellShare {
  eslint: ShellEslint;
}

const SHELLS = join(import.meta.dirname, '../../create/templates/shells');

// The folder names a project of this shell is generated with.
export const shellFolderNaming = async (shell: string): Promise<NamingMap> => {
  const path = join(SHELLS, shell, 'share.json');
  const text = await readFile(path, 'utf8');
  const share = JSON.parse(text) as ShellShare;

  return share.eslint.folderNaming;
};

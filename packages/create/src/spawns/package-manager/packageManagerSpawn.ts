import { spawnSync } from 'node:child_process';

import { shellLineOf } from '../utils/shellLineUtils';

import type { PackageManager } from '@config/types';

// Nothing is installed here: upgrading someone's global manager is not this CLI's to decide.
export const packageManagerSpawn = (pm: PackageManager): string | undefined => {
  const line = shellLineOf([pm, '--version']);
  const result = spawnSync(line, {
    encoding: 'utf8',
    shell: true,
  });

  return result.status === 0 ? result.stdout.trim() : undefined;
};

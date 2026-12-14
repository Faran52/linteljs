import { join } from 'node:path';

import { isJsonObject, parsedAs } from '@utils/objectUtils';

import { readIfPresent } from '@disk';
import { runSpawn } from '@spawns';

import { type StepRunner } from '../../types';

interface ScriptedManifest {
  scripts: object;
}

const isScriptedManifest = (value: unknown): value is ScriptedManifest => {
  return isJsonObject(value) && 'scripts' in value && isJsonObject(value.scripts);
};

const changedFiles = (fixed: number): string => {
  const files = `${String(fixed)} file${fixed === 1 ? '' : 's'}`;

  return fixed === 0 ? 'fix --fix: nothing to fix' : `fix --fix: ${files} changed`;
};

const snapshotOf = async (paths: readonly string[]): Promise<(string | null)[]> => {
  return await Promise.all(paths.map(readIfPresent));
};

// Never fatal: what a fixer leaves is the project's to finish.
export const fixStep: StepRunner = async ({
  cwd,
  plan,
  tree,
  onNotice,
}) => {
  const { packageManager } = plan.workspace;
  const manifestText = await readIfPresent(join(cwd, 'package.json'));
  const manifest = parsedAs(manifestText, isScriptedManifest);
  const paths = tree.writes
    .map((write) => {
      return join(cwd, write.path);
    });

  const before = await snapshotOf(paths);

  const scripts = manifest !== null && Object.hasOwn(manifest.scripts, 'lint:css:fix')
    ? ['lint:fix', 'lint:css:fix']
    : ['lint:fix'];

  for (const script of scripts) {
    const { status } = await runSpawn(packageManager, ['run', script], cwd, 'capture');

    if (status !== 0) {
      onNotice(`${script} left findings; run it yourself`);
    }
  }

  const after = await snapshotOf(paths);
  const changed = after
    .filter((content, index) => {
      return content !== before[index];
    });

  onNotice(changedFiles(changed.length));

  return 'ran';
};

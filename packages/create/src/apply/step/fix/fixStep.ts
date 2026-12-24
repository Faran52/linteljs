import { join } from 'node:path';

import { parsedAs } from '@utils/objectUtils';

import { isShare } from '@assemble/utils/shareUtils';
import { readIfPresent } from '@disk';
import { runSpawn } from '@spawns';

import { type StepRunner } from '../../types';

interface ScriptedManifest {
  scripts: object;
}

const isScriptedManifest = (value: unknown): value is ScriptedManifest => {
  return isShare(value) && isShare(value['scripts']);
};

const changedFiles = (fixed: number): string => {
  const files = `${String(fixed)} file${fixed === 1 ? '' : 's'}`;

  return fixed === 0 ? 'fix --fix: nothing to fix' : `fix --fix: ${files} changed`;
};

const snapshotOf = async (paths: readonly string[]): Promise<(string | null)[]> => {
  return await Promise.all(paths.map(readIfPresent));
};

const scriptsIn = async (dir: string): Promise<string[]> => {
  const manifestText = await readIfPresent(join(dir, 'package.json'));
  const manifest = parsedAs(manifestText, isScriptedManifest);

  const scripts = manifest !== null && Object.hasOwn(manifest.scripts, 'lint:css:fix')
    ? ['lint:fix', 'lint:css:fix']
    : ['lint:fix'];

  return scripts;
};

// Never fatal: what a fixer leaves is the project's to finish.
export const fixStep: StepRunner = async ({
  cwd,
  plan,
  tree,
  onNotice,
}) => {
  const { layout, packageManager } = plan.workspace;
  const paths = tree.writes
    .map((write) => {
      return join(cwd, write.path);
    });

  for (const project of plan.projects) {
    const dir = join(cwd, project.dir);
    const prefix = layout === 'monorepo' ? `${project.name}: ` : '';
    const before = await snapshotOf(paths);
    const scripts = await scriptsIn(dir);

    for (const script of scripts) {
      const { status } = await runSpawn(packageManager, ['run', script], dir, 'capture');

      if (status !== 0) {
        onNotice(`${prefix}${script} left findings; run it yourself`);
      }
    }

    const after = await snapshotOf(paths);
    const changed = after
      .filter((content, index) => {
        return content !== before[index];
      });

    onNotice(`${prefix}${changedFiles(changed.length)}`);
  }

  return 'ran';
};

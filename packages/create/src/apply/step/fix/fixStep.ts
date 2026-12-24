import { join } from 'node:path';

import { parsedAs } from '@utils/objectUtils';

import { isShare } from '@assemble/utils/shareUtils';
import { readIfPresent } from '@disk';
import { runSpawn } from '@spawns';

import { type StepRunner } from '../../types';

interface ScriptedManifest {
  scripts: object;
}

interface Fixer {
  script: string;
  // What the script runs, as its line names it.
  command: string;
}

const ESLINT: Fixer = {
  script: 'lint:fix',
  command: 'eslint --fix',
};

const STYLELINT: Fixer = {
  script: 'lint:css:fix',
  command: 'stylelint --fix',
};

const isScriptedManifest = (value: unknown): value is ScriptedManifest => {
  return isShare(value) && isShare(value['scripts']);
};

const outcomeOf = (fixed: number): string => {
  const files = `${String(fixed)} file${fixed === 1 ? '' : 's'}`;

  return fixed === 0 ? 'nothing to fix' : `${files} changed`;
};

const snapshotOf = async (paths: readonly string[]): Promise<(string | null)[]> => {
  return await Promise.all(paths.map(readIfPresent));
};

const fixersIn = async (dir: string): Promise<Fixer[]> => {
  const manifestText = await readIfPresent(join(dir, 'package.json'));
  const manifest = parsedAs(manifestText, isScriptedManifest);
  const fixers = manifest !== null && Object.hasOwn(manifest.scripts, STYLELINT.script)
    ? [ESLINT, STYLELINT]
    : [ESLINT];

  return fixers;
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
    const fixers = await fixersIn(dir);

    for (const { script, command } of fixers) {
      const before = await snapshotOf(paths);
      const { status } = await runSpawn(packageManager, ['run', script], dir, 'capture');

      if (status !== 0) {
        onNotice(`${prefix}${script} left findings; run it yourself`);
      }

      const after = await snapshotOf(paths);
      const changed = after
        .filter((content, index) => {
          return content !== before[index];
        });

      onNotice(`${prefix}${command}: ${outcomeOf(changed.length)}`);
    }
  }

  return 'ran';
};

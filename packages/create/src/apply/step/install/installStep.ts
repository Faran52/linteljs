import { runSpawn } from '@spawns';

import { type StepRunner } from '../../types';

// Fatal on purpose: every later step reads `node_modules`.
export const installStep: StepRunner = async ({
  cwd,
  plan,
  output,
  onNotice,
}) => {
  const { packageManager } = plan.workspace;

  onNotice(`installing with ${packageManager}`);

  const { status, output: said } = await runSpawn(packageManager, ['install'], cwd, output);

  if (status !== 0) {
    const shown = said === '' ? '' : `\n${said}`;

    throw new Error(`${packageManager} install exited with ${String(status)}${shown}`);
  }

  return 'ran';
};

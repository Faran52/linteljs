// The Playwright suite of a created project, run against the app it builds.
import { Mutex, once } from 'es-toolkit';

import { type Runner } from './commandUtils.ts';
import { toolIn } from './toolUtils.ts';

// Cases run side by side, and two of one target would serve on one port.
const port = new Mutex();

const browserInstalled = once(async (run: Runner, dir: string, root: string): Promise<void> => {
  await run({
    step: 'playwright install',
    argv: [
      toolIn(dir, root, 'playwright'),
      'install',
      '--with-deps',
      'chromium',
    ],
    cwd: dir,
  });
});

export const browsed = async (
  run: Runner,
  dir: string,
  root: string,
  suite: () => Promise<void>,
): Promise<void> => {
  await port.acquire();

  try {
    await browserInstalled(run, dir, root);
    await suite();
  }
  finally {
    port.release();
  }
};

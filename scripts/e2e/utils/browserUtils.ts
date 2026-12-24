// The Playwright suite of a created project, run against the app it builds.
import { Mutex, once } from 'es-toolkit';

import { type Runner } from './commandUtils.ts';

// Cases run side by side, and two of one target would serve on one port.
const port = new Mutex();

const browserInstalled = once(async (run: Runner, dir: string): Promise<void> => {
  await run({
    step: 'playwright install',
    argv: [
      'npx',
      'playwright',
      'install',
      '--with-deps',
      'chromium',
    ],
    cwd: dir,
  });
});

export const browsed = async (run: Runner, dir: string, suite: () => Promise<void>): Promise<void> => {
  await port.acquire();

  try {
    await browserInstalled(run, dir);
    await suite();
  }
  finally {
    port.release();
  }
};

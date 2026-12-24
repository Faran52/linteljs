// Creates the Expo project that `.github/workflows/expo-rtl.yml` builds and runs, at the path given. Cloud CI only.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import process, { argv, env } from 'node:process';

import { log } from '../../packages/create/templates/project/scripts/utils/loggerUtils.ts';
import {
  INSTALL,
  LOGS_DIR,
  RUN_DIR,
  WORKSPACE_NAME,
} from '../e2e/constants.ts';
import { runnerFor } from '../e2e/utils/commandUtils.ts';
import { appIdentified } from '../e2e/utils/nativeUtils.ts';
import {
  cliInstalled,
  packagesPublished,
  registryStarted,
} from '../e2e/utils/registryUtils.ts';

const [
  ,
  ,
  parent,
] = argv;

const { CI, npm_config_user_agent: userAgent } = env;

if (parent === undefined) {
  throw new Error('expo-rtl takes the directory to create the project in');
}

if (CI === undefined || userAgent === undefined) {
  throw new Error('The expo-rtl run is cloud CI only: `gh workflow run expo-rtl.yml`.');
}

rmSync(RUN_DIR, {
  recursive: true,
  force: true,
});

mkdirSync(LOGS_DIR, { recursive: true });
mkdirSync(parent, { recursive: true });

const root = join(parent, WORKSPACE_NAME);
const run = runnerFor('expo-rtl');
const registry = await registryStarted();

try {
  await packagesPublished(run, process.cwd());

  const bin = await cliInstalled(run);

  await run({
    step: 'create',
    argv: [
      'node',
      bin,
      WORKSPACE_NAME,
      '--target',
      'expo',
      '--languages',
      'ar',
      '--no-install',
    ],
    cwd: parent,
    env: { npm_config_user_agent: userAgent },
  });

  await run({
    step: 'install',
    argv: INSTALL.pnpm,
    cwd: root,
  });

  appIdentified(root);
  log(`created ${root}`);
}
finally {
  registry.kill();
}

// The packed packages, served to every manager by a local Verdaccio: nothing here reaches a real registry.
import { type ChildProcess, spawn } from 'node:child_process';
import {
  mkdirSync,
  openSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import {
  LOGS_DIR,
  PING_INTERVAL,
  PING_TIMEOUT,
  PORT,
  REGISTRY_CONFIG,
  REGISTRY_URL,
  RUN_DIR,
  VERDACCIO,
} from '../constants.ts';

import { type Runner } from './commandUtils.ts';

const answersPing = async (): Promise<boolean> => {
  try {
    const { ok } = await fetch(`${REGISTRY_URL}-/ping`);

    return ok;
  }
  catch {
    // Not listening yet.
    return false;
  }
};

const untilServing = async (verdaccio: ChildProcess): Promise<void> => {
  const deadline = Date.now() + PING_TIMEOUT;

  while (Date.now() < deadline) {
    const isServing = await answersPing();

    // Asked second: a port another verdaccio holds answers the ping too, and this one exits on it.
    if (verdaccio.exitCode !== null) {
      break;
    }

    if (isServing) {
      return;
    }

    await sleep(PING_INTERVAL);
  }

  verdaccio.kill();

  throw new Error(`verdaccio does not serve ${REGISTRY_URL}: see registry.log`);
};

export const registryStarted = async (): Promise<ChildProcess> => {
  const config = join(RUN_DIR, 'verdaccio.yaml');

  writeFileSync(config, REGISTRY_CONFIG);

  const log = openSync(join(LOGS_DIR, 'registry.log'), 'w');
  const verdaccio = spawn(VERDACCIO, [
    '--config',
    config,
    '--listen',
    `127.0.0.1:${String(PORT)}`,
  ], {
    stdio: [
      'ignore',
      log,
      log,
    ],
  });

  await untilServing(verdaccio);

  return verdaccio;
};

export const packagesPublished = async (run: Runner, root: string): Promise<void> => {
  await run({
    step: 'publish',
    argv: [
      'pnpm',
      '--recursive',
      'publish',
      '--registry',
      REGISTRY_URL,
      '--no-git-checks',
    ],
    cwd: root,
  });
};

// Installed the way `npm create @linteljs` does, on its published dependency tree. Answers the binary's path.
export const cliInstalled = async (run: Runner): Promise<string> => {
  const dir = join(RUN_DIR, 'cli');

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{}\n');

  await run({
    step: 'install the CLI',
    argv: [
      'npm',
      'install',
      '@linteljs/create',
      '--no-audit',
      '--no-fund',
    ],
    cwd: dir,
  });

  return join(dir, 'node_modules/.bin/create-linteljs');
};

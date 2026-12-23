// The packed packages, served to every manager by a local Verdaccio: nothing here reaches a real registry.
import { type ChildProcess, spawn } from 'node:child_process';
import {
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';

import {
  PING_INTERVAL,
  PING_LIMIT,
  PING_TIMEOUT,
  PORT,
  REGISTRY_CONFIG,
  REGISTRY_LOG,
  REGISTRY_URL,
  RUN_DIR,
  VERDACCIO,
} from '../constants.ts';

import { type Runner } from './commandUtils.ts';

// Its status, or why there was none: not listening yet, or not answering.
const pinged = async (): Promise<string> => {
  try {
    const { status } = await fetch(`${REGISTRY_URL}-/ping`, { signal: AbortSignal.timeout(PING_LIMIT) });

    return String(status);
  }
  catch (error) {
    return error instanceof Error ? `${error.message} ${String(error.cause)}` : String(error);
  }
};

const untilServing = async (verdaccio: ChildProcess): Promise<void> => {
  const deadline = Date.now() + PING_TIMEOUT;
  let answer = 'none';

  while (Date.now() < deadline) {
    answer = await pinged();

    // Asked second: a port another verdaccio holds answers the ping too, and this one exits on it.
    if (verdaccio.exitCode !== null) {
      break;
    }

    if (answer === '200') {
      return;
    }

    await sleep(PING_INTERVAL);
  }

  const { exitCode, signalCode } = verdaccio;
  const printed = readFileSync(REGISTRY_LOG, 'utf8');

  verdaccio.kill();

  throw new Error(`verdaccio does not serve ${REGISTRY_URL}: last ping ${answer}, exit ${String(exitCode ?? signalCode)}
${stripVTControlCharacters(printed)}`);
};

export const registryStarted = async (): Promise<ChildProcess> => {
  const config = join(RUN_DIR, 'verdaccio.yaml');

  writeFileSync(config, REGISTRY_CONFIG);

  const log = openSync(REGISTRY_LOG, 'w');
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

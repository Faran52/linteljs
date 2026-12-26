// The packed packages, served to every manager by a local Verdaccio: nothing here reaches a real registry.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';

import { log } from '../../../packages/create/templates/project/scripts/utils/loggerUtils.ts';
import {
  PING_INTERVAL,
  PING_LIMIT,
  PING_TIMEOUT,
  PORT,
  REGISTRY_ATTEMPTS,
  REGISTRY_CONFIG,
  REGISTRY_LOG,
  REGISTRY_URL,
  RUN_DIR,
  VERDACCIO,
} from '../constants.ts';

import { type Runner } from './commandUtils.ts';
import { manifestRecordOf } from './projectUtils.ts';

// Its status, or why there was none: not listening yet, or not answering. A package, since verdaccio logs no `-/ping`.
const pinged = async (): Promise<string> => {
  try {
    const { status } = await fetch(`${REGISTRY_URL}@linteljs/create`, { signal: AbortSignal.timeout(PING_LIMIT) });

    return String(status);
  }
  catch (error) {
    return error instanceof Error ? `${error.message} ${String(error.cause)}` : String(error);
  }
};

// Null once it serves, else why it does not.
const failureOf = async (verdaccio: ChildProcess): Promise<string | null> => {
  const deadline = Date.now() + PING_TIMEOUT;
  let answer = 'none';

  while (Date.now() < deadline) {
    answer = await pinged();

    // Asked second: a port another verdaccio holds answers too, and this one exits on it.
    if (verdaccio.exitCode !== null) {
      break;
    }

    // Nothing is published yet.
    if (answer === '404') {
      return null;
    }

    await sleep(PING_INTERVAL);
  }

  const { exitCode, signalCode } = verdaccio;

  return `last answer ${answer}, exit ${String(exitCode ?? signalCode)}`;
};

const stopped = async (verdaccio: ChildProcess): Promise<void> => {
  if (verdaccio.exitCode !== null || verdaccio.signalCode !== null) {
    return;
  }

  const exit = once(verdaccio, 'exit');

  verdaccio.kill('SIGKILL');

  await exit;
};

export const registryStarted = async (): Promise<ChildProcess> => {
  const config = join(RUN_DIR, 'verdaccio.yaml');
  const failures: string[] = [];

  writeFileSync(config, REGISTRY_CONFIG);

  const output = openSync(REGISTRY_LOG, 'a');

  while (failures.length < REGISTRY_ATTEMPTS) {
    const verdaccio = spawn(execPath, [
      VERDACCIO,
      '--config',
      config,
      '--listen',
      `127.0.0.1:${String(PORT)}`,
    ], {
      stdio: [
        'ignore',
        output,
        output,
      ],
    });
    const failure = await failureOf(verdaccio);

    if (failure === null) {
      return verdaccio;
    }

    failures.push(failure);
    log(`verdaccio ${String(failures.length)} of ${String(REGISTRY_ATTEMPTS)} does not serve: ${failure}`);
    await stopped(verdaccio);
  }

  const printed = readFileSync(REGISTRY_LOG, 'utf8');

  throw new Error(`verdaccio does not serve ${REGISTRY_URL}: ${failures.join('; ')}
${stripVTControlCharacters(printed)}`);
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

// Installed the way `npm create @linteljs` does, on its published dependency tree. Answers the path of what its
// `create` command runs, since the link in `.bin` is a shell's on Windows.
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

  const root = join(dir, 'node_modules/@linteljs/create');
  const { create } = manifestRecordOf(root, 'bin');

  if (create === undefined) {
    throw new Error('@linteljs/create names no `create` binary');
  }

  return join(root, create);
};

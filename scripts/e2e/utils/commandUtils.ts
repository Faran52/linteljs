import { spawn } from 'node:child_process';
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { env, kill } from 'node:process';
import { stripVTControlCharacters } from 'node:util';

import { omitBy } from 'es-toolkit';

import {
  CASE_ENV,
  LAUNCHER_ENV,
  LOGS_DIR,
  SHOWN_LINES,
  STEP_TIMEOUT,
} from '../constants.ts';

export interface Command {
  // Names the log, and the step a failure reports.
  step: string;
  argv: readonly string[];
  cwd: string;
  env?: Readonly<Record<string, string>>;
}

// Runs a command into its own log, and answers what it printed. Throws on a non-zero exit.
export type Runner = (command: Command) => Promise<string>;

const spawned = async ({
  argv,
  cwd,
  env: extra,
}: Command, log: number): Promise<number | null> => {
  const [bin = '', ...args] = argv;
  const inherited = omitBy(env, (_value, key) => {
    return LAUNCHER_ENV.test(key);
  });

  return await new Promise((resolve, reject) => {
    // Its own process group, so a timeout stops what it spawned too.
    const child = spawn(bin, args, {
      cwd,
      detached: true,
      env: {
        ...inherited,
        ...CASE_ENV,
        ...extra,
      },
      stdio: [
        'ignore',
        log,
        log,
      ],
    });
    const timer = setTimeout(() => {
      kill(-Number(child.pid), 'SIGKILL');
    }, STEP_TIMEOUT);

    child
      .once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });

    child
      .once('exit', (status) => {
        clearTimeout(timer);
        resolve(status);
      });
  });
};

export const tailOf = (text: string): string => {
  return text
    .trimEnd()
    .split('\n')
    .slice(-SHOWN_LINES)
    .join('\n');
};

export const runnerFor = (label: string): Runner => {
  const dir = join(LOGS_DIR, label);
  let count = 0;

  mkdirSync(dir, { recursive: true });

  return async (command) => {
    count += 1;

    const name = `${String(count).padStart(2, '0')}-${command.step.replaceAll(/[^\w-]+/g, '-')}.log`;
    const path = join(dir, name);
    const log = openSync(path, 'w');

    try {
      const status = await spawned(command, log);
      const output = stripVTControlCharacters(readFileSync(path, 'utf8'));

      if (status !== 0) {
        const ending = status === null ? 'was killed' : `exited ${String(status)}`;

        throw new Error(`${command.step} ${ending} (${name})\n${tailOf(output)}`);
      }

      return output;
    }
    finally {
      closeSync(log);
    }
  };
};

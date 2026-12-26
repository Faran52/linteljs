import { spawn } from 'node:child_process';
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  env,
  kill,
  platform,
} from 'node:process';
import { stripVTControlCharacters } from 'node:util';

import { omitBy } from 'es-toolkit';

import { MANAGER_FLOORS } from '@config/constants';

import { isValueOf } from '@utils/objectUtils';

import { shellLineOf } from '@spawns/utils/shellLineUtils';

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

interface Launch {
  file: string;
  args: string[];
  shell: boolean;
}

const IS_WINDOWS = platform === 'win32';

// A manager is a `.cmd` file on Windows, which only a shell starts.
const launchOf = ([bin = '', ...args]: readonly string[]): Launch => {
  const isManager = isValueOf(bin, MANAGER_FLOORS);
  const launch: Launch = {
    file: isManager ? shellLineOf([bin, ...args]) : bin,
    args: isManager ? [] : args,
    shell: isManager,
  };

  return launch;
};

const spawned = async ({
  argv,
  cwd,
  env: extra,
}: Command, log: number): Promise<number | null> => {
  const {
    file,
    args,
    shell,
  } = launchOf(argv);
  const inherited = omitBy(env, (_value, key) => {
    return LAUNCHER_ENV.test(key);
  });

  return await new Promise((resolve, reject) => {
    // Its own process group, so a timeout stops what it spawned too.
    const child = spawn(file, args, {
      cwd,
      detached: !IS_WINDOWS,
      shell,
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
      // Windows has no process group to signal: what the command spawned is left to the job's end.
      if (IS_WINDOWS) {
        child.kill('SIGKILL');
      }
      else {
        kill(-Number(child.pid), 'SIGKILL');
      }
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

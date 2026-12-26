// Creates projects with the packed CLI, then installs, lints, checks and builds them. Runs in cloud CI only
// (`.github/workflows/e2e.yml`); `--list` prints a job's cases and runs none.
import { execSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process, { env } from 'node:process';
import { parseArgs } from 'node:util';

import { mapAsync } from 'es-toolkit';

import { MANAGER_FLOORS } from '@config/constants';

import { isValueOf } from '@utils/objectUtils';

import { log, logError } from '../../packages/create/templates/project/scripts/utils/loggerUtils.ts';

import {
  CONCURRENCY,
  LOGS_DIR,
  MS_PER_SECOND,
  RUN_DIR,
} from './constants.ts';
import {
  casesNamed,
  casesOf,
  type E2eCase,
} from './utils/caseUtils.ts';
import { runnerFor } from './utils/commandUtils.ts';
import {
  cliInstalled,
  packagesPublished,
  registryStarted,
} from './utils/registryUtils.ts';
import { caseRan, type Cli } from './utils/runUtils.ts';

const { values } = parseArgs({
  options: {
    manager: {
      type: 'string',
      default: 'pnpm',
    },
    shard: {
      type: 'string',
      default: '1/1',
    },
    target: { type: 'string' },
    case: { type: 'string' },
    list: { type: 'boolean' },
  },
});
const {
  manager,
  target,
  case: label,
} = values;

if (!isValueOf(manager, MANAGER_FLOORS)) {
  throw new Error(`--manager is one of ${Object.keys(MANAGER_FLOORS).join(', ')}, not ${manager}`);
}

const shard = /^(?<part>[1-9]\d*)\/(?<parts>[1-9]\d*)$/.exec(values.shard)?.groups;
const part = Number(shard?.['part']);
const parts = Number(shard?.['parts']);

if (shard === undefined || part > parts) {
  throw new Error(`--shard is <part>/<parts>, not ${values.shard}`);
}

const every = label === undefined ? await casesOf(manager, target) : await casesNamed(manager, label);
const cases = every
  .filter((_item, index) => {
    return index % parts === part - 1;
  });

const shown = ({
  label,
  flags,
  browses,
}: E2eCase): string => {
  // Quoted, so an empty list survives a paste into a shell.
  const words = flags
    .map((flag) => {
      return flag === '' ? "''" : flag;
    });

  const name = browses ? `${label} (runs its e2e suite)` : label;

  return `${name}: ${words.join(' ')}`;
};

// One case in a directory of its own, removed at once: a runner's disk holds few installs. Answers whether it passed.
const passed = async (item: E2eCase, cli: Cli, workspace: string): Promise<boolean> => {
  const dir = join(workspace, item.label);
  const started = Date.now();

  try {
    await caseRan(item, runnerFor(item.label), cli, dir);

    const seconds = Math.round((Date.now() - started) / MS_PER_SECOND);

    log(`${item.label} passed in ${String(seconds)}s`);

    return true;
  }
  catch (error) {
    logError(`${shown(item)}\n${error instanceof Error ? error.message : String(error)}`);

    return false;
  }
  finally {
    // Windows refuses to delete a file a stopped process still holds, for a moment.
    rmSync(dir, {
      recursive: true,
      force: true,
      maxRetries: 10,
    });
  }
};

const casesRan = async (): Promise<string[]> => {
  rmSync(RUN_DIR, {
    recursive: true,
    force: true,
  });

  mkdirSync(LOGS_DIR, { recursive: true });

  const registry = await registryStarted();

  try {
    const setup = runnerFor('setup');

    await packagesPublished(setup, process.cwd());

    const bin = await cliInstalled(setup);
    // Outside the repo, so no parent package.json, lockfile or git repository is in reach. By its long name, since a
    // Windows runner's temp folder is given by its short one, which git does not answer with.
    const temporary = realpathSync.native(tmpdir());
    const prefix = join(temporary, 'linteljs-e2e-');
    const workspace = mkdtempSync(prefix);
    const version = execSync(`${manager} --version`, {
      cwd: workspace,
      encoding: 'utf8',
    })
      .trim();
    const cli: Cli = {
      bin,
      userAgent: `${manager}/${version} npm/? node/? e2e`,
    };

    log(`${String(cases.length)} cases on ${manager} ${version}`);

    const results = await mapAsync(cases, async (item) => {
      return await passed(item, cli, workspace);
    }, { concurrency: CONCURRENCY[manager] });

    return cases
      .filter((_item, index) => {
        return results[index] === false;
      })
      .map(({ label }) => {
        return label;
      });
  }
  finally {
    registry.kill();
  }
};

if (values.list === true) {
  for (const item of cases) {
    log(shown(item));
  }

  log(`${String(cases.length)} cases on ${manager}, shard ${values.shard}`);
}
else if (env['CI'] === undefined) {
  throw new Error('The e2e run is cloud CI only: `gh workflow run e2e.yml`. Here, --list prints the cases.');
}
else {
  const failed = await casesRan();

  if (failed.length > 0) {
    logError(`${String(failed.length)} of ${String(cases.length)} cases failed: ${failed.join(', ')}`);
    process.exitCode = 1;
  }
  else {
    log(`${String(cases.length)} cases passed`);
  }
}

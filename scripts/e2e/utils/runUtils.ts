import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';

import { type PackageManager } from '@config/types';

import { logWarn } from '../../../packages/create/templates/project/scripts/utils/loggerUtils.ts';
import {
  ADDED_NAME,
  ADDED_TARGET,
  EXPO_DOCTOR,
  INSTALL,
  LOCKFILE_CLEAN,
  WORKSPACE_NAME,
} from '../constants.ts';

import { browsed } from './browserUtils.ts';
import { type Adopted, type E2eCase } from './caseUtils.ts';
import { type Runner } from './commandUtils.ts';
import { nativeLanguagesDeclared } from './nativeUtils.ts';
import {
  changedBetween,
  existingProjectWritten,
  manifestRecordOf,
  projectDirsOf,
  snapshotOf,
} from './projectUtils.ts';

export interface Cli {
  bin: string;
  // What the manager under test calls itself when it runs create.
  userAgent: string;
}

interface CaseRun {
  run: Runner;
  cli: Cli;
  manager: PackageManager;
  root: string;
}

const cliRun = async ({ run, cli }: CaseRun, step: string, cwd: string, args: readonly string[]): Promise<string> => {
  return await run({
    step,
    argv: [
      'node',
      cli.bin,
      ...args,
    ],
    cwd,
    env: { npm_config_user_agent: cli.userAgent },
  });
};

const committed = async ({ run, root }: CaseRun, message: string): Promise<void> => {
  const listed = await run({
    step: 'git ls-files',
    argv: [
      'git',
      'ls-files',
      '--others',
      '--modified',
      '--exclude-standard',
      '-z',
    ],
    cwd: root,
  });
  const paths = listed
    .split('\0')
    .filter((path) => {
      return path !== '';
    });

  await run({
    step: 'git add',
    argv: [
      'git',
      'add',
      '--',
      ...paths,
    ],
    cwd: root,
  });

  await run({
    step: 'commit',
    argv: [
      'git',
      'commit',
      '--message',
      message,
    ],
    cwd: root,
  });
};

const installed = async ({
  run,
  manager,
  root,
}: CaseRun): Promise<void> => {
  await run({
    step: 'install',
    argv: INSTALL[manager],
    cwd: root,
  });
};

// What was committed is as it was. An install may add files, such as the lockfile and MSW's worker.
const expectUnchanged = async ({ run, root }: CaseRun, after: string): Promise<void> => {
  const status = await run({
    step: `git status after ${after}`,
    argv: [
      'git',
      'status',
      '--porcelain',
      '--untracked-files=all',
    ],
    cwd: root,
  });
  const changed = status
    .split('\n')
    .filter((line) => {
      return line !== '' && !line.startsWith('?? ');
    });

  if (changed.length > 0) {
    throw new Error(`${after} changed the committed files\n${changed.join('\n')}`);
  }
};

const scriptRun = async ({ run, manager }: CaseRun, script: string, dir: string): Promise<void> => {
  const scripts = manifestRecordOf(dir, 'scripts');

  if (!Object.hasOwn(scripts, script)) {
    return;
  }

  await run({
    step: `${script} in ${basename(dir)}`,
    argv: [
      manager,
      'run',
      script,
    ],
    cwd: dir,
  });
};

// Reported, never a failure: an SDK patch days old turns it red.
const expoDoctored = async ({ run, manager }: CaseRun, dir: string): Promise<void> => {
  const dependencies = manifestRecordOf(dir, 'dependencies');

  if (!Object.hasOwn(dependencies, 'expo')) {
    return;
  }

  try {
    await run({
      step: 'expo-doctor',
      argv: EXPO_DOCTOR[manager],
      cwd: dir,
    });
  }
  catch (error) {
    logWarn(`${dir}: ${String(error)}`);
  }
};

const gatePassed = async (caseRun: CaseRun, dirs: readonly string[]): Promise<void> => {
  for (const dir of dirs) {
    await scriptRun(caseRun, 'lint:fix', dir);
    await scriptRun(caseRun, 'lint:css:fix', dir);
  }

  await expectUnchanged(caseRun, 'lint:fix');

  // The last is the root where there is one, and its `check` runs every project's.
  const checked = dirs.slice(-1);

  for (const dir of checked) {
    await caseRun.run({
      step: 'check',
      argv: [
        caseRun.manager,
        'run',
        'check',
      ],
      cwd: dir,
    });
  }

  for (const dir of dirs) {
    await scriptRun(caseRun, 'build', dir);
    await expoDoctored(caseRun, dir);
  }
};

const suitesPassed = async (caseRun: CaseRun, dirs: readonly string[]): Promise<void> => {
  const suited = dirs
    .filter((dir) => {
      const scripts = manifestRecordOf(dir, 'scripts');

      return Object.hasOwn(scripts, 'e2e');
    });

  if (suited.length === 0) {
    throw new Error(`no project in ${caseRun.root} has an e2e script`);
  }

  for (const dir of suited) {
    await browsed(caseRun.run, dir, caseRun.root, async () => {
      await scriptRun(caseRun, 'e2e', dir);
    });
  }
};

const expectNothingWritten = async (
  caseRun: CaseRun,
  step: string,
  cwd: string,
  args: readonly string[],
): Promise<void> => {
  const before = snapshotOf(caseRun.root);

  await cliRun(caseRun, step, cwd, args);

  const changed = changedBetween(before, snapshotOf(caseRun.root));

  if (changed.length > 0) {
    throw new Error(`${step} wrote\n${changed.join('\n')}`);
  }
};

const grown = async (caseRun: CaseRun): Promise<void> => {
  const { root } = caseRun;

  await cliRun(caseRun, 'create --add', root, [
    '--add',
    ADDED_NAME,
    '--target',
    ADDED_TARGET,
    '--no-install',
  ]);

  await installed(caseRun);
  await committed(caseRun, `feat: add the ${ADDED_NAME} project`);
  await gatePassed(caseRun, [join(root, 'apps', ADDED_NAME)]);
  await expectNothingWritten(caseRun, 'sync', root, ['sync']);
};

const expectScripts = (root: string, expected: Adopted['scripts']): void => {
  const scripts = manifestRecordOf(root, 'scripts');

  for (const [name, command] of Object.entries(expected)) {
    if (scripts[name] !== command) {
      throw new Error(`the ${name} script is ${String(scripts[name])}, not ${command}`);
    }
  }
};

// Husky 8 takes the command of 9, sets nothing and exits 0.
const expectHooks = async ({ run, root }: CaseRun): Promise<void> => {
  const folder = await run({
    step: 'git config core.hooksPath',
    argv: [
      'git',
      'config',
      'core.hooksPath',
    ],
    cwd: root,
  });

  if (folder.trim() !== '.husky/_') {
    throw new Error(`git runs the hooks of ${folder.trim()}, not those of Husky 9`);
  }
};

// Every time, so the case never turns on what was released in the last two days.
const relocked = async ({ run, root }: CaseRun, said: string): Promise<void> => {
  const command = LOCKFILE_CLEAN.join(' ');

  if (!said.includes(`run \`${command}\``)) {
    throw new Error(`create --existing never says to run ${command}`);
  }

  await run({
    step: command,
    argv: LOCKFILE_CLEAN,
    cwd: root,
  });
};

// Its own commit first, so what `--existing` moves and what the fix rewrites is in the history, as its owner has it.
const adopted = async (
  caseRun: CaseRun,
  flags: readonly string[],
  {
    files,
    isInstalled,
    scripts,
  }: Adopted,
): Promise<void> => {
  const { run, root } = caseRun;

  existingProjectWritten(root, files);

  await run({
    step: 'git init',
    argv: ['git', 'init'],
    cwd: root,
  });

  await committed(caseRun, 'feat: start the project');

  if (isInstalled) {
    await installed(caseRun);
  }

  const said = await cliRun(caseRun, 'create --existing', root, [
    '--existing',
    ...flags,
    '--yes',
    '--no-install',
  ]);

  expectScripts(root, scripts);

  if (isInstalled) {
    await relocked(caseRun, said);
  }

  await installed(caseRun);
  await expectHooks(caseRun);
  await scriptRun(caseRun, 'lint:fix', root);
  await scriptRun(caseRun, 'lint:css:fix', root);
  // Through the hooks that install set up.
  await committed(caseRun, 'chore: take the linteljs standard');
  await gatePassed(caseRun, [root]);

  await expectNothingWritten(caseRun, 'create --existing again', root, [
    '--existing',
    '--yes',
    '--no-install',
  ]);
};

// Throws at the first step that fails.
export const caseRan = async (item: E2eCase, run: Runner, cli: Cli, dir: string): Promise<void> => {
  const root = join(dir, WORKSPACE_NAME);
  const caseRun: CaseRun = {
    run,
    cli,
    manager: item.manager,
    root,
  };

  if (item.adopts !== null) {
    await adopted(caseRun, item.flags, item.adopts);

    return;
  }

  const args = [
    WORKSPACE_NAME,
    ...item.flags,
    '--no-install',
  ];

  mkdirSync(dir, { recursive: true });

  await cliRun(caseRun, 'create', dir, args);
  await committed(caseRun, 'feat: start the project');

  const dirs = projectDirsOf(root);

  // Asked while the project is fresh. It runs in a single repo only.
  if (dirs.length === 1) {
    await expectNothingWritten(caseRun, 'create --existing', root, [
      '--existing',
      '--yes',
      '--no-install',
    ]);
  }

  await installed(caseRun);
  await expectUnchanged(caseRun, 'install');
  // Through the hooks that install set up.
  await committed(caseRun, 'chore: add what the install wrote');
  await gatePassed(caseRun, dirs);

  if (item.browses) {
    await suitesPassed(caseRun, dirs);
  }

  await expectNothingWritten(caseRun, 'create again', dir, args);

  if (item.grows) {
    await grown(caseRun);
  }

  await nativeLanguagesDeclared(item, run, dirs, root);
};

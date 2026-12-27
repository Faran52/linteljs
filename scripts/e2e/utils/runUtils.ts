import {
  appendFileSync,
  mkdirSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';

import { type PackageManager } from '@config/types';

import { FILTERED } from '@assemble/write/readme/constants';

import { logWarn } from '../../../packages/create/templates/project/scripts/utils/loggerUtils.ts';
import {
  ADDED_NAME,
  ADDED_TARGET,
  EXPO_DOCTOR,
  INSTALL,
  LIBRARY_NAME,
  LIBRARY_RANGE,
  LIBRARY_READER,
  type MarkupError,
  PROJECT_NAME,
  TYPE_ERROR,
  WORKSPACE_NAME,
} from '../constants.ts';

import { browsed } from './browserUtils.ts';
import { type E2eCase } from './caseUtils.ts';
import { type Runner } from './commandUtils.ts';
import { nativeLanguagesDeclared } from './nativeUtils.ts';
import {
  changedBetween,
  dependencyAdded,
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

const cliRun = async ({ run, cli }: CaseRun, step: string, cwd: string, args: readonly string[]): Promise<void> => {
  await run({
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

const stagedCommitted = async ({ run, root }: CaseRun, message: string, paths: readonly string[]): Promise<void> => {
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

const committed = async (caseRun: CaseRun, message: string): Promise<void> => {
  const { run, root } = caseRun;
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

  await stagedCommitted(caseRun, message, paths);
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

const libraryLinked = ({ manager, root }: CaseRun): void => {
  const app = join(root, 'apps', PROJECT_NAME);

  dependencyAdded(app, LIBRARY_NAME, LIBRARY_RANGE[manager]);

  for (const [path, content] of Object.entries(LIBRARY_READER)) {
    writeFileSync(join(app, path), content);
  }
};

// The typed lint of what imports the library needs its built types. By the README's own command.
const libraryBuilt = async ({
  run,
  manager,
  root,
}: CaseRun): Promise<void> => {
  const command = FILTERED[manager]
    .replace('{name}', LIBRARY_NAME)
    .replace('{script}', 'build');

  await run({
    step: `build ${LIBRARY_NAME}`,
    argv: command.split(' '),
    cwd: root,
  });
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
  // The last is the root, whose scripts run every project's, or the one project added.
  const covering = dirs.slice(-1);

  for (const dir of covering) {
    await scriptRun(caseRun, 'lint:fix', dir);
  }

  for (const dir of dirs) {
    await scriptRun(caseRun, 'lint:css:fix', dir);
  }

  await expectUnchanged(caseRun, 'lint:fix');

  for (const dir of covering) {
    await caseRun.run({
      step: 'check',
      argv: [
        caseRun.manager,
        'run',
        'check',
      ],
      cwd: dir,
    });

    await scriptRun(caseRun, 'build', dir);
  }

  for (const dir of dirs) {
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

const expectNothingWritten = async (root: string, step: string, ran: () => Promise<void>): Promise<void> => {
  const before = snapshotOf(root);

  await ran();

  const changed = changedBetween(before, snapshotOf(root));

  if (changed.length > 0) {
    throw new Error(`${step} wrote\n${changed.join('\n')}`);
  }
};

// What a step that has to fail threw.
const refusalOf = async (step: string, ran: () => Promise<void>): Promise<string> => {
  try {
    await ran();
  }
  catch (error) {
    return String(error);
  }

  throw new Error(`${step} was not refused`);
};

const expectRefused = async (caseRun: CaseRun, dir: string, args: readonly string[]): Promise<void> => {
  const step = 'create again';
  const refusal = await refusalOf(step, async () => {
    await cliRun(caseRun, step, dir, args);
  });

  if (!refusal.includes(`${step} exited 1 `) || !refusal.includes('linteljs wrote')) {
    throw new Error(`${step} was refused for another reason\n${refusal}`);
  }
};

// By the staged typecheck: the file passes the hook's steps before it.
const expectStagedRefused = async (caseRun: CaseRun, step: string, path: string): Promise<void> => {
  const refusal = await refusalOf(step, async () => {
    await stagedCommitted(caseRun, 'feat: add a width', [path]);
  });

  if (!refusal.includes('Type errors in staged files')) {
    throw new Error(`${step} was refused for another reason\n${refusal}`);
  }
};

const expectTypeErrorRefused = async (caseRun: CaseRun, dir: string): Promise<void> => {
  const path = join(dir, 'src/width.ts');

  writeFileSync(path, TYPE_ERROR);

  await expectStagedRefused(caseRun, `a type error in ${basename(dir)}`, path);

  await caseRun.run({
    step: 'git rm',
    argv: [
      'git',
      'rm',
      '--force',
      '--',
      path,
    ],
    cwd: caseRun.root,
  });
};

const expectMarkupErrorRefused = async (caseRun: CaseRun, dir: string, error: MarkupError): Promise<void> => {
  const path = join(dir, error.path);

  appendFileSync(path, error.line);

  await expectStagedRefused(caseRun, `a type error in ${error.path}`, path);

  await caseRun.run({
    step: 'git restore',
    argv: [
      'git',
      'restore',
      '--staged',
      '--worktree',
      '--',
      path,
    ],
    cwd: caseRun.root,
  });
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
};

const expectSynced = async (caseRun: CaseRun): Promise<void> => {
  const { root } = caseRun;

  await expectNothingWritten(root, 'sync', async () => {
    await cliRun(caseRun, 'sync', root, ['sync']);
  });
};

// As a Windows clone is made by default: git writes CRLF wherever the project does not say otherwise.
const cloneSynced = async (caseRun: CaseRun, dir: string): Promise<void> => {
  const clone = join(dir, 'clone');

  await caseRun.run({
    step: 'git clone',
    argv: [
      'git',
      'clone',
      '--config',
      'core.autocrlf=true',
      caseRun.root,
      clone,
    ],
    cwd: dir,
  });

  await expectNothingWritten(clone, 'sync', async () => {
    await cliRun(caseRun, 'sync in a clone', clone, ['sync']);
  });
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

  const args = [
    WORKSPACE_NAME,
    ...item.flags,
    ...(item.quick ? [] : ['--no-install']),
  ];

  mkdirSync(dir, { recursive: true });

  await cliRun(caseRun, 'create', dir, args);

  if (item.links) {
    libraryLinked(caseRun);
  }

  await committed(caseRun, 'feat: start the project');

  const dirs = projectDirsOf(root);

  if (!item.quick) {
    await installed(caseRun);
    await expectUnchanged(caseRun, 'install');
    // Through the hooks that install set up.
    await committed(caseRun, 'chore: add what the install wrote');
  }

  if (item.links) {
    await libraryBuilt(caseRun);
  }

  await gatePassed(caseRun, dirs);

  const projects = item.single ? dirs : dirs.slice(0, -1);

  for (const project of projects) {
    await expectTypeErrorRefused(caseRun, project);

    if (item.markupError !== undefined) {
      await expectMarkupErrorRefused(caseRun, project, item.markupError);
    }
  }

  if (item.quick) {
    await cloneSynced(caseRun, dir);
  }

  if (item.browses) {
    await suitesPassed(caseRun, dirs);
  }

  await expectNothingWritten(root, 'create again', async () => {
    await expectRefused(caseRun, dir, args);
  });

  if (item.grows) {
    await grown(caseRun);
  }

  if (item.grows || item.single) {
    await expectSynced(caseRun);
  }

  await nativeLanguagesDeclared(item, run, dirs, root);
};

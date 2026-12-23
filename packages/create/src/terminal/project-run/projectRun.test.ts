import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { scriptedPrompter } from '@mocks/scriptedPrompter';
import { silentPrinter } from '@mocks/silentPrinter';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { catalogsReader } from '@choices/read/catalogs/catalogsReader';
import { type Answered, manifestReader } from '@choices/read/manifest/manifestReader';
import { TEMPLATES_ROOT } from '@disk';
import { type RawAnswers } from '@resolve/types';
import { runSpawn } from '@spawns';

import { checksRun } from '../../verify/run/checks/checksRun';
import { type MainDeps } from '../types';

import { type ProjectRun, projectRun } from './projectRun';

vi.mock('@spawns', () => {
  const error = new Error('git is stubbed');
  const missing = { error };
  const spawns = {
    gitSpawn: vi.fn(() => {
      return missing;
    }),
    runSpawn: vi.fn(async () => {
      const result = {
        status: 0,
        output: '',
      };

      return await Promise.resolve(result);
    }),
  };

  return spawns;
});

vi.mock('../../verify/run/checks/checksRun', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../verify/run/checks/checksRun')>();

  const mocked = { checksRun: vi.fn(real.checksRun) };

  return mocked;
});

const CHANGED = 'changed by hand\n';

const REPLACE = 'Replace eslint.config.ts? The current file is kept as eslint.config.ts.bak.';

const questions = await manifestReader();
const catalogOf = await catalogsReader(questions, TEMPLATES_ROOT, ['vite-react', 'typescript']);

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-run-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  vi.clearAllMocks();

  await rm(root, {
    recursive: true,
    force: true,
  });
});

const depsOf = (overrides: Partial<MainDeps> = {}): MainDeps => {
  const deps: MainDeps = {
    prompter: scriptedPrompter().prompter,
    printer: silentPrinter(),
    cwd: root,
    isTerminal: true,
    ...overrides,
  };

  return deps;
};

const runOf = (projects: RawAnswers['projects'], overrides: Partial<ProjectRun> = {}): ProjectRun => {
  const run: ProjectRun = {
    raw: {
      directory: root,
      workspaceName: 'shop',
      projects,
      host: {
        packageManager: 'pnpm',
        packageManagerVersion: '12.5.1',
        nodeVersion: '26.0.0',
      },
      install: false,
    },
    questions,
    catalogOf,
    isYes: true,
    ...overrides,
  };

  return run;
};

const singleOf = (answers: Answered = {}, overrides: Partial<ProjectRun> = {}): ProjectRun => {
  const answered: Answered = {
    target: 'vite-react',
    ...answers,
  };

  return runOf([{ answered }], overrides);
};

const noticesOf = ({ printer }: MainDeps): string[] => {
  return vi.mocked(printer.notice)
    .mock.calls
    .map(([message]) => {
      return message;
    });
};

it('prints each finding and writes nothing when the tree fails a check', async () => {
  const finding = {
    check: 'missing-file',
    path: 'src/main.tsx',
    detail: 'gone',
  } satisfies ReturnType<typeof checksRun>[number];

  vi.mocked(checksRun).mockReturnValueOnce([finding]);

  const deps = depsOf();
  const running = projectRun(singleOf(), deps);

  await expect(running).rejects.toThrow('failed 1 check(s): nothing was written');

  const written = await readdir(root);
  const notices = noticesOf(deps);

  expect(notices).toStrictEqual(['missing-file src/main.tsx: gone']);
  expect(written).toStrictEqual([]);
});

it('deletes and names a dropped agent\'s files, and keeps the project\'s own rule beside them', async () => {
  const rules = join(root, '.cursor', 'rules');

  await projectRun(singleOf({ agents: ['cursor'] }), depsOf());

  const written = await readdir(rules);

  await writeFile(join(rules, 'mine.mdc'), CHANGED);

  const deps = depsOf();

  await projectRun(singleOf({ agents: ['codex'] }), deps);

  const left = await readdir(rules);
  const rulePaths = written
    .map((name) => {
      return `.cursor/rules/${name}`;
    });
  const expected = ['.cursor/hooks.json', ...rulePaths]
    .map((path) => {
      return `Removed ${path}: linteljs no longer writes it`;
    });
  const removed = noticesOf(deps)
    .filter((message) => {
      return message.startsWith('Removed');
    });

  expect(written).toContain('linteljs-testing.mdc');
  expect(left).toStrictEqual(['mine.mdc']);
  expect(removed).toStrictEqual(expected);
});

describe('a conflict', () => {
  const changedRun = async (isYes: boolean, deps: MainDeps): Promise<string> => {
    const path = join(root, 'eslint.config.ts');

    await projectRun(singleOf(), depsOf());
    await writeFile(path, CHANGED);
    await projectRun(singleOf({}, { isYes }), deps);

    return await readFile(path, 'utf8');
  };

  it('is replaced, its file kept as a backup, when the terminal approves', async () => {
    const { prompter, messages } = scriptedPrompter({ [REPLACE]: ['yes'] });

    const after = await changedRun(false, depsOf({ prompter }));
    const backup = await readFile(join(root, 'eslint.config.ts.bak'), 'utf8');

    expect(after).not.toBe(CHANGED);
    expect(backup).toBe(CHANGED);
    expect(messages).toStrictEqual([REPLACE]);
  });

  it('stays as it is when the terminal declines', async () => {
    const { prompter } = scriptedPrompter({ [REPLACE]: ['no'] });

    const after = await changedRun(false, depsOf({ prompter }));

    expect(after).toBe(CHANGED);
  });

  it('is replaced unasked under --yes', async () => {
    const { prompter, messages } = scriptedPrompter();

    const after = await changedRun(true, depsOf({ prompter }));

    expect(after).not.toBe(CHANGED);
    expect(messages).toStrictEqual([]);
  });
});

it('writes and lints the added project alone', async () => {
  const web = {
    name: 'web',
    answered: {
      target: 'vite-react',
      layout: 'monorepo',
    },
  };
  const core = {
    name: 'core',
    answered: {
      target: 'typescript',
      layout: 'monorepo',
    },
  };
  const edited = join(root, 'apps', 'web', 'eslint.config.ts');

  await projectRun(runOf([web]), depsOf());
  await writeFile(edited, CHANGED);

  const run = runOf([web, core], { added: 'core' });

  await projectRun({
    ...run,
    raw: {
      ...run.raw,
      install: true,
    },
  }, depsOf());

  const after = await readFile(edited, 'utf8');
  const spawned = vi.mocked(runSpawn)
    .mock.calls
    .map(([
      ,
      args,
      cwd,
    ]) => {
      return `${args.join(' ')} in ${cwd.slice(root.length)}`;
    });

  expect(after).toBe(CHANGED);
  expect(spawned).toStrictEqual(['install in ', 'run lint:fix in /packages/core']);
});

import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { byName } from '@mocks/byName';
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

import { RELEASE_AGE_ADDED } from '../constants';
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

const CHANGED = 'changed by hand\n';

const REPLACE = 'Replace eslint.config.ts? The current file is kept as eslint.config.ts.bak.';

const MOVED = 'Moved eslint.config.ts to eslint.config.ts.bak';

const PINNED = 'linteljs requires TypeScript 6, and these pins would install another whatever package.json lists, so '
  + 'they move too:';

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

// Each command, and the directory under the root it ran in.
const spawnedIn = (): string[] => {
  return vi.mocked(runSpawn)
    .mock.calls
    .map(([
      ,
      args,
      cwd,
    ]) => {
      return `${args.join(' ')} in ${cwd.slice(root.length)}`;
    });
};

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

  expect(written).toContain('linteljs-testing.react.mdc');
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

    const deps = depsOf({ prompter });
    const after = await changedRun(false, deps);
    const notices = noticesOf(deps);
    const backup = await readFile(join(root, 'eslint.config.ts.bak'), 'utf8');

    expect(after).not.toBe(CHANGED);
    expect(backup).toBe(CHANGED);
    expect(messages).toStrictEqual([REPLACE]);
    expect(notices).not.toContain(MOVED);
  });

  it('is asked for each file before the first is written', async () => {
    const { prompter, messages } = scriptedPrompter({ [REPLACE]: ['yes'] });

    await projectRun(singleOf(), depsOf());
    await writeFile(join(root, 'eslint.config.ts'), CHANGED);
    await writeFile(join(root, 'commitlint.config.js'), CHANGED);
    await projectRun(singleOf({}, { isYes: false }), depsOf({ prompter }));

    const sorted = messages.toSorted(byName);

    expect(sorted).toStrictEqual([
      'Replace commitlint.config.js? The current file is kept as commitlint.config.js.bak.',
      REPLACE,
    ]);
  });

  it('stays as it is when the terminal declines', async () => {
    const { prompter } = scriptedPrompter({ [REPLACE]: ['no'] });

    const after = await changedRun(false, depsOf({ prompter }));

    expect(after).toBe(CHANGED);
  });

  it('is replaced unasked under --yes, which says where the file moved', async () => {
    const { prompter, messages } = scriptedPrompter();
    const deps = depsOf({ prompter });

    const after = await changedRun(true, deps);
    const notices = noticesOf(deps);

    expect(after).not.toBe(CHANGED);
    expect(notices).toContain(MOVED);
    expect(messages).toStrictEqual([]);
  });
});

it('lists what it replaces in a package.json the directory had, once', async () => {
  const path = join(root, 'package.json');
  const manifest = JSON.stringify({
    type: 'commonjs',
    engines: { node: '>=18' },
    scripts: {
      lint: 'tslint .',
      mine: 'node mine.js',
    },
    devDependencies: {
      globals: '^16.5.0',
      nanoid: '^5.1.0',
    },
  });

  await writeFile(path, manifest);

  const first = depsOf();
  const second = depsOf();
  const run = singleOf();

  await projectRun(run, first);
  await projectRun(run, second);

  const said = noticesOf(first);
  const again = noticesOf(second);
  const changedAgain = again
    .filter((message) => {
      return message.startsWith('package.json');
    });

  expect(said).toContain('package.json scripts changed:\n    lint: tslint . -> eslint . --concurrency auto');

  expect(said).toContain(
    'package.json packages changed. Put back a removed one your code uses:\n    globals: ^16.5.0 -> removed',
  );

  expect(said).toContain(
    'package.json fields changed:\n    type: commonjs -> module\n    engines.node: >=18 -> >=22.18.0',
  );

  expect(changedAgain).toStrictEqual([]);
});

it('moves the TypeScript pins the directory had, and names them once', async () => {
  const path = join(root, 'package.json');
  const settingsPath = join(root, 'pnpm-workspace.yaml');

  await writeFile(path, JSON.stringify({ pnpm: { overrides: { typescript: '^5.9.3' } } }));
  await writeFile(settingsPath, "overrides:\n  nanoid: 5.1.0\n  typescript: '5.8.3'\n");

  const first = depsOf();
  const second = depsOf();
  const run = singleOf();

  await projectRun(run, first);
  await projectRun(run, second);

  const text = await readFile(path, 'utf8');
  const manifest: unknown = JSON.parse(text);
  const settings = await readFile(settingsPath, 'utf8');
  const said = noticesOf(first)
    .filter((message) => {
      return message.includes('5.9.3') || message.includes('5.8.3');
    });
  const again = noticesOf(second)
    .filter((message) => {
      return message.includes('pins');
    });

  expect(manifest).toHaveProperty('pnpm.overrides', { typescript: '~6.0.3' });
  expect(settings).toContain("  nanoid: 5.1.0\n  typescript: '~6.0.3'\n");

  expect(said).toStrictEqual([
    `${PINNED}\n    package.json pnpm.overrides: ^5.9.3 -> ~6.0.3`
    + '\n    pnpm-workspace.yaml overrides: 5.8.3 -> ~6.0.3',
  ]);

  expect(again).toStrictEqual([]);
});

it('says what to do where pnpm refuses the lockfile the directory had, and only when it adds the rule', async () => {
  await writeFile(join(root, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");

  const first = depsOf();
  const second = depsOf();
  const run = singleOf();

  await projectRun(run, first);
  await projectRun(run, second);

  const said = noticesOf(first);
  const again = noticesOf(second);

  expect(said).toContain(RELEASE_AGE_ADDED);
  expect(again).not.toContain(RELEASE_AGE_ADDED);
});

it('names each stage of a fresh project, lints it, and says nothing but what its steps say', async () => {
  const deps = depsOf();
  const run = singleOf();

  await projectRun({
    ...run,
    raw: {
      ...run.raw,
      install: true,
    },
  }, deps);

  const stages = vi.mocked(deps.printer.stage)
    .mock.calls
    .flat();
  const notices = noticesOf(deps);
  const spawned = spawnedIn();

  expect(stages).toStrictEqual([
    'Plan',
    'Write',
    'Steps',
  ]);

  expect(notices).toStrictEqual([
    'git unavailable, skipping repository setup: git is stubbed',
    'installing with pnpm',
    'shop: eslint --fix: nothing to fix',
    'shop: stylelint --fix: nothing to fix',
  ]);

  expect(spawned).toStrictEqual([
    'install in ',
    'run lint:fix in /apps/shop',
    'run lint:css:fix in /apps/shop',
  ]);
});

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

it('moves the TypeScript pins of the workspace a project is added to, and names them', async () => {
  await projectRun(runOf([web]), depsOf());

  const path = join(root, 'pnpm-workspace.yaml');
  const settings = await readFile(path, 'utf8');

  await writeFile(path, `${settings}\noverrides:\n  typescript: ^5.9.3\n`);

  const deps = depsOf();

  await projectRun(runOf([web, core], { added: 'core' }), deps);

  const after = await readFile(path, 'utf8');
  const said = noticesOf(deps);

  expect(after).toContain('\noverrides:\n  typescript: ~6.0.3\n');

  expect(said).toContain(
    `${PINNED}\n    pnpm-workspace.yaml overrides: ^5.9.3 -> ~6.0.3`,
  );
});

it('writes and lints the added project alone', async () => {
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
  const spawned = spawnedIn();

  expect(after).toBe(CHANGED);
  expect(spawned).toStrictEqual(['install in ', 'run lint:fix in /packages/core']);
});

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
import { type Change } from '@reconcile/types';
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

    const deps = depsOf({ prompter });
    const after = await changedRun(false, deps);
    const notices = noticesOf(deps);
    const backup = await readFile(join(root, 'eslint.config.ts.bak'), 'utf8');

    expect(after).not.toBe(CHANGED);
    expect(backup).toBe(CHANGED);
    expect(messages).toStrictEqual([REPLACE]);
    expect(notices).not.toContain(MOVED);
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
      dev: 'node server.js',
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

  expect(said).toContain('package.json scripts changed:\n    dev: node server.js -> vite');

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

describe('a run with an outline of its own', () => {
  const replacing = (path: string, replaces: string): Change => {
    const change: Change = {
      kind: 'conflict',
      path,
      content: 'ours\n',
      needsApproval: true,
      replaces,
    };

    return change;
  };

  const LINT_CHANGES = ['eslint.config.ts', 'eslint.config.mts']
    .map((replaces) => {
      return replacing('eslint.config.ts', replaces);
    });

  const outlined = (isYes: boolean, changes: readonly Change[] = LINT_CHANGES): ProjectRun => {
    return singleOf({}, {
      isYes,
      outlineOf: async () => {
        const outline = {
          changes,
          notices: ['Said after'],
        };

        return await Promise.resolve(outline);
      },
    });
  };

  beforeEach(async () => {
    await writeFile(join(root, 'eslint.config.mts'), 'mts\n');
    await writeFile(join(root, 'eslint.config.ts'), 'ts\n');
  });

  it('writes that alone, then says its notices', async () => {
    const deps = depsOf();

    await projectRun(outlined(true), deps);

    const files = await readdir(root);
    const sorted = files.toSorted(byName);
    const notices = noticesOf(deps);

    expect(sorted).toStrictEqual([
      'eslint.config.mts.bak',
      'eslint.config.ts',
      'eslint.config.ts.bak',
    ]);

    const first = notices.slice(0, 3);

    expect(first).toStrictEqual([
      'Moved eslint.config.ts to eslint.config.ts.bak',
      'Moved eslint.config.mts to eslint.config.mts.bak',
      'Said after',
    ]);
  });

  it.each([
    ['yes', ['Gives up its rules']],
    ['no', []],
  ])('says what a file gives up where the user answers %s', async (answer, expected) => {
    const { prompter } = scriptedPrompter({ [REPLACE]: [answer] });
    const deps = depsOf({ prompter });
    const run = singleOf({}, {
      isYes: false,
      outlineOf: async () => {
        const outline = {
          changes: [replacing('eslint.config.ts', 'eslint.config.ts')],
          notices: [],
          replaced: new Map([['eslint.config.ts', 'Gives up its rules']]),
        };

        return await Promise.resolve(outline);
      },
    });

    await projectRun(run, deps);

    const said = noticesOf(deps)
      .filter((message) => {
        return message.startsWith('Gives up');
      });

    expect(said).toStrictEqual(expected);
  });

  it('asks once for a file that several move aside for', async () => {
    const { prompter, messages } = scriptedPrompter();

    await projectRun(outlined(false), depsOf({ prompter }));

    expect(messages).toStrictEqual([
      'Replace eslint.config.ts, eslint.config.mts with eslint.config.ts? The current files are kept as '
      + 'eslint.config.ts.bak, eslint.config.mts.bak.',
    ]);
  });

  it('asks for each path in conflict by the file that moves aside for it', async () => {
    const { prompter, messages } = scriptedPrompter();
    const created: Change = {
      kind: 'create',
      path: 'tsconfig.app.json',
      content: 'ours\n',
      needsApproval: false,
    };
    const run = outlined(false, [
      created,
      replacing('eslint.config.ts', 'eslint.config.mts'),
      replacing('tsconfig.json', 'tsconfig.json'),
    ]);

    await projectRun(run, depsOf({ prompter }));

    expect(messages).toStrictEqual([
      'Replace eslint.config.mts with eslint.config.ts? The current file is kept as eslint.config.mts.bak.',
      'Replace tsconfig.json? The current file is kept as tsconfig.json.bak.',
    ]);
  });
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
    'eslint --fix: nothing to fix',
    'stylelint --fix: nothing to fix',
  ]);

  expect(spawned).toStrictEqual([
    'install in ',
    'run lint:fix in ',
    'run lint:css:fix in ',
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

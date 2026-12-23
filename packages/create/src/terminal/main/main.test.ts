import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stdout } from 'node:process';

import { scriptedPrompter } from '@mocks/scriptedPrompter';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';
import { packageManagerSpawn } from '@spawns';

import packageJson from '../../../package.json' with { type: 'json' };
import { checksRun } from '../../verify/run/checks/checksRun';
import { parseCliArgs } from '../argv/argv';
import { type Printer } from '../printer/printer';
import {
  type MultiSelectRequest,
  type Prompter,
  type SelectRequest,
  type TextRequest,
} from '../types';

import {
  ADD_REFUSAL,
  NOTHING_ANSWERED,
} from './constants';
import { main, type MainDeps } from './main';

vi.mock('@spawns', () => {
  const error = new Error('git is stubbed');
  const missing = { error };
  const spawns = {
    gitSpawn: vi.fn(() => {
      return missing;
    }),
    nodeSpawn: vi.fn(),
    packageManagerSpawn: vi.fn(),
    runSpawn: vi.fn(),
  };

  return spawns;
});

vi.mock('../../verify/run/checks/checksRun', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../verify/run/checks/checksRun')>();

  const mocked = { checksRun: vi.fn(real.checksRun) };

  return mocked;
});

vi.mock('../argv/argv', async (importOriginal) => {
  const real = await importOriginal<typeof import('../argv/argv')>();

  const mocked = {
    ...real,
    parseCliArgs: vi.fn(real.parseCliArgs),
  };

  return mocked;
});

const CREATE = [
  'app',
  '--yes',
  '--no-install',
  '--target',
  'vite-react',
];

const CHANGED = 'changed by hand\n';

const silentPrinter = (): Printer => {
  const sink: Printer = {
    output: 'capture',
    stage: vi.fn(),
    stageDone: vi.fn(),
    notice: vi.fn(),
  };

  return sink;
};

// Takes every question's default and gives `answer` to each confirm.
const answering = (answer: string): Prompter => {
  const prompter: Prompter = {
    select: vi.fn(async ({ options, initialValue }: SelectRequest) => {
      const values = options
        .map((option) => {
          return option.value;
        })
        .join(',');
      const picked = values === 'yes,no' ? answer : initialValue;

      return await Promise.resolve(picked);
    }),
    multiselect: vi.fn(async ({ initialValues }: MultiSelectRequest) => {
      return await Promise.resolve(initialValues);
    }),
    text: vi.fn(async ({ initialValue }: TextRequest) => {
      return await Promise.resolve(initialValue);
    }),
    isCancel: (value): value is symbol => {
      return typeof value === 'symbol';
    },
  };

  return prompter;
};

let root = '';

const depsOf = (overrides: Partial<MainDeps> = {}): Partial<MainDeps> => {
  const deps: Partial<MainDeps> = {
    prompter: answering('unasked'),
    printer: silentPrinter(),
    cwd: root,
    isTerminal: false,
    ...overrides,
  };

  return deps;
};

const filesUnder = async (dir: string): Promise<string[]> => {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });

  return entries
    .filter((entry) => {
      return entry.isFile();
    })
    .map((entry) => {
      return join(entry.parentPath, entry.name).slice(dir.length + 1);
    });
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-main-');
  root = await mkdtemp(prefix);
  vi.stubEnv('npm_config_user_agent', 'pnpm/12.5.1 npm/? node/? darwin arm64');
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

describe('a create run', () => {
  it('writes the shell and its linteljs.config.json into <cwd>/<name>', async () => {
    const sink = silentPrinter();

    await main(CREATE, depsOf({ printer: sink }));

    const written = await filesUnder(join(root, 'app'));
    const recorded = await readFile(join(root, 'app', 'linteljs.config.json'), 'utf8');
    const stages = vi.mocked(sink.stage).mock.calls.flat();

    expect(written).toContain('package.json');
    expect(written).toContain('index.html');
    expect(recorded).toContain('"vite-react"');

    expect(stages).toEqual([
      'Plan',
      'Write',
      'Steps',
    ]);
  });

  it('prints each finding and writes nothing when the tree fails a check', async () => {
    const finding = {
      check: 'missing-file',
      path: 'src/main.tsx',
      detail: 'gone',
    } satisfies ReturnType<typeof checksRun>[number];
    vi.mocked(checksRun).mockReturnValueOnce([finding]);
    const sink = silentPrinter();

    const run = main(CREATE, depsOf({ printer: sink }));

    await expect(run).rejects.toThrow('failed 1 check(s): nothing was written');

    const written = await readdir(root);

    expect(sink.notice).toHaveBeenCalledWith('missing-file src/main.tsx: gone');
    expect(written).toEqual([]);
  });
});

describe('a dropped agent', () => {
  it('has its files deleted and named, and the project\'s own rule beside them kept', async () => {
    const sink = silentPrinter();
    const rules = join(root, 'app', '.cursor', 'rules');

    await main([
      ...CREATE,
      '--agents',
      'cursor',
    ], depsOf());

    const written = await readdir(rules);
    await writeFile(join(rules, 'mine.mdc'), CHANGED);

    await main([
      ...CREATE,
      '--agents',
      'codex',
    ], depsOf({ printer: sink }));

    const left = await readdir(rules);
    const rulePaths = written
      .map((name) => {
        return `.cursor/rules/${name}`;
      });
    const notices = ['.cursor/hooks.json', ...rulePaths]
      .map((path) => {
        return `Removed ${path}: linteljs no longer writes it`;
      });
    const removed = vi.mocked(sink.notice)
      .mock.calls
      .map(([message]) => {
        return message;
      })
      .filter((message) => {
        return message.startsWith('Removed');
      });

    expect(written).toContain('linteljs-testing.mdc');
    expect(left).toStrictEqual(['mine.mdc']);
    expect(removed).toStrictEqual(notices);
  });
});

describe('a monorepo of three projects', () => {
  const RULES = 'plugins/linteljs/skills/linteljs/references/';

  const isKeptRule = (path: string): boolean => {
    return path.startsWith(RULES) || path.startsWith('.cursor/rules/');
  };

  const monorepoOf = (agents: string): string[] => {
    const argv = [
      'shop',
      '--no-install',
      '--project',
      'web',
      '--target',
      'next',
      '--agents',
      agents,
      '--project',
      'mobile',
      '--target',
      'expo',
      '--project',
      'core',
      '--target',
      'typescript',
    ];

    return argv;
  };

  it('writes and records every project, asking nothing', async () => {
    const prompter = answering('unasked');

    await main(monorepoOf('cursor'), depsOf({
      prompter,
      isTerminal: true,
    }));

    const written = await filesUnder(join(root, 'shop'));
    const recorded = await readFile(join(root, 'shop', 'linteljs.config.json'), 'utf8');

    expect(prompter.select).not.toHaveBeenCalled();
    expect(prompter.multiselect).not.toHaveBeenCalled();

    expect(written).toEqual(expect.arrayContaining([
      'apps/web/package.json',
      'apps/mobile/package.json',
      'packages/core/package.json',
    ]));

    expect(recorded).toMatch(/"name": "web"[^]*"name": "mobile"[^]*"name": "core"/u);
  });

  it('asks for each project in a terminal, refusing the name of the root package', async () => {
    const { prompter, messages } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      'How many projects?': ['2'],
      'Project 1 name': ['shop-workspace', 'web'],
      'Project 2 name': ['core'],
      'Framework': ['next', 'typescript'],
    });

    await main(['shop', '--no-install'], depsOf({
      prompter,
      isTerminal: true,
    }));

    const recorded = await readFile(join(root, 'shop', 'linteljs.config.json'), 'utf8');
    const namings = messages
      .filter((message) => {
        return message === 'Project 1 name';
      });

    expect(recorded).toMatch(/"name": "web"[^]*"name": "core"/u);
    expect(namings).toHaveLength(2);
  });

  it('writes nothing on a second identical run', async () => {
    await main(monorepoOf('cursor'), depsOf());

    const first = await filesUnder(join(root, 'shop'));
    const sink = silentPrinter();

    await main(monorepoOf('cursor'), depsOf({ printer: sink }));

    const second = await filesUnder(join(root, 'shop'));
    const notices = vi.mocked(sink.notice)
      .mock.calls
      .flat()
      .filter((message) => {
        return message.includes('linteljs-') || message.includes('.bak');
      });

    expect(second).toEqual(first);
    expect(notices).toEqual([]);
  });

  it('drops one agent\'s files and keeps every project\'s rules', async () => {
    await main(monorepoOf('cursor,copilot'), depsOf());

    const before = await filesUnder(join(root, 'shop'));

    await main(monorepoOf('cursor'), depsOf());

    const after = await filesUnder(join(root, 'shop'));
    const keptBefore = before.filter(isKeptRule);
    const keptAfter = after.filter(isKeptRule);
    const copilotAfter = after
      .filter((path) => {
        return path.startsWith('.github/instructions/');
      });

    expect(before).toContain('.github/instructions/linteljs-testing.react-native.instructions.md');
    expect(copilotAfter).toEqual([]);
    expect(keptAfter).toEqual(keptBefore);
    expect(keptAfter).toContain('.cursor/rules/linteljs-testing.next.mdc');
    expect(keptAfter).toContain(`${RULES}testing.package.md`);
  });
});

describe('a conflict', () => {
  const changedRun = async (deps: Partial<MainDeps>, argv: readonly string[]): Promise<string> => {
    await main(CREATE, depsOf());
    const path = join(root, 'app', 'eslint.config.ts');
    await writeFile(path, CHANGED);
    await main(argv, depsOf(deps));

    return await readFile(path, 'utf8');
  };

  const ASKED = ['app', '--no-install'];

  it('is replaced, its file kept as a backup, when the terminal approves', async () => {
    const prompter = answering('yes');

    const after = await changedRun({
      prompter,
      isTerminal: true,
    }, ASKED);
    const backup = await readFile(join(root, 'app', 'eslint.config.ts.bak'), 'utf8');
    const confirms = vi.mocked(prompter.select)
      .mock.calls
      .filter(([asked]) => {
        return asked.initialValue === 'no';
      })
      .map(([asked]) => {
        return asked.message;
      });

    expect(after).not.toBe(CHANGED);
    expect(backup).toBe(CHANGED);
    expect(confirms).toEqual(['Replace eslint.config.ts? The current file is kept as eslint.config.ts.bak.']);
  });

  it('stays as it is when the terminal declines', async () => {
    const after = await changedRun({
      prompter: answering('no'),
      isTerminal: true,
    }, ASKED);

    expect(after).toBe(CHANGED);
  });

  it('is replaced unasked under --yes', async () => {
    const prompter = answering('no');

    const after = await changedRun({ prompter }, CREATE);

    expect(after).not.toBe(CHANGED);
    expect(prompter.select).not.toHaveBeenCalled();
  });
});

describe('the command line', () => {
  it('prints the usage for --help', async () => {
    const said = vi.spyOn(stdout, 'write').mockReturnValue(true);

    await main(['--help'], depsOf());

    expect(said).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('--yes'));
  });

  it('prints the version for --version, with the real deps', async () => {
    const said = vi.spyOn(stdout, 'write').mockReturnValue(true);

    await main(['--version']);

    expect(said).toHaveBeenCalledExactlyOnceWith(`${packageJson.version}\n`);
  });

  it('throws the argument error', async () => {
    const run = main(['app', 'stray'], depsOf());

    await expect(run).rejects.toThrow('Unexpected argument: stray');
  });

  it('refuses --add until the add slice', async () => {
    const run = main(['--add', 'web'], depsOf());

    await expect(run).rejects.toThrow(ADD_REFUSAL);
  });

  it('refuses a run with no terminal, no --yes and no answer flag, writing nothing', async () => {
    const run = main(['app', '--no-install'], depsOf());

    await expect(run).rejects.toThrow(NOTHING_ANSWERED);

    const written = await readdir(root);

    expect(written).toEqual([]);
  });

  it('throws the host refusal', async () => {
    vi.stubEnv('npm_config_user_agent', '');
    vi.mocked(packageManagerSpawn).mockReturnValueOnce(undefined);

    const run = main(CREATE, depsOf());

    await expect(run).rejects.toThrow('npm');
  });

  it('refuses a target that is not one shell', async () => {
    const questions = await manifestReader();
    const parsed = parseCliArgs(CREATE, questions);

    vi.mocked(parseCliArgs).mockReturnValueOnce({
      ...parsed,
      answers: { target: ['vite-react', 'next'] },
    });

    const run = main(CREATE, depsOf());

    await expect(run).rejects.toThrow('--target names one shell');
  });
});

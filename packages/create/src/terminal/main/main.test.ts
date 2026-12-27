import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { stdout } from 'node:process';

import { scriptedPrompter } from '@mocks/scriptedPrompter';
import { silentPrinter } from '@mocks/silentPrinter';
import { kebabCase } from 'es-toolkit';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { CONFIG_PATH } from '@answers/constants';
import { Refused } from '@choices/errors/refused/refusedError';
import { manifestReader } from '@choices/read/manifest/manifestReader';
import { packageManagerSpawn } from '@spawns';

import packageJson from '../../../package.json' with { type: 'json' };
import { parseCliArgs } from '../argv/argv';
import {
  type MainDeps,
  type MultiSelectRequest,
  type Prompter,
  type SelectRequest,
  type TextRequest,
} from '../types';

import { main } from './main';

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

const textsUnder = async (dir: string): Promise<Map<string, string>> => {
  const paths = await filesUnder(dir);
  const entries = await Promise.all(paths
    .map(async (path) => {
      const text = await readFile(join(dir, path), 'utf8');
      const entry: [string, string] = [path, text];

      return entry;
    }));

  return new Map(entries);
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
  it('asks a terminal run with no name for one first, and writes under it', async () => {
    const { prompter, messages } = scriptedPrompter({ 'Project name': ['My App', 'shop'] });

    await main(['--no-install'], depsOf({
      prompter,
      isTerminal: true,
    }));

    const written = await readdir(root);
    const opening = messages.slice(0, 4);

    expect(written).toEqual(['shop']);

    expect(opening).toEqual([
      'Project name',
      'Project name',
      'Repository layout',
      'How many projects?',
    ]);
  });

  it('takes the directory\'s name for a run that asks nothing and names none', async () => {
    await main(['--yes', '--no-install'], depsOf());

    const manifest = await readFile(join(root, 'package.json'), 'utf8');
    const directory = basename(root);
    const expected = kebabCase(directory);

    expect(manifest).toContain(`"name": "${expected}-workspace"`);
  });

  it('writes a scoped name into <cwd>/<name>, and keeps the scope in both package.json files', async () => {
    await main([
      '@acme/app',
      '--yes',
      '--no-install',
    ], depsOf());

    const manifest = await readFile(join(root, 'app', 'package.json'), 'utf8');
    const member = await readFile(join(root, 'app', 'apps', 'app', 'package.json'), 'utf8');
    const page = await readFile(join(root, 'app', 'apps', 'app', 'index.html'), 'utf8');

    expect(manifest).toContain('"name": "@acme/app-workspace"');
    expect(member).toContain('"name": "@acme/app"');
    expect(page).toContain('<title>app</title>');
  });

  it('writes a single layout as one package at the root, under the scoped name', async () => {
    await main([
      '@acme/app',
      '--no-install',
      '--layout',
      'single',
    ], depsOf());

    const written = await filesUnder(join(root, 'app'));
    const manifest = await readFile(join(root, 'app', 'package.json'), 'utf8');
    const recorded = await readFile(join(root, 'app', 'linteljs.config.json'), 'utf8');

    expect(written).toContain('index.html');
    expect(manifest).toContain('"name": "@acme/app"');
    expect(recorded).toContain('"layout": "single"');
  });

  it('writes nothing over a single project, and names sync alone', async () => {
    const single = [
      ...CREATE,
      '--layout',
      'single',
    ];

    await main(single, depsOf());

    const app = join(root, 'app');
    const first = await textsUnder(app);
    const again = main(CREATE, depsOf());

    await expect(again).rejects.toThrow(new Refused(
      `Nothing was written: ${app} is a project linteljs wrote. Run \`sync\` there to update it.`,
    ));

    const second = await textsUnder(app);

    expect(second).toEqual(first);
  });

  it('writes nothing over a config that does not read', async () => {
    const app = join(root, 'app');
    const configPath = join(app, CONFIG_PATH);

    await mkdir(app);
    await writeFile(configPath, '{ not json');

    const again = main(CREATE, depsOf());

    await expect(again).rejects.toThrow(`Nothing was written: ${app} is a workspace linteljs wrote.`);

    const files = await filesUnder(app);

    expect(files).toEqual([CONFIG_PATH]);
  });

  it('keeps the scope beside --project in the root package.json alone', async () => {
    await main([
      '@acme/shop',
      '--no-install',
      '--project',
      'web',
    ], depsOf());

    const manifest = await readFile(join(root, 'shop', 'package.json'), 'utf8');
    const member = await readFile(join(root, 'shop', 'apps', 'web', 'package.json'), 'utf8');

    expect(manifest).toContain('"name": "@acme/shop-workspace"');
    expect(member).toContain('"name": "web"');
  });

  it('writes the shell and its linteljs.config.json into <cwd>/<name>', async () => {
    const sink = silentPrinter();

    await main(CREATE, depsOf({ printer: sink }));

    const written = await filesUnder(join(root, 'app'));
    const recorded = await readFile(join(root, 'app', 'linteljs.config.json'), 'utf8');
    const stages = vi.mocked(sink.stage).mock.calls.flat();

    expect(written).toContain('package.json');
    expect(written).toContain('apps/app/index.html');
    expect(recorded).toContain('"vite-react"');

    expect(stages).toEqual([
      'Plan',
      'Write',
      'Steps',
    ]);
  });
});

describe('a workspace of three projects', () => {
  const argsOf = (agents: string): string[] => {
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

    await main(argsOf('cursor'), depsOf({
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

  it.each([
    ['the same answers', argsOf('cursor')],
    ['one project of the three', [
      'shop',
      '--no-install',
      '--project',
      'web',
    ]],
  ])('writes nothing over a workspace, on %s', async (_answers, argv) => {
    await main(argsOf('cursor'), depsOf());

    const shop = join(root, 'shop');
    const first = await textsUnder(shop);
    const again = main(argv, depsOf());

    await expect(again).rejects.toThrow(new Refused(
      `Nothing was written: ${shop} is a workspace linteljs wrote. `
      + 'Run `create --add <name>` there for a new project, or `sync` to update it.',
    ));

    const second = await textsUnder(shop);

    expect(second).toEqual(first);
  });

  it('refuses the workspace a terminal names before it asks for a project', async () => {
    const { prompter, messages } = scriptedPrompter({ 'Project name': ['shop'] });

    await main(argsOf('cursor'), depsOf());

    const again = main(['--no-install'], depsOf({
      prompter,
      isTerminal: true,
    }));

    await expect(again).rejects.toThrow('Nothing was written');
    expect(messages).toEqual(['Project name']);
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

  it.each([['create', []], ['sync', ['sync']]])('hands %s --add to the add run, in the working directory', async (
    _,
    command,
  ) => {
    await main([
      'shop',
      '--no-install',
      '--project',
      'web',
    ], depsOf());

    const shop = join(root, 'shop');

    await main([
      ...command,
      '--add',
      'core',
      '--no-install',
      '--target',
      'typescript',
    ], depsOf({ cwd: shop }));

    const recorded = await readFile(join(shop, 'linteljs.config.json'), 'utf8');

    expect(recorded).toMatch(/"name": "web"[^]*"name": "core"/u);
  });

  it.each(['monorepo', 'single'])('hands sync of a %s to the sync run, in the working directory', async (layout) => {
    await main([
      ...CREATE,
      '--layout',
      layout,
    ], depsOf());

    const app = join(root, 'app');
    const reference = join(app, 'plugins/linteljs/hooks/hooks.json');

    await rm(reference);
    await writeFile(join(app, 'eslint.config.ts'), 'edited\n');

    const syncing = main(['sync'], depsOf({ cwd: app }));

    await expect(syncing).rejects.toThrow('sync asks before it writes a step');

    const written = await filesUnder(app);

    expect(written).toContain('plugins/linteljs/hooks/hooks.json');

    await main(['sync', '--yes'], depsOf({ cwd: app }));

    const synced = await filesUnder(app);

    expect(synced).toContain('eslint.config.ts.bak');
  });

  it('refuses an --add with no terminal, no --yes and no answer flag', async () => {
    const run = main(['--add', 'web'], depsOf());

    await expect(run).rejects.toThrow(
      'Nothing was written: answer every question, or pass --yes to accept the defaults.',
    );
  });

  it('refuses a run with no terminal, no --yes and no answer flag, writing nothing', async () => {
    const run = main(['app', '--no-install'], depsOf());

    await expect(run).rejects.toThrow('Nothing was written: answer every question');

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

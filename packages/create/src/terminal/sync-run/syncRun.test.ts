import {
  mkdir,
  mkdtemp,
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
  expect,
  it,
  vi,
} from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';
import { filesUnder } from '@disk';

import { main } from '../main/main';
import { type MainDeps } from '../types';

import { syncRun } from './syncRun';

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

const questions = await manifestReader();

const UP_TO_DATE = 'Everything is already up to date.';

const LINT_CONFIG = /("@linteljs\/eslint-config": ")[^"]+"/u;

let parent = '';
let root = '';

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

const noticesOf = ({ printer }: MainDeps): string[] => {
  return vi.mocked(printer.notice)
    .mock.calls
    .flat();
};

const textAt = async (path: string): Promise<string> => {
  return await readFile(join(root, path), 'utf8');
};

const replaceIn = async (path: string, from: RegExp | string, to: string): Promise<string> => {
  const text = await textAt(path);
  const edited = text.replace(from, to);

  await writeFile(join(root, path), edited);

  return edited;
};

const textsUnder = async (): Promise<Map<string, string>> => {
  const files = await filesUnder(root);
  const reads = files
    .map(async (file) => {
      const text = await textAt(file);
      const entry: [string, string] = [file, text];

      return entry;
    });
  const entries = await Promise.all(reads);

  return new Map(entries);
};

const changedBetween = (before: Map<string, string>, after: Map<string, string>): string[] => {
  const paths = [...new Set([...before.keys(), ...after.keys()])];

  return paths
    .filter((path) => {
      return before.get(path) !== after.get(path);
    });
};

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-sync-');

  parent = await mkdtemp(prefix);
  root = join(parent, 'shop');
  vi.stubEnv('npm_config_user_agent', 'npm/12.0.0 node/v26.0.0 darwin arm64');

  await main([
    'shop',
    '--no-install',
    '--agents',
    'claude-code,cursor',
    '--project',
    'web',
    '--target',
    'next',
    '--project',
    'core',
    '--target',
    'typescript',
  ], depsOf({ cwd: parent }));
});

afterEach(async () => {
  vi.unstubAllEnvs();

  await rm(parent, {
    recursive: true,
    force: true,
  });
});

it('writes nothing where everything is current', async () => {
  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const notices = noticesOf(deps);

  expect(after).toStrictEqual(before);
  expect(notices).toStrictEqual([UP_TO_DATE]);
});

it('rewrites the plugin and the agent files of every project, names each, and leaves every other edit', async () => {
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');
  await replaceIn('AGENTS.md', /^/u, 'Mine.\n\n');
  await replaceIn('apps/web/AGENTS.md', 'linteljs:begin -->', 'linteljs:begin -->\nstale');
  await replaceIn('packages/core/package.json', '"scripts": {', '"scripts": {\n    "mine": "echo mine",');
  await writeFile(join(root, 'apps/web/tsconfig.json'), 'edited\n');
  await writeFile(join(root, 'apps/web/CLAUDE.md'), 'edited\n');
  await replaceIn('linteljs.config.json', /\n\s*/gu, ' ');

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const changed = changedBetween(before, after);
  const notices = noticesOf(deps);
  const agentsMd = await textAt('AGENTS.md');

  expect(changed).toHaveLength(2);
  expect(changed).toEqual(expect.arrayContaining(['plugins/linteljs/hooks/hooks.json', 'apps/web/AGENTS.md']));
  expect(notices).toHaveLength(2);
  expect(notices).toContain('Wrote plugins/linteljs/hooks/hooks.json');
  expect(notices).toContain('Wrote apps/web/AGENTS.md');
  expect(agentsMd).toMatch(/^Mine\./u);
});

it('deletes the files of an agent the config no longer names, and names each', async () => {
  await replaceIn('linteljs.config.json', /,\s*"cursor"/u, '');

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const removed = [...before.keys()]
    .filter((path) => {
      return !after.has(path);
    });
  const notices = noticesOf(deps);
  const unnamed = removed
    .filter((path) => {
      return !notices.includes(`Removed ${path}: linteljs no longer writes it`);
    });
  const misnamed = removed
    .filter((path) => {
      return notices.includes(`Wrote ${path}`);
    });

  expect(removed).toContain('.cursor/hooks.json');
  expect(removed).toContain('.cursor/rules/linteljs-testing.next.mdc');
  expect(unnamed).toStrictEqual([]);
  expect(misnamed).toStrictEqual([]);
});

// One step behind in each manifest, and a lint config of the project's own.
const fallBehind = async (): Promise<void> => {
  await replaceIn('apps/web/package.json', LINT_CONFIG, '$1^1.0.0"');
  await replaceIn('packages/core/package.json', / {4}"jiti": "[^"]+",\n/u, '');
  await replaceIn('package.json', LINT_CONFIG, '$1^1.0.0"');
  await writeFile(join(root, 'packages/core/eslint.config.js'), 'mine\n');
  await writeFile(join(root, 'eslint.config.ts'), 'mine\n');
};

const STEPS = [
  'apps/web: Update them in package.json?',
  'packages/core: Add or update them in package.json?',
  'Move packages/core/eslint.config.js to packages/core/eslint.config.js.bak and write packages/core/eslint.config.ts?',
  'Update them in package.json?',
  'Move eslint.config.ts to eslint.config.ts.bak and write eslint.config.ts?',
];

it('brings every project and the root back to the planned files on yes, and settles', async () => {
  const planned = await textsUnder();

  await fallBehind();

  const accepted = STEPS
    .map((step) => {
      const answer: [string, string[]] = [step, ['yes']];

      return answer;
    });
  const answers = Object.fromEntries(accepted);
  const { prompter, messages } = scriptedPrompter(answers);
  const deps = depsOf({ prompter });

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const changed = changedBetween(planned, after);
  const notices = noticesOf(deps);
  const backup = await textAt('eslint.config.ts.bak');
  const reported = notices.slice(STEPS.length);

  expect(messages).toStrictEqual(STEPS);
  expect(deps.printer.stage).toHaveBeenLastCalledWith('Write');
  expect(changed).toHaveLength(2);
  expect(changed).toEqual(expect.arrayContaining(['eslint.config.ts.bak', 'packages/core/eslint.config.js.bak']));
  expect(backup).toBe('mine\n');

  expect(reported).toStrictEqual([
    'Wrote apps/web/package.json',
    'Wrote packages/core/package.json',
    'Wrote packages/core/eslint.config.ts',
    'Wrote package.json',
    'Wrote eslint.config.ts',
    'Install the lint dependencies:\n  npm install',
  ]);

  const again = depsOf();

  await syncRun(false, questions, again);

  const settled = noticesOf(again);

  expect(settled).toStrictEqual([UP_TO_DATE]);
});

it('writes nothing and passes where every step is declined', async () => {
  await fallBehind();

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
  expect(deps.printer.stage).toHaveBeenCalledExactlyOnceWith('Plan');
});

it('writes the agent files and fails where nobody can answer the one step', async () => {
  await replaceIn('apps/web/package.json', LINT_CONFIG, '$1^1.0.0"');
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const before = await textsUnder();
  const syncing = syncRun(false, questions, depsOf({ isTerminal: false }));

  await expect(syncing).rejects.toThrow(
    'sync asks before it writes a step, so it skipped each one listed above. Run it in a terminal, or pass --yes.',
  );

  const after = await textsUnder();
  const changed = changedBetween(before, after);

  expect(changed).toStrictEqual(['plugins/linteljs/hooks/hooks.json']);
});

it('takes every step under --yes with no terminal', async () => {
  await fallBehind();

  const unasked = depsOf({ isTerminal: false });

  await syncRun(true, questions, unasked);

  const said = noticesOf(unasked);
  const moved = said
    .filter((notice) => {
      return notice.startsWith('Moved ');
    });

  expect(moved).toStrictEqual([
    'Moved packages/core/eslint.config.js to packages/core/eslint.config.js.bak',
    'Moved eslint.config.ts to eslint.config.ts.bak',
  ]);

  const deps = depsOf();

  await syncRun(false, questions, deps);

  const notices = noticesOf(deps);

  expect(notices).toStrictEqual([UP_TO_DATE]);
});

it('writes nothing at all where a step is cancelled', async () => {
  await fallBehind();
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const before = await textsUnder();
  const { prompter } = scriptedPrompter({}, STEPS[4]);
  const syncing = syncRun(false, questions, depsOf({ prompter }));

  await expect(syncing).rejects.toThrow('Cancelled: nothing was written.');

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

const TYPESCRIPT = /("typescript": ")[^"]+"/u;

const monoWith = async (agent: string): Promise<void> => {
  vi.stubEnv('npm_config_user_agent', `${agent} node/v26.0.0 darwin arm64`);

  await main([
    'mono',
    '--no-install',
    '--project',
    'web',
    '--target',
    'next',
    '--project',
    'core',
    '--target',
    'typescript',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'mono');
};

it.each([
  [
    'pnpm/12.0.0',
    'pnpm-workspace.yaml',
    /('@linteljs\/eslint-config': ')[^']+(')/u,
  ],
  [
    'bun/1.4.0',
    'package.json',
    /("@linteljs\/eslint-config": ")\^[^"]+(")/u,
  ],
])('offers the root catalog of a %s workspace, under the root\'s own step', async (agent, file, entry) => {
  await monoWith(agent);

  const planned = await textAt(file);

  await replaceIn(file, entry, '$1^1.0.0$2');

  const question = `Update them in ${file}?`;
  const { prompter, messages } = scriptedPrompter({ [question]: ['yes'] });
  const deps = depsOf({ prompter });

  await syncRun(false, questions, deps);

  const synced = await textAt(file);
  const notices = noticesOf(deps);

  expect(messages).toStrictEqual([question]);
  expect(synced).toBe(planned);

  expect(notices).toStrictEqual([
    '@linteljs/* versions behind:\n  @linteljs/eslint-config  ^1.0.0 -> ^2.0.0',
    `Wrote ${file}`,
  ]);
});

it('writes nothing where a TypeScript is not on 6, and says where and what to write', async () => {
  await replaceIn('apps/web/package.json', TYPESCRIPT, '$1^5.9.0"');
  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const before = await textsUnder();
  const syncing = syncRun(true, questions, depsOf());

  await expect(syncing).rejects.toThrow(
    /^nothing was written: [^]+:\n {2}apps\/web\/package\.json devDependencies: \^5\.9\.0 -> ~6\.0\.3$/u,
  );

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('writes nothing where the pnpm settings are not YAML, and names the file', async () => {
  await monoWith('pnpm/12.0.0');
  await writeFile(join(root, 'pnpm-workspace.yaml'), 'catalog:\n  typescript: ~5.9.3\n eslint: ^9.0.0\n');

  const before = await textsUnder();
  const syncing = syncRun(true, questions, depsOf());

  await expect(syncing).rejects.toThrow('pnpm-workspace.yaml is not valid YAML: ');

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('names the lines an Expo project lacks for a language recorded later, and leaves its app config', async () => {
  await main([
    'phone',
    '--no-install',
    '--target',
    'expo',
    '--languages',
    'ja',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'phone');

  await replaceIn('linteljs.config.json', '"ja"', '"ja", "ar"');

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(false, questions, deps);

  const after = await textsUnder();
  const notices = noticesOf(deps);

  expect(after).toStrictEqual(before);
  expect(notices).toHaveLength(1);
  expect(notices[0]).toMatch(/^apps\/phone\/app\.config\.ts is yours .+ supportsRTL: true,\n.+'ar',/su);

  await writeFile(join(root, 'plugins/linteljs/hooks/hooks.json'), 'edited\n');

  const writing = depsOf();

  await syncRun(false, questions, writing);

  const written = noticesOf(writing);

  expect(written).toStrictEqual(['Wrote plugins/linteljs/hooks/hooks.json', ...notices]);
});

it('writes nothing for a project whose folder is gone or holds no package.json, and says what to do', async () => {
  const missing = 'packages/core has no package.json, and linteljs.config.json records it, so nothing was written '
    + 'there. If you removed the project, take "core" out of "projects" in linteljs.config.json. If not, restore its '
    + 'folder. Then run sync again.';

  await rm(join(root, 'packages/core'), { recursive: true });

  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(true, questions, deps);

  const after = await textsUnder();
  const notices = noticesOf(deps);

  expect(after).toStrictEqual(before);
  expect(notices).toStrictEqual([missing]);

  await mkdir(join(root, 'packages/core'));
  await writeFile(join(root, 'packages/core/AGENTS.md'), 'edited\n');
  await writeFile(join(root, 'apps/web/AGENTS.md'), 'edited\n');

  const writing = depsOf();

  await syncRun(true, questions, writing);

  const left = await textAt('packages/core/AGENTS.md');
  const written = noticesOf(writing);

  expect(left).toBe('edited\n');
  expect(written).toStrictEqual(['Wrote apps/web/AGENTS.md', missing]);
});

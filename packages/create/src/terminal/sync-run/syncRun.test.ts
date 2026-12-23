import {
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

it('writes nothing where every agent file is current', async () => {
  const before = await textsUnder();
  const deps = depsOf();

  await syncRun(questions, deps);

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

  await syncRun(questions, deps);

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

  await syncRun(questions, deps);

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

it('refuses a project on another test runner before any write', async () => {
  await replaceIn('apps/web/package.json', '"vitest":', '"jest":');
  await rm(join(root, 'plugins/linteljs/hooks/hooks.json'));

  const before = await textsUnder();
  const syncing = syncRun(questions, depsOf());

  await expect(syncing).rejects.toThrow(
    'apps/web: nothing was written: this project runs its suites on jest, and linteljs now runs them on vitest.',
  );

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('names no directory in the refusal of a single repo', async () => {
  await main([
    'app',
    '--no-install',
    '--target',
    'vite-react',
  ], depsOf({ cwd: parent }));

  root = join(parent, 'app');

  await replaceIn('package.json', '"vitest":', '"jest":');

  const syncing = syncRun(questions, depsOf());

  await expect(syncing).rejects.toThrow(/^nothing was written: /u);
});

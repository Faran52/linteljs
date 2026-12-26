import {
  mkdtemp,
  readFile,
  rename,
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
  expect,
  it,
  vi,
} from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';
import { filesUnder } from '@disk';

import { RELEASE_AGE_ADDED } from '../constants';
import { main } from '../main/main';
import { type MainDeps } from '../types';

import { type Addition, addRun } from './addRun';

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

const EDITED = 'edited by hand\n';

const MOBILE: Addition = {
  name: 'mobile',
  answers: { target: 'expo' },
  yes: true,
  install: false,
};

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

const textsUnder = async (): Promise<Map<string, string>> => {
  const files = await filesUnder(root);
  const reads = files
    .map(async (file) => {
      const text = await readFile(join(root, file), 'utf8');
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
  const prefix = join(tmpdir(), 'linteljs-add-');

  parent = await mkdtemp(prefix);
  root = join(parent, 'shop');
  vi.stubEnv('npm_config_user_agent', 'yarn/4.9.0 npm/? node/? darwin arm64');

  await main([
    'shop',
    '--no-install',
    '--agents',
    'cursor',
    '--project',
    'web',
    '--target',
    'next',
    '--project',
    'core',
    '--target',
    'typescript',
  ], depsOf({ cwd: parent }));

  vi.stubEnv('npm_config_user_agent', 'npm/12.0.0 node/v26.0.0 darwin arm64');
});

afterEach(async () => {
  vi.unstubAllEnvs();

  await rm(parent, {
    recursive: true,
    force: true,
  });
});

it('writes the new project and what it shares, and leaves the edits of every other', async () => {
  await writeFile(join(root, 'apps', 'web', 'eslint.config.ts'), EDITED);
  await writeFile(join(root, 'apps', 'web', 'package.json'), EDITED);
  await writeFile(join(root, 'eslint.config.ts'), EDITED);

  const before = await textsUnder();

  await addRun(MOBILE, questions, depsOf());

  const after = await textsUnder();
  const changed = changedBetween(before, after)
    .filter((path) => {
      return !path.startsWith('apps/mobile/');
    });
  const manual = changed
    .filter((path) => {
      return !path.startsWith('.cursor/rules/linteljs-') && !path.includes('/references/');
    });
  const sorted = manual.toSorted(byName);
  const isWritten = after.has('apps/mobile/package.json');
  const removed = [...before.keys()]
    .filter((path) => {
      return !after.has(path);
    });

  expect(isWritten).toBe(true);

  expect(sorted).toStrictEqual([
    '.vscode/extensions.json',
    '.yarnrc.yml',
    'AGENTS.md',
    'linteljs.config.json',
  ]);

  expect(removed).toStrictEqual([]);
});

it('asks nothing about an edited .yarnrc.yml, and keeps the edits', async () => {
  const path = join(root, '.yarnrc.yml');
  const written = await readFile(path, 'utf8');
  const edited = written.replace('nodeLinker: node-modules', 'nodeLinker: pnp # ours');

  await writeFile(path, `${edited}yarnPath: .yarn/releases/yarn.cjs\n`);

  const { prompter, messages } = scriptedPrompter({ Framework: ['expo'] });

  await addRun({
    ...MOBILE,
    answers: {},
    yes: false,
  }, questions, depsOf({ prompter }));

  const merged = await readFile(path, 'utf8');
  const replaces = messages
    .filter((message) => {
      return message.startsWith('Replace');
    });

  expect(merged).toContain('nodeLinker: pnp # ours\n');
  expect(merged).toContain('\nyarnPath: .yarn/releases/yarn.cjs\n');
  expect(merged).toContain('\n  "react-native-worklets@*":\n');
  expect(replaces).toStrictEqual([]);
});

it('records the project after the others, on the workspace\'s answers and manager', async () => {
  const before = await readFile(join(root, 'linteljs.config.json'), 'utf8');

  await addRun(MOBILE, questions, depsOf());

  const after = await readFile(join(root, 'linteljs.config.json'), 'utf8');
  const kept = before.replace(/\n {4}\}\n {2}\]\n\}\n$/u, '');

  const isAppended = after.startsWith(kept);

  expect(isAppended).toBe(true);
  expect(after).toMatch(/"packageManager": "yarn"[^]*"name": "core"[^]*"name": "mobile",\s+"target": "expo"/u);
});

it('keeps the root package\'s name in a clone of another name', async () => {
  const clone = join(parent, 'checkout');

  await rename(root, clone);
  root = clone;

  await addRun(MOBILE, questions, depsOf());

  const manifest = await readFile(join(clone, 'package.json'), 'utf8');

  expect(manifest).toContain('"name": "shop-workspace"');
  expect(manifest).toContain('--exclude shop-workspace run');
});

it('takes the directory\'s name where the root has no package.json', async () => {
  await rm(join(root, 'package.json'));
  await addRun(MOBILE, questions, depsOf());

  const manifest = await readFile(join(root, 'package.json'), 'utf8');

  expect(manifest).toContain('"name": "shop-workspace"');
});

it('takes the default framework under --yes', async () => {
  await addRun({
    ...MOBILE,
    name: 'admin',
    answers: {},
  }, questions, depsOf());

  const recorded = await readFile(join(root, 'linteljs.config.json'), 'utf8');

  expect(recorded).toMatch(/"name": "admin",\s+"target": "vite-react"/u);
});

it('asks for the project\'s own answers in a terminal, and none of the workspace\'s', async () => {
  const { prompter, messages } = scriptedPrompter({
    Framework: ['typescript'],
  });

  await addRun({
    ...MOBILE,
    name: 'ui',
    answers: {},
    yes: false,
  }, questions, depsOf({ prompter }));

  const files = await filesUnder(root);

  expect(files).toContain('packages/ui/package.json');
  expect(messages[0]).toBe('Framework');
  expect(messages).not.toContain('Type safety');
  expect(messages).not.toContain('AI agents');
  expect(messages).not.toContain('AI plugins');
});

it('writes nothing where the workspace refuses the name', async () => {
  const before = await textsUnder();

  const adding = addRun({
    ...MOBILE,
    name: 'web',
  }, questions, depsOf());

  await expect(adding).rejects.toThrow('web is a project already');

  const after = await textsUnder();

  expect(after).toStrictEqual(before);
});

it('names the projects a new Expo project needs on its React, and leaves them alone', async () => {
  const before = await textsUnder();
  const deps = depsOf();

  await addRun(MOBILE, questions, deps);

  const after = await textsUnder();
  const manifest = join('apps', 'web', 'package.json');

  const notices = vi.mocked(deps.printer.notice)
    .mock.calls
    .flat()
    .join('\n');

  expect(notices).toContain('apps/web/package.json: react ');
  const own = before.get(manifest);
  const kept = after.get(manifest);

  expect(kept).toBe(own);
});

it('says what to do where pnpm refuses the lockfile, when the workspace had no release-age rule', async () => {
  vi.stubEnv('npm_config_user_agent', 'pnpm/12.0.0 npm/? node/v26.0.0 darwin arm64');

  await main([
    'store',
    '--no-install',
    '--project',
    'core',
    '--target',
    'typescript',
    '--project',
    'web',
    '--target',
    'next',
  ], depsOf({ cwd: parent }));

  const store = join(parent, 'store');
  const settings = join(store, 'pnpm-workspace.yaml');
  const text = await readFile(settings, 'utf8');
  const ruleless = text.replace(/^minimumReleaseAge:.*\n/mu, '');

  await writeFile(settings, ruleless);
  await writeFile(join(store, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");

  const printer = silentPrinter();

  await addRun(MOBILE, questions, depsOf({
    cwd: store,
    printer,
  }));

  expect(ruleless).not.toBe(text);
  expect(printer.notice).toHaveBeenCalledWith(RELEASE_AGE_ADDED);
});

it('keeps a scoped name in the project\'s package.json through sync and another --add', async () => {
  await addRun({
    ...MOBILE,
    name: '@me/ui',
    answers: { target: 'typescript' },
  }, questions, depsOf());

  const path = join(root, 'packages', 'ui', 'package.json');
  const written = await readFile(path, 'utf8');
  const recorded = await readFile(join(root, 'linteljs.config.json'), 'utf8');

  await main(['sync', '--yes'], depsOf());
  await addRun(MOBILE, questions, depsOf());

  const kept = await readFile(path, 'utf8');

  expect(written).toContain('"name": "@me/ui"');
  expect(recorded).toContain('"name": "ui"');
  expect(kept).toBe(written);
});

it('writes nothing for a recorded project whose folder is gone, and names it', async () => {
  await rm(join(root, 'packages/core'), { recursive: true });

  const deps = depsOf();

  await addRun(MOBILE, questions, deps);

  const after = await textsUnder();
  const inCore = [...after.keys()]
    .filter((path) => {
      return path.startsWith('packages/core/');
    });
  const isWritten = after.has('apps/mobile/package.json');

  expect(inCore).toStrictEqual([]);
  expect(isWritten).toBe(true);

  expect(deps.printer.notice)
    .toHaveBeenCalledWith(expect.stringContaining('packages/core has no package.json'));

  expect(deps.printer.notice)
    .not.toHaveBeenCalledWith(expect.stringContaining('apps/mobile has no package.json'));
});

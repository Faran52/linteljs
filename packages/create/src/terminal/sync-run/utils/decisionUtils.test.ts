import {
  mkdtemp,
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
} from 'vitest';

import { type Change, type WrittenChange } from '@reconcile/types';

import { type MainDeps } from '../../types';

import { type Decision, decisionOf } from './decisionUtils';
import { type Draft } from './draftUtils';

const UPGRADE = 'Update them in package.json?';

const PEERS = 'Add or update them in package.json?';

const LINT = 'Move eslint.config.ts to eslint.config.ts.bak.1 and write eslint.config.ts?';

const REPLACED: WrittenChange = {
  kind: 'conflict',
  path: 'eslint.config.ts',
  content: 'planned\n',
  needsApproval: true,
  replaces: 'eslint.config.ts',
};

const DRAFT: Draft = {
  dir: '.',
  manifest: '{"devDependencies":{"@linteljs/eslint-config":"^1.0.0"}}',
  upgrades: [{
    name: '@linteljs/eslint-config',
    from: '^1.0.0',
    to: '^2.0.0',
  }],
  peers: [{
    name: 'jiti',
    to: '^2.7.0',
  }],
  lintConfig: [REPLACED],
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-decision-');

  root = await mkdtemp(prefix);
  await writeFile(join(root, 'eslint.config.ts.bak'), 'earlier\n');
});

afterEach(async () => {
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

const manifestOf = (devDependencies: Record<string, string>): Change => {
  const change: Change = {
    kind: 'update',
    path: 'package.json',
    content: `${JSON.stringify({ devDependencies }, null, 2)}\n`,
    needsApproval: true,
  };

  return change;
};

it('takes every step under --yes, both ranges in one write, the config aside at the first free backup', async () => {
  const decision = await decisionOf(DRAFT, true, depsOf());
  const manifest = manifestOf({
    '@linteljs/eslint-config': '^2.0.0',
    'jiti': '^2.7.0',
  });

  expect(decision).toStrictEqual({
    changes: [manifest, REPLACED],
    asides: [{
      from: 'eslint.config.ts',
      to: 'eslint.config.ts.bak.1',
    }],
    isBlocked: false,
    addsPeers: true,
  });
});

it.each<[string, string, Decision]>([
  [
    'the versions',
    UPGRADE,
    {
      changes: [manifestOf({ '@linteljs/eslint-config': '^2.0.0' })],
      asides: [],
      isBlocked: false,
      addsPeers: false,
    },
  ],
  [
    'the peers',
    PEERS,
    {
      changes: [manifestOf({
        '@linteljs/eslint-config': '^1.0.0',
        'jiti': '^2.7.0',
      })],
      asides: [],
      isBlocked: false,
      addsPeers: true,
    },
  ],
  [
    'the lint config',
    LINT,
    {
      changes: [REPLACED],
      asides: [{
        from: 'eslint.config.ts',
        to: 'eslint.config.ts.bak.1',
      }],
      isBlocked: false,
      addsPeers: false,
    },
  ],
])('asks each step in turn and takes %s alone', async (_, accepted, expected) => {
  const { prompter, messages } = scriptedPrompter({ [accepted]: ['yes'] });
  const decision = await decisionOf(DRAFT, false, depsOf({ prompter }));

  expect(decision).toStrictEqual(expected);

  expect(messages).toStrictEqual([
    UPGRADE,
    PEERS,
    LINT,
  ]);
});

it('changes nothing and is blocked where nobody can answer', async () => {
  const decision = await decisionOf(DRAFT, false, depsOf({ isTerminal: false }));

  expect(decision).toStrictEqual({
    changes: [],
    asides: [],
    isBlocked: true,
    addsPeers: false,
  });
});

it('writes a config the project lacks unasked, and asks for nothing it was not offered', async () => {
  const created: WrittenChange = {
    kind: 'create',
    path: 'apps/web/eslint.config.ts',
    content: 'planned\n',
    needsApproval: false,
  };
  const deps = depsOf({ isTerminal: false });
  const decision = await decisionOf({
    dir: 'apps/web',
    manifest: '{}',
    upgrades: [],
    peers: [],
    lintConfig: [created],
  }, false, deps);

  expect(decision).toStrictEqual({
    changes: [created],
    asides: [],
    isBlocked: false,
    addsPeers: false,
  });

  expect(deps.printer.notice).not.toHaveBeenCalled();
});

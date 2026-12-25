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

import { catalogMerge } from '@reconcile/merge/catalog/catalogMerge';
import { rangesMerge } from '@reconcile/merge/ranges/rangesMerge';
import { type Change, type WrittenChange } from '@reconcile/types';

import { type MainDeps } from '../../types';

import { type Decision, decisionOf } from './decisionUtils';
import { type Draft, type RangeDraft } from './draftUtils';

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

const MANIFEST: RangeDraft = {
  path: 'package.json',
  text: '{"devDependencies":{"@linteljs/eslint-config":"^1.0.0"}}',
  merge: rangesMerge,
  upgrades: [{
    name: '@linteljs/eslint-config',
    from: '^1.0.0',
    to: '^2.0.0',
  }],
  peers: [{
    name: 'jiti',
    to: '^2.7.0',
  }],
};

const DRAFT: Draft = {
  dir: '.',
  ranges: [MANIFEST],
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
      isBlocked: false,
      addsPeers: true,
    },
  ],
  [
    'the lint config',
    LINT,
    {
      changes: [REPLACED],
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
    isBlocked: true,
    addsPeers: false,
  });
});

const TYPESCRIPT: RangeDraft = {
  path: 'package.json',
  text: '{"devDependencies":{"typescript":"~5.9.3"}}',
  merge: rangesMerge,
  upgrades: [],
  peers: [
    {
      name: 'eslint',
      to: '^10.0.0',
    },
    {
      name: 'typescript',
      from: '~5.9.3',
      to: '~6.0.3',
    },
  ],
};

it.each([
  [
    'declined',
    true,
    [PEERS],
  ],
  [
    'left with nobody to answer',
    false,
    [],
  ],
])('takes TypeScript 6 where the rest is %s', async (_, isTerminal, asked) => {
  const { prompter, messages } = scriptedPrompter();
  const deps = depsOf({
    prompter,
    isTerminal,
  });
  const decision = await decisionOf({
    dir: '.',
    ranges: [TYPESCRIPT],
    lintConfig: [],
  }, false, deps);

  expect(messages).toStrictEqual(asked);

  expect(decision).toStrictEqual({
    changes: [manifestOf({ typescript: '~6.0.3' })],
    isBlocked: !isTerminal,
    addsPeers: true,
  });

  expect(deps.printer.notice).toHaveBeenNthCalledWith(1, expect.stringContaining('requires TypeScript 6'));

  expect(deps.printer.notice).toHaveBeenNthCalledWith(
    2,
    'lint dependencies missing or behind:\n  eslint  none -> ^10.0.0',
  );
});

it.each([
  ['the project lacks', {}],
  ['is on 6 already', { from: '~6.0.2' }],
  ['needs less than another package', {
    name: 'eslint-plugin-svelte',
    from: '^3.10.0',
    to: '^3.24.1',
  }],
])('asks for a TypeScript %s', async (_, held) => {
  const { prompter, messages } = scriptedPrompter();
  const decision = await decisionOf({
    dir: '.',
    ranges: [{
      ...TYPESCRIPT,
      peers: [{
        name: 'typescript',
        to: '~6.0.3',
        ...held,
      }],
    }],
    lintConfig: [],
  }, false, depsOf({ prompter }));

  expect(messages).toStrictEqual([PEERS]);
  expect(decision.changes).toStrictEqual([]);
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
    ranges: [],
    lintConfig: [created],
  }, false, deps);

  expect(decision).toStrictEqual({
    changes: [created],
    isBlocked: false,
    addsPeers: false,
  });

  expect(deps.printer.notice).not.toHaveBeenCalled();
});

it('asks once for a manifest and its catalog, and writes each file', async () => {
  const both = 'Update them in package.json and pnpm-workspace.yaml?';
  const { prompter, messages } = scriptedPrompter({ [both]: ['yes'] });
  const decision = await decisionOf({
    dir: '.',
    ranges: [MANIFEST, {
      path: 'pnpm-workspace.yaml',
      text: "catalog:\n  '@linteljs/eslint-config': '^1.0.0' # mine\n",
      merge: catalogMerge,
      upgrades: [{
        name: '@linteljs/eslint-config',
        at: 'default',
        from: '^1.0.0',
        to: '^2.0.0',
      }],
      peers: [],
    }],
    lintConfig: [],
  }, false, depsOf({ prompter }));

  expect(messages).toStrictEqual([both, PEERS]);

  expect(decision.changes).toStrictEqual([
    manifestOf({ '@linteljs/eslint-config': '^2.0.0' }),
    {
      kind: 'update',
      path: 'pnpm-workspace.yaml',
      content: "catalog:\n  '@linteljs/eslint-config': '^2.0.0' # mine\n",
      needsApproval: true,
    },
  ]);
});

it('writes one package.json for a root whose catalog is in it', async () => {
  const text = JSON.stringify({
    workspaces: { catalog: { eslint: '^9.0.0' } },
    devDependencies: { '@linteljs/eslint-config': '^1.0.0' },
  });
  const { prompter, messages } = scriptedPrompter({
    [UPGRADE]: ['yes'],
    [PEERS]: ['yes'],
  });
  const decision = await decisionOf({
    dir: '.',
    ranges: [
      {
        ...MANIFEST,
        text,
      },
      {
        path: 'package.json',
        text,
        merge: catalogMerge,
        upgrades: [],
        peers: [{
          name: 'eslint',
          at: 'default',
          from: '^9.0.0',
          to: '^10.0.0',
        }],
      },
    ],
    lintConfig: [],
  }, false, depsOf({ prompter }));
  const content = JSON.stringify({
    workspaces: { catalog: { eslint: '^10.0.0' } },
    devDependencies: {
      '@linteljs/eslint-config': '^2.0.0',
      'jiti': '^2.7.0',
    },
  }, null, 2);

  expect(messages).toStrictEqual([UPGRADE, PEERS]);

  expect(decision.changes).toStrictEqual([{
    kind: 'update',
    path: 'package.json',
    content: `${content}\n`,
    needsApproval: true,
  }]);
});

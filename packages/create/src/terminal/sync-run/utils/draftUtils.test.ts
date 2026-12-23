import {
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { type World } from '@reconcile/types';

import { type Tree, type TreeWrite } from '../../../verify/constants';

import {
  type Draft,
  draftsOf,
  isSettled,
} from './draftUtils';

const LINT = '{"devDependencies":{"eslint":"^10.0.0"}}';

const BEHIND = '{"devDependencies":{"eslint":"^9.0.0"}}';

const SETTLED: Draft = {
  dir: '.',
  manifest: LINT,
  upgrades: [],
  peers: [],
  lintConfig: [],
};

const PEER = {
  name: 'eslint',
  from: '^9.0.0',
  to: '^10.0.0',
};

const writeOf = (path: string, content: string): TreeWrite => {
  const write: TreeWrite = {
    path,
    content,
    source: 'common',
  };

  return write;
};

let root = '';

beforeEach(async () => {
  const prefix = join(tmpdir(), 'linteljs-draft-');

  root = await mkdtemp(prefix);
});

afterEach(async () => {
  await rm(root, {
    recursive: true,
    force: true,
  });
});

describe('draftsOf', () => {
  it('drafts each project in order, then the root, each from its own files', async () => {
    const tree: Tree = {
      writes: [
        writeOf('package.json', LINT),
        writeOf('eslint.config.ts', 'planned\n'),
        writeOf('apps/web/package.json', LINT),
        writeOf('packages/core/package.json', LINT),
      ],
      projects: [
        {
          dir: 'apps/web',
          shares: [],
        },
        {
          dir: 'packages/core',
          shares: [],
        },
      ],
    };
    const world: World = new Map([['package.json', LINT], ['apps/web/package.json', BEHIND]]);

    await writeFile(join(root, 'eslint.config.ts'), 'planned\n');

    const drafts = await draftsOf(tree, world, root);

    expect(drafts).toStrictEqual([
      {
        ...SETTLED,
        dir: 'apps/web',
        manifest: BEHIND,
        peers: [PEER],
      },
      {
        ...SETTLED,
        dir: 'packages/core',
        manifest: '',
      },
      SETTLED,
    ]);
  });

  it('drafts a single repo once', async () => {
    const tree: Tree = {
      writes: [writeOf('eslint.config.ts', 'planned\n')],
      projects: [{
        dir: '.',
        shares: [],
      }],
    };

    const drafts = await draftsOf(tree, new Map(), root);

    expect(drafts).toStrictEqual([{
      ...SETTLED,
      manifest: '',
      lintConfig: [{
        kind: 'create',
        path: 'eslint.config.ts',
        content: 'planned\n',
        needsApproval: false,
      }],
    }]);
  });
});

describe('isSettled', () => {
  it.each<[string, Partial<Draft>, boolean]>([
    [
      'nothing',
      {},
      true,
    ],
    [
      'an upgrade',
      { upgrades: [PEER] },
      false,
    ],
    [
      'a peer',
      { peers: [PEER] },
      false,
    ],
    [
      'a lint config',
      {
        lintConfig: [{
          kind: 'create',
          path: 'eslint.config.ts',
          content: 'planned\n',
          needsApproval: false,
        }],
      },
      false,
    ],
  ])('reads a draft that offers %s', (_, offered, expected) => {
    const settled = isSettled({
      ...SETTLED,
      ...offered,
    });

    expect(settled).toBe(expected);
  });
});

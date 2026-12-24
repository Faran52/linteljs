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

import { bunCatalogMerge } from '@reconcile/merge/bun-catalog/bunCatalogMerge';
import { pnpmCatalogMerge } from '@reconcile/merge/pnpm-catalog/pnpmCatalogMerge';
import { rangesMerge } from '@reconcile/merge/ranges/rangesMerge';
import { type World } from '@reconcile/types';

import { type Tree, type TreeWrite } from '../../../verify/constants';

import {
  type Draft,
  draftsOf,
  isSettled,
  type RangeDraft,
} from './draftUtils';

const LINT = '{"devDependencies":{"eslint":"^10.0.0"}}';

const BEHIND = '{"devDependencies":{"eslint":"^9.0.0"}}';

const SETTLED: Draft = {
  dir: '.',
  ranges: [],
  lintConfig: [],
};

const PEER = {
  name: 'eslint',
  from: '^9.0.0',
  to: '^10.0.0',
};

const MANIFEST: RangeDraft = {
  path: 'apps/web/package.json',
  text: BEHIND,
  merge: rangesMerge,
  upgrades: [],
  peers: [PEER],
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
        ranges: [MANIFEST],
      },
      {
        ...SETTLED,
        dir: 'packages/core',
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
      lintConfig: [{
        kind: 'create',
        path: 'eslint.config.ts',
        content: 'planned\n',
        needsApproval: false,
      }],
    }]);
  });

  it('drafts a manifest behind on a @linteljs package alone', async () => {
    const text = '{"devDependencies":{"@linteljs/eslint-config":"^1.0.0"}}';
    const tree: Tree = {
      writes: [writeOf('package.json', '{"devDependencies":{"@linteljs/eslint-config":"^2.0.0"}}')],
      projects: [],
    };
    const drafts = await draftsOf(tree, new Map([['package.json', text]]), root);

    expect(drafts).toStrictEqual([{
      ...SETTLED,
      ranges: [{
        path: 'package.json',
        text,
        merge: rangesMerge,
        upgrades: [{
          name: '@linteljs/eslint-config',
          from: '^1.0.0',
          to: '^2.0.0',
        }],
        peers: [],
      }],
    }]);
  });

  it('drafts the root\'s catalog after its own manifest, wherever the manager keeps it', async () => {
    const planned = '{"workspaces":{"catalog":{"eslint":"^10.0.0"}},"devDependencies":{"eslint":"^10.0.0"}}';
    const manifest = '{"workspaces":{"catalog":{"eslint":"^9.0.0"}},"devDependencies":{"eslint":"^9.0.0"}}';
    const workspace = 'catalog:\n  eslint: ^9.0.0\n';
    const tree: Tree = {
      writes: [
        writeOf('package.json', planned),
        writeOf('pnpm-workspace.yaml', 'catalog:\n  eslint: ^10.0.0\n'),
      ],
      projects: [],
    };
    const world: World = new Map([['package.json', manifest], ['pnpm-workspace.yaml', workspace]]);
    const drafts = await draftsOf(tree, world, root);
    const rootManifest: RangeDraft = {
      ...MANIFEST,
      path: 'package.json',
      text: manifest,
    };

    expect(drafts).toStrictEqual([{
      ...SETTLED,
      ranges: [
        rootManifest,
        {
          ...rootManifest,
          merge: bunCatalogMerge,
        },
        {
          ...rootManifest,
          path: 'pnpm-workspace.yaml',
          text: workspace,
          merge: pnpmCatalogMerge,
        },
      ],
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
      'a range',
      { ranges: [MANIFEST] },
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

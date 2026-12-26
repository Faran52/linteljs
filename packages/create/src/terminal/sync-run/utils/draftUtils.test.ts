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

import { catalogMerge } from '@reconcile/merge/catalog/catalogMerge';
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

const SHARED = {
  ...PEER,
  at: 'default',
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
  it('drafts each project but a missing one in order, then the root, each from its own files', async () => {
    const tree: Tree = {
      writes: [
        writeOf('package.json', LINT),
        writeOf('eslint.config.ts', 'planned\n'),
        writeOf('apps/web/package.json', LINT),
        writeOf('packages/core/package.json', LINT),
        writeOf('packages/gone/package.json', LINT),
        writeOf('packages/gone/eslint.config.ts', 'planned\n'),
      ],
      projects: [
        {
          dir: 'apps/web',
          shares: [],
        },
        {
          dir: 'packages/gone',
          shares: [],
        },
        {
          dir: 'packages/core',
          shares: [],
        },
      ],
    };
    const world: World = new Map([
      ['package.json', LINT],
      ['apps/web/package.json', BEHIND],
      ['packages/core/package.json', LINT],
      ['packages/gone/package.json', null],
    ]);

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

  it('drafts nothing for a package.json that is not in the Tree', async () => {
    const tree: Tree = {
      writes: [writeOf('eslint.config.ts', 'planned\n')],
      projects: [],
    };

    await writeFile(join(root, 'eslint.config.ts'), 'planned\n');

    const drafts = await draftsOf(tree, new Map([['package.json', BEHIND]]), root);

    expect(drafts).toStrictEqual([SETTLED]);
  });

  it('drafts the lint config a root lacks', async () => {
    const tree: Tree = {
      writes: [writeOf('eslint.config.ts', 'planned\n')],
      projects: [],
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
        writeOf('bunfig.toml', ''),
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
          merge: catalogMerge,
          peers: [SHARED],
        },
        {
          ...rootManifest,
          path: 'pnpm-workspace.yaml',
          text: workspace,
          merge: catalogMerge,
          peers: [SHARED],
        },
      ],
    }]);
  });

  it.each(['pnpm-workspace.yaml', '.yarnrc.yml'])('drafts a range %s holds in that file alone', async (path) => {
    const manifest = '{"catalog":{"eslint":"^9.0.0"},"devDependencies":{"eslint":"catalog:"}}';
    const text = 'catalog:\n  eslint: ^9.0.0\n';
    const world: World = new Map([['package.json', manifest], [path, text]]);
    const other: Tree = {
      writes: [writeOf('package.json', LINT)],
      projects: [],
    };
    const tree: Tree = {
      ...other,
      writes: [...other.writes, writeOf(path, 'theirs: true\n')],
    };
    const drafts = await draftsOf(tree, world, root);
    const unread = await draftsOf(other, world, root);

    expect(drafts).toStrictEqual([{
      ...SETTLED,
      ranges: [{
        path,
        text,
        merge: catalogMerge,
        upgrades: [],
        peers: [SHARED],
      }],
    }]);

    expect(unread).toStrictEqual([SETTLED]);
  });

  it('drafts nothing for a catalog that is behind on nothing', async () => {
    const tree: Tree = {
      writes: [writeOf('package.json', LINT), writeOf('pnpm-workspace.yaml', '')],
      projects: [],
    };
    const world: World = new Map([
      ['package.json', '{"devDependencies":{"eslint":"catalog:"}}'],
      ['pnpm-workspace.yaml', 'catalog:\n  eslint: ^10.0.0\n'],
    ]);
    const drafts = await draftsOf(tree, world, root);

    expect(drafts).toStrictEqual([SETTLED]);
  });

  it('drafts a named catalog\'s range for the package some project takes from it, in either field', async () => {
    const text = 'catalogs:\n  a: { eslint: ^9.0.0, jiti: ^2.0.0 }\n  b: { eslint: ^9.0.0, jiti: ^2.0.0 }\n';
    const ours = '{"devDependencies":{"eslint":"^10.0.0","jiti":"^2.7.0"}}';
    const tree: Tree = {
      writes: [
        writeOf('package.json', '{}'),
        writeOf('pnpm-workspace.yaml', ''),
        writeOf('apps/web/package.json', ours),
        writeOf('apps/admin/package.json', ours),
      ],
      projects: [
        {
          dir: 'apps/web',
          shares: [],
        },
        {
          dir: 'apps/admin',
          shares: [],
        },
      ],
    };
    const drafts = await draftsOf(tree, new Map([
      ['pnpm-workspace.yaml', text],
      ['apps/web/package.json', '{"dependencies":{"eslint":"catalog:a"}}'],
      ['apps/admin/package.json', '{"devDependencies":{"jiti":"catalog:b"}}'],
    ]), root);
    const peers = drafts
      .find(({ dir }) => {
        return dir === '.';
      })
      ?.ranges
      .flatMap((draft) => {
        return draft.peers;
      });

    expect(peers).toStrictEqual([
      {
        ...PEER,
        at: 'a',
      },
      {
        name: 'jiti',
        at: 'b',
        from: '^2.0.0',
        to: '^2.7.0',
      },
    ]);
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

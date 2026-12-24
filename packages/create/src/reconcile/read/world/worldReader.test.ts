import {
  mkdir,
  mkdtemp,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  dirname,
  join,
  relative,
} from 'node:path';

import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { contentIfPresent } from '@disk';

import { type Tree } from '../../../verify/constants';

import { worldReader } from './worldReader';

vi.mock('@disk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@disk')>();
  const mocked = {
    ...actual,
    contentIfPresent: vi.fn<(path: string) => Promise<string | null>>(),
  };

  return mocked;
});

const TREE: Tree = {
  writes: [
    {
      path: 'package.json',
      content: '{}\n',
      source: 'shells/react/base',
    },
    {
      path: 'apps/web/src/a.ts',
      content: 'a\n',
      source: 'shells/react/base',
    },
    {
      path: 'package.json',
      content: '{ }\n',
      source: 'shared/base',
    },
  ],
  projects: [
    {
      dir: '.',
      shares: [],
    },
  ],
};

const MINE = '{"name":"mine"}\n';

const ROOT = '/work/app';

const fake = (path: string): Promise<string | null> => {
  const text = path === '/work/app/package.json' ? MINE : null;

  return Promise.resolve(text);
};

describe('worldReader', () => {
  it('maps each Tree path once to its text under the root, null where absent', async () => {
    const read = vi.fn(fake);
    const world = await worldReader(TREE, ROOT, read);
    const entries = [...world];

    expect(entries).toStrictEqual([
      ['package.json', MINE],
      ['apps/web/src/a.ts', null],
    ]);

    expect(read.mock.calls).toStrictEqual([['/work/app/package.json'], ['/work/app/apps/web/src/a.ts']]);
  });

  it('reads through contentIfPresent by default', async () => {
    vi.mocked(contentIfPresent).mockImplementation(fake);
    const world = await worldReader(TREE, ROOT);
    const text = world.get('package.json');

    expect(text).toBe(MINE);
  });

  it('adds our files found on disk, and no file of the project', async () => {
    const prefix = join(tmpdir(), 'linteljs-world-');
    const root = await mkdtemp(prefix);
    const references = 'plugins/linteljs/skills/linteljs/references';
    const files = [
      '.cursor/rules/linteljs-testing.mdc',
      '.cursor/rules/mine.mdc',
      '.github/instructions/linteljs-testing.instructions.md',
      '.github/workflows/ci.yml',
      '.agents/rules/linteljs-testing.md',
      `${references}/testing.md`,
      `${references}/old/types.md`,
      '.github/hooks/linteljs.json',
      '.github/hooks/mine.json',
      'plugins/linteljs/hooks/gitSafetyGuardHook.ts',
      'plugins/linteljs/hooks/utils/hostUtils.ts',
      'plugins/linteljs/hooks/mineHook.ts',
    ];

    const merged = [
      'AGENTS.md',
      '.claude/settings.json',
      '.cursor/hooks.json',
      '.agents/plugins/marketplace.json',
      '.gemini/settings.json',
      'CLAUDE.md',
      'apps/web/AGENTS.md',
      'apps/web/CLAUDE.md',
      'packages/ui/AGENTS.md',
    ];
    const others = [
      'apps/AGENTS.md',
      'apps/web/src/AGENTS.md',
      'docs/AGENTS.md',
      'docs/CLAUDE.md',
      'apps/web/.claude/settings.json',
      'packages/kit/README.md',
    ];

    const planted = [
      ...files,
      ...merged,
      ...others,
    ];

    for (const file of planted) {
      const folder = dirname(file);

      await mkdir(join(root, folder), { recursive: true });
      await writeFile(join(root, file), file);
    }

    const tree: Tree = {
      writes: [],
      projects: [
        {
          dir: '.',
          shares: [],
        },
      ],
    };
    const read = vi.fn((path: string) => {
      const shown = relative(root, path);

      return Promise.resolve(shown);
    });
    const world = await worldReader(tree, root, read);
    const paths = [...world.keys()];
    await rm(root, { recursive: true });

    expect(paths).toStrictEqual([
      '.github/instructions/linteljs-testing.instructions.md',
      '.cursor/rules/linteljs-testing.mdc',
      '.agents/rules/linteljs-testing.md',
      '.github/hooks/linteljs.json',
      `${references}/old/types.md`,
      `${references}/testing.md`,
      'plugins/linteljs/hooks/gitSafetyGuardHook.ts',
      'plugins/linteljs/hooks/utils/hostUtils.ts',
      ...merged,
    ]);
  });
});

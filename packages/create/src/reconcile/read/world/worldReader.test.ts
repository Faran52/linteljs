import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { readIfPresent } from '@disk';

import { type Tree } from '../../../verify/constants';

import { worldReader } from './worldReader';

vi.mock('@disk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@disk')>();
  const mocked = {
    ...actual,
    readIfPresent: vi.fn<(path: string) => Promise<string | null>>(),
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
  dir: '.',
  shares: [],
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

  it('reads through readIfPresent by default', async () => {
    vi.mocked(readIfPresent).mockImplementation(fake);
    const world = await worldReader(TREE, ROOT);
    const text = world.get('package.json');

    expect(text).toBe(MINE);
  });
});

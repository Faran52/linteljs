import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { readIfPresent } from '@disk';
import { runSpawn } from '@spawns';

import { type StepContext } from '../../types';

import { fixStep } from './fixStep';

vi.mock('@disk', () => {
  const disk = { readIfPresent: vi.fn() };
  return disk;
});

vi.mock('@spawns', () => {
  const spawns = { runSpawn: vi.fn() };
  return spawns;
});

const read = vi.mocked(readIfPresent);
const run = vi.mocked(runSpawn);
const onNotice = vi.fn<(message: string) => void>();
const files = new Map<string, string>();

const CONTEXT: StepContext = {
  cwd: '/work/shop',
  plan: {
    workspace: {
      name: 'shop',
      packageName: 'shop',
      isMonorepo: true,
      packageManager: 'bun',
      packageManagerVersion: '1.3.0',
      nodeVersion: '26.0.0',
    },
    projects: [
      {
        name: 'web',
        packageName: 'web',
        dir: 'apps/web',
        shell: 'react',
        answers: {},
      },
    ],
    steps: [],
  },
  tree: {
    writes: [
      {
        path: 'apps/web/src/a.ts',
        content: 'a',
        source: 'a',
      },
      {
        path: 'apps/web/src/b.css',
        content: 'b',
        source: 'b',
      },
      {
        path: 'apps/web/src/c.ts',
        content: 'c',
        source: 'c',
      },
    ],
    projects: [
      {
        dir: 'apps/web',
        shares: [],
      },
    ],
  },
  onNotice,
};

const manifestWith = (scripts: Record<string, string>): string => {
  return JSON.stringify({ scripts });
};

const exitingWith = (status: number, rewrites: Record<string, Record<string, string>> = {}): typeof runSpawn => {
  return async (_command, args) => {
    const script = args[1] ?? '';

    for (const [path, content] of Object.entries(rewrites[script] ?? {})) {
      files.set(path, content);
    }

    const result = {
      status,
      output: '',
    };

    return await Promise.resolve(result);
  };
};

beforeEach(() => {
  files.clear();
  files.set('/work/shop/apps/web/src/a.ts', 'a');
  files.set('/work/shop/apps/web/src/b.css', 'b');
  files.set('/work/shop/apps/web/src/c.ts', 'c');
  read.mockReset();

  read
    .mockImplementation(async (path) => {
      return await Promise.resolve(files.get(path) ?? null);
    });

  run.mockReset();
  onNotice.mockReset();
});

describe('fixStep', () => {
  it('runs lint:fix then lint:css:fix through the package manager in the project\'s own dir', async () => {
    files.set('/work/shop/apps/web/package.json', manifestWith({
      'lint:fix': 'eslint . --fix',
      'lint:css:fix': 'stylelint --fix',
    }));

    run.mockImplementation(exitingWith(0));

    const outcome = await fixStep(CONTEXT);

    expect(outcome).toBe('ran');

    expect(run.mock.calls).toStrictEqual([
      [
        'bun',
        ['run', 'lint:fix'],
        '/work/shop/apps/web',
        'capture',
      ],
      [
        'bun',
        ['run', 'lint:css:fix'],
        '/work/shop/apps/web',
        'capture',
      ],
    ]);

    expect(onNotice.mock.calls).toStrictEqual([
      ['web: eslint --fix: nothing to fix'],
      ['web: stylelint --fix: nothing to fix'],
    ]);
  });

  it('skips lint:css:fix silently when the project declares none', async () => {
    files.set('/work/shop/apps/web/package.json', manifestWith({ 'lint:fix': 'eslint . --fix' }));
    run.mockImplementation(exitingWith(0));

    await fixStep(CONTEXT);

    expect(run).toHaveBeenCalledExactlyOnceWith('bun', ['run', 'lint:fix'], '/work/shop/apps/web', 'capture');
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('web: eslint --fix: nothing to fix');
  });

  it('runs lint:fix alone without a readable package.json', async () => {
    files.set('/work/shop/apps/web/package.json', '{ not json');
    run.mockImplementation(exitingWith(0));

    await fixStep(CONTEXT);

    expect(run).toHaveBeenCalledExactlyOnceWith('bun', ['run', 'lint:fix'], '/work/shop/apps/web', 'capture');
  });

  it('runs lint:fix alone when package.json declares no scripts', async () => {
    files.set('/work/shop/apps/web/package.json', '{}');
    run.mockImplementation(exitingWith(0));

    await fixStep(CONTEXT);

    expect(run).toHaveBeenCalledExactlyOnceWith('bun', ['run', 'lint:fix'], '/work/shop/apps/web', 'capture');
  });

  it('says each script that left findings', async () => {
    files.set('/work/shop/apps/web/package.json', manifestWith({ 'lint:css:fix': 'stylelint --fix' }));
    run.mockImplementation(exitingWith(1));

    const outcome = await fixStep(CONTEXT);

    expect(outcome).toBe('ran');

    expect(onNotice.mock.calls).toStrictEqual([
      ['web: lint:fix left findings; run it yourself'],
      ['web: eslint --fix: nothing to fix'],
      ['web: lint:css:fix left findings; run it yourself'],
      ['web: stylelint --fix: nothing to fix'],
    ]);
  });

  it('counts one changed file in the singular', async () => {
    run.mockImplementation(exitingWith(0, { 'lint:fix': { '/work/shop/apps/web/src/a.ts': 'a2' } }));

    await fixStep(CONTEXT);

    expect(onNotice).toHaveBeenCalledExactlyOnceWith('web: eslint --fix: 1 file changed');
  });

  it('counts for each tool the written paths it changed', async () => {
    files.set('/work/shop/apps/web/package.json', manifestWith({ 'lint:css:fix': 'stylelint --fix' }));

    run.mockImplementation(exitingWith(0, {
      'lint:fix': {
        '/work/shop/apps/web/src/a.ts': 'a2',
        '/work/shop/apps/web/src/c.ts': 'c2',
        '/work/shop/apps/web/src/unwritten.ts': 'x',
      },
      'lint:css:fix': { '/work/shop/apps/web/src/b.css': 'b2' },
    }));

    await fixStep(CONTEXT);

    expect(onNotice.mock.calls).toStrictEqual([
      ['web: eslint --fix: 2 files changed'],
      ['web: stylelint --fix: 1 file changed'],
    ]);
  });
});

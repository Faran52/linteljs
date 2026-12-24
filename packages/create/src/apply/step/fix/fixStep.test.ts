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
  cwd: '/work/app',
  plan: {
    workspace: {
      name: 'app',
      packageName: 'app',
      layout: 'single',
      packageManager: 'bun',
      packageManagerVersion: '1.3.0',
      nodeVersion: '26.0.0',
    },
    projects: [
      {
        name: 'app',
        dir: '.',
        shell: 'react',
        answers: {},
      },
    ],
    steps: [],
  },
  tree: {
    writes: [
      {
        path: 'src/a.ts',
        content: 'a',
        source: 'a',
      },
      {
        path: 'src/b.css',
        content: 'b',
        source: 'b',
      },
      {
        path: 'src/c.ts',
        content: 'c',
        source: 'c',
      },
    ],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  },
  onNotice,
};

const MONOREPO: StepContext = {
  ...CONTEXT,
  plan: {
    ...CONTEXT.plan,
    workspace: {
      ...CONTEXT.plan.workspace,
      layout: 'monorepo',
    },
    projects: [
      {
        name: 'web',
        dir: 'apps/web',
        shell: 'react',
        answers: {},
      },
    ],
  },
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
  files.set('/work/app/src/a.ts', 'a');
  files.set('/work/app/src/b.css', 'b');
  files.set('/work/app/src/c.ts', 'c');
  read.mockReset();

  read
    .mockImplementation(async (path) => {
      return await Promise.resolve(files.get(path) ?? null);
    });

  run.mockReset();
  onNotice.mockReset();
});

describe('fixStep', () => {
  it('runs lint:fix then lint:css:fix through the package manager when both are declared', async () => {
    files.set('/work/app/package.json', manifestWith({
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
        '/work/app',
        'capture',
      ],
      [
        'bun',
        ['run', 'lint:css:fix'],
        '/work/app',
        'capture',
      ],
    ]);

    expect(onNotice.mock.calls).toStrictEqual([
      ['eslint --fix: nothing to fix'],
      ['stylelint --fix: nothing to fix'],
    ]);
  });

  it('skips lint:css:fix silently when the project declares none', async () => {
    files.set('/work/app/package.json', manifestWith({ 'lint:fix': 'eslint . --fix' }));
    run.mockImplementation(exitingWith(0));

    await fixStep(CONTEXT);

    expect(run).toHaveBeenCalledExactlyOnceWith('bun', ['run', 'lint:fix'], '/work/app', 'capture');
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('eslint --fix: nothing to fix');
  });

  it('runs lint:fix alone without a readable package.json', async () => {
    files.set('/work/app/package.json', '{ not json');
    run.mockImplementation(exitingWith(0));

    await fixStep(CONTEXT);

    expect(run).toHaveBeenCalledExactlyOnceWith('bun', ['run', 'lint:fix'], '/work/app', 'capture');
  });

  it('runs lint:fix alone when package.json declares no scripts', async () => {
    files.set('/work/app/package.json', '{}');
    run.mockImplementation(exitingWith(0));

    await fixStep(CONTEXT);

    expect(run).toHaveBeenCalledExactlyOnceWith('bun', ['run', 'lint:fix'], '/work/app', 'capture');
  });

  it('says each script that left findings', async () => {
    files.set('/work/app/package.json', manifestWith({ 'lint:css:fix': 'stylelint --fix' }));
    run.mockImplementation(exitingWith(1));

    const outcome = await fixStep(CONTEXT);

    expect(outcome).toBe('ran');

    expect(onNotice.mock.calls).toStrictEqual([
      ['lint:fix left findings; run it yourself'],
      ['eslint --fix: nothing to fix'],
      ['lint:css:fix left findings; run it yourself'],
      ['stylelint --fix: nothing to fix'],
    ]);
  });

  it('counts one changed file in the singular', async () => {
    run.mockImplementation(exitingWith(0, { 'lint:fix': { '/work/app/src/a.ts': 'a2' } }));

    await fixStep(CONTEXT);

    expect(onNotice).toHaveBeenCalledExactlyOnceWith('eslint --fix: 1 file changed');
  });

  it('counts for each tool the written paths it changed', async () => {
    files.set('/work/app/package.json', manifestWith({ 'lint:css:fix': 'stylelint --fix' }));

    run.mockImplementation(exitingWith(0, {
      'lint:fix': {
        '/work/app/src/a.ts': 'a2',
        '/work/app/src/c.ts': 'c2',
        '/work/app/src/unwritten.ts': 'x',
      },
      'lint:css:fix': { '/work/app/src/b.css': 'b2' },
    }));

    await fixStep(CONTEXT);

    expect(onNotice.mock.calls).toStrictEqual([
      ['eslint --fix: 2 files changed'],
      ['stylelint --fix: 1 file changed'],
    ]);
  });

  it('runs the scripts in each monorepo project dir from its own package.json', async () => {
    files.set('/work/app/package.json', manifestWith({ 'lint:fix': 'eslint . --fix' }));

    files.set('/work/app/apps/web/package.json', manifestWith({
      'lint:fix': 'eslint . --fix',
      'lint:css:fix': 'stylelint --fix',
    }));

    run.mockImplementation(exitingWith(0));

    await fixStep(MONOREPO);

    expect(run.mock.calls).toStrictEqual([
      [
        'bun',
        ['run', 'lint:fix'],
        '/work/app/apps/web',
        'capture',
      ],
      [
        'bun',
        ['run', 'lint:css:fix'],
        '/work/app/apps/web',
        'capture',
      ],
    ]);
  });

  it('prefixes every notice with the project name in a monorepo', async () => {
    run.mockImplementation(exitingWith(1, { 'lint:fix': { '/work/app/src/a.ts': 'a2' } }));

    await fixStep(MONOREPO);

    expect(onNotice.mock.calls).toStrictEqual([
      ['web: lint:fix left findings; run it yourself'],
      ['web: eslint --fix: 1 file changed'],
    ]);
  });
});

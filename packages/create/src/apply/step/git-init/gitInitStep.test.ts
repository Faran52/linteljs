import { type SpawnSyncReturns } from 'node:child_process';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { gitSpawn } from '@spawns';

import { type StepContext } from '../../types';

import { gitInitStep } from './gitInitStep';

vi.mock('@spawns', () => {
  const spawns = { gitSpawn: vi.fn() };
  return spawns;
});

const git = vi.mocked(gitSpawn);
const onNotice = vi.fn<(message: string) => void>();

const exited = (status: number): SpawnSyncReturns<string> => {
  const result = {
    status,
    stdout: '',
    stderr: '',
    pid: 0,
    output: [],
    signal: null,
  };

  return result;
};

const CONTEXT: StepContext = {
  cwd: '/work/app',
  plan: {
    workspace: {
      name: 'app',
      packageName: 'app',
      isMonorepo: true,
      packageManager: 'pnpm',
      packageManagerVersion: '12.9.0',
      nodeVersion: '26.0.0',
    },
    projects: [
      {
        name: 'app',
        packageName: 'app',
        dir: '.',
        shell: 'react',
        answers: {},
      },
    ],
    steps: [],
  },
  tree: {
    writes: [],
    projects: [
      {
        dir: '.',
        shares: [],
      },
    ],
  },
  onNotice,
};

beforeEach(() => {
  git.mockReset();
  onNotice.mockReset();
});

describe('gitInitStep', () => {
  it('skips with a notice when git is missing', async () => {
    git.mockReturnValueOnce({
      error: new Error('git was not found'),
      status: null,
    });

    const outcome = await gitInitStep(CONTEXT);

    expect(outcome).toBe('skipped');
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('git unavailable, skipping repository setup: git was not found');
  });

  it('leaves a directory already inside a repository alone', async () => {
    git.mockReturnValueOnce(exited(0));

    const outcome = await gitInitStep(CONTEXT);

    expect(outcome).toBe('ran');
    expect(git).toHaveBeenCalledExactlyOnceWith(['rev-parse', '--is-inside-work-tree'], { cwd: '/work/app' });
    expect(onNotice).not.toHaveBeenCalled();
  });

  it('initialises a repository outside one', async () => {
    const outside = exited(128);
    const initialised = exited(0);

    git
      .mockReturnValueOnce(outside)
      .mockReturnValueOnce(initialised);

    const outcome = await gitInitStep(CONTEXT);

    expect(outcome).toBe('ran');
    expect(git).toHaveBeenLastCalledWith(['init', '--quiet'], { cwd: '/work/app' });
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('git init: the husky hooks install on the next install');
  });

  it('says the hooks wait when the init fails', async () => {
    const outside = exited(128);
    const initialised = exited(1);

    git
      .mockReturnValueOnce(outside)
      .mockReturnValueOnce(initialised);

    const outcome = await gitInitStep(CONTEXT);

    expect(outcome).toBe('ran');
    const notice = 'no git repository here, so the husky hooks will not install until there is one';

    expect(onNotice).toHaveBeenCalledExactlyOnceWith(notice);
  });
});

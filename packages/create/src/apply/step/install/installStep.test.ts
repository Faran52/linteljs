import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { runSpawn } from '@spawns';

import { type StepContext } from '../../types';

import { installStep } from './installStep';

vi.mock('@spawns', () => {
  const spawns = { runSpawn: vi.fn() };
  return spawns;
});

const run = vi.mocked(runSpawn);
const onNotice = vi.fn<(message: string) => void>();

const CONTEXT: StepContext = {
  cwd: '/work/app',
  plan: {
    workspace: {
      name: 'app',
      packageName: 'app',
      isMonorepo: true,
      packageManager: 'yarn',
      packageManagerVersion: '4.9.0',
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
  output: 'capture',
  onNotice,
};

beforeEach(() => {
  run.mockReset();
  onNotice.mockReset();
});

describe('installStep', () => {
  it('installs with the planned package manager', async () => {
    run.mockResolvedValueOnce({
      status: 0,
      output: '',
    });

    const outcome = await installStep(CONTEXT);

    expect(outcome).toBe('ran');
    expect(onNotice).toHaveBeenCalledExactlyOnceWith('installing with yarn');
    expect(run).toHaveBeenCalledExactlyOnceWith('yarn', ['install'], '/work/app', 'capture');
  });

  it('throws the status and what the install printed', async () => {
    run.mockResolvedValueOnce({
      status: 1,
      output: 'ERR_NO_MATCH\n',
    });

    const installing = installStep(CONTEXT);

    await expect(installing).rejects.toThrow(/^yarn install exited with 1\nERR_NO_MATCH\n$/u);
  });

  it('throws the status alone when nothing was captured', async () => {
    run.mockResolvedValueOnce({
      status: null,
      output: '',
    });

    const installing = installStep(CONTEXT);

    await expect(installing).rejects.toThrow(/^yarn install exited with null$/u);
  });
});

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { type Step, type StepId } from '@resolve/types';

import { STEP_RUNNERS } from '../../constants';
import { type StepContext, type StepOutcome } from '../../types';

import { stepsRun } from './stepsRun';

vi.mock('../../step/git-init/gitInitStep', () => {
  const step = { gitInitStep: vi.fn() };
  return step;
});

vi.mock('../../step/install/installStep', () => {
  const step = { installStep: vi.fn() };
  return step;
});

vi.mock('../../step/fix/fixStep', () => {
  const step = { fixStep: vi.fn() };
  return step;
});

const STEP_IDS: StepId[] = [
  'git-init',
  'install',
  'fix',
];

const called: StepId[] = [];

const contextWith = (steps: readonly Step[]): StepContext => {
  const context: StepContext = {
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
      steps,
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
    onNotice: vi.fn(),
  };

  return context;
};

const answering = (outcomes: Record<StepId, StepOutcome>): void => {
  for (const id of STEP_IDS) {
    vi.mocked(STEP_RUNNERS[id])
      .mockImplementation(async () => {
        called.push(id);

        return await Promise.resolve(outcomes[id]);
      });
  }
};

const ALL_STEPS: readonly Step[] = [
  {
    id: 'git-init',
    needs: [],
  },
  {
    id: 'install',
    needs: [],
  },
  {
    id: 'fix',
    needs: ['install'],
  },
];

beforeEach(() => {
  called.length = 0;
});

describe('stepsRun', () => {
  it('runs every step in plan order', async () => {
    answering({
      'git-init': 'ran',
      'install': 'ran',
      'fix': 'ran',
    });

    await stepsRun(contextWith(ALL_STEPS));

    expect(called).toStrictEqual([
      'git-init',
      'install',
      'fix',
    ]);
  });

  it('hands each runner the context', async () => {
    answering({
      'git-init': 'ran',
      'install': 'ran',
      'fix': 'ran',
    });

    const context = contextWith(ALL_STEPS);

    await stepsRun(context);

    expect(STEP_RUNNERS.fix).toHaveBeenCalledWith(context);
  });

  it('skips a step whose need was skipped', async () => {
    answering({
      'git-init': 'ran',
      'install': 'skipped',
      'fix': 'ran',
    });

    await stepsRun(contextWith(ALL_STEPS));

    expect(called).toStrictEqual(['git-init', 'install']);
  });

  it('skips a step whose need the plan dropped', async () => {
    answering({
      'git-init': 'ran',
      'install': 'ran',
      'fix': 'ran',
    });

    const withoutInstall = ALL_STEPS
      .filter((step) => {
        return step.id !== 'install';
      });

    await stepsRun(contextWith(withoutInstall));

    expect(called).toStrictEqual(['git-init']);
  });

  it('runs a step with no needs after a skipped one', async () => {
    answering({
      'git-init': 'skipped',
      'install': 'ran',
      'fix': 'ran',
    });

    await stepsRun(contextWith(ALL_STEPS));

    expect(called).toStrictEqual([
      'git-init',
      'install',
      'fix',
    ]);
  });
});

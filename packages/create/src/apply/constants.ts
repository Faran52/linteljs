import { type StepId } from '@resolve/types';

import { fixStep } from './step/fix/fixStep';
import { gitInitStep } from './step/git-init/gitInitStep';
import { installStep } from './step/install/installStep';
import { type StepRunner } from './types';

export const STEP_RUNNERS: Record<StepId, StepRunner> = {
  'git-init': gitInitStep,
  'install': installStep,
  'fix': fixStep,
};

import { type RunOutput } from '@config/types';

import { type Plan } from '@resolve/types';

import { type Tree } from '../verify/constants';

export interface StepContext {
  readonly cwd: string;
  readonly plan: Plan;
  readonly tree: Tree;
  readonly output?: RunOutput;
  readonly onNotice: (message: string) => void;
}

export type StepOutcome = 'ran' | 'skipped';

export type StepRunner = (context: StepContext) => Promise<StepOutcome>;

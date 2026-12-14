import { type StepId } from '@resolve/types';

import { STEP_RUNNERS } from '../../constants';
import { type StepContext } from '../../types';

// A need that was skipped, or dropped from the plan, skips every step that needs it.
export const stepsRun = async (context: StepContext): Promise<void> => {
  const ran = new Set<StepId>();

  for (const step of context.plan.steps) {
    const ready = step.needs
      .every((need) => {
        return ran.has(need);
      });

    if (!ready) {
      continue;
    }

    const outcome = await STEP_RUNNERS[step.id](context);

    if (outcome === 'ran') {
      ran.add(step.id);
    }
  }
};

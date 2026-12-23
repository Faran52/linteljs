import { type Prompter } from '@terminal';

import { Cancelled } from '../errors/cancelled/cancelledError';

export const uncancelled = <T extends string | string[]>(prompter: Prompter, answer: T | symbol): T => {
  if (prompter.isCancel(answer)) {
    throw new Cancelled('Cancelled: nothing was written.');
  }

  return answer;
};

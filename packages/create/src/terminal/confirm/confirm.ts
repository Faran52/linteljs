import { Cancelled } from '@prompt/errors/cancelled/cancelledError';

import { type Prompter } from '../types';

export const confirm = async (prompter: Prompter, message: string): Promise<boolean> => {
  const picked = await prompter.select({
    message,
    initialValue: 'no',
    options: [
      {
        value: 'yes',
        label: 'Yes',
      },
      {
        value: 'no',
        label: 'No',
      },
    ],
  });

  if (prompter.isCancel(picked)) {
    throw new Cancelled('Cancelled: nothing was written.');
  }

  return picked === 'yes';
};

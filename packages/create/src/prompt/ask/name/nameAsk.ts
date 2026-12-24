import { type Prompter } from '@terminal';

import { uncancelled } from '../../utils/cancelUtils';

export const nameAsk = async (
  prompter: Prompter,
  message: string,
  validate: (name: string) => string | undefined,
): Promise<string> => {
  const answer = await prompter.text({
    message,
    initialValue: '',
    validate,
  });

  return uncancelled(prompter, answer);
};

import { scriptedPrompter } from '@mocks/scriptedPrompter';
import { expect, it } from 'vitest';

import { Cancelled } from '../../errors/cancelled/cancelledError';

import { nameAsk } from './nameAsk';

const MESSAGE = 'Project name';

const lowercaseOf = (name: string): string | undefined => {
  return name === name.toLowerCase() ? undefined : `${name} is refused`;
};

it('asks again until the name is accepted', async () => {
  const { prompter, messages } = scriptedPrompter({ [MESSAGE]: ['Shop', 'shop'] });

  const name = await nameAsk(prompter, MESSAGE, lowercaseOf);

  expect(name).toBe('shop');
  expect(messages).toEqual([MESSAGE, MESSAGE]);
});

it('throws Cancelled when the prompt is left', async () => {
  const { prompter } = scriptedPrompter({}, MESSAGE);

  const asking = nameAsk(prompter, MESSAGE, lowercaseOf);

  await expect(asking).rejects.toThrow(Cancelled);
});

import {
  expect,
  it,
  vi,
} from 'vitest';

import { Cancelled } from '@prompt/errors/cancelled/cancelledError';

import { type Prompter } from '../types';

import { confirm } from './confirm';

const CANCEL = Symbol('cancel');

const answering = (answer: string | symbol): Prompter => {
  const prompter: Prompter = {
    select: vi.fn().mockResolvedValue(answer),
    multiselect: vi.fn(),
    text: vi.fn(),
    isCancel: (value): value is symbol => {
      return value === CANCEL;
    },
  };

  return prompter;
};

it('asks yes or no, defaulting to no', async () => {
  const prompter = answering('no');

  await confirm(prompter, 'Replace a.ts?');

  expect(prompter.select).toHaveBeenCalledWith({
    message: 'Replace a.ts?',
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
});

it.each([
  ['yes', true],
  ['no', false],
])('reads %s as %s', async (answer, expected) => {
  const confirmed = await confirm(answering(answer), 'Replace a.ts?');

  expect(confirmed).toBe(expected);
});

it('throws Cancelled when the user leaves the prompt', async () => {
  const asking = confirm(answering(CANCEL), 'Replace a.ts?');

  await expect(asking).rejects.toThrow(Cancelled);
});

import { expect, it } from 'vitest';

import { type Prompter } from '@terminal';

import { Cancelled } from '../errors/cancelled/cancelledError';

import { uncancelled } from './cancelUtils';

const CANCEL = Symbol('cancel');

const unasked: () => Promise<symbol> = async () => {
  return await Promise.resolve(CANCEL);
};

const prompter: Prompter = {
  select: unasked,
  multiselect: unasked,
  text: unasked,
  isCancel: (value): value is symbol => {
    return value === CANCEL;
  },
};

it('gives an answer back', () => {
  const answer = uncancelled(prompter, ['en']);

  expect(answer).toStrictEqual(['en']);
});

it('throws Cancelled for a cancelled prompt', () => {
  const cancelled = (): string | string[] => {
    return uncancelled(prompter, CANCEL);
  };

  expect(cancelled).toThrow(new Cancelled('Cancelled: nothing was written.'));
});

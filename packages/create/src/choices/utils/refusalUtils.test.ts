import { expect, it } from 'vitest';

import { Refused } from '../errors/refused/refusedError';

import { notOffered } from './refusalUtils';

it('names the flag, the value and what it takes', () => {
  const refusal = notOffered('target', 'foo', ['next', 'astro']);

  expect(refusal).toBeInstanceOf(Refused);
  expect(refusal.message).toBe('--target foo is not offered here; pick from: next, astro');
});

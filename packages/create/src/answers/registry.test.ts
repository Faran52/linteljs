import { expectTypeOf } from 'vitest';

import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import { ANSWER_KEYS, LANGUAGES } from './registry';

import type { Answers } from '@config/types';

describe('ANSWER_KEYS', () => {
  it('lists every question key in ask order', () => {
    const keys = QUESTIONS
      .map(({ key }) => {
        return key;
      });

    expect(ANSWER_KEYS).toEqual(keys);
  });

  it('names one field of Answers per question', () => {
    expectTypeOf<keyof Answers>().toEqualTypeOf<AnswerKey>();
  });
});

it('lists the values of the languages question alone', () => {
  expect(LANGUAGES).toEqual([
    'en',
    'ar',
    'ja',
    'ko',
    'zh-CN',
    'zh-TW',
  ]);
});

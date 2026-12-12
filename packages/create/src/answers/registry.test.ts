import { expectTypeOf } from 'vitest';

import { type AnswerKey, QUESTIONS } from '@config/vocabulary';

import { ANSWER_KEYS, DEFAULT_ANSWERS } from './registry';
import { parseLinteljsConfig } from './utils/configUtils';
import { configOf } from './utils/projectUtils';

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

describe('DEFAULT_ANSWERS', () => {
  it('is a config the parser accepts as it stands', () => {
    const config = configOf({ ...DEFAULT_ANSWERS }, 'app');

    const unchecked = {
      offered: {},
      defaults: {},
    };

    const actual = parseLinteljsConfig(JSON.stringify(config), () => {
      return unchecked;
    });
    expect(actual).toEqual(config);
  });
});

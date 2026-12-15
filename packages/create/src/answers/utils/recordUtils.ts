import { ANSWER_KEYS } from '../registry';

import type { AnswerKey } from '@config/vocabulary';
import type { QuestionData, ValuesData } from '../types';

type Given = Partial<Record<AnswerKey, string | readonly string[]>>;

interface Valued {
  values: ValuesData;
}

const givenOf = (answered: Given, key: AnswerKey): string[] => {
  const answer = answered[key];

  if (answer === undefined) {
    return [];
  }

  const values = [answer].flat();

  return values
    .filter((value) => {
      return value !== 'none';
    });
};

// The first required key the answers leave unmet; `*` wants any answer but none, and a question the shell does not ask
// counts as met.
export const unmetOf = (
  question: QuestionData | Valued,
  value: string,
  answered: Given,
  isAsked: (key: AnswerKey) => boolean,
): AnswerKey | undefined => {
  const requires = 'values' in question ? question.values[value]?.requires : undefined;

  if (requires === undefined) {
    return undefined;
  }

  return ANSWER_KEYS
    .find((key) => {
      const wanted = requires[key];

      if (wanted === undefined || !isAsked(key)) {
        return false;
      }

      const given = givenOf(answered, key);

      if (wanted === '*') {
        return given.length === 0;
      }

      const accepted = [wanted].flat();

      return !accepted
        .some((value) => {
          return given.includes(value);
        });
    });
};

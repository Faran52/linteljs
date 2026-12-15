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

const hasAny = (given: readonly string[], wanted: string | readonly string[]): boolean => {
  const accepted = [wanted].flat();

  return accepted
    .some((value) => {
      return given.includes(value);
    });
};

// The first key whose answer rules the value out: one it requires and lacks, or one it excludes. `*` wants any answer
// but none, and a question the shell does not ask counts as met.
export const unmetOf = (
  question: QuestionData | Valued,
  value: string,
  answered: Given,
  isAsked: (key: AnswerKey) => boolean,
): AnswerKey | undefined => {
  const data = 'values' in question ? question.values[value] : undefined;

  if (data === undefined) {
    return undefined;
  }

  const { requires = {}, excludes = {} } = data;

  return ANSWER_KEYS
    .find((key) => {
      if (!isAsked(key)) {
        return false;
      }

      const given = givenOf(answered, key);
      const wanted = requires[key];
      const refused = excludes[key];

      if (refused !== undefined && hasAny(given, refused)) {
        return true;
      }

      if (wanted === undefined) {
        return false;
      }

      return wanted === '*' ? given.length === 0 : !hasAny(given, wanted);
    });
};

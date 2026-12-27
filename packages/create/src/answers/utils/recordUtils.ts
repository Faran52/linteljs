import { minBy } from 'es-toolkit';

import { keysOf } from '@utils/objectUtils';

import { ANSWER_KEYS } from '../registry';

import type { AnswerKey } from '@config/vocabulary';
import type { QuestionData, ValuesData } from '../types';

type Given = Partial<Record<AnswerKey, string | readonly string[]>>;

interface Valued {
  values: ValuesData;
}

export const givenOf = (answered: Given, key: AnswerKey): string[] => {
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

/**
 * The first key, in ask order, whose answer rules the value out: one it requires and lacks, or one it excludes. `*`
 * wants any answer but none, and a question the shell does not ask counts as met. Only the keys the value names are
 * read: this runs for each offer of every legal combo.
 */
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
  const named = keysOf({ ...requires, ...excludes });
  const ruling = named
    .filter((key) => {
      if (!isAsked(key)) {
        return false;
      }

      const given = givenOf(answered, key);
      const wanted = requires[key];
      const isExcluded = given
        .some((answer) => {
          return answer === excludes[key];
        });

      if (isExcluded) {
        return true;
      }

      if (wanted === undefined) {
        return false;
      }

      return wanted === '*' ? given.length === 0 : !given.includes(wanted);
    });

  return minBy(ruling, (key) => {
    return ANSWER_KEYS.indexOf(key);
  });
};

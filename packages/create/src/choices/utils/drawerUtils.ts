import { type AnswerKey } from '@answers';

import { type Answered } from '../read/manifest/manifestReader';

// An answer's values, `none` kept.
export const givenValues = (answered: Answered, key: AnswerKey): string[] => {
  const given = answered[key];

  if (given === undefined) {
    return [];
  }

  const values = [given].flat();

  return values;
};

import { keysOf } from '@utils/objectUtils';

import { type AnswerKey, unmetOf } from '@answers';

import { type Catalog } from '../../read/catalog/catalogReader';
import { type Answered, type Question } from '../../read/manifest/manifestReader';

// Asked of every shell, so no folder of one names their values.
export const ALWAYS_OFFERED: ReadonlySet<AnswerKey> = new Set<AnswerKey>([
  'target',
  'layout',
  'plugins',
  'typeSafety',
  'agents',
]);

// The values a question offers after the answers so far; empty when it goes unasked, with nothing but none to pick.
export const offersCheck = (catalog: Catalog, question: Question, answered: Answered): string[] => {
  const values = [...keysOf(question.values), ...(question.none === undefined ? [] : ['none'])];

  const has = (value: string): boolean => {
    if (ALWAYS_OFFERED.has(question.key)) {
      return true;
    }

    if (question.key === 'languages') {
      return catalog.languages.includes(value);
    }

    const covered = catalog.values[question.key];

    return covered !== undefined && (value === 'none' || covered.includes(value));
  };

  const offers = values
    .filter((value) => {
      return has(value) && unmetOf(question, value, answered) === undefined;
    });

  return offers
    .some((value) => {
      return value !== 'none';
    })
    ? offers
    : [];
};

export { unmetOf } from '@answers';

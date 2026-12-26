import { isString, uniq } from 'es-toolkit';

import { Refused } from '../../errors/refused/refusedError';
import { type Catalog } from '../../read/catalog/catalogReader';
import { type Answered, type Question } from '../../read/manifest/manifestReader';
import {
  choiceDefaultOf,
  multiDefaultOf,
  shellDefaulted,
} from '../../utils/defaultUtils';
import { notOffered } from '../../utils/refusalUtils';
import {
  ALWAYS_OFFERED,
  offersCheck,
  unmetIn,
} from '../offers/offersCheck';

const checkedValue = (
  catalog: Catalog,
  question: Question,
  offers: string[],
  answered: Answered,
  value: string,
): void => {
  const unmet = unmetIn(catalog, question, value, answered);

  if (unmet !== undefined) {
    throw new Refused(`--${question.flag} ${value} needs a ${unmet} answer that allows it`);
  }

  if (!offers.includes(value)) {
    throw notOffered(question.flag, value, offers);
  }
};

// Every given answer the catalog offers, in manifest order; an unanswered question takes the shell's default, else
// its own.
export const answersCheck = (questions: readonly Question[], catalog: Catalog, given: Answered): Answered => {
  return questions
    .reduce<Answered>((answered, question) => {
      const offers = offersCheck(catalog, question, answered);
      const [first] = offers;
      const value = given[question.key];

      if (first === undefined) {
        // A record keeps an empty list for what went unasked.
        const isEmpty = Array.isArray(value) && value.length === 0;

        if (value !== undefined && !isEmpty) {
          throw new Refused(`--${question.flag} is not asked here`);
        }

        if (!ALWAYS_OFFERED.has(question.key)) {
          return answered;
        }

        // An answer every shell asks is recorded even with nothing to pick, so a record's keys are fixed per shell.
        const recorded: Answered = {
          ...answered,
          [question.key]: [],
        };

        return recorded;
      }

      const defaulted = shellDefaulted(question, catalog);
      const fallback = question.kind === 'multi'
        ? multiDefaultOf(defaulted, offers)
        : choiceDefaultOf(defaulted, offers, first);
      const picked = value ?? fallback;

      if (Array.isArray(picked) !== (question.kind === 'multi')) {
        throw new Refused(`--${question.flag} takes ${question.kind === 'multi' ? 'a list' : 'one value'}`);
      }

      const values = [picked].flat();

      for (const each of values) {
        checkedValue(catalog, question, offers, answered, each);
      }

      // browsers is recorded as the full list, the answered browser first.
      const leading = [answered.browser]
        .flat()
        .filter(isString);
      const listed = question.key === 'browsers' ? uniq([...leading, ...values]) : picked;
      const next: Answered = {
        ...answered,
        [question.key]: listed,
      };

      return next;
    }, {});
};

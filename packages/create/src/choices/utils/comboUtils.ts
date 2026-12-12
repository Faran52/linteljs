import { isEqual } from 'es-toolkit';

import { type AnswerKey } from '@answers';

import { answersCheck } from '../check/answers/answersCheck';
import { offersCheck } from '../check/offers/offersCheck';
import { type Catalog } from '../read/catalog/catalogReader';
import { type Answered, type Question } from '../read/manifest/manifestReader';

import { multiDefaultOf, shellDefaulted } from './defaultUtils';

// Held at their defaults in the combos; pinnedPassOf tries their other values on their own.
const PINNED = new Set<AnswerKey>([
  'languages',
  'agents',
  'plugins',
]);

const subsetsOf = (values: readonly string[]): string[][] => {
  const seed: string[][] = [[]];

  return values
    .reduce<string[][]>((subsets, value) => {
      return subsets
        .flatMap((subset) => {
          const pair = [subset, [...subset, value]];

          return pair;
        });
    }, seed);
};

const picksOf = (question: Question, catalog: Catalog, offers: string[]): (string | string[])[] => {
  if (PINNED.has(question.key)) {
    const defaulted = shellDefaulted(question, catalog);
    const pinned = [multiDefaultOf(defaulted, offers)];

    return pinned;
  }

  return question.kind === 'multi' ? subsetsOf(offers) : offers;
};

// Every legal full answer set for the target, built in manifest order so each prefix is legal.
export const combosOf = (questions: readonly Question[], catalog: Catalog, target: string): Answered[] => {
  const seed: Answered = { target };

  return questions
    .reduce<Answered[]>((combos, question) => {
      if (question.key === 'target') {
        return combos;
      }

      return combos
        .flatMap((answered) => {
          const offers = offersCheck(catalog, question, answered);

          if (offers.length === 0) {
            const unasked = [answered];

            return unasked;
          }

          return picksOf(question, catalog, offers)
            .map((picked) => {
              const next: Answered = {
                ...answered,
                [question.key]: picked,
              };

              return next;
            });
        });
    }, [seed]);
};

// Each offered value of a pinned key alone, other than its default, on the target's defaults.
export const pinnedPassOf = (questions: readonly Question[], catalog: Catalog, target: string): Answered[] => {
  const base = answersCheck(questions, catalog, { target });

  return questions
    .filter((question) => {
      return PINNED.has(question.key);
    })
    .flatMap((question) => {
      return offersCheck(catalog, question, base)
        .filter((value) => {
          return !isEqual([value], base[question.key]);
        })
        .map((value) => {
          return answersCheck(questions, catalog, {
            target,
            [question.key]: [value],
          });
        });
    });
};

// A choice is one axis; a multi is a yes or no axis per offered value, so leaving a value out is covered too.
export const answeredAxesOf = (
  questions: readonly Question[],
  catalog: Catalog,
  answered: Answered,
): Record<string, string> => {
  const entries = questions
    .flatMap((question) => {
      const value = answered[question.key];

      if (value === undefined) {
        return [];
      }

      if (typeof value === 'string') {
        const entry: [string, string][] = [[question.key, value]];

        return entry;
      }

      return offersCheck(catalog, question, answered)
        .map((offer) => {
          const entry: [string, string] = [`${question.key}:${offer}`, value.includes(offer) ? 'yes' : 'no'];

          return entry;
        });
    });

  return Object.fromEntries(entries);
};

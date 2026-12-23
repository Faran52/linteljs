import {
  type AnswerKey,
  isAnswerKey,
  type ShellOffers,
  WORKSPACE_KEYS,
} from '@answers';

import { answersCheck } from '../check/answers/answersCheck';
import { ALWAYS_OFFERED } from '../check/offers/offersCheck';
import { Refused } from '../errors/refused/refusedError';
import { type Catalog } from '../read/catalog/catalogReader';
import { type Answered, type Question } from '../read/manifest/manifestReader';

// A target is named for its folder under templates/shells/.
export const shellOf = (questions: readonly Question[], target: string): string => {
  const known = questions
    .find((question) => {
      return question.key === 'target';
    })
    ?.values[target];

  if (known === undefined) {
    throw new Error(`target ${target} has no folder under templates/shells/`);
  }

  return target;
};

export const targetOf = ({ target }: Answered): string => {
  if (typeof target !== 'string') {
    throw new Refused('--target names one shell');
  }

  return target;
};

// Whether another answer can exclude every value the shell offers, so a record may lack the question.
const canGoUnasked = (question: Question, catalog: Catalog): boolean => {
  const offered = catalog.values[question.key] ?? [];

  return offered.length > 0 && offered
    .every((value) => {
      return question.values[value]?.excludes !== undefined;
    });
};

// What the shell offers per question, empty where it has no folder for one, for the config reader to hold a record to.
export const shellOffersOf = (questions: readonly Question[], catalog: Catalog): ShellOffers => {
  const entries = questions
    .filter((question) => {
      return !ALWAYS_OFFERED.has(question.key);
    })
    .map((question) => {
      const offered = question.key === 'languages' ? catalog.languages : catalog.values[question.key] ?? [];
      const entry: [AnswerKey, readonly string[]] = [question.key, offered];

      return entry;
    });
  // The keys a default record keeps, by answersCheck's own rule, and the workspace answers every record carries.
  const defaults = answersCheck(questions, catalog, {});
  const optional = questions
    .filter((question) => {
      return canGoUnasked(question, catalog);
    })
    .map((question) => {
      return question.key;
    });
  const kept = Object.keys(defaults)
    .filter(isAnswerKey)
    .filter((key) => {
      return !optional.includes(key);
    });
  const required = [...new Set([...kept, ...WORKSPACE_KEYS])];
  const offers: ShellOffers = {
    offered: Object.fromEntries(entries),
    defaults: catalog.defaults,
    required,
  };

  return offers;
};

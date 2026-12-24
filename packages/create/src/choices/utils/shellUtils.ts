import {
  ANSWER_KEYS,
  type AnswerKey,
  type ShellOffers,
  WORKSPACE_KEYS,
} from '@answers';

import { answersCheck } from '../check/answers/answersCheck';
import { ALWAYS_OFFERED } from '../check/offers/offersCheck';
import { Refused } from '../errors/refused/refusedError';
import { type Catalog } from '../read/catalog/catalogReader';
import { type Answered, type Question } from '../read/manifest/manifestReader';

export const targetsOf = (questions: readonly Question[]): string[] => {
  return questions
    .filter((question) => {
      return question.key === 'target';
    })
    .flatMap((question) => {
      return Object.keys(question.values);
    });
};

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

// Whether other answers the shell asks can rule out every value it offers, so a record may lack the question.
const canGoUnasked = (question: Question, offered: ShellOffers['offered']): boolean => {
  const isConditional = offered[question.key]
    ?.every((value) => {
      const rule = question.values[value];

      return ANSWER_KEYS
        .some((key) => {
          const isRuling = rule?.requires?.[key] !== undefined || rule?.excludes?.[key] !== undefined;

          return isRuling && offered[key] !== undefined && offered[key].length > 0;
        });
    });

  return isConditional === true;
};

// What the shell offers per question, empty where it has no folder for one, for the config reader to hold a record to.
export const shellOffersOf = (questions: readonly Question[], catalog: Catalog): ShellOffers => {
  const entries = questions
    .filter((question) => {
      return !ALWAYS_OFFERED.has(question.key);
    })
    .map((question) => {
      const covered = question.key === 'languages' ? catalog.languages : catalog.values[question.key];
      const entry: [AnswerKey, readonly string[]] = [question.key, covered ?? []];

      return entry;
    });
  const offered: ShellOffers['offered'] = Object.fromEntries(entries);
  // The keys a default record keeps, by answersCheck's own rule, and the workspace answers every record carries.
  const defaults = answersCheck(questions, catalog, {});
  const kept = questions
    .filter((question) => {
      return defaults[question.key] !== undefined && !canGoUnasked(question, offered);
    })
    .map((question) => {
      return question.key;
    });
  const required = [...new Set([...kept, ...WORKSPACE_KEYS])];
  const offers: ShellOffers = {
    offered,
    defaults: catalog.defaults,
    required,
  };

  return offers;
};

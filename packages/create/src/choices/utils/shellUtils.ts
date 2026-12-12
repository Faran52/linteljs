import { type AnswerKey, type ShellOffers } from '@answers';

import { type Catalog } from '../read/catalog/catalogReader';
import { type Question } from '../read/manifest/manifestReader';

// Asked of every shell, so no folder of one names their values.
export const ALWAYS_OFFERED: ReadonlySet<AnswerKey> = new Set<AnswerKey>([
  'target',
  'layout',
  'plugins',
  'typeSafety',
  'agents',
]);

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
  const offers: ShellOffers = {
    offered: Object.fromEntries(entries),
    defaults: catalog.defaults,
  };

  return offers;
};

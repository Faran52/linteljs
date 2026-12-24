import { intersection, uniq } from 'es-toolkit';

import { type Catalog } from '../read/catalog/catalogReader';
import { type Question } from '../read/manifest/manifestReader';

// The shell's default wins for its keys; the question's own fills the rest.
export const shellDefaulted = (question: Question, catalog: Catalog): Question => {
  const defaulted: Question = {
    ...question,
    default: catalog.defaults[question.key] ?? question.default,
  };

  return defaulted;
};

// A question asked once for several projects defaults to what any of their shells does.
export const sharedDefaulted = (question: Question, catalogs: readonly Catalog[]): Question => {
  const defaults = catalogs
    .flatMap((catalog) => {
      return shellDefaulted(question, catalog).default;
    });
  const defaulted: Question = {
    ...question,
    default: uniq(defaults),
  };

  return defaulted;
};

// What is left of the default once the offers are known.
export const multiDefaultOf = (question: Question, offers: readonly string[]): string[] => {
  const defaults = [question.default].flat();

  return intersection(defaults, offers);
};

// The default where offered, else the first offer.
export const choiceDefaultOf = (question: Question, offers: readonly string[], first: string): string => {
  const [kept = first] = multiDefaultOf(question, offers);

  return kept;
};

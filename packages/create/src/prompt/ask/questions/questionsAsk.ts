import { pick } from 'es-toolkit';

import { offersCheck } from '@choices/check/offers/offersCheck';
import { type Catalog } from '@choices/read/catalog/catalogReader';
import {
  type Answered,
  type Label,
  type Question,
} from '@choices/read/manifest/manifestReader';
import {
  choiceDefaultOf,
  multiDefaultOf,
  shellDefaulted,
} from '@choices/utils/defaultUtils';
import { type Prompter } from '@terminal';

import { uncancelled } from '../../utils/cancelUtils';

const answerOf = async (
  prompter: Prompter,
  question: Question,
  offers: readonly string[],
  first: string,
): Promise<string | string[]> => {
  const labels = {
    ...question.values,
    none: question.none,
  };
  const options = Object.entries(labels)
    // Every offer is a value of the question, or its none.
    .filter((entry): entry is [string, Label] => {
      return offers.includes(entry[0]);
    })
    .map(([value, described]) => {
      const option = {
        value,
        ...pick(described, ['label', 'hint']),
      };

      return option;
    });

  const asking = question.kind === 'choice'
    ? prompter.select({
        message: question.prompt,
        initialValue: choiceDefaultOf(question, offers, first),
        options,
      })
    : prompter.multiselect({
        message: question.prompt,
        initialValues: multiDefaultOf(question, offers),
        required: question.required === true,
        options,
      });
  const answer = await asking;

  return uncancelled(prompter, answer);
};

// In manifest order, so each question's offers see the answers before it; a given key is never asked.
export const questionsAsk = async (
  prompter: Prompter,
  questions: readonly Question[],
  catalog: Catalog,
  given: Answered,
): Promise<Answered> => {
  const answered: Answered = { ...given };

  for (const question of questions) {
    if (Object.hasOwn(given, question.key)) {
      continue;
    }

    const offers = offersCheck(catalog, question, answered);
    const [first] = offers;

    if (first !== undefined) {
      const defaulted = shellDefaulted(question, catalog);

      answered[question.key] = await answerOf(prompter, defaulted, offers, first);
    }
  }

  return answered;
};

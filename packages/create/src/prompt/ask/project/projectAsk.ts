import { catalogReader } from '@choices/read/catalog/catalogReader';
import { type Answered, type Question } from '@choices/read/manifest/manifestReader';
import { targetOf } from '@choices/utils/shellUtils';
import { TEMPLATES_ROOT } from '@disk';
import { type Prompter } from '@terminal';

import { NO_SHELL } from '../../constants';
import { questionsAsk } from '../questions/questionsAsk';

// The target first, since what every other question offers depends on its shell.
export const projectAsk = async (
  prompter: Prompter,
  questions: readonly Question[],
  given: Answered,
): Promise<Answered> => {
  const targetQuestions = questions
    .filter((question) => {
      return question.key === 'target';
    });
  const targeted = await questionsAsk(prompter, targetQuestions, NO_SHELL, given);
  const target = targetOf(targeted);
  const catalog = await catalogReader(questions, TEMPLATES_ROOT, target);

  return await questionsAsk(prompter, questions, catalog, targeted);
};

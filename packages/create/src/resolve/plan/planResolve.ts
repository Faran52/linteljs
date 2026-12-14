import { basename } from 'node:path';

import { projectNameOf } from '@utils/nameUtils';

import { PROJECT_NAME_PATTERN } from '@answers/constants';
import { answersCheck } from '@choices/check/answers/answersCheck';
import { Refused } from '@choices/errors/refused/refusedError';
import { type Catalog } from '@choices/read/catalog/catalogReader';
import { type Question } from '@choices/read/manifest/manifestReader';
import { shellOf } from '@choices/utils/shellUtils';

import { STEPS } from '../constants';
import { type Plan, type RawAnswers } from '../types';

export const planResolve = (raw: RawAnswers, questions: readonly Question[], catalog: Catalog): Plan => {
  const name = projectNameOf(basename(raw.directory));

  if (!new RegExp(PROJECT_NAME_PATTERN, 'v').test(name)) {
    throw new Refused(`project name "${name}" does not match ${PROJECT_NAME_PATTERN}`);
  }

  const answers = answersCheck(questions, catalog, raw.answered);
  const { layout, target } = answers;

  // answersCheck gives a one-value question a string, so only the layout can fail here.
  if (layout !== 'single' || typeof target !== 'string') {
    throw new Refused('only the single layout resolves; monorepo arrives in slice 5');
  }

  const steps = STEPS
    .filter((step) => {
      return raw.install || step.id !== 'install';
    });
  const plan: Plan = {
    workspace: {
      layout,
      ...raw.host,
    },
    projects: [
      {
        name,
        dir: '.',
        shell: shellOf(questions, target),
        answers,
      },
    ],
    steps,
  };

  return plan;
};
